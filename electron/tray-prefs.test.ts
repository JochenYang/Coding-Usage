import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  TRAY_PREFS_FILE,
  WINDOW_BACKGROUND,
  guessLocale,
  loadTrayPrefs,
  mergeTrayPrefs,
  resolveWindowBackground,
  saveTrayPrefs,
  type TrayPrefs,
} from './tray-prefs'

const BASE: TrayPrefs = { locale: 'en-US', theme: 'dark' }

describe('guessLocale', () => {
  it('maps zh-prefixed OS locales to zh-CN', () => {
    expect(guessLocale('zh-CN')).toBe('zh-CN')
    expect(guessLocale('zh_TW')).toBe('zh-CN')
  })

  it('falls back to en-US otherwise', () => {
    expect(guessLocale('en-US')).toBe('en-US')
    expect(guessLocale('fr-FR')).toBe('en-US')
    expect(guessLocale('')).toBe('en-US')
  })
})

describe('mergeTrayPrefs', () => {
  it('applies a full valid patch', () => {
    expect(mergeTrayPrefs(BASE, { locale: 'zh-CN', theme: 'system' })).toEqual({
      locale: 'zh-CN',
      theme: 'system',
    })
  })

  it('applies partial patches without clobbering the other field', () => {
    expect(mergeTrayPrefs(BASE, { locale: 'zh-CN' })).toEqual({ locale: 'zh-CN', theme: 'dark' })
    expect(mergeTrayPrefs(BASE, { theme: 'light' })).toEqual({ locale: 'en-US', theme: 'light' })
  })

  it('ignores invalid values instead of failing the push', () => {
    expect(mergeTrayPrefs(BASE, { locale: 'fr-FR', theme: 'auto' })).toEqual(BASE)
  })

  it('keeps the current prefs for non-object or empty patches', () => {
    expect(mergeTrayPrefs(BASE, null)).toEqual(BASE)
    expect(mergeTrayPrefs(BASE, 'dark')).toEqual(BASE)
    expect(mergeTrayPrefs(BASE, {})).toEqual(BASE)
    expect(mergeTrayPrefs(BASE, { unrelated: true })).toEqual(BASE)
  })
})

/**
 * The window base colour is what `show()` exposes until the renderer's first
 * frame lands (and what a resize exposes): it is only invisible when it equals
 * the page background of the theme the renderer is about to paint.
 */
describe('resolveWindowBackground', () => {
  it('uses the page background of an explicit theme, whatever the OS says', () => {
    expect(resolveWindowBackground('light', true)).toBe(WINDOW_BACKGROUND.light)
    expect(resolveWindowBackground('dark', false)).toBe(WINDOW_BACKGROUND.dark)
  })

  it('follows the OS preference only in system mode', () => {
    expect(resolveWindowBackground('system', true)).toBe(WINDOW_BACKGROUND.dark)
    expect(resolveWindowBackground('system', false)).toBe(WINDOW_BACKGROUND.light)
  })

  it('matches the renderer background tokens in src/index.css', async () => {
    // Pinned per block, not just "the value appears somewhere": the light token
    // lives in Tailwind's `@theme` block, the dark override in `:root.dark`.
    const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
    expect(css).toMatch(new RegExp(`@theme\\s*\\{[^}]*--color-background:\\s*${WINDOW_BACKGROUND.light}`))
    expect(css).toMatch(new RegExp(`:root\\.dark\\s*\\{[^}]*--color-background:\\s*${WINDOW_BACKGROUND.dark}`))
  })
})

describe('tray prefs file', () => {
  const dirs: string[] = []
  const newDir = async (): Promise<string> => {
    const dir = await mkdtemp(join(tmpdir(), 'tray-prefs-'))
    dirs.push(dir)
    return dir
  }
  afterAll(async () => {
    await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
  })

  it('round-trips a save', async () => {
    const dir = await newDir()
    await saveTrayPrefs(dir, { locale: 'zh-CN', theme: 'light' })
    expect(await loadTrayPrefs(dir, BASE)).toEqual({ locale: 'zh-CN', theme: 'light' })
  })

  it('yields the defaults when the file is missing or unreadable', async () => {
    const dir = await newDir()
    expect(await loadTrayPrefs(dir, BASE)).toEqual(BASE)
    await writeFile(join(dir, TRAY_PREFS_FILE), '{not json', 'utf8')
    expect(await loadTrayPrefs(dir, BASE)).toEqual(BASE)
    await writeFile(join(dir, TRAY_PREFS_FILE), JSON.stringify('light'), 'utf8')
    expect(await loadTrayPrefs(dir, BASE)).toEqual(BASE)
  })

  it('falls back per field on unknown values', async () => {
    const dir = await newDir()
    await writeFile(join(dir, TRAY_PREFS_FILE), JSON.stringify({ locale: 'fr-FR', theme: 'light' }), 'utf8')
    expect(await loadTrayPrefs(dir, BASE)).toEqual({ locale: 'en-US', theme: 'light' })
  })
})
