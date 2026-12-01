import { describe, expect, it } from 'vitest'
import { MIN_SPLASH_MS, splashRevealDelay } from './splash'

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
