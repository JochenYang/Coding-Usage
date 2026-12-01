import { describe, expect, it } from 'vitest'
import { MIN_SPLASH_MS, skipSplashFor, splashRevealDelay } from './splash'

describe('skipSplashFor', () => {
  it('keeps the splash for a cold launch of the main window', () => {
    expect(skipSplashFor('', '')).toBe(false)
    expect(skipSplashFor('', '#/plans')).toBe(false)
  })

  it('drops it for the overlay routes', () => {
    expect(skipSplashFor('', '#/island')).toBe(true)
    expect(skipSplashFor('', '#/background')).toBe(true)
  })

  it('drops it for windows the main process rebuilt (?splash=0)', () => {
    expect(skipSplashFor('?splash=0', '')).toBe(true)
    expect(skipSplashFor('?splash=0', '#/plans')).toBe(true)
    expect(skipSplashFor('?splash=1', '')).toBe(false)
  })
})

describe('splashRevealDelay', () => {
  it('holds the full minimum when the app mounts instantly', () => {
    expect(splashRevealDelay(0)).toBe(MIN_SPLASH_MS)
  })

  it('subtracts the time the page already spent loading', () => {
    expect(splashRevealDelay(1000)).toBe(MIN_SPLASH_MS - 1000)
  })

  it('reveals immediately once the minimum has passed', () => {
    expect(splashRevealDelay(MIN_SPLASH_MS + 500)).toBe(0)
  })
})
