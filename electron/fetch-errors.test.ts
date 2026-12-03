import { describe, expect, it } from 'vitest'
import { isTimeoutError } from './fetch-errors'

/**
 * `AbortSignal.timeout` rejects with a DOMException named `TimeoutError`, an
 * explicit `AbortController.abort()` with `AbortError`. Both mean "the deadline
 * passed"; classifying either as a generic network error hides the most
 * diagnostic reason a card can show.
 */
describe('isTimeoutError', () => {
  it('accepts both abort shapes', () => {
    const timeout = new Error('the operation was aborted due to timeout')
    timeout.name = 'TimeoutError'
    const aborted = new Error('the user aborted a request')
    aborted.name = 'AbortError'
    expect(isTimeoutError(timeout)).toBe(true)
    expect(isTimeoutError(aborted)).toBe(true)
  })

  it('rejects other failures, including a non-Error value', () => {
    expect(isTimeoutError(new Error('fetch failed'))).toBe(false)
    expect(isTimeoutError(new TypeError('bad url'))).toBe(false)
    expect(isTimeoutError('TimeoutError')).toBe(false)
    expect(isTimeoutError(null)).toBe(false)
    expect(isTimeoutError({ name: 'TimeoutError' })).toBe(false)
  })
})
