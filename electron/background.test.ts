import { describe, expect, it } from 'vitest'
import { clampCycleMinutes } from './background'

describe('clampCycleMinutes', () => {
  it('keeps off as off', () => {
    expect(clampCycleMinutes(0)).toBe(0)
  })

  it('raises a sub-floor refresh setting to the one-minute cycle floor', () => {
    expect(clampCycleMinutes(0.25)).toBe(1)
    expect(clampCycleMinutes(0.5)).toBe(1)
  })

  it('passes through anything at or above the floor', () => {
    expect(clampCycleMinutes(1)).toBe(1)
    expect(clampCycleMinutes(5)).toBe(5)
    expect(clampCycleMinutes(30)).toBe(30)
    expect(clampCycleMinutes(120)).toBe(120)
  })

  it('treats an out-of-range or malformed value as off', () => {
    // An imported backup can carry an unbounded value; past the setTimeout
    // cap it would overflow into an immediate fire.
    expect(clampCycleMinutes(121)).toBe(0)
    expect(clampCycleMinutes(-1)).toBe(0)
    expect(clampCycleMinutes(Number.NaN)).toBe(0)
    expect(clampCycleMinutes(Number.POSITIVE_INFINITY)).toBe(0)
    expect(clampCycleMinutes('5')).toBe(0)
    expect(clampCycleMinutes(null)).toBe(0)
    expect(clampCycleMinutes(undefined)).toBe(0)
  })
})
