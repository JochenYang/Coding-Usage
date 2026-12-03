import { describe, expect, it } from 'vitest'
import { sanitizeScanError } from './scan-error'

/**
 * What must never survive: a home directory, a share, or a credential. What
 * must survive: the part that says what went wrong.
 */
const SAMPLES: Array<[string, string, string]> = [
  // name, input, fragment that has to remain
  ['drive path', "ENOENT: no such file or directory, open 'C:\\Users\\Administrator\\.tokscale\\usage.db'", 'ENOENT'],
  ['posix home', "ENOENT: no such file or directory, open '/Users/joe/.config/tokscale/db.sqlite'", 'ENOENT'],
  ['forward slashes', 'sqlite: unable to open database file at C:/Users/Administrator/AppData/Roaming/tokscale/usage.db', 'sqlite'],
  ['extended-length path', 'Error: open \\\\?\\C:\\Users\\Administrator\\.tokscale\\usage.db failed', 'failed'],
  ['home with a space', "ENOENT: no such file or directory, open 'C:\\Users\\John Doe\\.tokscale\\usage.db'", 'ENOENT'],
  ['posix home with a space', "ENOENT: no such file or directory, open '/Users/John Doe/.tokscale/usage.db'", 'ENOENT'],
  ['unc share', 'Error: ENOENT \\\\nas\\share\\tokscale\\usage.db', 'ENOENT'],
  ['temp dir', "Error: EACCES permission denied, open 'C:\\Users\\Administrator\\AppData\\Local\\Temp\\tokscale-1\\a.db'", 'EACCES'],
  ['program files', 'Error: spawn C:\\Program Files\\nodejs\\node.exe ENOENT', 'ENOENT'],
  ['sk key', 'request failed: 401 invalid key sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz012345', '401'],
  ['jwt', 'auth failed: token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghij', 'failed'],
  ['short hex token', 'auth failed: token a1b2c3d4e5f60718293a4b5c6d7e8f90', 'failed'],
  ['short session cookie', 'session=AbCdEfGhIjKlMnOpQrStUvWx', ''],
  ['query token', 'GET https://api.example.com/v1/usage?token=abcdef1234567890abcdef1234567890abcd failed with 500', 'failed with 500'],
  ['api key label', 'upstream said: api_key=abcd1234efgh5678 is invalid', 'is invalid'],
  ['bearer header', 'Authorization: Bearer abcdefghijklmnop', ''],
]

/** A drive letter must not start inside a word, or `https://` reads as a path. */
const LEAKED =
  /(?<![\w])[A-Za-z]:[\\/]|\\\\[\w.-]+\\|\/(?:Users|home|root|var|tmp|private|opt|mnt)\/|sk-[A-Za-z0-9_-]{8,}/

describe('sanitizeScanError', () => {
  it.each(SAMPLES)('masks %s', (_name, input, keeps) => {
    const out = sanitizeScanError(input)
    expect(out).not.toMatch(LEAKED)
    if (keeps) expect(out).toContain(keeps)
  })

  it('keeps the diagnostic url path', () => {
    const out = sanitizeScanError('GET https://api.example.com/v1/usage?window=7d failed with 500')
    expect(out).toBe('GET https://api.example.com/v1/usage?window=7d failed with 500')
  })

  it('masks a credential that follows a label at any length', () => {
    expect(sanitizeScanError('token=abc123')).toBe('token=***')
    expect(sanitizeScanError('token=abc12')).toBe('token=abc12')
  })

  it('leaves a bare `key` alone: in a diagnostic it usually names a field', () => {
    expect(sanitizeScanError('key: providers')).toBe('key: providers')
    expect(sanitizeScanError('cache key=abcdef12')).toBe('cache key=abcdef12')
    // …but a key-shaped label still masks.
    expect(sanitizeScanError('api_key=abcd1234efgh5678')).toBe('api_key=***')
    expect(sanitizeScanError('secret-key=abcd1234efgh5678')).toBe('secret-key=***')
  })

  it('caps the length', () => {
    // Words and spaces, so nothing is masked before the cap applies.
    expect(sanitizeScanError('boom '.repeat(200))).toHaveLength(300)
  })

  it('leaves an empty message empty, so each caller keeps its own fallback', () => {
    expect(sanitizeScanError('')).toBe('')
    expect(sanitizeScanError(new Error(''))).toBe('')
  })

  it('reads an Error and a string alike', () => {
    expect(sanitizeScanError(new Error('boom at C:\\Users\\a'))).toBe('boom at <path>')
    expect(sanitizeScanError('boom at C:\\Users\\a')).toBe('boom at <path>')
  })
})
