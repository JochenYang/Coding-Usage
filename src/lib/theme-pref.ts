/**
 * The theme preference, shared by the renderer (ThemeProvider) and the preload.
 *
 * The preload applies `<html class="dark">` at document start so the first paint
 * already has the right palette. ThemeProvider only adds that class from an
 * effect, which runs after the first frame, so without this a dark launch shows
 * one light frame: the static splash paints from index.css tokens, and the
 * window's own background colour (electron/main.ts) only covers the gap before
 * that frame lands.
 */
export type ThemeMode = 'light' | 'dark' | 'system'

/** localStorage key the renderer owns; the main process keeps its last push in tray-prefs.json. */
export const THEME_STORAGE_KEY = 'coding-usage.theme.v1'

/** No record: the desktop shell's design baseline is dark, not the OS preference. */
export const DEFAULT_THEME_MODE: ThemeMode = 'dark'

/** Anything that is not one of the three modes (missing, corrupt, older build) reads as the default. */
export function parseThemeMode(raw: string | null | undefined): ThemeMode {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : DEFAULT_THEME_MODE
}

export function isDarkMode(mode: ThemeMode, systemDark: boolean): boolean {
  return mode === 'system' ? systemDark : mode === 'dark'
}
