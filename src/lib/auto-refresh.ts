import type { Dict } from '../i18n/types'

/**
 * The refresh intervals the app offers, in one place.
 *
 * Two pickers (TopBar and the settings page) and the backup importer all need
 * this list: the importer only accepts a value a picker can actually show, and
 * a fourth copy would let the three drift apart. The numeric values are part of
 * the settings contract (`autoRefreshMin` is persisted), so they never change
 * meaning with the locale — only the labels do.
 */
export const AUTO_REFRESH_MINUTES = [0, 0.25, 0.5, 1, 3, 5, 15, 30] as const

export type AutoRefreshMinutes = (typeof AUTO_REFRESH_MINUTES)[number]

/** True for exactly the intervals the pickers offer — what an import may set. */
export function isAutoRefreshMinutes(value: unknown): value is AutoRefreshMinutes {
  return typeof value === 'number' && (AUTO_REFRESH_MINUTES as readonly number[]).includes(value)
}

/** One label per interval: adding a value to the list without a label fails to compile. */
export const AUTO_REFRESH_LABELS: Record<AutoRefreshMinutes, (t: Dict) => string> = {
  0: (t) => t.autoRefresh.manual,
  0.25: (t) => t.autoRefresh.sec15,
  0.5: (t) => t.autoRefresh.sec30,
  1: (t) => t.autoRefresh.min1,
  3: (t) => t.autoRefresh.min3,
  5: (t) => t.autoRefresh.min5,
  15: (t) => t.autoRefresh.min15,
  30: (t) => t.autoRefresh.min30,
}
