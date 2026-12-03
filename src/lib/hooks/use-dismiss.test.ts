import { afterEach, describe, expect, it } from 'vitest'
import { claimDismissScope, hasOpenDismissScope, isTopDismissScope } from './use-dismiss'

/**
 * Escape layering. Only the layer that opened last may answer, so a press peels
 * one overlay at a time: a select opened inside a drawer closes first, the
 * drawer next. An "only when nothing else is open" rule used to make two open
 * layers both stand down, which left Escape dead while a select was open in a
 * drawer.
 */
const claimed: Array<() => void> = []
const claim = (name: string) => {
  const inside = (_target: Element) => name === 'inside'
  const release = claimDismissScope(inside)
  claimed.push(release)
  return { inside, release }
}

afterEach(() => {
  while (claimed.length) claimed.pop()?.()
  expect(hasOpenDismissScope()).toBe(false)
})

describe('dismiss layers', () => {
  it('lets a lone listener answer when nothing is open', () => {
    expect(hasOpenDismissScope()).toBe(false)
    expect(isTopDismissScope()).toBe(true)
    expect(isTopDismissScope(() => true)).toBe(true)
  })

  it('gives Escape to the only open layer', () => {
    const { inside } = claim('a')
    expect(hasOpenDismissScope()).toBe(true)
    expect(isTopDismissScope(inside)).toBe(true)
    expect(isTopDismissScope(() => true)).toBe(false)
    expect(isTopDismissScope()).toBe(false)
  })

  it('gives Escape to the layer that opened last', () => {
    const lower = claim('lower')
    const upper = claim('upper')
    expect(isTopDismissScope(upper.inside)).toBe(true)
    expect(isTopDismissScope(lower.inside)).toBe(false)
  })

  it('promotes the layer below when the top one closes', () => {
    const lower = claim('lower')
    const upper = claim('upper')
    upper.release()
    expect(isTopDismissScope(lower.inside)).toBe(true)
    lower.release()
    expect(isTopDismissScope()).toBe(true)
  })

  it('keeps a layer that never claimed out of the way', () => {
    claim('a')
    // A tooltip or the alert island listens without claiming: it must stand
    // down while a real overlay is open, and answer again once none is.
    expect(isTopDismissScope()).toBe(false)
    claimed.pop()?.()
    expect(isTopDismissScope()).toBe(true)
  })

  it('keeps the order when a layer below closes first', () => {
    const lower = claim('lower')
    const upper = claim('upper')
    lower.release()
    expect(isTopDismissScope(upper.inside)).toBe(true)
    upper.release()
    expect(hasOpenDismissScope()).toBe(false)
  })

  it('ignores a second release', () => {
    const lower = claim('lower')
    const upper = claim('upper')
    upper.release()
    upper.release()
    expect(isTopDismissScope(lower.inside)).toBe(true)
  })
})
