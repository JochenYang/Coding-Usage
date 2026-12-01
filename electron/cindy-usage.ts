import { open, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Cindy (`cindy` / `cindy-global`) local usage reader.
 *
 * Cindy runs its coding agent on Pi, but with its own agent home:
 * `<Cindy userData>/pi-agent-home` instead of `~/.pi`. tokscale's native `pi`
 * client only scans `~/.pi/agent/sessions`, so a Cindy user's usage never
 * reaches the dashboard — and asking the CLI for a `cindy` client would only
 * add an empty payload. This module reads the agent home directly and emits a
 * payload shaped like a `tokscale graph` result, which the main process merges
 * into the scan.
 *
 * Store layout (verified against Cindy 1.0.x and 1.5.x on Windows; the parent
 * directory is Cindy's Electron userData under `app.getPath('appData')`, so the
 * same two directory levels apply on macOS and Linux — see `cindyBuilds`):
 *   - `<Cindy userData>/pi-agent-home/sessions/**\/*.jsonl` — chat sessions,
 *     flat or grouped by working directory depending on how the run was launched
 *   - `<Cindy userData>/pi-agent-home/runtime/pi-subagent-runs/**\/*.jsonl` —
 *     the session transcripts of delegated subagent runs
 * Both live under the same agent home, so the walk starts there and every
 * candidate file is gated on the pi session header (see
 * `parseSessionTranscript`): other `.jsonl` files that happen to sit in the
 * agent home are not usage and must never be summed.
 *
 * Two Cindy builds exist and each keeps its own userData directory (`Cindy` for
 * the domestic build, `CindyGlobal` for the international one), so one machine
 * can hold two agent homes. Each build feeds its own client row — one product,
 * two builds, and a user running both wants to know which one spent what — but a
 * session copied from one home to the other (the international build ships a
 * local-profile migration) must still be counted once, which is why the
 * entry-id dedup below runs across builds, not per build.
 *
 * Usage is recorded per entry, the same way Pi accounts for a session:
 *   - `message` entries whose `message.role` is `assistant` carry
 *     `message.usage` = `{ input, output, cacheRead, cacheWrite, cost.total }`
 *     alongside `message.model` / `message.provider`
 *   - `usage` entries (e.g. cache warming) carry the same object and no message
 *   - `compaction` / `branch_summary` entries carry the usage of the summary
 *     generation; they name no model, so they are attributed to the model that
 *     last answered in the same transcript
 * The message `reasoning` counter is a subset of `output` in Pi's accounting
 * and has no slot in the graph shape, so it is not added on top.
 *
 * Forked / cloned sessions copy their branch entries, entry ids included, so
 * records are deduplicated by entry id: the generation happened once and must
 * be counted once no matter how many transcripts replay it.
 *
 * Reads are incremental. Pi appends to a session transcript and never rewrites
 * it, so after the first full read of a file only the bytes past the last
 * complete line are read again, with the attribution state (the model that
 * last answered) carried over from the previous read. A file that shrank, or
 * whose "append" no longer starts on the newline the cursor was left at, or
 * opens with a different session header, was rewritten and is read whole. One
 * rewrite shape is not detected: an in-place rewrite that keeps the header
 * line byte-for-byte and happens to land on the old cursor's line boundary
 * reads as an append. Nothing in Pi is known to do that. The state lives in
 * the main process only: a restart pays one full read of the whole home (about
 * 400 MB on a busy machine, two seconds) and every later scan reads a few
 * kilobytes instead of all of it — which is what keeps a 30-second refresh
 * from turning the main process into a CPU and memory spike. A file that turns
 * out not to be a session is remembered as such too, so the extension caches
 * and exports in the agent home are not re-read on every scan either.
 *
 * Privacy: only token counters, the cost figure, model/provider ids and
 * timestamps are read. Prompt, response, thinking and tool content are never
 * parsed — lines are skipped unless they can carry usage.
 */

/**
 * Client id per Cindy build; must exist in AGENT_CLIENTS (src/lib/agent-usage.ts).
 * The two builds get their own row: a user running both wants to see which one
 * spent what, and merging them made the split unrecoverable after the fact.
 */
const DOMESTIC_CLIENT_ID = 'cindy'
const INTERNATIONAL_CLIENT_ID = 'cindy-global'

/**
 * Fallback provider id for a bare model name with no vendor prefix. Provider
 * naming is shared by both builds, so it does not follow the client id.
 */
const VENDOR_PROVIDER = 'cindy'

/**
 * Cindy's Electron userData directory names inside the shared appData root, and
 * the client row each one feeds: `Cindy` is the domestic build, `CindyGlobal`
 * the international one. Neither is this app's userData directory.
 */
const KNOWN_USER_DATA_DIRS: ReadonlyArray<readonly [name: string, client: string]> = [
  ['Cindy', DOMESTIC_CLIENT_ID],
  ['CindyGlobal', INTERNATIONAL_CLIENT_ID],
]

/** Prefix shared by every Cindy-family userData directory, case-insensitive */
const USER_DATA_PREFIX = /^cindy/i

/** Pi's agent home inside a Cindy userData directory */
const AGENT_HOME = 'pi-agent-home'

/** One installed Cindy build: the row it feeds and the agent home to walk */
export interface CindyBuild {
  client: string
  agentHome: string
}

/**
 * Cindy's builds for a given appData root, one per installed build.
 *
 * The caller supplies `app.getPath('appData')` — Electron resolves it to
 * `%APPDATA%` on Windows, `~/Library/Application Support` on macOS and
 * `$XDG_CONFIG_HOME` (or `~/.config`) on Linux, so one call covers every
 * platform.
 *
 * The directory names are discovered by prefix rather than hard-coded: the
 * international build did not exist when the reader was written, and a build
 * that renames its userData directory would otherwise make its row vanish with
 * no error anywhere (the walk finds no sessions and a wrong path is
 * indistinguishable from an unused agent). A directory the table does not know
 * (`CindyNext`, …) feeds the domestic row, so unknown builds are still counted
 * somewhere instead of being dropped. `KNOWN_USER_DATA_DIRS` is the fallback
 * when the appData root cannot be listed at all.
 */
export async function cindyBuilds(appDataRoot: string): Promise<CindyBuild[]> {
  const known = new Map(KNOWN_USER_DATA_DIRS.map(([name, client]) => [name.toLowerCase(), client]))
  let names: string[]
  try {
    const entries = await readdir(appDataRoot, { withFileTypes: true })
    names = entries.filter((entry) => entry.isDirectory() && USER_DATA_PREFIX.test(entry.name)).map((e) => e.name)
  } catch {
    names = []
  }
  const dirs = names.length > 0 ? names : KNOWN_USER_DATA_DIRS.map(([name]) => name)
  // Sorted so the walk order does not depend on directory-listing order: the
  // domestic home sorts first, which makes its copy of a session keep the row
  // when the international build has a migrated duplicate of it.
  return [...new Set(dirs)].sort().map((name) => ({
    client: known.get(name.toLowerCase()) ?? DOMESTIC_CLIENT_ID,
    agentHome: join(appDataRoot, name, AGENT_HOME),
  }))
}

/**
 * Recursion guard for the agent-home walk. Real depths are 2 (flat sessions),
 * 3 (sessions/<cwd>/…, runtime/pi-subagent-runs/<task>/…) and 4 at most.
 */
const MAX_WALK_DEPTH = 8

/** Skip absurdly large transcripts (real ones stay well below this) */
const MAX_FILE_BYTES = 64 * 1024 * 1024

interface UsageRecord {
  /**
   * Entry id from the transcript. Fork/clone copies replay the same entries, so
   * this is what keeps one generation from being counted twice.
   */
  key: string
  /** Client row this generation belongs to (one per installed build) */
  clientId: string
  tsMs: number
  providerId: string
  modelId: string
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  costUsd: number
}

/** Usage found in one transcript, before it is attributed to an installed build */
type TranscriptRecord = Omit<UsageRecord, 'clientId'>

interface Slice {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  costUsd: number
  messages: number
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** First numeric value among `keys` — layouts spell the counters differently */
function numFrom(rec: Record<string, unknown>, ...keys: string[]): number {
  for (const key of keys) {
    const v = rec[key]
    if (typeof v === 'number' && Number.isFinite(v)) return v
  }
  return 0
}

/** Local calendar day, matching the renderer's `todayKey()` bucketing */
function localDay(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => `${n}`.padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * Vendor prefixes Cindy's gateway uses that spell a provider differently than
 * the ids the rest of the dashboard already has in its distribution: one
 * vendor must own one row, so `moonshotai/kimi-k3.1-pro` lands under the same
 * `moonshot` slice as Kimi Code's own sessions.
 */
const VENDOR_PROVIDER_ALIASES: Record<string, string> = {
  moonshotai: 'moonshot',
  'z-ai': 'zhipu',
}

/**
 * Model-id prefixes that name a routing directive instead of a vendor. The
 * international build records gateway models as `auto/<model>` ("let the
 * gateway pick"), so `auto` must not become a provider row of its own: those
 * generations belong to the channel that served them.
 */
const ROUTING_PREFIXES = new Set(['auto'])

/**
 * Provider id for a Pi provider field. `custom_provider:<name>` routing
 * prefixes are stripped, and the ChatGPT-subscription channel collapses onto
 * its vendor so one account cannot split across two rows of the provider
 * distribution.
 */
function normalizeProvider(raw: string): string {
  const stripped = raw.replace(/^custom_provider:/, '').trim()
  if (!stripped) return VENDOR_PROVIDER
  if (stripped === 'openai-codex' || stripped === 'chatgpt') return 'openai'
  return VENDOR_PROVIDER_ALIASES[stripped] ?? stripped
}

/**
 * `vendor/model` → provider + model. Pi records gateway models with their
 * vendor prefix (`deepseek/deepseek-v4-flash`, `moonshotai/kimi-k3.1-pro`), so
 * the prefix names the real vendor; a routing prefix or a bare id keeps the
 * channel provider. The prefix is stripped from the model id either way, so the
 * same model requested through two builds lands on one row and one price.
 */
function splitVendorModel(model: string, provider: string): { providerId: string; modelId: string } {
  const slash = model.indexOf('/')
  if (slash <= 0) return { providerId: normalizeProvider(provider), modelId: model }
  const prefix = model.slice(0, slash).trim()
  const vendor = prefix && !ROUTING_PREFIXES.has(prefix.toLowerCase())
  return {
    providerId: vendor ? (VENDOR_PROVIDER_ALIASES[prefix] ?? prefix) : normalizeProvider(provider),
    modelId: model.slice(slash + 1),
  }
}

/** Token counters and recorded cost of one `usage` object, or null when empty */
function readUsage(
  raw: unknown,
): { input: number; output: number; cacheRead: number; cacheWrite: number; costUsd: number } | null {
  const usage = asRecord(raw)
  if (!usage) return null
  const input = numFrom(usage, 'input', 'input_tokens', 'inputTokens')
  const output = numFrom(usage, 'output', 'output_tokens', 'outputTokens')
  const cacheRead = numFrom(usage, 'cacheRead', 'cache_read', 'cache_read_tokens', 'cacheReadInputTokens')
  const cacheWrite = numFrom(
    usage,
    'cacheWrite',
    'cache_write',
    'cache_write_tokens',
    'cacheCreationInputTokens',
  )
  // Pi's own USD figure for the generation. Catalog repricing in the main
  // process still wins where it knows the model; this is the fallback for
  // gateway-only models the catalog has never heard of.
  const cost = asRecord(usage.cost)
  const costUsd = cost ? numFrom(cost, 'total', 'totalUsd') : numFrom(usage, 'cost', 'costUsd')
  if (input + output + cacheRead + cacheWrite === 0) return null
  return { input, output, cacheRead, cacheWrite, costUsd }
}

/** Entry timestamp: the nested message stamp (epoch ms) wins over the ISO one */
function entryTsMs(entry: Record<string, unknown>, message: Record<string, unknown> | null): number {
  const messageTs = num(message?.timestamp)
  if (messageTs > 0) return messageTs
  const raw = entry.timestamp
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw
  if (typeof raw === 'string' && raw) {
    const parsed = Date.parse(raw)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

/** Attribution state one transcript scan carries into the next incremental read */
interface TranscriptCarry {
  lastModel: string
  lastProvider: string
}

interface TranscriptScan {
  records: TranscriptRecord[]
  carry: TranscriptCarry
  /** True when the first non-empty line is a `session` header — a whole file start */
  headerSeen: boolean
  /** The first non-empty line, trimmed: the session header on a whole-file read */
  headLine: string
}

/** First non-empty line of a transcript chunk, trimmed; '' when there is none */
function headLineOf(text: string): string {
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (trimmed) return flatCopy(trimmed)
  }
  return ''
}

/**
 * A string that owns its bytes. `trim()` / `slice()` results are V8 sliced
 * strings that keep their parent alive, and the parent here is a multi-MB
 * chunk that `Buffer.toString` hands out as an off-heap (external) string —
 * invisible to heapUsed, released only when the last slice dies. The head line
 * is cached per file for the life of the process, so as a slice it pinned the
 * first chunk of every transcript (measured: ~140 MB of external memory).
 */
function flatCopy(s: string): string {
  return Buffer.from(s, 'utf8').toString('utf8')
}

/**
 * Scan transcript text into usage records, starting from `carry`'s attribution.
 *
 * `requireHeader` is the whole-file gate: the first line must be the
 * `session` header Pi writes before anything else, which is what keeps
 * unrelated `.jsonl` files inside the agent home out of the totals. An
 * incremental read passes false — its first line is wherever the previous
 * read stopped — and uses `headerSeen` instead to notice a file that was
 * rewritten from scratch rather than appended to.
 *
 * `byteBase` is where this text starts in the file. An entry without an id is
 * keyed by its line, and the line number here is relative to the chunk; with
 * the base in the key the same line keeps one key across a chunked first read
 * and every later incremental read, so the cross-file dedup never mistakes two
 * different id-less entries for one.
 */
function scanTranscript(
  text: string,
  source: string,
  carry: TranscriptCarry,
  requireHeader: boolean,
  byteBase = 0,
): TranscriptScan | null {
  const lines = text.split('\n')
  const headLine = headLineOf(text)
  let header: Record<string, unknown> | null = null
  if (headLine) {
    try {
      header = asRecord(JSON.parse(headLine))
    } catch {
      header = null // torn first line: not a readable session
    }
  }
  const headerSeen = header != null && str(header.type) === 'session'
  if (requireHeader && !headerSeen) return null

  const records: TranscriptRecord[] = []
  // The model that last answered in this transcript. Compaction and branch
  // summaries bill a generation but name no model, so this is their only
  // honest attribution.
  let lastModel = carry.lastModel
  let lastProvider = carry.lastProvider
  // A last line without a newline is the agent mid-write. The caller leaves it
  // unconsumed so the next read picks it up whole, so it must not be parsed
  // here either — a complete-looking JSON without its newline would otherwise
  // be counted now and again next time.
  const tornTail = !text.endsWith('\n')

  for (let index = 0; index < lines.length; index++) {
    if (tornTail && index === lines.length - 1) break
    const trimmed = lines[index].trim()
    if (!trimmed) continue
    // Cheap pre-filter: only entries carrying usage, or a model switch, can
    // change what this transcript contributes. Content lines are never parsed.
    if (!trimmed.includes('"usage"') && !trimmed.includes('"model_change"')) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      continue // a torn line in the middle: the agent crashed mid-write once
    }
    const entry = asRecord(parsed)
    if (!entry) continue
    const type = str(entry.type)
    const key = str(entry.id) || `${source}:${byteBase}:line:${index}`

    if (type === 'model_change') {
      const model = str(entry.modelId) || str(entry.model)
      if (model) lastModel = model
      const provider = str(entry.provider)
      if (provider) lastProvider = provider
      continue
    }

    if (type === 'message') {
      const message = asRecord(entry.message)
      if (!message || str(message.role) !== 'assistant') continue
      const counters = readUsage(message.usage)
      if (!counters) continue
      const model = str(message.model)
      const provider = str(message.provider)
      if (model) lastModel = model
      if (provider) lastProvider = provider
      const tsMs = entryTsMs(entry, message)
      if (tsMs <= 0) continue
      records.push({
        key,
        tsMs,
        providerId: lastProvider,
        modelId: lastModel || 'unknown',
        ...counters,
      })
      continue
    }

    // Usage outside the message list: cache warming, compaction summaries and
    // branch summaries. Pi's own session totals include them, so the dashboard
    // must too.
    if (type === 'usage' || type === 'compaction' || type === 'branch_summary') {
      const counters = readUsage(entry.usage)
      if (!counters) continue
      const model = str(entry.model) || lastModel
      const provider = str(entry.provider) || lastProvider
      const tsMs = entryTsMs(entry, null)
      if (tsMs <= 0) continue
      records.push({
        key,
        tsMs,
        providerId: provider,
        modelId: model || 'unknown',
        ...counters,
      })
    }
  }
  return { records, carry: { lastModel, lastProvider }, headerSeen, headLine }
}

/**
 * Parse one whole Pi session transcript into usage records.
 *
 * Returns null when the file is not a Pi session (no `session` header on the
 * first line). Exported for unit tests; the reader below is the only
 * production caller, through {@link scanTranscript}.
 */
export function parseSessionTranscript(text: string, source = ''): TranscriptRecord[] | null {
  return scanTranscript(text, source, { lastModel: '', lastProvider: '' }, true)?.records ?? null
}

/** Fold the flat records into `tokscale graph`-shaped contributions */
function buildPayload(records: UsageRecord[]): unknown {
  // Grouped by client, provider AND model: the two builds are two rows, two
  // vendors can serve the same model name, and the cost breakdown attributes by
  // provider.
  const days = new Map<string, Map<string, Slice>>()
  for (const record of records) {
    const day = localDay(record.tsMs)
    let slices = days.get(day)
    if (!slices) {
      slices = new Map()
      days.set(day, slices)
    }
    const { providerId, modelId } = splitVendorModel(record.modelId, record.providerId)
    const key = `${record.clientId}\u0000${providerId}\u0000${modelId}`
    const hit = slices.get(key) ?? {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      costUsd: 0,
      messages: 0,
    }
    hit.input += record.input
    hit.output += record.output
    hit.cacheRead += record.cacheRead
    hit.cacheWrite += record.cacheWrite
    hit.costUsd += record.costUsd
    hit.messages += 1
    slices.set(key, hit)
  }

  const contributions = [...days.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, slices]) => {
      const totals = { tokens: 0, cost: 0, messages: 0 }
      const tokenBreakdown = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
      const clients = [...slices.entries()].map(([key, slice]) => {
        const [client, providerId, modelId] = key.split('\u0000')
        const tokens = {
          input: slice.input,
          output: slice.output,
          cacheRead: slice.cacheRead,
          cacheWrite: slice.cacheWrite,
        }
        // Rounded to the micro-dollar the graph shape uses, then summed into
        // the day total: the day cost must be exactly the sum of its entries,
        // because the main process folds its repricing delta back into
        // `totals.cost` on that assumption.
        const cost = Math.round(slice.costUsd * 1e6) / 1e6
        totals.tokens += slice.input + slice.output + slice.cacheRead + slice.cacheWrite
        totals.messages += slice.messages
        totals.cost += cost
        tokenBreakdown.input += slice.input
        tokenBreakdown.output += slice.output
        tokenBreakdown.cacheRead += slice.cacheRead
        tokenBreakdown.cacheWrite += slice.cacheWrite
        return {
          client,
          modelId,
          providerId,
          tokens,
          cost,
          messages: slice.messages,
        }
      })
      // No clock. Pi's transcripts carry per-entry timestamps but no session
      // span, and deriving one from the gap between the first and the last
      // entry would be a fabricated duration; a day already reported by a
      // tokscale client would then sum past 24 h and be dropped as unusable
      // (see `measurableActiveMs` in src/lib/trend-analysis.ts). The cost is
      // the rate: on a day that also holds a timed client, this output joins
      // that client's seconds — documented on `measuredOutput` there.
      return { date, totals, tokenBreakdown, clients, intensity: 0, activeTimeMs: 0 }
    })

  // `totals` is summed from the very entries above so the renderer's
  // "unclassified" derivation (totals − Σclients) stays exactly zero.
  return { meta: null, contributions }
}

/** Collect every `.jsonl` under the agent home (bounded depth, best-effort) */
async function collectSessionFiles(root: string, depth = 0, out: string[] = []): Promise<string[]> {
  if (depth > MAX_WALK_DEPTH) return out
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      // Package caches inside the agent home hold thousands of files and never
      // hold sessions; skipping them keeps the walk shallow and fast.
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      await collectSessionFiles(join(root, entry.name), depth + 1, out)
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      out.push(join(root, entry.name))
    }
  }
  return out
}

/**
 * Transcript bytes in `[from, to)`, or null when the range cannot be read.
 * `into` is a scratch buffer the whole-file walk reuses across chunks: a fresh
 * multi-MB allocation per chunk becomes native garbage that V8 hands back only
 * two GC cycles later, and a fast first read of ~400 MB piled up hundreds of MB
 * of it (measured). It is used only when it is large enough for the range.
 */
async function readSessionText(path: string, from: number, to: number, into?: Buffer): Promise<string | null> {
  let handle: Awaited<ReturnType<typeof open>> | null = null
  try {
    handle = await open(path, 'r')
    const length = Math.max(0, to - from)
    const buffer = into && into.length >= length ? into : Buffer.alloc(length)
    let read = 0
    while (read < length) {
      // A short read is normal on a file another process is appending to; keep
      // going until the range is covered or the file ends early.
      const { bytesRead } = await handle.read(buffer, read, length - read, from + read)
      if (bytesRead === 0) break
      read += bytesRead
    }
    return buffer.toString('utf8', 0, read)
  } catch {
    return null
  } finally {
    await handle?.close().catch(() => {})
  }
}

/**
 * Bytes of `text` up to and including its last newline: the part made of whole
 * lines. A trailing line without a newline is the agent mid-write and is left
 * for the next scan to read once it is complete.
 */
function consumedBytes(text: string): number {
  const lastNewline = text.lastIndexOf('\n')
  if (lastNewline < 0) return 0
  return Buffer.byteLength(text, 'utf8') - Buffer.byteLength(text.slice(lastNewline + 1), 'utf8')
}

/** What one transcript file contributed at the last scan, and where its reading stopped */
interface TranscriptFileState {
  /** `other`: gated out by the session header; remembered so it is not re-read */
  kind: 'session' | 'other'
  size: number
  mtimeMs: number
  /** Byte offset just past the last whole line read; an append is read from here */
  offset: number
  /** The session header line as last read: an append keeps it, a rewrite replaces it */
  headLine: string
  records: TranscriptRecord[]
  carry: TranscriptCarry
}

/** Per-path state for the lifetime of the main process (see the module doc) */
const transcriptFiles = new Map<string, TranscriptFileState>()

/** How far into a file to look for its header line when checking an append */
const HEAD_PROBE_BYTES = 4096

/** Forget every cached transcript. Tests call this between cases. */
export function resetCindyUsageCache(): void {
  transcriptFiles.clear()
}

/**
 * Bring one transcript file's cached state up to date with the disk and
 * return it, or null when the file contributes nothing (empty, too large,
 * unreadable, or not a Pi session).
 *
 * Three outcomes: unchanged since last time (nothing is read), appended to
 * (only the bytes past the cursor are read, and the attribution model carries
 * over), or anything else — first sight, truncated, mtime gone backwards,
 * a header line that differs from the cached one (the file was rewritten, and
 * a longer rewrite would otherwise look like an append), tail that cannot be
 * read as a continuation — which reads the whole file.
 */
async function readTranscriptFile(path: string): Promise<TranscriptFileState | null> {
  let info: Awaited<ReturnType<typeof stat>>
  try {
    info = await stat(path)
  } catch {
    return null
  }
  if (!info.isFile() || info.size === 0) return null
  const cached = transcriptFiles.get(path)
  // Past the size cap the file can no longer be read in full, but what was
  // read before it grew past it is still true; keep it rather than blank the row.
  if (info.size > MAX_FILE_BYTES) return cached ?? null
  if (cached && info.size === cached.size && info.mtimeMs === cached.mtimeMs) return cached

  if (cached && cached.kind === 'session' && info.size > cached.size && info.mtimeMs >= cached.mtimeMs) {
    // The header line is the file's identity for this purpose: Pi appends
    // below it and never touches it, while any rewrite starts with a new one.
    // Probing it costs one small read and catches a rewrite that happens to
    // be longer than the old file, which size alone would call an append.
    const head = await readSessionText(path, 0, Math.min(info.size, HEAD_PROBE_BYTES))
    // The byte before the cursor is the newline that ended the last consumed
    // line. A rewrite that kept the header and happens not to land on a line
    // boundary here is caught by this; one that does land on a boundary is
    // indistinguishable from an append and is a documented blind spot.
    const boundary = cached.offset > 0 ? await readSessionText(path, cached.offset - 1, cached.offset) : '\n'
    if (head != null && headLineOf(head) === cached.headLine && boundary === '\n') {
      const chunk = await readSessionText(path, cached.offset, info.size)
      if (chunk != null) {
        const scan = scanTranscript(chunk, path, cached.carry, false, cached.offset)
        // A session header where an append was expected: rewritten as well
        // (the probe above only sees the first 4 KB, this sees the chunk).
        if (scan && !scan.headerSeen) {
          const next: TranscriptFileState = {
            kind: 'session',
            size: info.size,
            mtimeMs: info.mtimeMs,
            offset: cached.offset + consumedBytes(chunk),
            headLine: cached.headLine,
            records: scan.records.length > 0 ? [...cached.records, ...scan.records] : cached.records,
            carry: scan.carry,
          }
          transcriptFiles.set(path, next)
          return next
        }
      }
    }
  }

  // First read (or a rewrite): walk the file in chunks through the same
  // scanning path an append uses, so a 50 MB transcript never has to exist as
  // one string (whole-file reads pushed the main process to a gigabyte of
  // working set that V8 then kept).
  const walked = await walkWholeFile(path, info.size, info.mtimeMs)
  if (walked == null) return cached ?? null
  transcriptFiles.set(path, walked)
  return walked
}

/** How much of a transcript to read at a time on a whole-file read */
const WALK_CHUNK_BYTES = 4 * 1024 * 1024

/**
 * Read a whole transcript in chunks, scanning each with the state the previous
 * chunk left behind. Returns the file's state, or null when it cannot be read.
 * A line longer than one chunk is handled by doubling the chunk until the line
 * ends (a prompt of a few MB is possible; Pi caps a line well below the file cap).
 */
async function walkWholeFile(
  path: string,
  size: number,
  mtimeMs: number,
): Promise<TranscriptFileState | null> {
  const carry: TranscriptCarry = { lastModel: '', lastProvider: '' }
  const records: TranscriptRecord[] = []
  let offset = 0
  let headLine = ''
  let chunkBytes = WALK_CHUNK_BYTES
  // One scratch buffer for the whole walk; only a line longer than the chunk
  // (which doubles the chunk) outgrows it and gets a bigger one.
  let buffer = Buffer.allocUnsafe(chunkBytes)
  while (offset < size) {
    const end = Math.min(size, offset + chunkBytes)
    const chunk = await readSessionText(path, offset, end, buffer)
    if (chunk == null) return null
    const scan = scanTranscript(chunk, path, carry, offset === 0, offset)
    if (!scan) {
      return { kind: 'other', size, mtimeMs, offset: size, headLine: headLineOf(chunk), records: [], carry }
    }
    const consumed = consumedBytes(chunk)
    if (consumed === 0) {
      if (end >= size) break // torn trailing line: the next scan reads it once complete
      // No whole line in this chunk: a line longer than the chunk. Read more
      // of it before trying again rather than spinning on the same bytes.
      chunkBytes *= 2
      buffer = Buffer.allocUnsafe(chunkBytes)
      continue
    }
    if (offset === 0) headLine = scan.headLine
    for (const record of scan.records) records.push(record)
    carry.lastModel = scan.carry.lastModel
    carry.lastProvider = scan.carry.lastProvider
    offset += consumed
  }
  return { kind: 'session', size, mtimeMs, offset, headLine, records, carry }
}

/**
 * Read Cindy's Pi sessions into a `tokscale graph`-shaped payload.
 *
 * `appDataRoot` is the platform application-data root —
 * `app.getPath('appData')` in production, a temporary directory in tests. The
 * installed builds below it are resolved by `cindyBuilds`, so a machine running
 * both the domestic and the international build is read in full, each build into
 * its own client row.
 *
 * The payload is always the full history (that is what the graph merge and the
 * history store expect); only the reading is incremental — see the module doc.
 * A file that disappeared since the last scan is dropped from the cache, so
 * its records leave the payload exactly as a full read would have left them.
 *
 * Best-effort by contract — a missing agent home, an unreadable file or a
 * transcript being appended mid-read must never affect the scan. Returns null
 * when Cindy has recorded no usage (or was never run on this machine).
 */
export async function readCindyUsage(appDataRoot: string): Promise<unknown | null> {
  try {
    const records: UsageRecord[] = []
    // Shared across builds: a session migrated from the domestic build to the
    // international one replays the same entries and must be counted once. The
    // domestic home is walked first (see `cindyBuilds`), so migrated history
    // stays on the row of the build that actually produced it.
    const seen = new Set<string>()
    const visited = new Set<string>()
    for (const build of await cindyBuilds(appDataRoot)) {
      for (const file of await collectSessionFiles(build.agentHome)) {
        visited.add(file)
        const state = await readTranscriptFile(file)
        if (!state || state.kind !== 'session') continue
        for (const record of state.records) {
          // Same generation replayed by a fork/clone of the session: keep the
          // first, drop the copy.
          if (seen.has(record.key)) continue
          seen.add(record.key)
          records.push({ ...record, clientId: build.client })
        }
      }
    }
    for (const path of transcriptFiles.keys()) {
      if (!visited.has(path)) transcriptFiles.delete(path)
    }
    return records.length > 0 ? buildPayload(records) : null
  } catch {
    return null
  }
}
