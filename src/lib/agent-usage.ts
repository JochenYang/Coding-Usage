/**
 * Local AI coding-agent usage scanner.
 *
 * The heavy lifting (reading per-agent session logs) is done by the tokscale
 * CLI binary, spawned inside the Electron main process via the `tokscale:scan`
 * IPC channel. One `tokscale graph` invocation returns per-day contributions;
 * this module validates the JSON and aggregates them into today / month /
 * all-time totals, per-agent rows (plus an "other" row for unclassified
 * entries such as tokscale's synthetic rows), model/provider detail and the
 * daily series that powers the trend chart.
 *
 * Privacy: everything stays local. Only aggregated numbers cross this module —
 * never prompts, responses, or any message content.
 */
import { displayProviderName } from './provider-labels'
import { AGENT_LABELS } from './agent-labels'

/**
 * Local agent clients tracked through the tokscale scan. Ids must be valid
 * `tokscale graph --client` values; keep electron/main.ts TOKSCALE_CLIENTS in
 * sync (the same list is passed to the CLI). Order = display order.
 *
 * Deliberate exceptions, read by the main process itself and therefore absent
 * from TOKSCALE_CLIENTS (the CLI would only add an empty payload, and a client
 * with no entries is filtered out of the card anyway):
 *   - `mcode` (MiniMax Code): tokscale covers it through headless capture only
 *     → electron/minimax-code-usage.ts
 *   - `antigravity-ide` / `antigravity` / `antigravity-cli`: tokscale's own
 *     Antigravity reader covers only the CLI root and is not enabled here, so
 *     all three stores are read by the main process — one row per flavour
 *     matching its quota card
 *     → electron/antigravity-usage.ts
 *   - `qoder`: no tokscale reader exists → electron/qoder-usage.ts
 *   - `qoder-global`: the global build of Qoder keeps its own CLI/IDE session
 *     store under `~/.qoder`, billed in credits instead of tokens, so it gets
 *     its own row and its own quota
 *     → electron/qoder-usage.ts
 *   - `cindy`: Cindy runs Pi on its own agent home
 *     (`%APPDATA%/Cindy/pi-agent-home` on Windows), which tokscale's `pi`
 *     client never scans (it only reads `~/.pi`)
 *     → electron/cindy-usage.ts
 *   - `cindy-global`: the international build of Cindy (`CindyGlobal`) keeps a
 *     second agent home; it is one product but a separate row, read by the same
 *     module
 *     → electron/cindy-usage.ts
 *   - `nexon`: the personal harness Nexon has no tokscale reader; its
 *     conversations (`~/.nexon/sessions`, its trash and every named profile)
 *     are read by the main process → electron/nexon-usage.ts
 * `codebuddy` is the hybrid: tokscale scans the CLI transcripts and the CN
 * IDE store comes from electron/codebuddy-usage.ts, merged with a
 * double-count guard (see electron/main.ts).
 * The ids live here to drive the renderer's rows, labels and icons.
 */
export const AGENT_CLIENTS = [
  'codex',
  'claude',
  'kimi',
  'opencode',
  'gemini',
  'antigravity-ide',
  'antigravity',
  'antigravity-cli',
  'cursor',
  'copilot',
  'qwen',
  'trae',
  'codebuddy',
  'qoder',
  'qoder-global',
  'workbuddy',
  'cline',
  'roocode',
  'kilocode',
  'goose',
  'zed',
  'kiro',
  'augment',
  'droid',
  'amp',
  'grok',
  'dsh',
  'zcode',
  'micode',
  'pi',
  'cindy',
  'cindy-global',
  'mcode',
  'nexon',
] as const
export type AgentClientId = (typeof AGENT_CLIENTS)[number]

export interface AgentPeriodVM {
  /** input + output + cacheRead + cacheWrite (tokens, matching tokscale's totals) */
  tokens: number
  /** input-only tokens (cache excluded) */
  input: number
  output: number
  cacheRead: number
  /**
   * Prompt-cache writes. Folded into `tokens` like the other three, but kept
   * separate so the breakdown dials sum to the headline figure: without it an
   * agent whose prompts were cached writes would show parts smaller than its
   * own total with nothing accounting for the gap.
   */
  cacheWrite: number
  costUsd: number
  messages: number
  /**
   * Credits billed by a gateway that reports no tokens (Qoder's global build).
   * A separate unit on purpose: folding it into `tokens` or `costUsd` would
   * invent a token count or a price that the vendor never recorded.
   */
  credits: number
}

/** One model's usage inside a single agent (the agent × model cross-cut) */
export interface AgentModelVM {
  /** Model id as tokscale reports it (vendor prefix kept when present) */
  model: string
  today: AgentPeriodVM
  month: AgentPeriodVM
  /**
   * Calendar week so far (Monday through today). Absent on a cached summary
   * written before the week column existed — then the figure is unknown, not
   * zero, and the card shows a dash for it.
   */
  week?: AgentPeriodVM
  allTime: AgentPeriodVM
}

export interface AgentClientVM {
  client: AgentClientId
  /** True when any period has data for this client */
  exists: boolean
  today: AgentPeriodVM
  month: AgentPeriodVM
  /** Calendar week so far; absent on an old cache, see AgentModelVM.week */
  week?: AgentPeriodVM
  /**
   * The rolling last seven days (today included) — the window the overview
   * ranks agents by. Absent on an old cache, like `week`.
   */
  last7?: AgentPeriodVM
  allTime: AgentPeriodVM
  /**
   * Models this agent called, sorted by all-time tokens descending.
   *
   * Answers "which models did this agent actually request", which the flat
   * model list cannot: the same model id often arrives from several agents
   * (e.g. `deepseek-v4-flash` behind both OpenCode and Kimi Code), and those
   * rows are indistinguishable once aggregated by model alone. Entries with no
   * model id on the scan never appear here, so a client's model rows can sum
   * to slightly less than its own totals.
   */
  models: AgentModelVM[]
}

/**
 * Order the agent rows of the overview table: what is in use now comes first.
 *
 * Three keys, each descending — today's tokens, then this week's, then
 * all-time — with call counts breaking token ties (a credits-billed agent
 * reports no tokens, but its turns are real usage). So an agent used today
 * always sits above one that was not, an agent idle today but used this week
 * stays above one that has been idle for longer, and a long-idle agent with a
 * large history never takes the top spot from something in use. The registry
 * order is the final tie-break, so rows with nothing in any window keep the
 * order they always had.
 *
 * Pure: the array passed in is left alone.
 */
export function sortAgentClients(clients: AgentClientVM[]): AgentClientVM[] {
  const registryRank = new Map(AGENT_CLIENTS.map((client, index) => [client, index]))
  const windows: Array<(client: AgentClientVM) => AgentPeriodVM | undefined> = [
    (client) => client.today,
    (client) => client.week,
    (client) => client.allTime,
  ]
  return [...clients].sort((a, b) => {
    for (const window of windows) {
      const left = window(a)
      const right = window(b)
      const byTokens = (right?.tokens ?? 0) - (left?.tokens ?? 0)
      if (byTokens !== 0) return byTokens
      const byCalls = (right?.messages ?? 0) - (left?.messages ?? 0)
      if (byCalls !== 0) return byCalls
    }
    return (registryRank.get(a.client) ?? 0) - (registryRank.get(b.client) ?? 0)
  })
}

/** tokens/cost for one model or provider label (analysis views) */
export interface CostSliceVM {
  label: string
  tokens: number
  input: number
  output: number
  cacheRead: number
  costUsd: number
  /** True when at least one contributing entry was priced from the model catalog */
  priced: boolean
}

/** One day in the aggregate daily series (powers the trend / stacked charts) */
export interface DayPointVM {
  /** Local calendar day key, YYYY-MM-DD — absent on legacy archived points */
  day?: string
  label: string
  /** input + output + cacheRead + cacheWrite */
  value: number
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  /** Session-active milliseconds attributed to this day (tok/s denominator) */
  activeTimeMs: number
  /** Message (call) count recorded for this day */
  messages: number
  /**
   * Credits billed this day by a gateway that reports no tokens (Qoder global).
   * A series of its own on the trends page — a separate unit by the plan
   * decision (docs/plans/qoder-global-usage.md): no public exchange rate, so it
   * is never converted to USD, and zero token counters mean it must not be
   * folded into `value`. Fallback series (daily archive, snapshots) have none.
   */
  credits: number
}

/** One model's own daily output series, for the per-model split view */
export interface ModelDailySeriesVM {
  model: string
  /** Total tokens across the whole span, used for ranking */
  tokens: number
  /**
   * Input tokens per day, aligned with `dailySeries`.
   *
   * Kept so a per-model figure can honour the "no cache" display mode
   * (`input + output`).
   */
  input: number[]
  /**
   * Cache-read tokens per day, aligned with `dailySeries`.
   *
   * Cache writes are not stored: a row's `total` is the sum of all four kinds,
   * so writes are exactly `total - input - output - cacheRead`. With these
   * three a model filter keeps the day-level split — and the hit rate —
   * instead of lumping the cache into the input. Absent on a cache written
   * before it existed; the loader derives it there.
   */
  cacheRead: number[]
  /** Output tokens per day, aligned index-by-index with `dailySeries` */
  output: number[]
  /** Message count per day, aligned with `dailySeries` */
  messages: number[]
  /** Tokens per day (all kinds), aligned with `dailySeries` */
  total: number[]
}

/** Price table that produced this scan's cost figures */
export interface PricingMetaVM {
  source: 'models.dev' | 'openrouter' | 'builtin'
  fetchedAt: number
  generatedAt?: string
  modelCount: number
}

/** Token coverage of the price table for the current month */
export interface PriceCoverageVM {
  /** Tokens whose model had no price and no usable cost from the scan */
  monthUnknownTokens: number
  /** Tokens priced outside our catalogue (tokscale's own fallback) */
  monthFallbackTokens: number
}

export interface AgentUsageVM {
  clients: AgentClientVM[]
  /** Unclassified contributions (missing/synthetic client ids) — keeps the
   *  per-agent rows summing to the real totals */
  other: { today: AgentPeriodVM; month: AgentPeriodVM; week?: AgentPeriodVM; all: AgentPeriodVM } | null
  todayTotal: AgentPeriodVM
  monthTotal: AgentPeriodVM
  /** Calendar week so far (Monday through today); absent on an old cache */
  weekTotal?: AgentPeriodVM
  allTimeTotal: AgentPeriodVM
  todayByModel: CostSliceVM[]
  monthCostByProvider: CostSliceVM[]
  monthCostByModel: CostSliceVM[]
  /**
   * The rolling last seven days (today included) by agent — the token figures
   * the distribution card's shares are taken of — and the period total. Absent
   * on a cached summary written before the window existed.
   *
   * By agent, not by the model's router like `monthCostByProvider`: every
   * entry names its agent, so these slices add up to the period total, and
   * they line up with the rows of the usage table.
   */
  last7ByAgent?: CostSliceVM[]
  last7Total?: AgentPeriodVM
  /** per-day total tokens (oldest first) — powers the trend chart */
  dailySeries: DayPointVM[]
  /**
   * Per-model daily breakdown, aligned to `dailySeries` by index. Empty when
   * the scan carries no model ids. Sorted by total tokens descending.
   */
  modelDaily: ModelDailySeriesVM[]
  /** Client ids whose scan failed in the degraded per-client fallback; null when clean */
  skippedClients: string[] | null
  /** Per-client failure reason keyed by client id (mirrors skippedClients); absent on old payloads */
  skippedDetails?: Record<string, string>
  scannedAt: number | null
  /**
   * Scan failure reason; `EMPTY_SCAN_REASON` when the scan succeeded but found
   * nothing. Non-null together with data means the main process served stored
   * history after a failed scan — the figures are stale, not empty.
   */
  error: string | null
  loading?: boolean
  /** Which price table priced this scan; null on old cached payloads */
  pricing: PricingMetaVM | null
  /** Month token coverage of the price table */
  priceCoverage: PriceCoverageVM
}

function zero(): AgentPeriodVM {
  return { tokens: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costUsd: 0, messages: 0, credits: 0 }
}

function numberOr(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** Per-day contribution entry from `tokscale graph` */
interface GraphContribution {
  date: string
  totals: { tokens?: number; cost?: number; messages?: number; credits?: number }
  tokenBreakdown?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number }
  /**
   * Session-active milliseconds for the day. tokscale reports this per
   * contribution (day), never per client, so it cannot be attributed to a
   * single model exactly; `buildModelRows` splits it pro-rata by call count.
   */
  activeTimeMs?: number
  clients?: {
    client?: string
    modelId?: string
    providerId?: string
    tokens?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number; reasoning?: number }
    cost?: number
    messages?: number
    /** Credits billed by a vendor that reports no tokens (see AgentPeriodVM) */
    credits?: number
    /** Set by the main process when repriced from the shared price table */
    priced?: boolean
  }[]
}

interface SliceAgg extends AgentPeriodVM {}

function addSlice(map: Map<string, SliceAgg>, key: string, p: AgentPeriodVM): void {
  const hit = map.get(key) ?? zero()
  map.set(key, {
    tokens: hit.tokens + p.tokens,
    input: hit.input + p.input,
    output: hit.output + p.output,
    cacheRead: hit.cacheRead + p.cacheRead,
    cacheWrite: hit.cacheWrite + p.cacheWrite,
    costUsd: hit.costUsd + p.costUsd,
    messages: hit.messages + p.messages,
    credits: hit.credits + p.credits,
  })
}

function makePeriod(parts: {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  cost: number
  messages: number
  credits: number
}): AgentPeriodVM {
  return {
    tokens: parts.input + parts.output + parts.cacheRead + parts.cacheWrite,
    input: parts.input,
    output: parts.output,
    cacheRead: parts.cacheRead,
    cacheWrite: parts.cacheWrite,
    costUsd: parts.cost,
    messages: parts.messages,
    credits: parts.credits,
  }
}

/** Day-level totals carry no breakdown inside `totals` — use tokenBreakdown */
function dayPeriod(
  totals: { tokens?: number; cost?: number; messages?: number; credits?: number },
  breakdown?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number },
): AgentPeriodVM {
  return makePeriod({
    input: numberOr(breakdown?.input),
    output: numberOr(breakdown?.output),
    cacheRead: numberOr(breakdown?.cacheRead),
    cacheWrite: numberOr(breakdown?.cacheWrite),
    cost: numberOr(totals.cost),
    messages: numberOr(totals.messages),
    credits: numberOr(totals.credits),
  })
}

/** Per-client-entry period from its tokens object */
function entryPeriod(e: {
  tokens?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number }
  cost?: number
  messages?: number
  credits?: number
}): AgentPeriodVM {
  return makePeriod({
    input: numberOr(e.tokens?.input),
    output: numberOr(e.tokens?.output),
    cacheRead: numberOr(e.tokens?.cacheRead),
    cacheWrite: numberOr(e.tokens?.cacheWrite),
    cost: numberOr(e.cost),
    messages: numberOr(e.messages),
    credits: numberOr(e.credits),
  })
}

function toSlice(list: [string, SliceAgg][], priced?: Map<string, boolean>): CostSliceVM[] {
  return list.map(([label, v]) => ({
    label,
    tokens: v.tokens,
    input: v.input,
    output: v.output,
    cacheRead: v.cacheRead,
    costUsd: v.costUsd,
    priced: priced?.get(label) ?? false,
  }))
}

/** Provider slices render the friendly router name (raw id when unmapped) */
function toProviderSlice(list: [string, SliceAgg][]): CostSliceVM[] {
  // Provider aggregates mix catalog-priced and tokscale-native costs, so the
  // unpriced label does not apply here — a zero simply renders as "—".
  return list.map(([id, v]) => ({
    label: displayProviderName(id),
    tokens: v.tokens,
    input: v.input,
    output: v.output,
    cacheRead: v.cacheRead,
    costUsd: v.costUsd,
    priced: true,
  }))
}

function sortedByTokens(list: [string, SliceAgg][], priced?: Map<string, boolean>): CostSliceVM[] {
  return toSlice(list, priced).sort((a, b) => b.tokens - a.tokens)
}

function sortedByCost(list: [string, SliceAgg][], priced?: Map<string, boolean>): CostSliceVM[] {
  return toSlice(list, priced).sort((a, b) => b.costUsd - a.costUsd)
}

function sortedByProviderCost(list: [string, SliceAgg][]): CostSliceVM[] {
  return toProviderSlice(list).sort((a, b) => b.costUsd - a.costUsd)
}

/**
 * Sentinel for "the scan ran and found nothing". A shared constant because the
 * usage card treats it as an empty state rather than an error — the two sides
 * must not drift apart on the literal.
 */
export const EMPTY_SCAN_REASON = 'no data'

function emptyVM(
  error: string | null,
  skippedClients: string[] | null = null,
  skippedDetails?: Record<string, string>,
  pricing: PricingMetaVM | null = null,
): AgentUsageVM {
  return {
    clients: AGENT_CLIENTS.map((c) => ({
      client: c,
      exists: false,
      today: zero(),
      month: zero(),
      week: zero(),
      allTime: zero(),
      models: [],
    })),
    other: null,
    todayTotal: zero(),
    monthTotal: zero(),
    weekTotal: zero(),
    allTimeTotal: zero(),
    todayByModel: [],
    monthCostByProvider: [],
    monthCostByModel: [],
    dailySeries: [],
    modelDaily: [],
    skippedClients,
    skippedDetails,
    scannedAt: null,
    error,
    pricing,
    priceCoverage: { monthUnknownTokens: 0, monthFallbackTokens: 0 },
  }
}

function addPeriod(a: AgentPeriodVM, b: AgentPeriodVM): AgentPeriodVM {
  return {
    tokens: a.tokens + b.tokens,
    input: a.input + b.input,
    output: a.output + b.output,
    cacheRead: a.cacheRead + b.cacheRead,
    cacheWrite: a.cacheWrite + b.cacheWrite,
    costUsd: a.costUsd + b.costUsd,
    messages: a.messages + b.messages,
    credits: a.credits + b.credits,
  }
}

/** Narrow the price-table descriptor attached by the main process */
export function readPricingMeta(value: unknown): PricingMetaVM | null {
  if (value == null || typeof value !== 'object') return null
  const meta = value as Record<string, unknown>
  const source = meta.source
  if (source !== 'models.dev' && source !== 'openrouter' && source !== 'builtin') return null
  if (typeof meta.fetchedAt !== 'number' || !Number.isFinite(meta.fetchedAt)) return null
  if (typeof meta.modelCount !== 'number' || !Number.isFinite(meta.modelCount)) return null
  return {
    source,
    fetchedAt: meta.fetchedAt,
    ...(typeof meta.generatedAt === 'string' ? { generatedAt: meta.generatedAt } : {}),
    modelCount: meta.modelCount,
  }
}

/**
 * Turn the raw `tokscale:scan` IPC payload (one `graph` data set with
 * `contributions[]`) into the view model. Never throws: malformed input falls
 * back to an empty-but-typed view so the UI can render honest empty/error
 * states instead of crashing.
 *
 * `error` and usable data may coexist: when a scan fails the main process
 * serves stored history and reports the failure alongside it, so the card
 * shows the last-known numbers with a stale notice instead of an empty state.
 * An `error` with no contributions is still the real error state.
 */
export function summarizeScan(raw: unknown): AgentUsageVM {
  if (!raw || typeof raw !== 'object') return emptyVM(null)
  const root = raw as {
    daily?: unknown
    error?: string
    skippedClients?: unknown
    skippedDetails?: unknown
    scannedAt?: unknown
    pricing?: unknown
  }
  const pricing = readPricingMeta(root.pricing)
  const skippedClients = Array.isArray(root.skippedClients)
    ? root.skippedClients.filter((c): c is string => typeof c === 'string')
    : null
  const skippedDetails =
    root.skippedDetails != null && typeof root.skippedDetails === 'object' && !Array.isArray(root.skippedDetails)
      ? Object.fromEntries(
          Object.entries(root.skippedDetails).filter(
            (e): e is [string, string] => typeof e[0] === 'string' && typeof e[1] === 'string',
          ),
        )
      : undefined
  // Kept (not short-circuited) because the payload may also carry stored
  // history: a failure with history renders data plus a stale notice.
  const scanError = typeof root.error === 'string' && root.error ? root.error : null

  const daily = (root.daily ?? {}) as { contributions?: unknown }
  const contribs: GraphContribution[] = (Array.isArray(daily.contributions) ? daily.contributions : [])
    .filter(
      (c): c is GraphContribution => !!c && typeof c === 'object' && typeof (c as GraphContribution).date === 'string',
    )
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  // No contributions is an empty state, not a failure — unless the scan itself
  // failed, which is the real error state (there is no history to show).
  if (contribs.length === 0) {
    return emptyVM(scanError ?? EMPTY_SCAN_REASON, skippedClients, skippedDetails, pricing)
  }

  // Buckets anchor to the REAL local date, not "the last row": a dataset that
  // ends yesterday (no usage today yet) must show 0 for today, not relabel
  // yesterday as today — and must not write yesterday's numbers into today's
  // daily archive.
  const todayStr = todayKey()
  const monthPrefix = todayStr.slice(0, 7)

  // Two week windows, anchored to the real local date like today and this
  // month are. The calendar week (Monday through today) is the usage table's
  // "this week" column; the rolling seven days (today included) is what the
  // distribution card's shares are taken of. ISO weeks start on Monday.
  const weekStart = weekStartKey(todayStr)
  const last7Start = shiftDayKey(todayStr, 6)
  const window = (date: string) => ({
    isToday: date === todayStr,
    isMonthDay: date.startsWith(monthPrefix),
    // A key from the future (clock skew) belongs to neither week
    isWeekDay: date >= weekStart && date <= todayStr,
    isLast7Day: date >= last7Start && date <= todayStr,
  })

  let todayTotal = zero()
  let monthTotal = zero()
  let weekTotal = zero()
  let last7Total = zero()
  let allTimeTotal = zero()
  // Month-level price coverage: tokens not repriced from our table, and the
  // subset of those with no usable cost at all (the displayed total is then a
  // known-cost floor rather than a full bill).
  let monthFallbackTokens = 0
  let monthUnknownTokens = 0
  let otherAll: AgentPeriodVM = zero()
  let otherMonth: AgentPeriodVM = zero()
  let otherWeek: AgentPeriodVM = zero()
  let otherToday: AgentPeriodVM = zero()

  const monthByClient = new Map<string, SliceAgg>()
  const allByClient = new Map<string, SliceAgg>()
  const weekByClient = new Map<string, SliceAgg>()
  const todayByClient = new Map<string, SliceAgg>()
  const todayByModel = new Map<string, SliceAgg>()
  const monthByProvider = new Map<string, SliceAgg>()
  const last7ByAgent = new Map<string, SliceAgg>()
  const monthByModel = new Map<string, SliceAgg>()
  // Catalog-priced flags per model label (an entry counts as priced when the
  // main process repriced it; tokscale-native costs stay unpriced)
  const todayModelPriced = new Map<string, boolean>()
  const monthModelPriced = new Map<string, boolean>()
  // Agent × model cross-cut, keyed by client then model id. Kept for every
  // period a row needs (today/week/month) plus all-time, because the card lets
  // a user expand an agent and read its models under the same columns.
  const modelsByClient = new Map<
    string,
    Map<string, { today: SliceAgg; month: SliceAgg; week: SliceAgg; all: SliceAgg }>
  >()

  /** Record one entry into the agent × model buckets */
  const addAgentModel = (
    owner: string,
    model: string,
    period: AgentPeriodVM,
    isToday: boolean,
    isWeekDay: boolean,
    isMonthDay: boolean,
  ): void => {
    let perClient = modelsByClient.get(owner)
    if (!perClient) {
      perClient = new Map()
      modelsByClient.set(owner, perClient)
    }
    let row = perClient.get(model)
    if (!row) {
      row = { today: zero(), month: zero(), week: zero(), all: zero() }
      perClient.set(model, row)
    }
    row.all = addPeriod(row.all, period)
    if (isMonthDay) row.month = addPeriod(row.month, period)
    if (isWeekDay) row.week = addPeriod(row.week, period)
    if (isToday) row.today = addPeriod(row.today, period)
  }

  for (let i = 0; i < contribs.length; i++) {
    const c = contribs[i]
    const { isToday, isMonthDay, isWeekDay, isLast7Day } = window(c.date)
    const p = dayPeriod(c.totals, c.tokenBreakdown)
    allTimeTotal = addPeriod(allTimeTotal, p)
    if (isLast7Day) last7Total = addPeriod(last7Total, p)
    if (isWeekDay) weekTotal = addPeriod(weekTotal, p)
    if (isMonthDay) monthTotal = addPeriod(monthTotal, p)
    if (isToday) todayTotal = addPeriod(todayTotal, p)
    // After the loop the `p` for today is recomputed from clients below —
    // day totals equal the sum of its client rows, except unclassified rows
    // (synthetic) which are captured in `other`.
    if (isToday) {
      let dayFromClients = zero()
      for (const e of c.clients ?? []) {
        const period = entryPeriod(e)
        dayFromClients = addPeriod(dayFromClients, period)
        if (isMonthDay && e.priced !== true) {
          monthFallbackTokens += period.tokens
          if (!(numberOr(e.cost) > 0)) monthUnknownTokens += period.tokens
        }
        const owner = typeof e.client === 'string' && e.client ? e.client : '__other__'
        // Unclassified entries take the same route as the historical branch:
        // straight into the "other" buckets. They stay out of dayFromClients
        // so the diff below only captures the synthetic totals-vs-clients gap.
        if (owner === '__other__') {
          otherToday = addPeriod(otherToday, period)
          otherWeek = addPeriod(otherWeek, period)
          otherAll = addPeriod(otherAll, period)
          if (isMonthDay) otherMonth = addPeriod(otherMonth, period)
          continue
        }
        addSlice(todayByClient, owner, period)
        // All-time buckets live here (not just in the non-today branch):
        // today is part of the cumulative totals too
        addSlice(allByClient, owner, period)
        addSlice(weekByClient, owner, period)
        addSlice(last7ByAgent, owner, period)
        const model = typeof e.modelId === 'string' && e.modelId ? e.modelId : undefined
        if (model) {
          addSlice(todayByModel, model, period)
          if (e.priced === true) todayModelPriced.set(model, true)
          addAgentModel(owner, model, period, true, true, isMonthDay)
        }
        // Today always sits inside the current month and both week windows:
        // feed those buckets too, otherwise every "本周"/"本月" figure and the
        // distribution donut silently exclude today's spend until tomorrow.
        const provider = typeof e.providerId === 'string' && e.providerId ? e.providerId : undefined
        if (isMonthDay) {
          addSlice(monthByClient, owner, period)
          if (provider) addSlice(monthByProvider, provider, period)
          if (model) {
            addSlice(monthByModel, model, period)
            if (e.priced === true) monthModelPriced.set(model, true)
          }
        }
      }
      // Unclassified balance for today (synthetic rows are in totals.tokens
      // but not in any client entry)
      const dayOther = subtract(p, dayFromClients)
      otherToday = addPeriod(otherToday, dayOther)
      otherWeek = addPeriod(otherWeek, dayOther)
      otherAll = addPeriod(otherAll, dayOther)
      otherMonth = addPeriod(otherMonth, dayOther)
    } else {
      for (const e of c.clients ?? []) {
        const period = entryPeriod(e)
        if (isMonthDay && e.priced !== true) {
          monthFallbackTokens += period.tokens
          if (!(numberOr(e.cost) > 0)) monthUnknownTokens += period.tokens
        }
        const owner = typeof e.client === 'string' && e.client ? e.client : '__other__'
        if (owner === '__other__') {
          otherAll = addPeriod(otherAll, period)
          if (isWeekDay) otherWeek = addPeriod(otherWeek, period)
          if (isMonthDay) otherMonth = addPeriod(otherMonth, period)
          continue
        }
        addSlice(allByClient, owner, period)
        if (isWeekDay) addSlice(weekByClient, owner, period)
        if (isLast7Day) addSlice(last7ByAgent, owner, period)
        if (isMonthDay) addSlice(monthByClient, owner, period)
        const provider = typeof e.providerId === 'string' && e.providerId ? e.providerId : undefined
        const model = typeof e.modelId === 'string' && e.modelId ? e.modelId : undefined
        if (isMonthDay && provider) addSlice(monthByProvider, provider, period)
        if (isMonthDay && model) {
          addSlice(monthByModel, model, period)
          if (e.priced === true) monthModelPriced.set(model, true)
        }
        if (model) addAgentModel(owner, model, period, false, isWeekDay, isMonthDay)
      }
    }
  }

  const clients: AgentClientVM[] = AGENT_CLIENTS.map((c) => {
    const today = todayByClient.get(c) ?? zero()
    const month = monthByClient.get(c) ?? zero()
    const week = weekByClient.get(c) ?? zero()
    const all = allByClient.get(c) ?? zero()
    // Ranked by all-time tokens so the heaviest model of each agent reads first
    // under every period column. Call count is the tie-break: token-zero rows
    // (credits-billed turns) would otherwise fall back to first-seen order,
    // which puts the longest-unused model on top.
    const models: AgentModelVM[] = [...(modelsByClient.get(c) ?? new Map()).entries()]
      .map(([model, row]) => ({ model, today: row.today, month: row.month, week: row.week, allTime: row.all }))
      .sort((a, b) => b.allTime.tokens - a.allTime.tokens || b.allTime.messages - a.allTime.messages)
    return {
      client: c,
      // Message-only clients exist too: credits-billed agents (Qoder CN's
      // first-party models) report no token counters, but their calls are
      // still real usage.
      exists:
        today.tokens + month.tokens + all.tokens > 0 ||
        today.messages + month.messages + all.messages > 0,
      today,
      month,
      week,
      // The agent slices of the distribution are accumulated by client id and
      // only labelled at the end, so each agent's own last seven days is here
      last7: last7ByAgent.get(c) ?? zero(),
      allTime: all,
      models,
    }
  })

  // Per-model daily accumulation. Built alongside the day series (not in a
  // second pass) so both stay index-aligned with `contribs` by construction.
  const modelDays = new Map<
    string,
    { input: number[]; cacheRead: number[]; output: number[]; messages: number[]; total: number[] }
  >()

  const dailySeries = contribs.map((c) => {
    return {
      day: c.date,
      label: c.date.slice(5),
      value: numberOr(c.totals.tokens),
      input: numberOr(c.tokenBreakdown?.input),
      output: numberOr(c.tokenBreakdown?.output),
      cacheRead: numberOr(c.tokenBreakdown?.cacheRead),
      cacheWrite: numberOr(c.tokenBreakdown?.cacheWrite),
      activeTimeMs: numberOr(c.activeTimeMs),
      messages: numberOr(c.totals.messages),
      credits: numberOr(c.totals.credits),
    }
  })

  // Fill the per-model matrices now that the day count is known: every model
  // gets a row as long as the whole span, zero-filled on days it was unused
  // (a sparse row would silently shift one model's data onto another's days).
  for (const [i, c] of contribs.entries()) {
    for (const e of c.clients ?? []) {
      const model = typeof e.modelId === 'string' && e.modelId ? e.modelId : null
      if (!model) continue
      let row = modelDays.get(model)
      if (!row) {
        row = {
          input: new Array(contribs.length).fill(0),
          cacheRead: new Array(contribs.length).fill(0),
          output: new Array(contribs.length).fill(0),
          messages: new Array(contribs.length).fill(0),
          total: new Array(contribs.length).fill(0),
        }
        modelDays.set(model, row)
      }
      const t =
        numberOr(e.tokens?.input) +
        numberOr(e.tokens?.output) +
        numberOr(e.tokens?.cacheRead) +
        numberOr(e.tokens?.cacheWrite)
      row.input[i] += numberOr(e.tokens?.input)
      row.cacheRead[i] += numberOr(e.tokens?.cacheRead)
      row.output[i] += numberOr(e.tokens?.output)
      row.messages[i] += numberOr(e.messages)
      row.total[i] += t
    }
  }

  const modelDaily: ModelDailySeriesVM[] = [...modelDays.entries()]
    .map(([model, row]) => ({
      model,
      tokens: row.total.reduce((s, v) => s + v, 0),
      input: row.input,
      cacheRead: row.cacheRead,
      output: row.output,
      messages: row.messages,
      total: row.total,
    }))
    .sort((a, b) => b.tokens - a.tokens)

  return {
    // The table reads as "what is in use now" rather than as the registry order
    clients: sortAgentClients(clients),
    other:
      otherToday.tokens > 0 ||
      otherWeek.tokens > 0 ||
      otherMonth.tokens > 0 ||
      otherAll.tokens > 0 ||
      // A credits-only bucket (no tokens anywhere) is still real usage
      otherToday.credits > 0 ||
      otherWeek.credits > 0 ||
      otherMonth.credits > 0 ||
      otherAll.credits > 0
        ? { today: otherToday, month: otherMonth, week: otherWeek, all: otherAll }
        : null,
    todayTotal,
    monthTotal,
    weekTotal,
    allTimeTotal,
    todayByModel: sortedByTokens([...todayByModel.entries()], todayModelPriced),
    monthCostByProvider: sortedByProviderCost([...monthByProvider.entries()]),
    last7ByAgent: sortedByTokens(
      [...last7ByAgent.entries()].map(
        ([id, value]): [string, SliceAgg] => [AGENT_LABELS[id as AgentClientId] ?? id, value],
      ),
    ),
    last7Total,
    // Models sort by cost so the ranking answers "where did the money go";
    // catalog-unpriced models (cost 0) sink to the bottom but stay listed in
    // full with the unpriced label instead of being cut off.
    monthCostByModel: sortedByCost([...monthByModel.entries()], monthModelPriced),
    dailySeries,
    modelDaily,
    skippedClients,
    skippedDetails,
    // The real scan time from the main process (the stamp of the request that
    // produced this payload, shared by overlapping callers of that scan).
    // Undatable payloads stay null (no as-of shown) rather than pretending
    // "now" — a missing stamp must not fake freshness.
    scannedAt:
      typeof root.scannedAt === 'number' && Number.isFinite(root.scannedAt)
        ? root.scannedAt
        : null,
    error: scanError,
    pricing,
    priceCoverage: { monthUnknownTokens, monthFallbackTokens },
  }
}

/** period p minus b, clamped at zero */
function subtract(a: AgentPeriodVM, b: AgentPeriodVM): AgentPeriodVM {
  return {
    tokens: Math.max(0, a.tokens - b.tokens),
    input: Math.max(0, a.input - b.input),
    output: Math.max(0, a.output - b.output),
    cacheRead: Math.max(0, a.cacheRead - b.cacheRead),
    cacheWrite: Math.max(0, a.cacheWrite - b.cacheWrite),
    costUsd: Math.max(0, a.costUsd - b.costUsd),
    messages: Math.max(0, a.messages - b.messages),
    credits: Math.max(0, a.credits - b.credits),
  }
}

/**
 * Apply the user's accounting mode to a period's headline token figure:
 * 'all' counts cache reads too, 'no-cache' counts input+output only.
 */
export function displayTokens(p: AgentPeriodVM, mode: 'all' | 'no-cache'): number {
  return mode === 'no-cache' ? p.input + p.output : p.tokens
}

/**
 * Mode-aware day total matching displayTokens semantics: the input+output
 * (+cache) breakdown sum, never the raw `totals.tokens` field, which can
 * drift from the breakdown (reasoning tokens etc.) and would make per-day
 * views disagree with the headline totals.
 */
export function displayDayTokens(
  p: { input: number; output: number; cacheRead?: number; cacheWrite?: number },
  mode: 'all' | 'no-cache',
): number {
  return mode === 'no-cache' ? p.input + p.output : p.input + p.output + (p.cacheRead ?? 0) + (p.cacheWrite ?? 0)
}

// ===== daily archive (fallback so history survives without graph) =====

const DAILY_KEY = 'coding-usage.agentUsage.daily'
const DAILY_RETENTION_DAYS = 90

/**
 * Local calendar day as `YYYY-MM-DD` — the key the scan's `date` field uses.
 * Exported for the trends grid, which is carried up to this day.
 */
export function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`
}

/** Local calendar day key (YYYY-MM-DD) `daysBack` days before `dayKey` */
function shiftDayKey(dayKey: string, daysBack: number): string {
  const [year, month, day] = dayKey.split('-').map(Number)
  const d = new Date(year, month - 1, day)
  d.setDate(d.getDate() - daysBack)
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`
}

/**
 * Key of the Monday of the week `dayKey` falls in (ISO weeks start on
 * Monday). The "this week" column spans that day through today.
 */
function weekStartKey(dayKey: string): string {
  const [year, month, day] = dayKey.split('-').map(Number)
  // getDay(): 0 is Sunday, which is the last day of the week — six days back
  const sinceMonday = (new Date(year, month - 1, day).getDay() + 6) % 7
  return shiftDayKey(dayKey, sinceMonday)
}

function loadDaily(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DAILY_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (parsed != null && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, number>
      }
    }
  } catch {
    // corrupted → start clean
  }
  return {}
}

/** Upsert today's total token consumption, pruning entries older than 90 days */
export function archiveDailyUsage(todayTokens: number): void {
  if (todayTokens <= 0) return
  const store = loadDaily()
  store[todayKey()] = todayTokens
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - DAILY_RETENTION_DAYS)
  const cutoffKey = `${cutoff.getFullYear()}-${`${cutoff.getMonth() + 1}`.padStart(2, '0')}-${`${cutoff.getDate()}`.padStart(2, '0')}`
  for (const key of Object.keys(store)) {
    if (key < cutoffKey) delete store[key]
  }
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(store))
  } catch {
    // best-effort
  }
}

/**
 * Daily total-token series from the local archive (oldest first).
 *
 * Each point carries its real calendar date so the trends page can densify this
 * series exactly like the scan's; without it the fallback would silently keep
 * meaning "the last N recorded days".
 */
export function getDailyUsageSeries(days: number): { day: string; label: string; value: number }[] {
  const store = loadDaily()
  const out: { day: string; label: string; value: number }[] = []
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const key = `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`
    const value = store[key]
    if (value != null && value > 0) {
      out.push({
        day: key,
        label: `${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`,
        value,
      })
    }
  }
  return out
}
