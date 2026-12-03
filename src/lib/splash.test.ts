import { describe, expect, it } from 'vitest'
import { MIN_SLOGAN_MS, MIN_SPLASH_MS, skipSplashFor, splashRevealDelay } from './splash'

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

  it('keeps the slogan readable when the bundle evaluated late', () => {
    expect(splashRevealDelay(MIN_SPLASH_MS + 500, 0)).toBe(MIN_SLOGAN_MS)
    expect(splashRevealDelay(MIN_SPLASH_MS + 500, 300)).toBe(MIN_SLOGAN_MS - 300)
  })

  it('stops waiting for the slogan once it has been on screen long enough', () => {
    expect(splashRevealDelay(MIN_SPLASH_MS + 500, MIN_SLOGAN_MS)).toBe(0)
  })
})
