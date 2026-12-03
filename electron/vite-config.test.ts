import { describe, expect, it } from 'vitest'
import config from '../electron.vite.config'

/**
 * Vite's default is `sourcemap: false` and electron-vite adds none of its own,
 * so a production build has never emitted main/preload maps. What this file
 * pins is the deliberate difference between the two commands and the shared
 * output directory: dev gets maps (a main-process stack trace has to point at
 * the source), a full build writes none and starts from an empty dist-electron,
 * and preload must never clear the directory main just filled.
 */
const resolve = (command: 'build' | 'serve') =>
  config({ command, mode: command === 'serve' ? 'development' : 'production' })

describe('electron.vite.config', () => {
  it('writes no source map for main or preload in a build', () => {
    const { main, preload } = resolve('build')
    expect(main?.build?.sourcemap).toBe(false)
    expect(preload?.build?.sourcemap).toBe(false)
  })

  it('keeps them in dev', () => {
    const { main, preload } = resolve('serve')
    expect(main?.build?.sourcemap).toBe(true)
    expect(preload?.build?.sourcemap).toBe(true)
  })

  it('clears the shared dist-electron only from main, and only on a build', () => {
    const build = resolve('build')
    const serve = resolve('serve')
    // main runs first, so it is the one that may clear stale output
    expect(build.main?.build?.emptyOutDir).toBe(true)
    expect(serve.main?.build?.emptyOutDir).toBe(false)
    // preload shares the directory: emptying here would delete main.cjs
    expect(build.preload?.build?.emptyOutDir).toBe(false)
    expect(serve.preload?.build?.emptyOutDir).toBe(false)
  })

  it('still builds the two main-process entries and the renderer page', () => {
    const { main, renderer } = resolve('build')
    expect(main?.build?.rollupOptions?.input).toEqual({
      main: './electron/main.ts',
      'dsh-worker': './electron/dsh-worker.ts',
    })
    expect(renderer?.build?.rollupOptions?.input).toBe('index.html')
  })
})
