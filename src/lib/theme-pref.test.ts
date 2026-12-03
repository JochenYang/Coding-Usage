import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME_MODE, THEME_STORAGE_KEY, isDarkMode, parseThemeMode } from './theme-pref'

describe('theme preference', () => {
  it('keeps the storage key existing installs already have', () => {
    expect(THEME_STORAGE_KEY).toBe('coding-usage.theme.v1')
  })

  it('parses the three modes and reads anything else as the default', () => {
    expect(parseThemeMode('light')).toBe('light')
    expect(parseThemeMode('dark')).toBe('dark')
    expect(parseThemeMode('system')).toBe('system')
    expect(parseThemeMode(null)).toBe(DEFAULT_THEME_MODE)
    expect(parseThemeMode('sepia')).toBe(DEFAULT_THEME_MODE)
    expect(DEFAULT_THEME_MODE).toBe('dark')
  })

  it('resolves system against the OS preference and keeps explicit modes', () => {
    expect(isDarkMode('dark', false)).toBe(true)
    expect(isDarkMode('light', true)).toBe(false)
    expect(isDarkMode('system', true)).toBe(true)
    expect(isDarkMode('system', false)).toBe(false)
  })
})
