import { describe, expect, it } from 'vitest'
import { AUTO_REFRESH_LABELS, AUTO_REFRESH_MINUTES, isAutoRefreshMinutes } from './auto-refresh'
import { enUS } from '@/i18n/dict.en-US'
import { zhCN } from '@/i18n/dict.zh-CN'

/**
 * One list, three consumers: the two pickers and the backup importer, which
 * only accepts a value a picker can show. A value that drifts out of the list
 * would silently stop being importable, and a label that goes missing would
 * only show up as an empty option.
 */
describe('auto-refresh intervals', () => {
  it('offers the intervals the settings store already persisted', () => {
    expect(AUTO_REFRESH_MINUTES).toEqual([0, 0.25, 0.5, 1, 3, 5, 15, 30])
  })

  it('accepts exactly those values', () => {
    for (const value of AUTO_REFRESH_MINUTES) expect(isAutoRefreshMinutes(value)).toBe(true)
    for (const value of [10, 2, 60, -1, 0.1]) expect(isAutoRefreshMinutes(value)).toBe(false)
  })

  it('rejects anything that is not a number', () => {
    for (const value of ['5', null, undefined, {}, [], true]) {
      expect(isAutoRefreshMinutes(value)).toBe(false)
    }
  })

  it('has a label for every interval in both locales, and no interval without one', () => {
    expect(Object.keys(AUTO_REFRESH_LABELS).map(Number).sort((a, b) => a - b)).toEqual(
      [...AUTO_REFRESH_MINUTES].sort((a, b) => a - b),
    )
    for (const minutes of AUTO_REFRESH_MINUTES) {
      expect(AUTO_REFRESH_LABELS[minutes](zhCN).length).toBeGreaterThan(0)
      expect(AUTO_REFRESH_LABELS[minutes](enUS).length).toBeGreaterThan(0)
    }
  })

  it('labels the manual option as manual', () => {
    expect(AUTO_REFRESH_LABELS[0](zhCN)).toBe(zhCN.autoRefresh.manual)
    expect(AUTO_REFRESH_LABELS[0](enUS)).toBe(enUS.autoRefresh.manual)
  })
})
