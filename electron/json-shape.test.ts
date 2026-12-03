import { describe, expect, it } from 'vitest'
import { objOf, pickMembers } from './json-shape'

/**
 * The quota store persists what a probe returns under a "normalized payload
 * only" promise, so the narrowing helpers are the boundary: a field the cards do
 * not read must be dropped here, not forwarded and stored.
 */
describe('objOf', () => {
  it('accepts a plain object and rejects everything else', () => {
    expect(objOf({ a: 1 })).toEqual({ a: 1 })
    expect(objOf(Object.create(null))).not.toBeNull()
    expect(objOf(null)).toBeNull()
    expect(objOf(undefined)).toBeNull()
    expect(objOf([1, 2])).toBeNull()
    expect(objOf('text')).toBeNull()
    expect(objOf(42)).toBeNull()
  })
})

describe('pickMembers', () => {
  it('copies only the listed members, verbatim', () => {
    const source = { used: 12, limit: 100, accountId: 'acct-1', token: 'secret' }
    expect(pickMembers(source, ['used', 'limit'])).toEqual({ used: 12, limit: 100 })
  })

  it('leaves out members that are absent or undefined', () => {
    const picked = pickMembers({ used: 1, limit: undefined }, ['used', 'limit', 'resetAt'])
    expect(picked).toEqual({ used: 1 })
    expect('limit' in picked).toBe(false)
    expect('resetAt' in picked).toBe(false)
  })

  it('keeps a falsy value that is really there, and never the source object', () => {
    const source = { used: 0, note: '' }
    const picked = pickMembers(source, ['used', 'note'])
    expect(picked).toEqual({ used: 0, note: '' })
    expect(picked).not.toBe(source)
  })
})
