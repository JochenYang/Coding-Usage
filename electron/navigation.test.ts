import { describe, expect, it } from 'vitest'
import { guardLocalNavigation } from './navigation'

/**
 * The guard has to tell a reload of the app's own page from a navigation away
 * from it. Too strict and the window blanks on a dev-server redirect; too loose
 * and a renderer-side redirect takes the window to a remote page. Both were
 * real: the first one shipped, the second one is what this file pins.
 */
type Handler = (event: { preventDefault: () => void }, url: string) => void

function fakeContents(current: string) {
  const handlers = new Map<string, Handler>()
  return {
    contents: {
      getURL: () => current,
      on: (event: string, handler: Handler) => handlers.set(event, handler),
    } as unknown as Parameters<typeof guardLocalNavigation>[0],
    fire: (event: 'will-navigate' | 'will-redirect', url: string) => {
      let prevented = false
      handlers.get(event)?.({ preventDefault: () => { prevented = true } }, url)
      return prevented
    },
  }
}

describe('guardLocalNavigation', () => {
  const packaged = 'file:///D:/apps/coding-usage/dist/index.html'

  it('lets the app reload and hash-route itself', () => {
    const { contents, fire } = fakeContents(packaged)
    guardLocalNavigation(contents)
    expect(fire('will-navigate', packaged)).toBe(false)
    expect(fire('will-navigate', `${packaged}#/plans`)).toBe(false)
    expect(fire('will-redirect', packaged)).toBe(false)
  })

  it('blocks a remote page and another local file, on both events', () => {
    const { contents, fire } = fakeContents(packaged)
    guardLocalNavigation(contents)
    for (const event of ['will-navigate', 'will-redirect'] as const) {
      expect(fire(event, 'https://example.com/steal')).toBe(true)
      expect(fire(event, 'file:///C:/Windows/System32/calc.exe')).toBe(true)
    }
  })

  it('resolves dot segments and percent-encoding before comparing the path', () => {
    const { contents, fire } = fakeContents(packaged)
    guardLocalNavigation(contents)
    // `new URL` normalises both, so a traversal out of dist/ is a different path
    expect(fire('will-navigate', 'file:///D:/apps/coding-usage/dist/../secret.html')).toBe(true)
    expect(fire('will-navigate', 'file:///D:/apps/coding-usage/dist/%2e%2e/secret.html')).toBe(true)
    // …while a traversal that lands back on the same file is the app's own page
    expect(fire('will-navigate', 'file:///D:/apps/coding-usage/dist/./index.html')).toBe(false)
  })

  it('blocks schemes that carry no origin of their own', () => {
    const { contents, fire } = fakeContents(packaged)
    guardLocalNavigation(contents)
    for (const url of ['data:text/html,<script>1</script>', 'blob:file:///x', 'javascript:1', 'about:blank']) {
      expect(fire('will-navigate', url)).toBe(true)
    }
  })

  it('keeps a dev-server redirect inside the same origin and port', () => {
    const { contents, fire } = fakeContents('http://localhost:5173/')
    guardLocalNavigation(contents)
    // A Vite 3xx to the same host is the app's own page loading
    expect(fire('will-redirect', 'http://localhost:5173/index.html')).toBe(false)
    expect(fire('will-navigate', 'http://127.0.0.1:5173/')).toBe(true)
    expect(fire('will-navigate', 'http://localhost:5174/')).toBe(true)
    expect(fire('will-navigate', 'http://evil.test/')).toBe(true)
  })

  it('fails closed when it does not know where the window is', () => {
    const { contents, fire } = fakeContents('')
    guardLocalNavigation(contents)
    expect(fire('will-navigate', packaged)).toBe(true)
    expect(fire('will-navigate', 'https://example.com/')).toBe(true)
  })

  it('blocks a url it cannot parse rather than letting it through', () => {
    const { contents, fire } = fakeContents(packaged)
    guardLocalNavigation(contents)
    expect(fire('will-navigate', 'not a url')).toBe(true)
  })
})
