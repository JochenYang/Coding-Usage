/**
 * Antigravity subscription quota view-model. The raw payload comes from the
 * `antigravity:usage` IPC: the main process asks the Cloud Code API with the
 * credentials Antigravity stores, falling back to the IDE's loopback service on
 * older builds (see electron/antigravity-quota.ts) — no credential crosses the
 * IPC boundary, only the quota numbers do.
 *
 * Three clients share this card because they share the service: the IDE, the
 * app (Antigravity 2.0) and the CLI. The account's allowance is one pool, so a
 * machine signed into one account shows the same figures on all three; what
 * differs is where each client keeps its login and whether it is installed.
 *
 * The service answers with a `{ response: { groups: [...] } }` envelope, though
 * `groups` at the top level and under `summary` have also been seen, so all
 * three are accepted. Each group holds buckets with a `remainingFraction`
 * (0–1, where 1 means the whole allowance is still there). A group comes in
 * two shapes: pools of time windows (`gemini-weekly`, `3p-5h`) with an ISO
 * `resetTime`, or — on the newer per-model summary — one bucket per reasoning
 * tier of a model ("All Models" / `gemini-4-carbon-medium`), named by its
 * `displayName`, holding the tighter of that tier's weekly and 5-hour caps and
 * carrying no window or reset time. The per-model buckets are folded into one
 * row per model. The fraction is **omitted once the allowance is exhausted**,
 * so a missing value is read as 0 — dropping it would hide an empty pool from
 * the card.
 *
 * Note the direction: these are REMAINING fractions, matching the IDE's
 * "…Limit Remaining" panel. Every other quota card in this app reports *used*
 * percentages, so the renderer labels this card's rows explicitly rather than
 * reusing the same wording.
 */
import type { Dict } from '../i18n/types'

/** The three Antigravity clients that each get a quota card */
export type AntigravityFlavour = 'ide' | 'app' | 'cli'

export interface AntigravityFlavourDef {
  /** Card key: the registry key in subscription-cards.ts and the quota-snapshot slot */
  key: string
  /** Brand name shown on the card and in the manage drawer; not translated */
  name: string
  /** Data directory under `~/.gemini`, which is how Antigravity itself names the three clients */
  dir: 'antigravity-ide' | 'antigravity' | 'antigravity-cli'
}

/**
 * Keyed by flavour; `antigravity` alone is the app, matching the client's own
 * directory name. The IDE card was `antigravity` before the split — documents
 * written before it are renamed on load (see `subscriptionKeysVersion`).
 */
export const ANTIGRAVITY_FLAVOURS: Record<AntigravityFlavour, AntigravityFlavourDef> = {
  ide: { key: 'antigravity-ide', name: 'Antigravity IDE', dir: 'antigravity-ide' },
  app: { key: 'antigravity', name: 'Antigravity App', dir: 'antigravity' },
  cli: { key: 'antigravity-cli', name: 'Antigravity CLI', dir: 'antigravity-cli' },
}

/** Narrow an IPC argument to a flavour; anything else is not one */
export function isAntigravityFlavour(value: unknown): value is AntigravityFlavour {
  return value === 'ide' || value === 'app' || value === 'cli'
}

export type AntigravityWindowId = 'weekly' | 'fiveHour' | 'other'

/**
 * Which pool a group belongs to: one of Antigravity's two model pools, the
 * per-model summary (`models`), or a group this build does not recognise. The
 * service's own group names are English-only, hence the stable ids.
 */
export type AntigravityGroupId = 'gemini' | 'thirdParty' | 'models' | 'other'

/**
 * Label accessors keyed by the summarizer's stable ids, never by string
 * concatenation: a new id then fails the build here instead of rendering a raw
 * i18n key. Both maps are exhaustive over their union by type. The card and
 * the alert engine read them through {@link antigravityGroupLabel} and
 * {@link antigravityBucketLabel}, so the two name a row exactly alike.
 */
const GROUP_LABELS: Record<AntigravityGroupId, (t: Dict) => string> = {
  gemini: (t) => t.antigravityQuota.groupGemini,
  thirdParty: (t) => t.antigravityQuota.groupThirdParty,
  models: (t) => t.antigravityQuota.groupModels,
  other: (t) => t.antigravityQuota.groupOther,
}

const WINDOW_LABELS: Record<AntigravityWindowId, (t: Dict) => string> = {
  weekly: (t) => t.antigravityQuota.windowWeekly,
  fiveHour: (t) => t.antigravityQuota.windowFiveHour,
  other: (t) => t.antigravityQuota.windowOther,
}

/** A group's heading, in the active locale */
export function antigravityGroupLabel(group: AntigravityGroupVM, t: Dict): string {
  return GROUP_LABELS[group.id](t)
}

/** A bucket's row label: the window it refreshes in, or the model it belongs to */
export function antigravityBucketLabel(bucket: AntigravityBucketVM, t: Dict): string {
  return bucket.model ?? WINDOW_LABELS[bucket.window](t)
}

/** One reasoning tier of a model, as the per-model summary lists it */
export interface AntigravityTierVM {
  /** The tier as the service names it ("Medium"); null when the name carries none */
  name: string | null
  /** Remaining allowance 0-100 */
  remainingPct: number
}

export interface AntigravityBucketVM {
  id: string
  window: AntigravityWindowId
  /**
   * The model this row is the allowance of ("Gemini 4 Carbon"); null for a
   * window bucket, whose row is labelled by its window.
   *
   * The newer summary lists every reasoning tier of a model as a bucket of its
   * own — "Gemini 4 Carbon (Low)", "(Medium)", "(High)" — each holding the
   * tighter of that tier's weekly and 5-hour caps. Ten models arrive as
   * thirty-two rows that way, so they are folded into one row per model: the
   * tightest tier sets `remainingPct` and every tier is kept in `tiers`.
   */
  model: string | null
  /** The tiers folded into the row, in the service's order; empty for a window bucket */
  tiers: AntigravityTierVM[]
  /** Remaining allowance 0-100 (the service reports remaining, not used) */
  remainingPct: number
  resetsAt: number | null
  /** Server-provided sentence ("… will fully refresh in 6 days, 23 hours.") */
  note: string | null
}

export interface AntigravityGroupVM {
  id: AntigravityGroupId
  /** Server display name, kept as a fallback when the id is unrecognized */
  serverName: string
  buckets: AntigravityBucketVM[]
}

export interface AntigravityQuotaVM {
  available: boolean
  /** Why the quota is unavailable (no login found / http error) */
  reason: string | null
  groups: AntigravityGroupVM[]
  /** Epoch ms of this fetch */
  fetchedAt: number
  /**
   * Whether this flavour is still installed. `false` is reported only when the
   * main process could establish that it is gone (Windows only for now); `null`
   * means present or unknown and the card says nothing about it.
   */
  installed: boolean | null
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Map the bucket's `window` string onto a stable id */
function windowId(raw: unknown): AntigravityWindowId {
  const value = typeof raw === 'string' ? raw.toLowerCase() : ''
  if (value === 'weekly' || value.includes('week') || value.includes('7d')) return 'weekly'
  if (value === '5h' || value.includes('5h') || value.includes('five')) return 'fiveHour'
  return 'other'
}

/** How a window bucket is named: the pool, then its window (`gemini-weekly`, `3p-5h`) */
const WINDOW_BUCKET_ID = /-(weekly|5h)$/i

/**
 * Whether a bucket is one model's allowance rather than a time window.
 *
 * A window bucket says so in either of two places — a `window`, or an id that
 * ends in its window — and the per-model buckets have neither (only
 * `bucketId`, `displayName`, `remainingFraction`). Requiring both to be absent
 * is what keeps a window bucket that arrives without its `window` field from
 * being read as a model. `resetTime` is deliberately not a third signal: a
 * per-model bucket holds the tighter of two caps, and a `resetTime` on it
 * saying when that cap lifts is only to be expected.
 */
function isModelBucket(raw: Record<string, unknown>): boolean {
  if (typeof raw.window === 'string' && raw.window !== '') return false
  if (typeof raw.bucketId === 'string' && WINDOW_BUCKET_ID.test(raw.bucketId)) return false
  return true
}

/**
 * Which pool the group describes. A group that is nothing but per-model
 * buckets spans both pools and is `models`. Otherwise the window buckets carry
 * the routing prefix (`gemini-weekly`, `3p-weekly` — "3p" is Antigravity's
 * third-party pool for Claude/GPT), which is stabler than the display name;
 * the name is what is left to go by when the ids carry no prefix.
 */
function groupId(serverName: string, rawBuckets: Record<string, unknown>[]): AntigravityGroupId {
  if (rawBuckets.length > 0 && rawBuckets.every(isModelBucket)) return 'models'
  const ids = rawBuckets
    .filter((b) => !isModelBucket(b))
    .map((b) => (typeof b.bucketId === 'string' ? b.bucketId.toLowerCase() : ''))
    .join(' ')
  if (ids.includes('gemini')) return 'gemini'
  if (ids.includes('3p') || ids.includes('third')) return 'thirdParty'
  const name = serverName.toLowerCase()
  if (name.includes('gemini')) return 'gemini'
  if (name.includes('claude') || name.includes('gpt')) return 'thirdParty'
  return 'other'
}

/** ISO timestamp → epoch ms, or null when absent/unparseable */
function parseResetTime(raw: unknown): number | null {
  if (typeof raw !== 'string' || raw === '') return null
  const parsed = Date.parse(raw)
  return Number.isNaN(parsed) ? null : parsed
}

/** A bucket the plan does not grant: flagged, and with no fraction to show */
function isDroppedBucket(raw: Record<string, unknown>): boolean {
  const fraction = raw.remainingFraction
  return raw.disabled === true && !(typeof fraction === 'number' && Number.isFinite(fraction))
}

function readBucket(raw: Record<string, unknown>): AntigravityBucketVM | null {
  // The service omits remainingFraction once the allowance is exhausted, so a
  // missing fraction means 0% left — not "no data". Dropping the bucket here
  // used to make an exhausted pool disappear from the card entirely.
  const fraction = raw.remainingFraction
  const hasFraction = typeof fraction === 'number' && Number.isFinite(fraction)
  // A bucket flagged `disabled` that still carries a fraction is a reading:
  // once the weekly limit is used up the service switches the 5-hour limit off
  // ("does not currently apply") and flags its bucket, and Antigravity's own
  // panel keeps the row at 97%. One flagged with no fraction is a pool the
  // plan does not grant, and there is nothing in it to show.
  if (isDroppedBucket(raw)) return null
  const remaining = hasFraction && typeof fraction === 'number' ? fraction : 0
  const id = typeof raw.bucketId === 'string' && raw.bucketId !== '' ? raw.bucketId : 'bucket'
  // A per-model bucket's name is what tells it from its siblings; a window
  // bucket's ("Weekly Limit Remaining") says nothing its window does not
  const name = typeof raw.displayName === 'string' && raw.displayName !== '' ? raw.displayName : id
  return {
    id,
    window: windowId(raw.window),
    model: isModelBucket(raw) ? name : null,
    tiers: [],
    // Clamp: the service has been seen at exactly 1, and a stray >1 would draw
    // a bar past its track
    remainingPct: Math.max(0, Math.min(100, remaining * 100)),
    resetsAt: parseResetTime(raw.resetTime),
    note:
      typeof raw.description === 'string' && raw.description !== '' ? raw.description : null,
  }
}

/**
 * How a per-model bucket of one reasoning tier is named: the model's id, then
 * the tier (`gemini-4-carbon-medium`). Only these words are tiers — a bucket
 * whose id ends in anything else is a model of its own, however much its name
 * looks like a sibling's ("…-preview" beside "…-experimental").
 */
const TIER_BUCKET_ID = /^(.*)-(low|medium|high|max|xhigh)$/i

/**
 * The model a bucket is a tier of, when both of its names say so: the id ends
 * in a tier and the display name ends in that same tier ("Gemini 4 Carbon
 * (Medium)"). One name alone is not taken for it — a bucket named only by its
 * id, or whose name carries some other bracketed word, stays a row of its own.
 * Null when the bucket is no tier.
 */
function tierOf(bucket: AntigravityBucketVM): { base: string; model: string; tier: string } | null {
  const id = TIER_BUCKET_ID.exec(bucket.id)
  const name = /^(.*) \(([^()]+)\)$/.exec(bucket.model ?? '')
  if (!id || !name || name[2].toLowerCase() !== id[2].toLowerCase()) return null
  return { base: id[1], model: name[1], tier: name[2] }
}

/**
 * One row per model out of a per-model group, in the service's order. The
 * tightest tier sets the row's remaining figure — and lends it its reset time
 * and note, so the countdown under the bar is the tightest tier's — and every
 * tier stays on the row. Nothing of the service's breakdown is dropped, only
 * stacked.
 */
function foldTiers(buckets: AntigravityBucketVM[]): AntigravityBucketVM[] {
  // A folded row stands where the first of its tiers stood; a bucket that is
  // no tier keeps its own place
  const membersOf = new Map<string, AntigravityBucketVM[]>()
  const placed: Array<AntigravityBucketVM | string> = []
  for (const bucket of buckets) {
    const tier = tierOf(bucket)
    if (!tier) {
      placed.push(bucket)
      continue
    }
    const members = membersOf.get(tier.base)
    if (members) members.push(bucket)
    else {
      membersOf.set(tier.base, [bucket])
      placed.push(tier.base)
    }
  }
  return placed.map((entry) => {
    if (typeof entry !== 'string') return entry
    const members = membersOf.get(entry) ?? []
    // One tier on its own is a row exactly as it came, except that its id is
    // the model's base id — the same id it gets once a second tier joins it,
    // so a metric's identity does not move.
    return members.length > 1 ? foldRow(entry, members) : { ...(members[0] as AntigravityBucketVM), id: entry }
  })
}

function foldRow(base: string, members: AntigravityBucketVM[]): AntigravityBucketVM {
  const tightest = members.reduce((lowest, member) => (member.remainingPct < lowest.remainingPct ? member : lowest))
  return {
    ...tightest,
    id: base,
    model: tierOf(members[0])?.model ?? base,
    tiers: members.map((member) => ({ name: tierOf(member)?.tier ?? null, remainingPct: member.remainingPct })),
  }
}

function readGroup(raw: unknown): AntigravityGroupVM | null {
  if (!isRecord(raw)) return null
  const serverName = typeof raw.displayName === 'string' ? raw.displayName : ''
  const rawBuckets = Array.isArray(raw.buckets) ? raw.buckets.filter(isRecord) : []
  const buckets = rawBuckets.map(readBucket).filter((b): b is AntigravityBucketVM => b !== null)
  if (buckets.length === 0) return null
  // A bucket the card will not show does not get a say in what the group is:
  // counting a dropped bucket would misroute the group that remains
  const granted = rawBuckets.filter((b) => !isDroppedBucket(b))
  const id = groupId(serverName, granted)
  return { id, serverName, buckets: id === 'models' ? foldTiers(buckets) : buckets }
}

/** Pull the groups array out of the envelope's known nesting locations */
function extractGroups(root: unknown): unknown[] | null {
  if (!isRecord(root)) return null
  if (Array.isArray(root.groups)) return root.groups
  for (const key of ['response', 'summary']) {
    const inner = root[key]
    if (isRecord(inner) && Array.isArray(inner.groups)) return inner.groups
  }
  return null
}

/** Only an explicit `false` claims the client is gone; absent, `true` and junk stay unknown */
function readInstalled(raw: unknown): boolean | null {
  return raw === false ? false : raw === true ? true : null
}

function emptyVM(reason: string | null, installed: boolean | null = null): AntigravityQuotaVM {
  return { available: false, reason, groups: [], fetchedAt: Date.now(), installed }
}

/**
 * Turn one probe result into the card's view-model. Never throws: an
 * unparseable payload degrades to an unavailable VM so the card can say so
 * instead of rendering a half-filled frame.
 */
export function summarizeAntigravityQuota(raw: unknown): AntigravityQuotaVM {
  if (!isRecord(raw)) return emptyVM('bad-payload')
  const installed = readInstalled(raw.installed)
  if (raw.available !== true) {
    return emptyVM(
      typeof raw.reason === 'string' && raw.reason !== '' ? raw.reason : 'unavailable',
      installed,
    )
  }
  if (typeof raw.body !== 'string' || raw.body === '') return emptyVM('empty-body', installed)

  let parsed: unknown
  try {
    parsed = JSON.parse(raw.body)
  } catch {
    return emptyVM('bad-json', installed)
  }
  const rawGroups = extractGroups(parsed)
  if (rawGroups == null) return emptyVM('no-groups', installed)
  const groups = rawGroups.map(readGroup).filter((g): g is AntigravityGroupVM => g !== null)
  if (groups.length === 0) return emptyVM('no-buckets', installed)
  return { available: true, reason: null, groups, fetchedAt: Date.now(), installed }
}

/**
 * The service's response cut down to the fields the card reads, in the plain
 * `{ groups: […] }` shape — whichever envelope it arrived in.
 *
 * The main process returns and persists this instead of the raw response, so
 * whatever else the service wraps around the pools (an envelope of its own, or
 * a field a later version starts sending, such as an account identifier)
 * never reaches the renderer or `quota-cache.json` by accident. Null when
 * there is no group to keep; the caller then leaves the body as it was.
 *
 * A value is copied only with the type the summarizer reads it as, so
 * narrowing never changes what the card shows: a bucket that reads as 0%
 * before narrowing reads as 0% after.
 */
export function narrowAntigravityQuota(raw: unknown): { groups: unknown[] } | null {
  const groups = extractGroups(raw)
  if (groups == null) return null
  return {
    groups: groups.flatMap((group) => {
      if (!isRecord(group)) return []
      const buckets = Array.isArray(group.buckets) ? group.buckets : []
      return [
        {
          displayName: typeof group.displayName === 'string' ? group.displayName : '',
          buckets: buckets.flatMap((bucket) => {
            if (!isRecord(bucket)) return []
            const kept: Record<string, unknown> = {}
            // A per-model bucket's displayName is what names its row
            if (isModelBucket(bucket) && typeof bucket.displayName === 'string') kept.displayName = bucket.displayName
            for (const key of ['bucketId', 'window', 'resetTime', 'description']) {
              if (typeof bucket[key] === 'string') kept[key] = bucket[key]
            }
            if (typeof bucket.remainingFraction === 'number' && Number.isFinite(bucket.remainingFraction)) {
              kept.remainingFraction = bucket.remainingFraction
            }
            if (bucket.disabled === true) kept.disabled = true
            return [kept]
          }),
        },
      ]
    }),
  }
}

/**
 * How many grid tracks an Antigravity card takes. With two model groups it
 * lays them out side by side, which takes two tracks — but only while it is
 * the one Antigravity card on the page.
 *
 * The three clients share one allowance, so with two or three of them enabled
 * every card shows the same figures. As two-track cards in a three-column
 * grid, each one that does not fit the remaining columns drops to a row of its
 * own and leaves a column empty: the page is cut into identical bands with a
 * hole beside each. As single-track cards they sit side by side in one row
 * and leave no gap.
 */
export function antigravityCardSpan(shown: number, twoGroups: boolean): 1 | 2 {
  return shown === 1 && twoGroups ? 2 : 1
}
