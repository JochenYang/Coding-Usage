import { describe, expect, it } from 'vitest'
import { islandSurface } from './island'

describe('islandSurface', () => {
  it('uses the desktop overlay in the app when the setting is on', () => {
    expect(islandSurface(true, true)).toBe('desktop')
  })

  it('pops nothing in the app when the setting is off', () => {
    expect(islandSurface(true, false)).toBe('none')
  })

  it('keeps the in-app island in the browser, where the toggle does not exist', () => {
    expect(islandSurface(false, true)).toBe('in-app')
    expect(islandSurface(false, false)).toBe('in-app')
  })
})
