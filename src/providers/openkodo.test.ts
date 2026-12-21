import { describe, expect, it } from 'vitest'
import { openkodo } from './openkodo'

/**
 * The plugin usage endpoint (openkodo.ai/docs/api) is documented; the fixture
 * below is its published example payload. Fields are read by name, with the
 * official plugin's credit-ratio fallback when a `*_used_pct` field is absent.
 */

const SAMPLE = {
  api_version: 1,
  plan: 'Pro',
  plan_code: 'pro',
  credits_remaining_micros: 201731189,
  credits_included_micros: 250000000,
  credits_per_5h_micros: 37500000,
  cost_5h_micros: 35400000,
  credits_per_week_micros: 75000000,
  cost_7d_micros: 28968811,
  requests_5h: 9056,
  requests_limit_5h: 140000,
  model_window: { model: 'deepseek-v4.1-flash-1017', used: 9056, limit: 140000 },
  model_windows: [{ model: 'deepseek-v4.1-flash-1017', used: 9056, limit: 140000 }],
  plan_used_pct: 19.3,
  window_5h_used_pct: 94.4,
  window_7d_used_pct: 38.6,
  resets_5h_at: '2026-11-30T16:11:44Z',
  resets_7d_at: '2026-12-07T10:02:22Z',
  period_end: '2026-12-20T10:02:22Z',
  usage: { requests: 0, input_tokens: 0, output_tokens: 0, cost_micros: 0 },
}

describe('openkodo adapter', () => {
  it('sends the key as a Bearer token to the plugin usage endpoint', () => {
    expect(openkodo.buildRequest('ok_live_test')).toEqual({
      url: 'https://api.openkodo.ai/api/plugin/usage',
      headers: { Authorization: 'Bearer ok_live_test', Accept: 'application/json' },
    })
  })

  it('maps the documented usage payload to the three windows', async () => {
    const metrics = await openkodo.parseResponse(SAMPLE, { locale: 'zh-CN' })
    expect(metrics.map((m) => [m.id, m.percent])).toEqual([
      ['openkodo-5h', 94.4],
      ['openkodo-7d', 38.6],
      ['openkodo-plan', 19.3],
    ])
    expect(metrics.map((m) => m.resetsAt)).toEqual([
      Date.parse('2026-11-30T16:11:44Z'),
      Date.parse('2026-12-07T10:02:22Z'),
      Date.parse('2026-12-20T10:02:22Z'),
    ])
    expect(metrics.every((m) => m.kind === 'percent')).toBe(true)
  })

  it('derives the percentage from the credit counters when the pct fields are absent', async () => {
    const metrics = await openkodo.parseResponse(
      {
        credits_per_5h_micros: 40_000_000,
        cost_5h_micros: 10_000_000,
        credits_per_week_micros: 80_000_000,
        cost_7d_micros: 20_000_000,
        credits_included_micros: 200_000_000,
        credits_remaining_micros: 50_000_000,
      },
      { locale: 'zh-CN' },
    )
    expect(metrics.map((m) => [m.id, m.percent])).toEqual([
      ['openkodo-5h', 25],
      ['openkodo-7d', 25],
      ['openkodo-plan', 75],
    ])
  })

  it('computes the reset from the block start when resets_*_at is missing', async () => {
    const metrics = await openkodo.parseResponse(
      {
        window_5h_used_pct: 10,
        oldest_5h: '2026-11-30T11:00:00Z',
        window_7d_used_pct: 20,
        oldest_7d: '2026-11-30T10:00:00Z',
      },
      { locale: 'zh-CN' },
    )
    expect(metrics[0]?.resetsAt).toBe(Date.parse('2026-11-30T16:00:00Z'))
    expect(metrics[1]?.resetsAt).toBe(Date.parse('2026-12-07T10:00:00Z'))
  })

  it('omits a window with neither a percentage nor usable counters', async () => {
    const metrics = await openkodo.parseResponse({ window_5h_used_pct: 12, plan: 'Go' }, { locale: 'zh-CN' })
    expect(metrics.map((m) => m.id)).toEqual(['openkodo-5h'])
  })

  it('throws when the payload carries no quota at all', async () => {
    await expect(openkodo.parseResponse({ plan: 'Go' }, { locale: 'zh-CN' })).rejects.toThrow(/额度/)
    await expect(openkodo.parseResponse(null, { locale: 'zh-CN' })).rejects.toThrow()
  })

  it('uses the active locale labels', async () => {
    const zh = await openkodo.parseResponse(SAMPLE, { locale: 'zh-CN' })
    const en = await openkodo.parseResponse(SAMPLE, { locale: 'en-US' })
    expect(zh.map((m) => m.label)).toEqual(['套餐 · 5 小时窗口', '套餐 · 周配额', '套餐额度'])
    expect(en.map((m) => m.label)).toEqual(['Plan · 5-hour window', 'Plan · Weekly quota', 'Plan quota'])
  })
})
