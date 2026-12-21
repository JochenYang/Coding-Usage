import type { ProviderDef, UsageMetric } from '../types'
import { zhCN } from '../i18n/dict.zh-CN'
import { enUS } from '../i18n/dict.en-US'
import type { Locale } from '../i18n/types'

const DICTS = { 'zh-CN': zhCN, 'en-US': enUS } as const

/**
 * OpenKodo subscription quota (https://openkodo.ai/docs/api#订阅额度查询供插件使用).
 *
 * The API key (`ok_live_…`) is the only credential: the usage endpoint
 * identifies the account from the Bearer token and returns the same meters
 * the console shows — a 5-hour window, a 7-day window and the monthly plan
 * share, each a 0-100 USED percentage with an ISO reset time. The request
 * guardrail (`requests_5h` / `model_window`) is part of the payload too; it is
 * a request count rather than a quota share and is not shown as a window.
 *
 * Each percentage has a credit-ratio fallback (`cost_*_micros` /
 * `credits_per_*_micros`), mirrored from the official `openkodo` plugin, so a
 * payload without the `*_pct` fields still renders. A window with neither is
 * omitted rather than painted as 0%.
 */

const USAGE_URL = 'https://api.openkodo.ai/api/plugin/usage'

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

interface OpenkodoBody {
  plan?: unknown
  plan_used_pct?: unknown
  window_5h_used_pct?: unknown
  window_7d_used_pct?: unknown
  resets_5h_at?: unknown
  resets_7d_at?: unknown
  period_end?: unknown
  oldest_5h?: unknown
  oldest_7d?: unknown
  cost_5h_micros?: unknown
  credits_per_5h_micros?: unknown
  cost_7d_micros?: unknown
  credits_per_week_micros?: unknown
  credits_remaining_micros?: unknown
  credits_included_micros?: unknown
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function clampPercent(v: number): number {
  return Math.max(0, Math.min(100, v))
}

/** ISO string, epoch seconds or epoch milliseconds → epoch ms */
function timeMs(v: unknown): number | null {
  const n = num(v)
  if (n != null) return n < 1e12 ? n * 1000 : n
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Date.parse(v)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** Documented `*_used_pct` first, then the used/limit credit ratio */
function pctOf(body: OpenkodoBody, field: keyof OpenkodoBody, used: unknown, limit: unknown): number | null {
  const pct = num(body[field])
  if (pct != null) return clampPercent(pct)
  const u = num(used)
  const l = num(limit)
  if (u != null && l != null && l > 0) return clampPercent((100 * u) / l)
  return null
}

/** `resets_*_at` when present, else the block start plus the window length */
function blockEnd(resets: unknown, oldest: unknown, spanMs: number): number | undefined {
  const end = timeMs(resets)
  if (end != null) return end
  const start = timeMs(oldest)
  return start != null ? start + spanMs : undefined
}

export const openkodo: ProviderDef = {
  id: 'openkodo',
  name: 'OpenKodo',
  accent: 'from-orange-500 to-amber-500',
  logo: 'openkodo',
  tagline: (t) => t.providers.openkodo.tagline,
  docsUrl: 'https://openkodo.ai/docs/api',
  keyUrl: 'https://openkodo.ai/dashboard',
  buildRequest(key) {
    return {
      url: USAGE_URL,
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    }
  },
  async parseResponse(json, ctx) {
    const t = DICTS[(ctx?.locale as Locale | undefined) ?? 'zh-CN']
    const errs = t.providerErrors
    if (json == null || typeof json !== 'object' || Array.isArray(json)) throw new Error(errs.badResponse)
    const body = json as OpenkodoBody

    const metrics: UsageMetric[] = []

    const pct5h = pctOf(body, 'window_5h_used_pct', body.cost_5h_micros, body.credits_per_5h_micros)
    if (pct5h != null) {
      metrics.push({
        id: 'openkodo-5h',
        label: t.windows.fiveHour,
        kind: 'percent',
        percent: pct5h,
        resetsAt: blockEnd(body.resets_5h_at, body.oldest_5h, FIVE_HOURS_MS),
      })
    }

    const pct7d = pctOf(body, 'window_7d_used_pct', body.cost_7d_micros, body.credits_per_week_micros)
    if (pct7d != null) {
      metrics.push({
        id: 'openkodo-7d',
        label: t.windows.weeklyPlan,
        kind: 'percent',
        percent: pct7d,
        resetsAt: blockEnd(body.resets_7d_at, body.oldest_7d, SEVEN_DAYS_MS),
      })
    }

    // Plan share: the included-vs-remaining credit ratio when no percentage was sent
    const included = num(body.credits_included_micros)
    const remaining = num(body.credits_remaining_micros)
    const planUsed = included != null && remaining != null ? included - remaining : null
    const pctPlan = pctOf(body, 'plan_used_pct', planUsed, body.credits_included_micros)
    if (pctPlan != null) {
      const end = timeMs(body.period_end)
      metrics.push({
        id: 'openkodo-plan',
        label: t.windows.planQuota,
        kind: 'percent',
        percent: pctPlan,
        resetsAt: end ?? undefined,
      })
    }

    if (metrics.length === 0) throw new Error(errs.noQuotaData)
    return metrics
  },
}
