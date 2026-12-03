import { describe, expect, it } from 'vitest'
import { rendererCsp } from './csp'

/**
 * The packaged policy is what ships; the dev one only adds the doors HMR needs.
 * A directive that silently disappears from the list is the failure mode these
 * tests guard: nothing in the app throws when a CSP line is lost, the page just
 * stops being pinned.
 */
const parse = (policy: string) =>
  policy.split('; ').map((line) => {
    const [name, ...values] = line.split(' ')
    return { name, value: values.join(' ') }
  })

const directives = (policy: string) => Object.fromEntries(parse(policy).map((d) => [d.name, d.value]))

const PACKAGED = {
  'default-src': "'self'",
  'script-src': "'self'",
  // React writes element style attributes, so inline styles stay allowed
  'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data: blob:",
  'font-src': "'self' data:",
  'connect-src': "'self'",
  'object-src': "'none'",
  'frame-src': "'none'",
  'base-uri': "'none'",
  // form-action does not fall back to default-src: without its own line a
  // compromised renderer could still post the page's data somewhere.
  'form-action': "'none'",
} as const

describe('rendererCsp', () => {
  it('is exactly the packaged directive set, with no duplicates', () => {
    const entries = parse(rendererCsp(false))
    // Browsers take the FIRST of a repeated directive, so a duplicate would
    // make the parsed object below lie about what the page actually enforces.
    // Order itself carries no meaning, hence the sort.
    expect(new Set(entries.map((d) => d.name)).size).toBe(entries.length)
    expect(entries.map((d) => d.name).sort()).toEqual(Object.keys(PACKAGED).sort())
    expect(directives(rendererCsp(false))).toEqual(PACKAGED)
  })

  it('never allows eval, a wildcard or a remote origin in the packaged policy', () => {
    const packaged = rendererCsp(false)
    for (const token of ['unsafe-eval', 'http:', 'https:', 'ws:', 'wss:', 'data:text/html']) {
      expect(packaged).not.toContain(token)
    }
    // A wildcard may be written bare or quoted (`*` / `'*'`) and either one
    // opens a directive to every origin, so look at the tokens, not substrings.
    const values = parse(packaged).flatMap((d) => d.value.split(' ').filter(Boolean))
    expect(values.filter((value) => value.includes('*'))).toEqual([])
  })

  it('opens only the dev doors HMR needs', () => {
    const devEntries = parse(rendererCsp(true))
    const dev = directives(rendererCsp(true))
    // Same directives as the packaged policy: dev widens two values, it never
    // drops or adds a directive.
    expect(new Set(devEntries.map((d) => d.name)).size).toBe(devEntries.length)
    expect(devEntries.map((d) => d.name).sort()).toEqual(Object.keys(PACKAGED).sort())
    expect(dev['script-src']).toBe("'self' 'unsafe-inline'")
    // connect-src may reach the dev server and nothing else
    expect(dev['connect-src'].split(' ')).toEqual([
      "'self'",
      'ws://localhost:*',
      'ws://127.0.0.1:*',
      'http://localhost:*',
      'http://127.0.0.1:*',
    ])
    // …and nothing else changes between the two
    expect(dev['form-action']).toBe("'none'")
    expect(dev['object-src']).toBe("'none'")
    expect(dev['frame-src']).toBe("'none'")
    expect(dev['base-uri']).toBe("'none'")
    expect(dev['img-src']).toBe("'self' data: blob:")
  })
})
