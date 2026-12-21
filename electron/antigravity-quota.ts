import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, readFile } from 'node:fs/promises'
import { request as httpsRequest } from 'node:https'
import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import type { AntigravityFlavour } from '../src/lib/antigravity-quota'
import { ANTIGRAVITY_FLAVOURS, narrowAntigravityQuota } from '../src/lib/antigravity-quota'
import type { QuotaOutcome } from './subscription-quotas'

/**
 * Antigravity subscription quota probe (main process).
 *
 * Three clients use it — the IDE, the app (Antigravity 2.0) and the CLI —
 * because they draw on one allowance and answer to one service. An account
 * therefore shows the same figures on all three cards; what differs per client
 * is only where its login lives and whether it is still installed:
 *
 * - **IDE**: its own SQLite store (`state.vscdb`), decoded below.
 * - **App and CLI**: an entry each in the system keyring (`readKeyring`). The
 *   app has written under `antigravity-unified` since 2.42 and under the
 *   CLI's name before that. Each card starts with its own client's login and
 *   tries the next Antigravity login on the machine only when that one is
 *   missing or has no plan behind it (see `loginSources`) — the 2.42 app's
 *   keyring login is one Cloud Code gives no project to, so the app card ends
 *   on the store, the login the app's own panel draws on.
 *
 * Two routes reach the same numbers, tried in this order:
 *
 * 1. **Cloud Code (preferred, needs no IDE).** Antigravity keeps its OAuth
 *    credentials in its own SQLite store; the stored access token (refreshed
 *    through Google's token endpoint when stale) authenticates the Cloud Code
 *    API directly. Two parts of the protocol decide whether the answer is
 *    complete:
 *
 *    - The **User-Agent** names the Antigravity build,
 *      `antigravity/hub/<version> <os>/<arch>`, with the version read from the
 *      official updater manifest. cloudcode-pa answers `403 "You do not have a
 *      valid license of this product"` without it, and — less obviously — a
 *      1.x build string gets a *reduced* quota summary: only the third-party
 *      pool comes back and the Gemini pool is silently left out, which reads
 *      like an account without Gemini quota. Verified against the live service.
 *    - The **project** from `loadCodeAssist` (`cloudaicompanionProject`), which
 *      the IDE names on every quota request.
 *
 *    `retrieveUserQuotaSummary` is the panel's source: groups (Gemini / Claude
 *    and GPT) each with a weekly and a 5-hour bucket. Some accounts answer it
 *    with no group at all; `fetchAvailableModels` then carries the same
 *    allowance per model (`quotaInfo.remainingFraction`, where an omitted
 *    fraction means none is left), so the pools are rebuilt from the models
 *    that still report one.
 *
 * 2. **The IDE's own language server (legacy fallback, IDE must be running).**
 *    Older IDE builds run a Connect/JSON service behind a self-signed loopback
 *    port whose CSRF token sits in the process command line. Current builds
 *    ship no such process, so this route is kept for installs that still have
 *    one and costs one probe when they do not.
 *
 * Nothing is written on either route and no credential leaves the machine: only
 * the quota JSON comes back, and the refresh result is used in memory for this
 * probe alone (Antigravity owns that file and re-writes it itself).
 *
 * Method choice on the loopback route follows what the flavours actually
 * implement (verified against a running IDE): `RetrieveUserQuotaSummary` answers
 * with the two grouped pools the panel shows, `GetUserStatus` is the fallback
 * carrying session-level fractions, and `GetCommandModelConfigs` is unimplemented
 * on the IDE (HTTP 501) so it is not attempted.
 *
 * Every step is best-effort: no credential file, an expired refresh token or no
 * IDE running all degrade to `available: false` with a reason, never to an error
 * the card has to explain.
 */

/**
 * OAuth client used to refresh the stored token.
 *
 * Read from the Antigravity installed on this machine rather than shipped here.
 * The token in the store was minted by that client, and Google binds a refresh
 * token to the client that issued it (the Gemini CLI's client answers
 * `unauthorized_client` for it), so the pair has to come from Antigravity
 * itself. Shipping the values would also mean redistributing another
 * application's credentials — GitHub's push protection blocks exactly that.
 *
 * Discovery is what makes this work with the IDE closed: `~/.gemini/<flavour>/bin/agentapi.bat`
 * persists on disk and names the language server executable, and the app
 * resources above it carry the IDE's own bundle, whose `cloudCode/common/oauthClient.js`
 * module declares each client id directly followed by that id's secret. The
 * pairs are therefore read *positionally* — a build ships more than one client,
 * and the first id does not necessarily own the first secret. Current builds
 * ship no launcher at all (appx-style installs), so the same bundle is also
 * read straight from the standard install roots, `_` layout included. Nothing
 * is written and nothing leaves the machine; the values live in memory for
 * this probe.
 *
 * A wrong pair cannot corrupt anything: the refresh simply fails with
 * `invalid_client` and the probe moves to the next candidate, falling through to
 * the loopback route (or reporting `refresh-failed`) when none is accepted, so
 * the lookup is verified by its own success rather than by trusting the parse.
 */
const TOKEN_URL = 'https://oauth2.googleapis.com/token'

/** Product directory names: the install roots and the IDE's userData folder share them */
const IDE_PRODUCT = 'Antigravity IDE'
const APP_PRODUCT = 'Antigravity'

/** Flavours that keep a launcher naming a binary that carries the OAuth clients */
const LAUNCHER_DIRS: string[] = Object.values(ANTIGRAVITY_FLAVOURS).map((flavour) => flavour.dir)

const FLAVOURS = Object.keys(ANTIGRAVITY_FLAVOURS) as AntigravityFlavour[]

/** Bounded read: the bundle is ~15 MB and the language server ~135 MB */
const BUNDLE_SCAN_BYTES = 40 * 1024 * 1024
const BINARY_SCAN_BYTES = 140 * 1024 * 1024

/** How far a secret may sit from the id it belongs to (measured: ~80 chars) */
const MAX_PAIR_GAP = 400

interface OAuthClient {
  id: string
  secret: string
}

interface RefreshResult {
  token: string | null
  /** Every candidate failed with at least one `invalid_grant` and none was
   * left unanswered by the network: the refresh token itself is dead. */
  rejected: boolean
}

/**
 * The OAuth client each login last refreshed with, keyed by a digest of the
 * login's refresh token (never the token — same rule as `cachedProject`).
 *
 * One slot is not enough: a login can only be refreshed by the client that
 * issued it, and the app's keyring login and the store's login are issued to
 * different clients. With one slot the two cards knocked each other's client
 * out on every refresh and each re-read the binaries to find it again.
 */
const clientsByLogin = new Map<string, OAuthClient>()
/** Re-sign-ins add keys; past this the table starts over rather than grow */
const CLIENT_TABLE_MAX = 8

const ID_PATTERN = /[0-9]{6,}-[a-z0-9]{6,}\.apps\.googleusercontent\.com/g

/**
 * A Google OAuth client secret is `GOCSPX-` followed by exactly 28
 * base64url characters, and the pattern is pinned to that length.
 *
 * It reads two kinds of text. In a JS bundle a quote ends the literal, so an
 * open-ended pattern was harmless. A Go binary's string table is different:
 * strings of equal length sit next to each other with nothing between them, so
 * `GOCSPX-[A-Za-z0-9_-]{10,}` ran on into the neighbour and returned 40–47
 * character "secrets" — every candidate was wrong, and Google answered
 * `invalid_client` to all of them. That is the only path left once the IDE has
 * been replaced by the app (no JS bundle any more), which is how the IDE card
 * stopped refreshing on migrated machines.
 */
const SECRET_PATTERN = /GOCSPX-[A-Za-z0-9_-]{28}/g

/**
 * Client ids paired with the secret that follows each one in the same text.
 *
 * Minified declarations read `<id>="…",<secret>="GOCSPX-…"`, so the literal that
 * comes next after an id is that id's secret; a second id before any secret ends
 * the search for the first. Positional pairing is the whole point of the
 * function — mixing up the two clients makes Google answer `invalid_client`,
 * which the card would then report as an expired login.
 */
function declaredPairs(text: string): OAuthClient[] {
  const marks: Array<{ kind: 'id' | 'secret'; value: string; at: number }> = []
  for (const m of text.matchAll(ID_PATTERN)) marks.push({ kind: 'id', value: m[0], at: m.index ?? 0 })
  for (const m of text.matchAll(SECRET_PATTERN)) marks.push({ kind: 'secret', value: m[0], at: m.index ?? 0 })
  marks.sort((a, b) => a.at - b.at)

  const pairs: OAuthClient[] = []
  const paired = new Set<string>()
  for (let i = 0; i < marks.length; i++) {
    if (marks[i].kind !== 'id' || paired.has(marks[i].value)) continue
    for (let j = i + 1; j < marks.length; j++) {
      if (marks[j].kind === 'id') break
      if (marks[j].at - marks[i].at > MAX_PAIR_GAP) break
      paired.add(marks[i].value)
      pairs.push({ id: marks[i].value, secret: marks[j].value })
      break
    }
  }
  return pairs
}

/**
 * Read the launcher that names the language server executable.
 *
 * It persists on disk with the IDE closed, which is what lets the client be
 * found without the IDE running.
 */
async function readLauncher(flavour: string): Promise<{ exe: string | null; text: string } | null> {
  const launcher = join(homedir(), '.gemini', flavour, 'bin', 'agentapi.bat')
  try {
    const text = await readFile(launcher, 'utf8')
    return { exe: text.match(/"([^"]+\.exe)"/)?.[1] ?? null, text }
  } catch {
    return null // flavour not installed
  }
}

/** First `limit` bytes of a file, as latin1 (byte-preserving) text */
async function readTextBytes(path: string, limit: number): Promise<string | null> {
  try {
    const { open } = await import('node:fs/promises')
    const handle = await open(path, 'r')
    try {
      const size = (await handle.stat()).size
      const length = Math.min(size, limit)
      const buf = Buffer.alloc(length)
      await handle.read(buf, 0, length, 0)
      return buf.toString('latin1')
    } finally {
      await handle.close()
    }
  } catch {
    return null
  }
}

/**
 * The IDE's Electron bundle, found by walking up from the language server.
 *
 * The executable sits at `…/resources/app/extensions/<ext>/bin/`, so the app
 * resources are a few levels above it — but how many depends on the install, and
 * the walk is bounded rather than assumed.
 */
async function readIdeBundle(exe: string): Promise<string | null> {
  let dir = dirname(exe)
  for (let up = 0; up < 8; up++) {
    const found = await readTextBytes(join(dir, 'resources', 'app', 'out', 'main.js'), BUNDLE_SCAN_BYTES)
    if (found) return found
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return null
}

/**
 * Install roots for builds that ship no launcher.
 *
 * The appx-style layout keeps the Electron app under `_` inside the install
 * root; legacy layouts keep `resources` at the root itself. Per-user installs
 * default to `%LOCALAPPDATA%\Programs`, machine-wide ones to `%PROGRAMFILES%`;
 * both product directory names the credential store probe knows are tried.
 */
function installRoots(): string[] {
  const bases: string[] = []
  if (process.env.LOCALAPPDATA) bases.push(join(process.env.LOCALAPPDATA, 'Programs'))
  if (process.env.PROGRAMFILES) bases.push(process.env.PROGRAMFILES)
  const roots: string[] = []
  for (const base of bases) {
    for (const name of [IDE_PRODUCT, APP_PRODUCT]) roots.push(join(base, name))
  }
  return roots
}

/**
 * Where a flavour's binary sits on a default install.
 *
 * The launcher is only written the first time a client runs, so a client that
 * has not run yet — or whose data directory was cleaned up — names nothing.
 * These paths stand in for it when the OAuth clients have to be read from a
 * binary. The IDE is absent on purpose: it is a VS Code fork whose clients sit
 * in a JS bundle, and `installRoots()` already reads that.
 */
function knownBinaries(flavour: AntigravityFlavour): string[] {
  const local = process.env.LOCALAPPDATA
  // Without the variable a join would make a path relative to the working
  // directory, which on another platform could happen to exist.
  if (!local) return []
  switch (flavour) {
    case 'ide':
      return []
    case 'app':
      return [join(local, 'Programs', APP_PRODUCT, 'resources', 'bin', 'language_server.exe')]
    case 'cli':
      return [join(local, 'agy', 'bin', 'agy.exe')]
  }
}

/**
 * Every OAuth client worth trying, best candidate first.
 *
 * The IDE bundle is the authoritative source and is read first: it declares the
 * real pairs, and trying them costs two small file reads. Launcher-less
 * installs are reached through the install roots next. Only when none is
 * accepted does the search fall back to the language server's string table,
 * where ids and a stray secret are mixed into unrelated API strings — a 135 MB
 * read, so it is kept last and the pairs are tried as a cross-product because
 * nothing there states which secret belongs to which id.
 */
export async function* clientCandidates(): AsyncGenerator<OAuthClient> {
  const tried = new Set<string>()
  const fresh = (list: OAuthClient[]): OAuthClient[] =>
    list.filter((client) => {
      const key = `${client.id}\u0000${client.secret}`
      if (tried.has(key)) return false
      tried.add(key)
      return true
    })

  const exePaths: string[] = []
  for (const flavour of LAUNCHER_DIRS) {
    const launcher = await readLauncher(flavour)
    if (!launcher) continue
    if (launcher.exe) exePaths.push(launcher.exe)

    const sources = [launcher.text]
    if (launcher.exe) {
      const bundle = await readIdeBundle(launcher.exe)
      if (bundle) sources.push(bundle)
    }
    for (const text of sources) {
      for (const client of fresh(declaredPairs(text))) yield client
    }
  }

  // Launcher-less installs: read the bundle straight from the install roots,
  // appx `_` layout first (current builds), legacy layout second. Misses are
  // cheap failed opens; `fresh` dedupes against launcher-derived pairs.
  for (const root of installRoots()) {
    for (const layout of ['_', '']) {
      const bundle = await readTextBytes(join(root, layout, 'resources', 'app', 'out', 'main.js'), BUNDLE_SCAN_BYTES)
      if (bundle) for (const client of fresh(declaredPairs(bundle))) yield client
    }
  }

  const ids: string[] = []
  const secrets: string[] = []
  for (const flavour of FLAVOURS) {
    for (const exe of knownBinaries(flavour)) if (!exePaths.includes(exe)) exePaths.push(exe)
  }
  for (const exe of exePaths) {
    const binary = await readTextBytes(exe, BINARY_SCAN_BYTES)
    if (!binary) continue
    for (const match of binary.matchAll(ID_PATTERN)) if (!ids.includes(match[0])) ids.push(match[0])
    for (const match of binary.matchAll(SECRET_PATTERN)) if (!secrets.includes(match[0])) secrets.push(match[0])
  }
  for (const id of ids) {
    for (const secret of secrets) {
      for (const client of fresh([{ id, secret }])) yield client
    }
  }
}

/**
 * One refresh attempt.
 *
 * The response is read even on failure: Google distinguishes a wrong client
 * (`invalid_client`) from a dead token (`invalid_grant`), and the caller needs
 * the difference to decide whether to try another pair or give up.
 */
async function fetchToken(
  client: OAuthClient,
  refreshToken: string,
): Promise<{ ok: boolean; accessToken: string | null; status: number; error: string | null }> {
  try {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: client.id,
        client_secret: client.secret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    const text = await res.text()
    let error: string | null = null
    let token: string | null = null
    try {
      const json = JSON.parse(text) as { access_token?: unknown; error?: unknown }
      if (typeof json.access_token === 'string' && json.access_token) token = json.access_token
      if (typeof json.error === 'string') error = json.error
    } catch {
      error = 'unparseable'
    }
    return { ok: token !== null, accessToken: token, status: res.status, error }
  } catch (e) {
    return { ok: false, accessToken: null, status: 0, error: e instanceof Error ? e.name : 'network' }
  }
}

/**
 * Resolve the OAuth client for one refresh token and refresh with it.
 *
 * Verification happens against the token at hand, which is the only thing that
 * can tell the right pair from the wrong one — a parse that merely looks
 * plausible is not evidence. The pair that works is remembered, and re-resolved
 * from disk if a later refresh is rejected (the IDE may have been updated since).
 * `rejected` separates a dead login (every candidate failed and Google
 * answered `invalid_grant`, re-sign-in is the fix) from a probe that could not
 * refresh (no client found, wrong clients or network): the card must not advise
 * re-login for the latter.
 * Exported for regression tests.
 */
export async function refreshAccessToken(refreshToken: string): Promise<RefreshResult> {
  if (!refreshToken) return { token: null, rejected: false }
  const login = accountCacheKey(refreshToken)

  const cached = clientsByLogin.get(login)
  if (cached) {
    const res = await fetchToken(cached, refreshToken)
    if (res.ok) return { token: res.accessToken, rejected: false }
    clientsByLogin.delete(login) // stale guess: re-resolve below
  }

  let rejected = false
  let unanswered = false
  for await (const client of clientCandidates()) {
    const res = await fetchToken(client, refreshToken)
    if (res.ok) {
      if (clientsByLogin.size >= CLIENT_TABLE_MAX) clientsByLogin.clear()
      clientsByLogin.set(login, client)
      return { token: res.accessToken, rejected: false }
    }
    // invalid_grant is ambiguous: a dead token, or a token issued to another
    // candidate client (RFC 6749 §5.2). Keep trying; only a unanimous failure
    // with at least one invalid_grant counts as a rejected login.
    if (res.error === 'invalid_grant') rejected = true
    // A candidate that never answered (network) cannot vouch for the token's
    // death; stay conservative and report refresh-unavailable instead.
    if (res.status === 0) unanswered = true
  }
  return { token: null, rejected: rejected && !unanswered }
}

/** Cloud Code hosts, daily first: that is the channel the IDE itself uses */
const API_HOSTS = ['https://daily-cloudcode-pa.googleapis.com', 'https://cloudcode-pa.googleapis.com']
const QUOTA_PATH = '/v1internal:retrieveUserQuotaSummary'
const MODELS_PATH = '/v1internal:fetchAvailableModels'
const LOAD_ASSIST_PATH = '/v1internal:loadCodeAssist'

/**
 * Where the current Antigravity build's version is published.
 *
 * The User-Agent has to name a current build: a 1.x version gets a quota summary
 * with the Gemini pool omitted (verified against the live service), so the
 * version is read from the same manifest the updater uses instead of being
 * frozen into this file. The constant below is the offline fallback.
 */
const VERSION_URL =
  'https://antigravity-hub-auto-updater-974169037036.us-central1.run.app/manifest/latest-arm64-mac.yml'
const FALLBACK_VERSION = '2.28.2'
const VERSION_TTL_MS = 6 * 60 * 60_000

const UA_PLATFORM: Record<string, string> = { win32: 'win32', darwin: 'darwin', linux: 'linux' }
const UA_ARCH: Record<string, string> = { x64: 'x64', arm64: 'arm64' }

let cachedVersion: { value: string; at: number } | null = null

/** Current Antigravity version, cached; the updater manifest is the source */
async function antigravityVersion(): Promise<string> {
  if (cachedVersion && Date.now() - cachedVersion.at < VERSION_TTL_MS) return cachedVersion.value
  try {
    const res = await fetch(VERSION_URL, { signal: AbortSignal.timeout(5_000) })
    const text = await res.text()
    const match = text.match(/^version:\s*([0-9.]+)\s*$/m)
    if (match) {
      cachedVersion = { value: match[1], at: Date.now() }
      return match[1]
    }
  } catch {
    // offline or the updater is gone: fall back without caching, so the next
    // probe tries again rather than pinning a guess for six hours
  }
  return FALLBACK_VERSION
}

/**
 * Identifies the caller as an Antigravity build.
 *
 * Both parts matter: without the header cloudcode-pa answers `403 licence`,
 * and with a stale version it returns a quota summary that silently omits the
 * Gemini pool — the exact failure this probe used to show.
 */
export function antigravityUserAgent(version: string): string {
  const platform = UA_PLATFORM[process.platform] ?? process.platform
  const arch = UA_ARCH[process.arch] ?? process.arch
  return `antigravity/hub/${version} ${platform}/${arch}`
}

async function userAgent(): Promise<string> {
  return antigravityUserAgent(await antigravityVersion())
}

interface ProjectInfo {
  project: string
}

// Keyed by a digest of the refresh token: switching accounts in the IDE swaps
// the token, and a project cached for the previous account would 403 every
// quota request. The digest — never the raw token — is what sits in the
// long-lived cache variable, where a heap snapshot could otherwise expose it;
// same rule as cachedCursorPlanName in local-plan-quota.ts.
let cachedProject: { key: string; value: ProjectInfo; at: number } | null = null
const PROJECT_TTL_MS = 60 * 60_000

function accountCacheKey(refreshToken: string): string {
  return createHash('sha256').update(refreshToken).digest('hex').slice(0, 16)
}

/** `cloudaicompanionProject` arrives as an id or as `{ id, name }` */
function projectId(raw: unknown): string {
  if (typeof raw === 'string') return raw
  if (raw != null && typeof raw === 'object') {
    const id = (raw as { id?: unknown }).id
    if (typeof id === 'string') return id
  }
  return ''
}

/** Header the language server requires on every loopback request */
const CSRF_HEADER = 'X-Codeium-Csrf-Token'

/** Connect RPC methods to try on the loopback route, best source first */
const METHODS = ['RetrieveUserQuotaSummary', 'GetUserStatus'] as const

/** Bounds every attempt: these probes are garnish, not critical path */
const REQUEST_TIMEOUT_MS = 6_000

/** Ports beyond this are noise from other per-process sockets */
const MAX_PORT_SCAN = 40

interface Candidate {
  csrf: string
  ports: number[]
}

interface StoredCredentials {
  accessToken: string
  refreshToken: string
  /** Epoch ms, 0 when the store carried no expiry */
  expiresAt: number
}

// ===== route 1: Cloud Code =====

/**
 * Read the credentials Antigravity keeps in its own store.
 *
 * The value is base64 → protobuf → base64 again, ending in a protobuf whose
 * fields are the token trio (`#1` access, `#2` type, `#3` refresh, `#4` expiry
 * as `{seconds}`). Field numbers were recovered by walking the real payload; an
 * empty or unreadable store simply yields null so the caller falls through.
 */
async function readStoredCredentials(): Promise<StoredCredentials | null> {
  // Both product names have been the IDE's userData folder across versions.
  // The second one is the app's folder today, but the app keeps no such store
  // there (see readKeyring), so it simply misses.
  const candidates = [IDE_PRODUCT, APP_PRODUCT].map((name) =>
    join(process.env.APPDATA ?? '', name, 'User', 'globalStorage', 'state.vscdb'),
  )
  for (const dbPath of candidates) {
    try {
      const db = new DatabaseSync(dbPath, { readOnly: true })
      try {
        const row = db
          .prepare('SELECT value FROM ItemTable WHERE key = ?')
          .get('antigravityUnifiedStateSync.oauthToken') as { value?: unknown } | undefined
        const raw = row?.value
        if (raw == null) continue
        const text = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw)
        const parsed = decodeTokenBlob(text)
        if (parsed) return parsed
      } finally {
        db.close()
      }
    } catch {
      // store missing / locked by the IDE: try the next path
    }
  }
  return null
}

/**
 * Walk the nested protobuf/base64 envelope down to the token fields.
 *
 * The envelope's first level carries two field-1 branches — the auth-state blob
 * first, the token info second — so the walk is positional at each step rather
 * than by field number, mirroring the structure observed in the real payload:
 *
 *   state.vscdb value
 *     base64 → { #1 authState…, #1 oauthTokenInfo… }
 *                              └─ { #1 "oauthTokenInfoSentinelKey", #2 payload }
 *                                                                    └─ { #1 base64 }
 *                                                                          └─ { #1 access,
 *                                                                               #2 "Bearer",
 *                                                                               #3 refresh,
 *                                                                               #4 { #1 expiry } }
 */
function decodeTokenBlob(base64: string): StoredCredentials | null {
  const outer = readWireFields(Buffer.from(base64, 'base64'))
  const tokenInfo = outer[1]?.bytes ?? null // second branch, not the auth state
  if (!tokenInfo) return null
  const infoFields = readWireFields(tokenInfo)
  const payload = infoFields.find((f) => f.field === 2 && f.bytes)?.bytes ?? null
  if (!payload) return null
  const wrapped = readWireFields(payload).find((f) => f.bytes)?.bytes ?? null
  if (!wrapped) return null
  const tokens = readWireFields(Buffer.from(wrapped.toString('utf8'), 'base64'))
  const access = pickString(tokens, 1)
  const refresh = pickString(tokens, 3)
  if (!access) return null
  const expiryField = pickMessage(tokens, 4)
  let expiresAt = 0
  if (expiryField) {
    const secondsField = readWireFields(expiryField).find((f) => f.field === 1)
    if (secondsField) expiresAt = secondsField.value * 1000
  }
  return { accessToken: access, refreshToken: refresh, expiresAt }
}

interface WireField {
  field: number
  value: number
  bytes?: Buffer
}

function readWireFields(buf: Buffer): WireField[] {
  const out: WireField[] = []
  let i = 0
  while (i < buf.length) {
    let shift = 0
    let tag = 0
    while (i < buf.length) {
      const byte = buf[i++]
      tag |= (byte & 0x7f) << shift
      shift += 7
      if (!(byte & 0x80)) break
    }
    if (shift > 35 || tag === 0) break
    const wire = tag & 7
    if (wire === 0) {
      let value = 0
      shift = 0
      while (i < buf.length) {
        const byte = buf[i++]
        value |= (byte & 0x7f) << shift
        shift += 7
        if (!(byte & 0x80)) break
      }
      out.push({ field: tag >>> 3, value })
    } else if (wire === 2) {
      let len = 0
      shift = 0
      while (i < buf.length) {
        const byte = buf[i++]
        len |= (byte & 0x7f) << shift
        shift += 7
        if (!(byte & 0x80)) break
      }
      if (len < 0 || i + len > buf.length) break
      out.push({ field: tag >>> 3, value: len, bytes: buf.subarray(i, i + len) })
      i += len
    } else if (wire === 1) i += 8
    else if (wire === 5) i += 4
    else break
  }
  return out
}

const pickMessage = (fields: WireField[], n: number): Buffer | null =>
  fields.find((f) => f.field === n && f.bytes)?.bytes ?? null

const pickString = (fields: WireField[], n: number): string => {
  const bytes = pickMessage(fields, n)
  return bytes ? bytes.toString('utf8').trim() : ''
}

interface LoadAssistReply {
  cloudaicompanionProject?: unknown
}

/**
 * What `loadCodeAssist` said about the account's Code Assist project.
 *
 * `no-project` is the service answering, for this login, with no project to
 * run the allowance on. Such a login has none of the plan's quota behind it
 * and the quota summary answers it with a default per-model list instead (see
 * `fetchWithCredentials`). `unreachable` is no answer from either host, which
 * says nothing either way.
 */
type LoadAssist = { project: string } | { missing: 'unreachable' | 'no-project' }

/**
 * The Code Assist project the account runs on.
 *
 * The IDE asks this once at start-up and names the project on every later
 * request. `metadata.ideType` alone is accepted; `metadata.platform` is
 * validated against the service's own enum and a wrong spelling is a 400, so it
 * is left out.
 */
async function loadCodeAssist(accessToken: string, accountKey: string): Promise<LoadAssist> {
  const key = accountCacheKey(accountKey)
  if (cachedProject && cachedProject.key === key && Date.now() - cachedProject.at < PROJECT_TTL_MS) {
    return cachedProject.value
  }
  const ua = await userAgent()
  for (const host of API_HOSTS) {
    try {
      const res = await fetch(`${host}${LOAD_ASSIST_PATH}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'User-Agent': ua,
        },
        body: JSON.stringify({ metadata: { ideType: 'ANTIGRAVITY' } }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (!res.ok) continue
      const reply = (await res.json()) as LoadAssistReply
      const project = projectId(reply.cloudaicompanionProject)
      if (!project) return { missing: 'no-project' }
      const value: ProjectInfo = { project }
      cachedProject = { key, value, at: Date.now() }
      return value
    } catch {
      // host unreachable: try the next one
    }
  }
  return { missing: 'unreachable' }
}

/** Whether a quota summary carries a usable pool; empty groups/buckets are a miss */
export function hasQuotaGroups(body: string): boolean {
  try {
    const parsed = JSON.parse(body) as { groups?: unknown }
    if (!Array.isArray(parsed.groups)) return false
    return parsed.groups.some((group) => {
      if (group == null || typeof group !== 'object') return false
      const buckets = (group as { buckets?: unknown }).buckets
      return Array.isArray(buckets) && buckets.length > 0
    })
  } catch {
    return false
  }
}

/** Ask Cloud Code for the quota summary with one access token */
async function fetchQuotaSummary(
  accessToken: string,
  project: string,
): Promise<{ ok: boolean; status: number; body: string }> {
  // A 200 that carries no usable pool still matters: it means the endpoint
  // answered, so the caller should try the per-model route rather than treat a
  // later host's 500 as the result.
  let empty: { ok: boolean; status: number; body: string } | null = null
  let last = { ok: false, status: 0, body: '' }
  const ua = await userAgent()
  const payload = JSON.stringify(project ? { project } : {})
  for (const host of API_HOSTS) {
    try {
      const res = await fetch(`${host}${QUOTA_PATH}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'User-Agent': ua,
        },
        body: payload,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      const body = await res.text()
      if (res.ok && hasQuotaGroups(body)) return { ok: true, status: res.status, body }
      if (res.ok) empty ??= { ok: false, status: res.status, body }
      else last = { ok: false, status: res.status, body }
    } catch {
      // host unreachable: try the next one
    }
  }
  return empty ?? last
}

export interface ModelQuota {
  /** 0..1 remaining; the service omits the field once none is left */
  remaining: number
  resetsAt: string
}

interface ModelsReply {
  models?: Record<
    string,
    { disabled?: boolean; quotaInfo?: { remainingFraction?: unknown; resetTime?: unknown } }
  >
}

/**
 * Per-model allowance, keyed by model id.
 *
 * `fetchAvailableModels` is the second half of the protocol: each model carries
 * its own `quotaInfo` (the 5-hour window; weekly pools only exist in the
 * summary). A model the account is not served is `disabled` and is skipped; a
 * missing `remainingFraction` means the allowance is used up, not unknown.
 */
async function fetchModelQuotas(
  accessToken: string,
  project: string,
): Promise<Map<string, ModelQuota> | null> {
  const ua = await userAgent()
  for (const host of API_HOSTS) {
    try {
      const res = await fetch(`${host}${MODELS_PATH}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'User-Agent': ua,
        },
        body: JSON.stringify({ project }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (!res.ok) continue
      const reply = (await res.json()) as ModelsReply
      if (!reply.models) continue
      const out = new Map<string, ModelQuota>()
      for (const [id, model] of Object.entries(reply.models)) {
        if (model.disabled === true || !model.quotaInfo) continue
        const fraction = model.quotaInfo.remainingFraction
        out.set(id, {
          remaining: typeof fraction === 'number' && Number.isFinite(fraction) ? fraction : 0,
          resetsAt: typeof model.quotaInfo.resetTime === 'string' ? model.quotaInfo.resetTime : '',
        })
      }
      if (out.size > 0) return out
    } catch {
      // host unreachable: try the next one
    }
  }
  return null
}

/**
 * Rebuild the summary's pools from per-model quotas.
 *
 * Only the 5-hour allowance exists per model; the weekly figure has no
 * per-model equivalent, so the synthesized body carries the 5-hour bucket
 * alone. A family's share is the tightest of its models, which is what the
 * shared pool would report.
 */
export function quotaGroupsFromModels(models: Map<string, ModelQuota>): unknown {
  const families = new Map<string, { remaining: number; resetsAt: string }>()
  for (const [id, quota] of models) {
    const family =
      id.startsWith('claude') || id.startsWith('gpt') ? 'thirdParty' : id.includes('gemini') ? 'gemini' : null
    if (!family) continue
    const current = families.get(family)
    if (!current) {
      families.set(family, { remaining: quota.remaining, resetsAt: quota.resetsAt })
      continue
    }
    current.remaining = Math.min(current.remaining, quota.remaining)
    if (quota.resetsAt && (!current.resetsAt || quota.resetsAt < current.resetsAt)) current.resetsAt = quota.resetsAt
  }
  const groups = [...families.entries()].map(([family, quota]) => ({
    displayName: family === 'gemini' ? 'Gemini Models' : 'Claude and GPT models',
    buckets: [
      {
        bucketId: family === 'gemini' ? 'gemini-5h' : '3p-5h',
        displayName: 'Five Hour Limit Remaining',
        window: '5h',
        ...(quota.resetsAt ? { resetTime: quota.resetsAt } : {}),
        remainingFraction: quota.remaining,
      },
    ],
  }))
  return { groups, description: '' }
}

/**
 * Route 1 for the IDE's own login. Reads the store, then hands the token trio
 * to {@link fetchWithCredentials}. Exported for regression tests.
 */
export async function fetchViaCloudCode(): Promise<QuotaOutcome> {
  return fetchWithCredentials(await readStoredCredentials())
}

/**
 * Ask Cloud Code with one login, whichever store it came from.
 *
 * Uses the stored token while it is valid, refreshes it when it is not, and
 * reports `refresh-failed` when Google rejects the refresh token itself
 * (`invalid_grant`) or `refresh-unavailable` when the probe could not refresh
 * (no client found / network) — the two need different advice.
 *
 * `no-plan` is a login the service answers without a project for. The quota
 * summary then falls back to a default list — every model, all 100%, no reset
 * time — that describes no plan at all. Verified against the 2.42 app's
 * keyring login, which is issued to another OAuth client than the one the
 * app's own panel uses: the panel showed the plan's weekly pool at 0% while
 * this login's summary said every model was full.
 */
async function fetchWithCredentials(creds: StoredCredentials | null): Promise<QuotaOutcome> {
  if (!creds) return { available: false, reason: 'no-credentials' }

  const stale = creds.expiresAt === 0 || Date.now() + 60_000 >= creds.expiresAt
  let access = creds.accessToken
  if (stale) {
    const refreshed = await refreshAccessToken(creds.refreshToken)
    if (refreshed.token) access = refreshed.token
    else if (creds.expiresAt !== 0 && Date.now() < creds.expiresAt) {
      // Refresh failed but the stored token has not actually expired yet
    } else {
      return { available: false, reason: refreshed.rejected ? 'refresh-failed' : 'refresh-unavailable' }
    }
  }

  const info = await loadCodeAssist(access, creds.refreshToken)
  if ('missing' in info && info.missing === 'no-project') return { available: false, reason: 'no-plan' }
  const project = 'project' in info ? info.project : ''

  const first = await fetchQuotaSummary(access, project)
  if (first.ok) return { available: true, body: first.body }

  // A stale stored token that was not stale by its own clock: refresh once more
  if (first.status === 401 || first.status === 403) {
    // A different account may be signed in behind the refreshed token
    cachedProject = null
    const refreshed = await refreshAccessToken(creds.refreshToken)
    if (!refreshed.token) {
      return { available: false, reason: refreshed.rejected ? 'refresh-failed' : 'refresh-unavailable' }
    }
    const retryInfo = await loadCodeAssist(refreshed.token, creds.refreshToken)
    if ('missing' in retryInfo && retryInfo.missing === 'no-project') {
      return { available: false, reason: 'no-plan' }
    }
    const retryProject = 'project' in retryInfo ? retryInfo.project : project
    const retry = await fetchQuotaSummary(refreshed.token, retryProject)
    if (retry.ok) return { available: true, body: retry.body }
    const retryModels = await fetchModelQuotas(refreshed.token, retryProject)
    if (retryModels) return { available: true, body: JSON.stringify(quotaGroupsFromModels(retryModels)) }
    return { available: false, reason: `http-${first.status}` }
  }

  // The summary answered without a pool: the per-model allowance still has one.
  // Only when it answered at all — a network failure would just be repeated by
  // the second endpoint.
  if (first.status === 200) {
    const models = await fetchModelQuotas(access, project)
    if (models) return { available: true, body: JSON.stringify(quotaGroupsFromModels(models)) }
    return { available: false, reason: 'no-groups' }
  }
  return { available: false, reason: first.status ? `http-${first.status}` : 'no-response' }
}

// ===== the app / CLI login =====

/**
 * go-keyring's address of the app's and the CLI's logins: service `gemini`
 * plus a user name. On Windows that pair is the credential's target name
 * (`service:user`, how it appears in Credential Manager); on macOS it is the
 * generic password's service and account; on Linux the attributes
 * `secret-tool` looks up. The value is the CLI's own JSON,
 * `{token:{access_token,refresh_token,expiry},auth_method,…}` with `expiry` in
 * RFC 3339 — a much flatter shape than the IDE's protobuf envelope.
 *
 * Two generations of the app write under different names:
 *
 * - `antigravity-unified` — the app since 2.42 (checked against 2.42.0 on
 *   Windows). Its language server names this user, and the entry carries an
 *   extra `unified` member next to the token trio. This is where a current
 *   app's login lives whether the app is running or not — but it is issued to
 *   another OAuth client than the login the app's own panel draws on (the
 *   store), and Cloud Code answers it with no project, which is no plan's
 *   allowance (`fetchWithCredentials`).
 * - `antigravity` — the CLI (1.5.9) and every app before the rename. The
 *   2.42 app moves a login it finds here over to its own entry; the CLI is
 *   left signed out, which the CLI card reports as what it is.
 *
 * So each card tries its own client's login first and moves on to the next
 * Antigravity login on the machine only when that one is not there or has no
 * plan behind it — see {@link loginSources}.
 *
 * Read through the platform's own tool, so no native dependency is needed.
 * Only the Windows entries have been checked against a live install; the other
 * two follow go-keyring's own source and degrade to "no login" or "unreadable"
 * when the tool or the entry is missing:
 *
 * - **Windows**: the blob is the UTF-8 bytes go-keyring wrote (`[]byte(secret)`),
 *   which is what the live entry decoded to.
 * - **macOS**: go-keyring goes through `/usr/bin/security`, and what that
 *   prints is the value with one of its own wrappers in front — see
 *   {@link unwrapKeyringValue}. Not tried on a Mac: reading an entry another
 *   program created may bring up the keychain's own access prompt the first
 *   time.
 * - **Linux**: the secret service stores the value as it is, no wrapper.
 */
const KEYRING_SERVICE = 'gemini'
/** The CLI's entry, and the app's before 2.42 */
const KEYRING_USER_CLI = 'antigravity'
/** The app's entry since 2.42 */
const KEYRING_USER_APP = 'antigravity-unified'

/**
 * The two keyring user names this probe may ever read. A literal union rather
 * than `string`: the name is interpolated into a PowerShell script and into
 * command lines, so the type is what holds it to these two values — nothing
 * from the IPC argument, the environment or the machine can reach it.
 */
type KeyringUser = typeof KEYRING_USER_APP | typeof KEYRING_USER_CLI

/** One Antigravity login on this machine: the store, or a keyring entry */
type LoginSource = 'store' | KeyringUser

/**
 * The logins a card reads, its own client's first. Only "not there" and "no
 * plan behind it" move the search on — see {@link loginQuota}.
 */
function loginSources(flavour: AntigravityFlavour): LoginSource[] {
  switch (flavour) {
    case 'ide':
      return ['store']
    // The 2.42 app's keyring login is issued to a client Cloud Code gives no
    // project to, while the app's own panel draws on the store's login: the
    // store comes before the CLI's older entry, so a CLI login on another
    // account cannot take the app card's reading.
    case 'app':
      return [KEYRING_USER_APP, 'store', KEYRING_USER_CLI]
    // The CLI card reads the CLI's entry alone: the app's allowance must not
    // pass for the CLI's login.
    case 'cli':
      return [KEYRING_USER_CLI]
  }
}

/**
 * `CredReadW` through a P/Invoke, printing the blob as base64. Passed as an
 * encoded command, so nothing is written to disk and no quoting applies.
 * Exit 3 = the entry is not there (ERROR_NOT_FOUND); any other failure is 2.
 */
function keyringScript(user: KeyringUser): string {
  return String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Win32 -Name Cred -MemberDefinition @'
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public class CREDENTIAL {
  public int Flags;
  public int Type;
  public string TargetName;
  public string Comment;
  public long LastWritten;
  public int CredentialBlobSize;
  public IntPtr CredentialBlob;
  public int Persist;
  public int AttributeCount;
  public IntPtr Attributes;
  public string TargetAlias;
  public string UserName;
}
[DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)]
private static extern bool CredRead(string target, int type, int flags, out IntPtr pcred);
[DllImport("advapi32.dll")]
private static extern void CredFree(IntPtr pcred);
public static byte[] ReadBlob(string target) {
  IntPtr p = IntPtr.Zero;
  if (!CredRead(target, 1, 0, out p)) {
    throw new Exception("win32=" + System.Runtime.InteropServices.Marshal.GetLastWin32Error());
  }
  try {
    CREDENTIAL cred = (CREDENTIAL)System.Runtime.InteropServices.Marshal.PtrToStructure(p, typeof(CREDENTIAL));
    byte[] bytes = new byte[cred.CredentialBlobSize];
    if (bytes.Length > 0) {
      System.Runtime.InteropServices.Marshal.Copy(cred.CredentialBlob, bytes, 0, bytes.Length);
    }
    return bytes;
  }
  finally { CredFree(p); }
}
'@
try {
  $bytes = [Win32.Cred]::ReadBlob('${KEYRING_SERVICE}:${user}')
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  [Console]::WriteLine([Convert]::ToBase64String($bytes))
  exit 0
}
catch {
  if ($_.Exception.Message -like '*win32=1168*') { exit 3 }
  exit 2
}
`
}

/** Exit status of a failed child process; 0 when it did not get that far */
function exitCode(error: unknown): number {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'number' ? code : 0
}

/** `execFile` as a promise: the loopback fallback must not block the event loop
 * (a sync 2×15 s worst case froze window/tray IPC for its whole duration). */
const execFileP = promisify(execFile)

/** Options for every helper process: hidden, bounded, and never interactive */
const HELPER_PROCESS = {
  encoding: 'utf8',
  timeout: 20_000,
  windowsHide: true,
  maxBuffer: 1024 * 1024,
} as const

/** What reading a keyring entry came to */
export type KeyringRead =
  | { ok: true; text: string }
  | { ok: false; reason: 'no-credentials' | 'keyring-unavailable' }

/**
 * One keyring entry, as text. Never throws: a missing tool, a locked keyring
 * or a platform without one is `keyring-unavailable`, an entry that is simply
 * not there is `no-credentials` — the card's advice differs ("sign in" is only
 * right for the latter).
 */
async function readKeyring(platform: NodeJS.Platform, user: KeyringUser): Promise<KeyringRead> {
  const unavailable: KeyringRead = { ok: false, reason: 'keyring-unavailable' }
  if (platform === 'win32') {
    try {
      const { stdout } = await execFileP(
        'powershell',
        [
          '-NoProfile',
          '-NonInteractive',
          '-EncodedCommand',
          Buffer.from(keyringScript(user), 'utf16le').toString('base64'),
        ],
        HELPER_PROCESS,
      )
      const text = Buffer.from(stdout.trim(), 'base64').toString('utf8')
      return text ? { ok: true, text } : { ok: false, reason: 'no-credentials' }
    } catch (error) {
      return { ok: false, reason: exitCode(error) === 3 ? 'no-credentials' : 'keyring-unavailable' }
    }
  }
  if (platform === 'darwin') {
    try {
      const { stdout } = await execFileP(
        'security',
        ['find-generic-password', '-s', KEYRING_SERVICE, '-a', user, '-w'],
        HELPER_PROCESS,
      )
      const text = stdout.trim()
      return text ? { ok: true, text } : { ok: false, reason: 'no-credentials' }
    } catch (error) {
      // 44 is `security`'s "item could not be found in the keychain"
      return { ok: false, reason: exitCode(error) === 44 ? 'no-credentials' : 'keyring-unavailable' }
    }
  }
  if (platform === 'linux') {
    try {
      const { stdout } = await execFileP(
        'secret-tool',
        ['lookup', 'service', KEYRING_SERVICE, 'username', user],
        HELPER_PROCESS,
      )
      const text = stdout.trim()
      // secret-tool answers 1 both for "no such entry" and for a locked
      // keyring; the tool itself missing is the unavailable case.
      return text ? { ok: true, text } : { ok: false, reason: 'no-credentials' }
    } catch (error) {
      return { ok: false, reason: (error as { code?: unknown } | null)?.code === 'ENOENT' ? 'keyring-unavailable' : 'no-credentials' }
    }
  }
  return unavailable
}

const KEYRING_BASE64_PREFIX = 'go-keyring-base64:'
const KEYRING_HEX_PREFIX = 'go-keyring-encoded:'

/**
 * Take go-keyring's wrapper off a keyring value, if it has one.
 *
 * On macOS the library does not store the password as written: it pipes
 * `add-generic-password … -w go-keyring-base64:<base64>` to `/usr/bin/security`
 * (older releases: `go-keyring-encoded:<hex>`) and takes the wrapper off again
 * on read. `security … -w` hands back that wrapped string verbatim, so without
 * this step the macOS value is not JSON and reads as "unreadable". Windows and
 * Linux keep the raw value, whose JSON starts with `{` and so never carries
 * either prefix — unwrapping is a no-op there.
 *
 * A malformed payload decodes to something that is not JSON and ends in the
 * same honest "unreadable" state; nothing is guessed.
 */
function unwrapKeyringValue(text: string): string {
  if (text.startsWith(KEYRING_BASE64_PREFIX)) {
    return Buffer.from(text.slice(KEYRING_BASE64_PREFIX.length), 'base64').toString('utf8')
  }
  if (text.startsWith(KEYRING_HEX_PREFIX)) {
    const hex = text.slice(KEYRING_HEX_PREFIX.length)
    return /^[0-9a-fA-F]*$/.test(hex) ? Buffer.from(hex, 'hex').toString('utf8') : text
  }
  return text
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * The CLI's keyring value as the token trio the Cloud Code route takes. Null
 * when the value is not the expected JSON — the entry exists but this build
 * cannot read it, which is not the same as "never signed in".
 */
function parseKeyring(text: string): StoredCredentials | null {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(json) || !isRecord(json.token)) return null
  const token = json.token
  const accessToken = typeof token.access_token === 'string' ? token.access_token : ''
  if (!accessToken) return null
  const expiry = typeof token.expiry === 'string' ? Date.parse(token.expiry) : Number.NaN
  return {
    accessToken,
    refreshToken: typeof token.refresh_token === 'string' ? token.refresh_token : '',
    expiresAt: Number.isNaN(expiry) ? 0 : expiry,
  }
}

/** What a probe may have injected in place of the machine it runs on */
export interface AntigravityProbeDeps {
  /** Platform to behave as; defaults to the current one */
  platform?: NodeJS.Platform
  /**
   * Display names from Windows' uninstall registry. Null = it could not be
   * asked, which must not read as "nothing is installed".
   */
  installedPrograms?: () => Promise<string[] | null>
  /**
   * Reads one keyring entry by its user name (see `loginSources`). Injected
   * by tests so they never touch the real one.
   */
  readKeyring?: (user: KeyringUser) => Promise<KeyringRead>
}

/**
 * Route for the app and the CLI: a keyring login, then Cloud Code. There is
 * no loopback fallback here — unlike the IDE, neither client keeps a service
 * running that this probe could ask.
 */
async function fetchViaKeyring(deps: AntigravityProbeDeps, user: KeyringUser): Promise<QuotaOutcome> {
  const read = deps.readKeyring ?? ((name: KeyringUser): Promise<KeyringRead> => readKeyring(deps.platform ?? process.platform, name))
  let entry: KeyringRead
  try {
    entry = await read(user)
  } catch {
    return { available: false, reason: 'keyring-unavailable' }
  }
  if (!entry.ok) return { available: false, reason: entry.reason }
  const creds = parseKeyring(unwrapKeyringValue(entry.text))
  if (!creds) return { available: false, reason: 'unreadable-credentials' }
  return narrowed(fetchWithCredentials(creds))
}

/**
 * The outcome with its body cut down to what the card parses. Everything the
 * service wraps around the pools — its own envelope, or a field a later
 * version starts sending — stays in the main process, so neither IPC nor
 * `quota-cache.json` carries it. A body that cannot be parsed is left alone:
 * the card's summarizer reports it, and there is nothing in it to narrow.
 */
async function narrowed(outcome: Promise<QuotaOutcome>): Promise<QuotaOutcome> {
  const settled = await outcome
  if (!settled.available || typeof settled.body !== 'string') return settled
  try {
    const kept = narrowAntigravityQuota(JSON.parse(settled.body))
    return kept ? { ...settled, body: JSON.stringify(kept) } : settled
  } catch {
    return settled
  }
}

/**
 * One login is one probe, however many cards read it. A result is reused while
 * it is in flight and for a short moment after it settles: the second card
 * arrives a few file checks behind the first, and whether it lands inside or
 * after the first's flight must not decide whether the login is read twice.
 * The reuse is per login, not per probe: cards that land on different logins
 * make a request each, and they share one only where they land on the same
 * (the app card falls back to the store, which the IDE card reads). The linger
 * is deliberately short — a longer one would stand between a user who has just
 * signed in and the refresh they click next. How long a result is reused after
 * that is the caller's (main.ts) cache's decision.
 */
const LOGIN_LINGER_MS = 3_000
const loginShared = new Map<LoginSource, { settledAt: number; result: Promise<QuotaOutcome> }>()

function sharedProbe(source: LoginSource, probe: () => Promise<QuotaOutcome>): Promise<QuotaOutcome> {
  // `settledAt` is Infinity while the probe is in flight: the age below is
  // then negative, so a login in flight always counts as fresh.
  const hit = loginShared.get(source)
  if (hit && Date.now() - hit.settledAt < LOGIN_LINGER_MS) return hit.result
  const entry: { settledAt: number; result: Promise<QuotaOutcome> } = {
    settledAt: Number.POSITIVE_INFINITY,
    result: Promise.resolve({ available: false, reason: 'no-credentials' }),
  }
  entry.result = probe().finally(() => {
    entry.settledAt = Date.now()
  })
  loginShared.set(source, entry)
  return entry.result
}

/** The allowance behind one login: the store's, or a keyring entry's */
function loginProbe(source: LoginSource, deps: AntigravityProbeDeps): Promise<QuotaOutcome> {
  return sharedProbe(source, () =>
    source === 'store' ? narrowed(fetchViaCloudCode()) : fetchViaKeyring(deps, source),
  )
}

/**
 * Failures that describe this login alone, and send the card to the next one.
 * A refresh that did not go through is among them: the token it tried is that
 * login's, and another login on the machine may still answer.
 */
const MOVES_ON: ReadonlySet<string> = new Set([
  'no-credentials',
  'no-plan',
  'refresh-failed',
  'refresh-unavailable',
])

/**
 * The allowance behind the first login on this machine that has one. The
 * card's own client's login is the answer unless it is simply not there, or is
 * there with no plan behind it; only then is the next tried. A keyring that
 * could not be read, an entry this build cannot parse, or a login Google
 * refuses to refresh is reported as what it is — another login read in its
 * place would put one client's state forward as another's and hide the reason.
 * When every login fell short, a login without a plan is the finding worth
 * reporting over one that is merely missing.
 */
async function loginQuota(flavour: 'app' | 'cli', deps: AntigravityProbeDeps): Promise<QuotaOutcome> {
  let outcome: QuotaOutcome = { available: false, reason: 'no-credentials' }
  let withoutPlan: QuotaOutcome | undefined
  for (const source of loginSources(flavour)) {
    outcome = await loginProbe(source, deps)
    if (outcome.available || !MOVES_ON.has(outcome.reason ?? '')) return outcome
    if (outcome.reason === 'no-plan') withoutPlan ??= outcome
  }
  return withoutPlan ?? outcome
}

/** `--flag value` from a command line */
function flagValue(commandLine: string, flag: string): string {
  const match = commandLine.match(new RegExp(`${flag}\\s+(\\S+)`))
  return match?.[1] ?? ''
}

/**
 * Running language servers and the ports they listen on.
 *
 * The command line is the only place the CSRF token appears, and the port is
 * only discoverable from the OS (the process picks a free one at start), so both
 * come from one query rather than a fixed endpoint.
 *
 * Async because both child processes are the expensive part; the only shared
 * state it touches is none — the probe itself is read-only, so overlapping
 * runs at worst spawn a duplicate PowerShell query.
 */
async function findCandidates(): Promise<Candidate[]> {
  let processes: Array<{ ProcessId: number; Name?: string; CommandLine?: string | null }> = []
  try {
    const { stdout } = await execFileP(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        "Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'language_server' } | Select-Object ProcessId,Name,CommandLine | ConvertTo-Json -Compress",
      ],
      { encoding: 'utf8', timeout: 15_000, windowsHide: true },
    )
    const parsed: unknown = JSON.parse(stdout)
    processes = (Array.isArray(parsed) ? parsed : [parsed]).filter(Boolean) as typeof processes
  } catch {
    return [] // no PowerShell / no process: the card shows its empty state
  }
  if (processes.length === 0) return []

  const pids = new Set(processes.map((p) => String(p.ProcessId)))
  const portsByPid = new Map<string, number[]>()
  try {
    const { stdout: netstat } = await execFileP('netstat', ['-ano'], {
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
    })
    for (const line of netstat.split('\n')) {
      const cols = line.trim().split(/\s+/)
      if (cols.length < 5 || cols[3] !== 'LISTENING') continue
      if (!pids.has(cols[4])) continue
      const port = Number(cols[1].split(':').pop())
      if (!Number.isInteger(port) || port <= 0 || port > 65535) continue
      const list = portsByPid.get(cols[4]) ?? []
      if (!list.includes(port) && list.length < MAX_PORT_SCAN) list.push(port)
      portsByPid.set(cols[4], list)
    }
  } catch {
    // netstat unavailable: fall back to the extension port below
  }

  const candidates: Candidate[] = []
  for (const proc of processes) {
    const cmd = proc.CommandLine ?? ''
    const csrf = flagValue(cmd, '--csrf_token')
    if (!csrf) continue
    const ports = portsByPid.get(String(proc.ProcessId)) ?? []
    // The extension port is the IDE's own bridge, not the quota service, but it
    // is known to exist — worth one attempt when netstat came back empty.
    const extensionPort = Number(flagValue(cmd, '--extension_server_port'))
    if (Number.isInteger(extensionPort) && extensionPort > 0 && !ports.includes(extensionPort)) {
      ports.push(extensionPort)
    }
    if (ports.length > 0) candidates.push({ csrf, ports })
  }
  return candidates
}

/**
 * One loopback RPC over HTTPS.
 *
 * `rejectUnauthorized: false` is scoped to this single request via
 * `node:https` rather than disabled globally: the language server mints its own
 * self-signed certificate, and the target is loopback traffic to a process we
 * just identified, so certificate identity adds nothing here.
 */
function callMethod(port: number, method: string, csrf: string): Promise<{ status: number; body: string }> {
  const payload = '{}'
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      {
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: `/exa.language_server_pb.LanguageServerService/${method}`,
        rejectUnauthorized: false,
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: csrf,
          'Connect-Protocol-Version': '1',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }),
        )
      },
    )
    request.on('timeout', () => request.destroy(new Error('timeout')))
    request.on('error', reject)
    request.end(payload)
  })
}

/** Route 2: ask a running IDE's language server (needs the IDE open) */
async function fetchViaLanguageServer(): Promise<{ available: boolean; body?: string; reason?: string }> {
  const candidates = await findCandidates()
  if (candidates.length === 0) return { available: false, reason: 'no-server' }

  let lastStatus = 0
  for (const candidate of candidates) {
    for (const port of candidate.ports) {
      for (const method of METHODS) {
        try {
          const res = await callMethod(port, method, candidate.csrf)
          lastStatus = res.status
          if (res.status === 200 && res.body.length > 2) return { available: true, body: res.body }
          // 403 = wrong/rotated token, 404 = port belongs to another service
          if (res.status === 403) return { available: false, reason: 'http-403' }
        } catch {
          // wrong port, TLS refused, timeout: try the next combination
        }
      }
    }
  }
  return { available: false, reason: lastStatus ? `http-${lastStatus}` : 'no-response' }
}

// ===== is the client still installed? =====

/**
 * Display names of the installed Antigravity programs, from Windows'
 * uninstall registry. The one signal that survives a custom install
 * directory — the IDE is commonly installed outside `%LOCALAPPDATA%\Programs`.
 * The uninstaller removes its entry, so a name that is gone means the
 * program is. The CLI has no installer and is never listed.
 */
const UNINSTALL_QUERY = String.raw`Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Antigravity*' } | ForEach-Object { $_.DisplayName }`

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

/** Whether the flavour's launcher names a binary that is really there */
async function launcherTargetsBinary(flavour: AntigravityFlavour): Promise<boolean> {
  const exe = (await readLauncher(ANTIGRAVITY_FLAVOURS[flavour].dir))?.exe
  return exe ? fileExists(exe) : false
}

/**
 * Files that exist iff the flavour is installed where the installer puts it.
 * Finding one says "installed"; finding none says nothing on its own, because
 * the install directory is the user's to choose.
 */
function installMarkers(flavour: AntigravityFlavour): string[] {
  const local = process.env.LOCALAPPDATA
  // Same reason as in knownBinaries: no variable, no path to check.
  if (!local) return []
  switch (flavour) {
    case 'ide':
      // both layouts, the same bundle clientCandidates() reads
      return installRoots()
        .filter((root) => root.endsWith(IDE_PRODUCT))
        .flatMap((root) => ['', '_'].map((layout) => join(root, layout, 'resources', 'app', 'out', 'main.js')))
    case 'app':
      return [
        ...knownBinaries('app'),
        join(local, 'Programs', APP_PRODUCT, 'resources', 'app.asar'),
      ]
    case 'cli':
      return knownBinaries('cli')
  }
}

/** Whether an uninstall-registry display name belongs to the flavour */
function namesFlavour(name: string, flavour: AntigravityFlavour): boolean {
  const lower = name.toLowerCase()
  const ide = lower.startsWith('antigravity ide')
  const cli = lower.startsWith('antigravity cli')
  if (flavour === 'ide') return ide
  if (flavour === 'cli') return cli
  // the app registers as "Antigravity" or "Antigravity <version>"
  return lower.startsWith('antigravity') && !ide && !cli
}

/** Install state rarely changes; a probe every couple of minutes must not respawn PowerShell for it */
const INSTALL_TTL_MS = 10 * 60_000
const installState = new Map<AntigravityFlavour, { at: number; value: Promise<boolean | null> }>()
let uninstallNames: { at: number; value: Promise<string[] | null> } | null = null

/**
 * The registry's display names, or null when it could not be asked.
 */
function programNames(deps: AntigravityProbeDeps): Promise<string[] | null> {
  if (deps.installedPrograms) return deps.installedPrograms().catch((): string[] | null => null)
  if (!uninstallNames || Date.now() - uninstallNames.at >= INSTALL_TTL_MS) {
    const value = execFileP(
      'powershell',
      ['-NoProfile', '-NonInteractive', '-Command', UNINSTALL_QUERY],
      HELPER_PROCESS,
    )
      .then((result) => result.stdout.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== ''))
      .catch((): string[] | null => null)
    uninstallNames = { at: Date.now(), value }
  }
  return uninstallNames.value
}

/**
 * Whether the flavour is still installed. `false` only where that can be
 * established: on Windows, when the launcher, the default install location
 * and the uninstall registry all know nothing of it. Anywhere else the answer
 * is `true` or `null` — reporting a client as gone on a platform whose
 * install layout was never checked would put a false "not installed" on a
 * card whose numbers are fine. The one case Windows still misreports is a
 * portable build, or an installer that leaves no registry entry.
 */
async function detectInstall(
  flavour: AntigravityFlavour,
  deps: AntigravityProbeDeps,
): Promise<boolean | null> {
  if (await launcherTargetsBinary(flavour)) return true
  for (const marker of installMarkers(flavour)) {
    if (await fileExists(marker)) return true
  }
  if ((deps.platform ?? process.platform) !== 'win32') return null
  const names = await programNames(deps)
  if (names == null) return null
  return names.some((name) => namesFlavour(name, flavour))
}

function cachedInstall(
  flavour: AntigravityFlavour,
  deps: AntigravityProbeDeps,
): Promise<boolean | null> {
  const hit = installState.get(flavour)
  if (hit && Date.now() - hit.at < INSTALL_TTL_MS) return hit.value
  const value = detectInstall(flavour, deps).catch((): boolean | null => null)
  installState.set(flavour, { at: Date.now(), value })
  return value
}

/**
 * Antigravity quota for one client, as its own panel shows it.
 *
 * The IDE goes to Cloud Code with its own store first — that needs no IDE
 * running, so the card keeps working with the IDE closed — and falls back to
 * the loopback service for the cases Cloud Code cannot serve: a store the IDE
 * has not written yet, or a rejected refresh token that the running IDE
 * happens to hold a fresher copy of. The app and the CLI go through the
 * logins of {@link loginSources}, their own client's first.
 *
 * `installed` rides along so a card can say when it is reading the login an
 * uninstall left behind. The body is the quota JSON cut down to what the
 * renderer's summarizer parses (see `narrowed`); every route answers with the
 * same shape.
 */
export async function fetchAntigravityUsage(
  flavour: AntigravityFlavour = 'ide',
  deps: AntigravityProbeDeps = {},
): Promise<QuotaOutcome> {
  const installed = await cachedInstall(flavour, deps)
  if (flavour !== 'ide') return { ...(await loginQuota(flavour, deps)), installed }

  const remote = await loginProbe('store', deps)
  if (remote.available) return { ...remote, installed }

  const local = await narrowed(fetchViaLanguageServer())
  if (local.available) return { ...local, installed }

  // Neither worked: report the remote reason unless the IDE is what is missing
  // (that is the actionable one for a card whose text asks the user to act).
  return {
    available: false,
    reason: local.reason === 'no-server' ? remote.reason ?? 'unavailable' : local.reason,
    installed,
  }
}
