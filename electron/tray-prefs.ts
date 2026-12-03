import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Tray-menu preferences synced from the renderer (`prefs:tray-sync` IPC).
 * The renderer owns both settings (localStorage in ThemeProvider /
 * LocaleProvider); the main process keeps the last push in `tray-prefs.json`
 * so a launch starts from it, and converges on the renderer's first push.
 */

export type TrayLocale = 'zh-CN' | 'en-US'
export type TrayThemeSource = 'light' | 'dark' | 'system'

export interface TrayPrefs {
  locale: TrayLocale
  theme: TrayThemeSource
}

export const TRAY_LOCALES = ['zh-CN', 'en-US'] as const
export const TRAY_THEMES = ['light', 'dark', 'system'] as const

/** The last renderer push, in userData; read back before the first window exists. */
export const TRAY_PREFS_FILE = 'tray-prefs.json'

/**
 * Page background per resolved theme. Must equal `--color-background` in
 * src/index.css (light `:root`, dark `:root.dark`; the test file pins it): it
 * is what the window shows between `show()` and the renderer's first composited
 * frame, and what a resize exposes, so a mismatch is a flash of the wrong
 * theme at startup.
 */
export const WINDOW_BACKGROUND = {
  light: '#eef0f5',
  dark: '#17181c',
} as const

/**
 * Tray-menu copy, bilingual and deliberately tiny: the renderer's dict is a
 * TSX-heavy module tree not worth pulling into the main bundle.
 */
export const TRAY_LABELS: Record<TrayLocale, { show: string; quit: string }> = {
  'zh-CN': { show: '显示主窗口', quit: '退出' },
  'en-US': { show: 'Show', quit: 'Quit' },
}

/** Initial locale before the renderer's first sync arrives. */
export function guessLocale(osLocale: string): TrayLocale {
  return osLocale.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US'
}

/**
 * Merge a renderer push into the current prefs. IPC input is untrusted, so
 * every field is validated against its union; unknown or invalid values are
 * ignored rather than failing the whole push, and only fields actually present
 * on the patch are touched (LocaleProvider sends `{locale}` alone,
 * ThemeProvider `{theme}`, so a partial push never clobbers the other field).
 */
export function mergeTrayPrefs(current: TrayPrefs, patch: unknown): TrayPrefs {
  if (typeof patch !== 'object' || patch === null) return current
  const p = patch as Record<string, unknown>
  const locale = TRAY_LOCALES.find((l) => l === p.locale)
  const theme = TRAY_THEMES.find((t) => t === p.theme)
  if (!locale && !theme) return current
  return {
    locale: locale ?? current.locale,
    theme: theme ?? current.theme,
  }
}

/**
 * Window base colour for a theme source. An explicit theme wins over the OS
 * preference — the user may run the app light on a dark system — and only
 * 'system' resolves through `shouldUseDarkColors`, the same value the
 * renderer's matchMedia reads.
 */
export function resolveWindowBackground(theme: TrayThemeSource, systemDark: boolean): string {
  if (theme === 'system') return systemDark ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light
  return WINDOW_BACKGROUND[theme]
}

/** The saved prefs; a missing, unreadable or partly invalid file yields the defaults per field. */
export async function loadTrayPrefs(dir: string, defaults: TrayPrefs): Promise<TrayPrefs> {
  try {
    return mergeTrayPrefs(defaults, JSON.parse(await readFile(join(dir, TRAY_PREFS_FILE), 'utf8')))
  } catch {
    return defaults
  }
}

/** Best effort: a failed write only costs the next launch its startup colour. */
export async function saveTrayPrefs(dir: string, prefs: TrayPrefs): Promise<void> {
  await writeFile(join(dir, TRAY_PREFS_FILE), JSON.stringify(prefs), 'utf8')
}
