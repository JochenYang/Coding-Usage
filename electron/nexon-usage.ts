import { open, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * Nexon local usage reader.
 *
 * Nexon is a personal agent harness (kernel `nexon`, desktop shell `Nexon`)
 * with no tokscale reader; this module reads its stores directly and emits the
 * same `tokscale graph` shape the other main-process readers emit, which the
 * main process merges into the scan. One client id, one row: `nexon`.
 *
 * Where the usage lives — every state folder Nexon has run on this machine
 * (`NEXON_HOME`, default `~/.nexon`; a named `NEXON_PROFILE` is a whole home of
 * its own under `profiles/<key>`, so each profile is read too):
 *
 *   - `<home>/sessions/<id>/log/journal.jsonl` — live conversations, one JSON
 *     object per line. `type: "model_call"` carries `usage.{promptTokens,
 *     completionTokens,cachedPromptTokens}`, `at` in epoch **seconds**, and —
 *     since Nexon v1.0.x — `model` / `providerId` and the answer's own timing
 *     (`answerStartMs` / `answerEndMs`, counted from the call's start).
 *   - `<home>/trash/<id>-<hex>-<hex>/` — conversations the app deleted, until
 *     the trash is emptied (`trash_auto_clean`). Same journal, same layout; read
 *     while it exists, because the scan is a pure function of what is on disk
 *     and the history store can only keep what a scan once saw.
 *   - `<home>/sessions/<id>/subagents/<run>/log/result.md` — delegated runs.
 *     A run bills its own whole prompts, and the parent journal does not carry
 *     them; its report states them (`- model: …`, `- turns: N   tokens: in/out`)
 *     and the run's start. Read while it exists, same reason as the trash.
 *   - `<home>/usage-cache.json` — Nexon's own usage page cache, per conversation
 *     and day, keyed by model with the channel that served it. Read for the
 *     legacy attribution only (below).
 *
 * What a call counts. Nexon sends the whole prompt on every call and records the
 * provider's counters as they came: `promptTokens` already contains the cache
 * reads (`cachedPromptTokens`, reported here as cacheRead, never added on top),
 * and `completionTokens` already contains the reasoning tokens (the event's
 * `reasoningTokens` is a breakdown of it, not an addition).
 *
 * A call re-sent after a reconnect is a real, uncached request: reopening a
 * conversation long after its previous turn sends the stored history again and
 * the provider bills that prompt (measured here: 121k tokens, 0 cached, 6.5 s,
 * while the turn before it read 119.8k of 120.6k from cache). The dashboard
 * counts it, as the bill does; only the answer and the cache do not repeat.
 *
 * What the journal holds, and what it does not:
 *
 *   - `model` / `providerId` were added to the event by Nexon v1.0.x. Calls
 *     written before that carry neither. Their conversation's `info.json`
 *     remembers the model only as of the last turn, which is **not** the model
 *     that wrote them when the session moved later, and their channel is on no
 *     record at all — only Nexon's own usage cache still knew it, and only for
 *     the days it scanned. A legacy call is therefore attributed by its day's
 *     cache row when one is left, else by the conversation's record, else to
 *     `default` (Nexon's own word for "the model this run started with").
 *     Whatever the record could not name carries `?` after its model id and
 *     never enters the provider distribution: those tokens are listed under no
 *     channel rather than under one no record names.
 *   - Active time is the end of a call's answer minus its start, summed per day:
 *     calls do not overlap (one loop, one call at a time) and the wait before
 *     the first token is not writing. Calls written before the timing existed
 *     contribute none — a day of nothing but legacy calls has no active time,
 *     like every other main-process reader.
 *   - The model filter reads model ids; a call whose model no record names
 *     carries `?` after its id (`default ?`), which keeps it out of the filter
 *     while its tokens and calls still count.
 *
 * Privacy: counters, model ids, provider ids and timestamps only — never
 * message content.
 */

/** Client id this module feeds; must exist in AGENT_CLIENTS (src/lib/agent-usage.ts) */
const CLIENT_ID = 'nexon'

/** Home folder: `NEXON_HOME`, or `~/.nexon` when unset/empty (Nexon's own rule) */
function nexonBase(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  return env.NEXON_HOME || join(home, '.nexon')
}

/** Skip an absurdly large journal rather than reading it whole */
const MAX_FILE_BYTES = 256 * 1024 * 1024

/** Read size for a whole-file walk; a journal is one object per line */
const WALK_CHUNK_BYTES = 4 * 1024 * 1024

/**
 * `trash/<id>-<hex>-<hex><hex>`: what a deleted conversation's folder is named
 * (the session's own `<id>-<hex>` plus two more hex tags, e.g.
 * `mxtwbfgv-dd2a7c-my33jr51`). The sub-folder a trash folder may keep, named
 * after the session, has only one hex tag and must not count again.
 */
const TRASH_ID = /^[a-z0-9]+-[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$/i

/** Nexon's word for "the model the run started with" when the journal names none */
const DEFAULT_MODEL = 'default'

/** Marks a model id no record attributes; see the module comment */
const UNATTRIBUTED_MARK = '?'

/**
 * Model-id prefixes that name a routing directive instead of a vendor. Nexon's
 * gateway profile records models as `auto/<model>` ("let the gateway pick");
 * those calls belong to the channel the event names, not to a vendor `auto`.
 */
const ROUTING_PREFIXES = new Set(['auto'])

interface JournalCall {
  atMs: number
  /** Answer window from the call's start, in ms */
  answerWindow: [number, number] | null
  model: string | null
  providerId: string | null
  input: number
  output: number
  cacheRead: number
}

interface Conversation {
  id: string
  dir: string
  /** Found under `trash/`: only its folder still says it existed */
  deleted: boolean
}

/** One cache row: how many calls of a conversation's day went to one channel and model */
interface CacheRow {
  calls: number
  providerId: string
  modelId: string
}

interface Slice {
  input: number
  output: number
  cacheRead: number
  messages: number
  /** Summed answer-window lengths, in ms */
  activeMs: number
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Local calendar day, matching the renderer's `todayKey()` bucketing */
function localDay(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => `${n}`.padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Epoch of an `at` field: written in seconds; taken as ms if it ever grows */
function atMs(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0
  if (n <= 0) return 0
  return n > 1e11 ? n : n * 1000
}

/**
 * Model id and channel of one recorded model string. A vendor prefix
 * (`anthropic/claude-…`) names the channel; a routing prefix (`auto/`) does
 * not. Either way the prefix stays out of the model id, so one model requested
 * through two channels lands on one model row and one price.
 */
function splitModel(raw: string): { modelId: string; prefix: string | null } {
  const slash = raw.indexOf('/')
  if (slash <= 0 || slash === raw.length - 1) return { modelId: raw, prefix: null }
  const prefix = raw.slice(0, slash).trim()
  return { modelId: raw.slice(slash + 1).trim(), prefix: prefix && !ROUTING_PREFIXES.has(prefix) ? prefix : null }
}

/** One usable `model_call` line; null for every other event */
function readCall(ev: Record<string, unknown>): JournalCall | null {
  if (ev.type !== 'model_call') return null
  const at = atMs(ev.at)
  if (!at) return null
  const usage = asRecord(ev.usage)
  // The counters are taken as Nexon recorded them, and folded the way tokscale
  // folds its own clients: the prompt is the whole request, cache reads a
  // subset reported beside it, and decomposition only goes one way — `input`
  // holds what was not read from cache, `tokens` sums the four parts once.
  // (Nexon's `cachedPromptTokens` is always a `<` prefix of `promptTokens`: the
  // index into a cache usually stops one block short of the end. Using it as the
  // input, as this reader first did, dropped those tail blocks from every
  // figure — 3% of the prompt across one real Nexon home.)
  const whole = num(usage?.promptTokens)
  const cacheRead = Math.min(num(usage?.cachedPromptTokens), whole)
  const input = whole - cacheRead
  // `completionTokens` already contains the reasoning for every protocol Nexon
  // speaks (Anthropic folds it in; the OpenAI-family parsers add the reported
  // `reasoning_tokens` there). Adding `reasoningTokens` again double-counted it —
  // measured on a full Nexon home: output read 1.8× the journals' own sum.
  const output = num(usage?.completionTokens)
  const start = num(ev.answerStartMs)
  const end = num(ev.answerEndMs)
  return {
    atMs: at,
    answerWindow: start > 0 && end >= start ? [start, end] : null,
    model: str(ev.model) || null,
    providerId: str(ev.providerId) || null,
    input,
    output,
    cacheRead,
  }
}

async function readRange(file: string, from: number, to: number): Promise<string | null> {
  let handle: Awaited<ReturnType<typeof open>> | null = null
  try {
    handle = await open(file, 'r')
    const length = Math.max(0, to - from)
    const buffer = Buffer.allocUnsafe(length)
    let read = 0
    while (read < length) {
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

async function readText(file: string): Promise<string | null> {
  let handle: Awaited<ReturnType<typeof open>> | null = null
  try {
    handle = await open(file, 'r')
    return await handle.readFile({ encoding: 'utf8' })
  } catch {
    return null
  } finally {
    await handle?.close().catch(() => {})
  }
}

/** Every `model_call` of one journal, in file order */
async function readJournal(file: string): Promise<JournalCall[] | null> {
  let info: Awaited<ReturnType<typeof stat>>
  try {
    info = await stat(file)
  } catch {
    return null
  }
  if (!info.isFile() || info.size === 0 || info.size > MAX_FILE_BYTES) return null
  const calls: JournalCall[] = []
  let offset = 0
  let carry = ''
  let chunkBytes = WALK_CHUNK_BYTES
  for (;;) {
    // Re-read the size every round: a turn writing while this scan reads grew
    // the file, and a size taken once stopped at the first chunk (measured: a
    // live session's last ~300 calls were outside the walk).
    const current = await stat(file).catch(() => null)
    if (!current) break
    const end = Math.min(current.size, offset + chunkBytes)
    if (offset >= end) break
    const chunk = await readRange(file, offset, end)
    if (chunk == null) break
    offset = end
    carry += chunk
    // Only whole lines are parsed: the last one may be a turn mid-write, and
    // parsing it now would count it twice once completed.
    const lastNewline = carry.lastIndexOf('\n')
    if (lastNewline < 0) {
      // No whole line yet: a line longer than one chunk (a giant tool output)
      // grows the chunk; otherwise the walk simply ended mid-line.
      chunkBytes *= 2
      continue
    }
    const whole = carry.slice(0, lastNewline)
    // UTF-8 aware: a byte-based slice would drop a trailing newline once a
    // line carried non-ASCII text, and the whole next line would then parse as
    // garbage. Nexon writes most lines in Chinese, so this is the common case.
    carry = Buffer.from(carry, 'utf8').subarray(Buffer.byteLength(whole, 'utf8') + 1).toString('utf8')
    for (const line of whole.split('\n')) {
      if (!line.trim()) continue
      let ev: Record<string, unknown> | null
      try {
        ev = asRecord(JSON.parse(line))
      } catch {
        continue // a torn line from a killed writer; the counters after it still hold
      }
      const call = ev ? readCall(ev) : null
      if (call) calls.push(call)
    }
  }
  return calls
}

/** The conversation's record: the model and provider its last turn used */
async function readConversationRecord(dir: string): Promise<{ model: string; providerId: string }> {
  const text = await readText(join(dir, 'info.json'))
  if (!text) return { model: '', providerId: '' }
  try {
    const info = asRecord(JSON.parse(text))
    return { model: str(info?.model), providerId: str(info?.provider_id) }
  } catch {
    return { model: '', providerId: '' }
  }
}

/** `conversation id` → `day` → that day's cache rows */
async function readUsageCache(home: string): Promise<Map<string, Map<string, CacheRow[]>>> {
  const out = new Map<string, Map<string, CacheRow[]>>()
  const text = await readText(join(home, 'usage-cache.json'))
  if (!text) return out
  try {
    const sessions = asRecord(asRecord(JSON.parse(text))?.sessions)
    if (!sessions) return out
    for (const [id, raw] of Object.entries(sessions)) {
      const rec = asRecord(raw)
      const dayModels = asRecord(rec?.dayModels)
      if (!dayModels) continue
      // A row that records no channel keeps the conversation's own, which the
      // cache itself fell back to (`fallbackProviderId`) — that is the channel a
      // legacy call of that day most likely went to.
      const sessionProvider = str(rec?.fallbackProviderId)
      const days = new Map<string, CacheRow[]>()
      for (const [day, perModel] of Object.entries(dayModels)) {
        const rows: CacheRow[] = []
        for (const [rawModel, rawAgg] of Object.entries(asRecord(perModel) ?? {})) {
          const agg = asRecord(rawAgg)
          const calls = num(agg?.calls)
          if (!agg || calls <= 0) continue
          const split = splitModel(rawModel)
          rows.push({
            calls,
            providerId: str(agg.providerId) || sessionProvider || split.prefix || '',
            modelId: split.modelId,
          })
        }
        days.set(day, rows)
      }
      out.set(id, days)
    }
  } catch {
    // A torn cache only costs the legacy attribution, which falls back to the record
  }
  return out
}

/** Whether `<dir>` is a directory (a missing one is not an error here) */
async function isDir(dir: string): Promise<boolean> {
  try {
    return (await stat(dir)).isDirectory()
  } catch {
    return false
  }
}

/** Every state folder Nexon has run on this machine: the base home, then each named profile */
export async function nexonHomes(home: string = homedir(), env: NodeJS.ProcessEnv = process.env): Promise<string[]> {
  const base = nexonBase(env, home)
  if (!(await isDir(base))) return []
  const homes = [base]
  try {
    for (const entry of await readdir(join(base, 'profiles'), { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith('.')) homes.push(join(base, 'profiles', entry.name))
    }
  } catch {
    // No profiles folder: the default home alone
  }
  return homes
}

/** Conversations of one home: the trash first, then the live ones (a live copy of an id wins) */
async function conversationsOf(home: string): Promise<Conversation[]> {
  const out: Conversation[] = []
  for (const [folder, deleted] of [
    [join(home, 'trash'), true],
    [join(home, 'sessions'), false],
  ] as const) {
    try {
      for (const entry of await readdir(folder, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        if (deleted && !TRASH_ID.test(entry.name)) continue
        out.push({ id: entry.name, dir: join(folder, entry.name), deleted })
      }
    } catch {
      // A home without that folder has nothing there
    }
  }
  return out
}

/** `day` → `slice key` (`provider\0model\0?`) → counters, for one home */
type HomeDays = Map<string, Map<string, Slice>>

/**
 * Attribute every call of one home into its day slices.
 *
 * A conversation is read once: `sessions/<id>` wins over `trash/<id>` (the same
 * conversation, deleted). Each call takes its own event's model and channel; a
 * legacy call takes its day's cache row (each row consumed once per call it
 * records), and when none is left the conversation's record.
 */
async function collectHome(home: string): Promise<HomeDays> {
  const days: HomeDays = new Map()
  const cache = await readUsageCache(home)
  const seen = new Set<string>()
  for (const conversation of await conversationsOf(home)) {
    if (seen.has(conversation.id)) continue
    seen.add(conversation.id)
    const calls = (await readJournal(join(conversation.dir, 'log', 'journal.jsonl'))) ?? []
    const record = calls.some((call) => !call.model) ? await readConversationRecord(conversation.dir) : null
    // The cache rows are consumed as their calls are met: a day the session moved
    // models on has one row per model, and each row says how many calls it claims.
    const remaining = new Map<string, CacheRow[]>()
    for (const [day, rows] of cache.get(conversation.id) ?? []) {
      remaining.set(day, rows.map((row) => ({ ...row })))
    }
    for (const call of calls) {
      const day = localDay(call.atMs)
      let providerId: string
      let modelId: string
      let named = true
      if (call.model) {
        const split = splitModel(call.model)
        modelId = split.modelId
        providerId = call.providerId || split.prefix || ''
        named = providerId !== ''
      } else {
        const row = remaining.get(day)?.find((candidate) => candidate.calls > 0)
        if (row) {
          row.calls -= 1
          providerId = row.providerId
          modelId = row.modelId
          named = providerId !== ''
        } else {
          const fallback = splitModel(record?.model || DEFAULT_MODEL)
          modelId = fallback.modelId
          providerId = record?.providerId || fallback.prefix || ''
          named = Boolean(record?.model) && providerId !== ''
        }
      }
      addSlice(days, day, providerId, modelId, named, {
        input: call.input,
        output: call.output,
        cacheRead: call.cacheRead,
        messages: 1,
        activeMs: call.answerWindow ? call.answerWindow[1] - call.answerWindow[0] : 0,
      })
    }
    // Sub-agent runs: a delegated run bills its own whole prompts, and the parent
    // journal does not carry them. `log/result.md` is the run's own account
    // ("- model: … / - turns: N   tokens: in/out"); it is read while it exists.
    for (const run of await readSubagentRuns(conversation.dir)) {
      const split = splitModel(run.model || DEFAULT_MODEL)
      const providerId = run.providerId || split.prefix || ''
      // The run's own report names its model; only its channel can be missing,
      // and then the tokens are listed under no channel.
      addSlice(days, run.day, providerId, split.modelId, providerId !== '', {
        input: run.input,
        output: run.output,
        cacheRead: 0,
        messages: run.turns,
        activeMs: 0,
      })
    }
  }
  return days
}

/** One sub-agent run's totals, as its own report states them */
interface SubagentRun {
  /** Calendar day of the run's start: the report's only clock, and a run is short */
  day: string
  model: string
  providerId: string
  turns: number
  input: number
  output: number
}

/**
 * The sub-agent runs of one conversation, from `<conv>/subagents/<run>/log/result.md`.
 * A run without a readable report does not count: its counters are nowhere else.
 */
async function readSubagentRuns(conversationDir: string): Promise<SubagentRun[]> {
  let runs: string[]
  try {
    runs = await readdir(join(conversationDir, 'subagents'))
  } catch {
    return []
  }
  const out: SubagentRun[] = []
  for (const run of runs) {
    const text = await readText(join(conversationDir, 'subagents', run, 'log', 'result.md'))
    if (!text) continue
    const read = (pattern: RegExp): string => (text.match(pattern)?.[1] ?? '').trim()
    const started = read(/^- started: (.+)$/m)
    const startMs = started ? Date.parse(started) : Number.NaN
    const counters = /^- turns: (\d+)\s+tokens: (\d+)\/(\d+)$/m.exec(text)
    const model = read(/^- model: (.+)$/m)
    if (!counters || !Number.isFinite(startMs)) continue
    const input = num(Number(counters[2]))
    const output = num(Number(counters[3]))
    if (input + output === 0) continue
    const noon = new Date(startMs)
    noon.setHours(12, 0, 0, 0)
    out.push({
      day: localDay(noon.getTime()),
      model,
      // The report does not always name the provider (legacy runs); the
      // conversation's record does
      providerId: read(/^- provider: (.+)$/m) || (await readConversationRecord(conversationDir)).providerId,
      turns: num(Number(counters[1])),
      input,
      output,
    })
  }
  return out
}

/** Fold one batch of counters into the day slices of `days` */
function addSlice(
  days: HomeDays,
  day: string,
  providerId: string,
  modelId: string,
  named: boolean,
  counts: { input: number; output: number; cacheRead: number; messages: number; activeMs: number },
): void {
  // Separating key (provider \0 model \0 attribution). A call the cache
  // attributed and the same call the record had to guess stay two rows:
  // merging them would let one unattributed call relabel the cached ones.
  const key = `${providerId}\u0000${modelId}\u0000${named ? '' : '?'}`
  let daySlices = days.get(day)
  if (!daySlices) {
    daySlices = new Map()
    days.set(day, daySlices)
  }
  const slice = daySlices.get(key) ?? {
    input: 0,
    output: 0,
    cacheRead: 0,
    messages: 0,
    activeMs: 0,
  }
  slice.input += counts.input
  slice.output += counts.output
  slice.cacheRead += counts.cacheRead
  slice.messages += counts.messages
  slice.activeMs += counts.activeMs
  daySlices.set(key, slice)
}

/** Fold per-day counters into `tokscale graph`-shaped contributions */
function buildPayload(days: HomeDays): unknown {
  const contributions = [...days.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([date, slicesPerKey]) => {
      const totals = { tokens: 0, cost: 0, messages: 0 }
      const tokenBreakdown = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
      let activeTimeMs = 0
      const clients = [...slicesPerKey.entries()].map(([key, slice]) => {
        const [providerId, modelId, mark] = key.split('\u0000')
        const tokens = { input: slice.input, output: slice.output, cacheRead: slice.cacheRead, cacheWrite: 0 }
        // `input` excludes the cache reads and `cacheRead` reports them, so the
        // sum is the journal's own prompt + completion (tokscale's shape).
        totals.tokens += slice.input + slice.output + slice.cacheRead
        totals.messages += slice.messages
        tokenBreakdown.input += slice.input
        tokenBreakdown.output += slice.output
        tokenBreakdown.cacheRead += slice.cacheRead
        activeTimeMs += slice.activeMs
        return {
          client: CLIENT_ID,
          modelId: mark ? `${modelId} ${UNATTRIBUTED_MARK}` : modelId,
          ...(providerId ? { providerId } : {}),
          // Nexon keeps no price per call; the main process prices these entries
          // from the shared table. A call no record attributes is never priced:
          // the price of a guess would read as a bill.
          cost: 0,
          messages: slice.messages,
          tokens,
        }
      })
      return { date, totals, tokenBreakdown, clients, intensity: 0, activeTimeMs }
    })
  // `totals` is summed from the entries above, so the renderer's "unclassified"
  // derivation (totals − Σclients) stays exactly zero.
  return { meta: null, contributions }
}

/**
 * Read Nexon's usage into a `tokscale graph`-shaped payload.
 *
 * `home` is the OS home directory in production (tests pass a temporary one);
 * `NEXON_HOME` in the environment wins over it, as it does for Nexon itself.
 * Best-effort by contract: a missing home, an unreadable journal or a torn
 * cache must never affect the scan. Returns null when no conversation of any
 * home holds a call.
 */
export async function readNexonUsage(
  home: string = homedir(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<unknown | null> {
  try {
    const homes = await nexonHomes(home, env)
    if (homes.length === 0) return null
    const merged: HomeDays = new Map()
    for (const stateHome of homes) {
      for (const [date, slicesPerKey] of await collectHome(stateHome)) {
        let target = merged.get(date)
        if (!target) {
          target = new Map()
          merged.set(date, target)
        }
        for (const [key, slice] of slicesPerKey) {
          const hit = target.get(key)
          if (!hit) {
            target.set(key, { ...slice })
            continue
          }
          hit.input += slice.input
          hit.output += slice.output
          hit.cacheRead += slice.cacheRead
          hit.messages += slice.messages
          hit.activeMs += slice.activeMs
        }
      }
    }
    return merged.size === 0 ? null : buildPayload(merged)
  } catch {
    return null
  }
}
