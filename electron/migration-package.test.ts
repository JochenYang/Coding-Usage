import { describe, expect, it } from 'vitest'
import {
  MigrationPackageError,
  MIN_PASSPHRASE_LENGTH,
  openMigrationPackage,
  sealMigrationPackage,
} from './migration-package'

const PASS = 'correct horse battery'

const payload = () => ({
  app: 'coding-usage',
  exportedAt: '2026-12-03T00:00:00.000Z',
  settings: {
    providers: { openai: [{ enabled: true, apiKey: 'sk-plain-secret' }] },
    integrations: { feishuSecret: 'fs-secret', discordWebhook: 'https://discord.com/api/webhooks/1/SECRET4' },
  },
  snapshots: { 'openai-0': [{ t: 1, v: 2 }] },
})

/** The failure code of a rejected open/seal, or `null` when it resolved. */
async function codeOf(run: Promise<unknown>): Promise<string | null> {
  try {
    await run
    return null
  } catch (err) {
    return err instanceof MigrationPackageError ? err.code : `unexpected:${String(err)}`
  }
}

/** A sealed package with one field swapped, as an attacker or a bad disk would leave it. */
function mutate(text: string, change: (pkg: Record<string, any>) => void): string {
  const pkg = JSON.parse(text) as Record<string, any>
  change(pkg)
  return JSON.stringify(pkg)
}

describe('migration package', () => {
  it('round-trips the payload, credentials included', async () => {
    const sealed = await sealMigrationPackage(payload(), PASS)
    expect(await openMigrationPackage(sealed, PASS)).toEqual(payload())
  })

  it('never writes the plaintext into the package', async () => {
    const sealed = await sealMigrationPackage(payload(), PASS)
    for (const secret of ['sk-plain-secret', 'fs-secret', 'SECRET4', 'openai']) {
      expect(sealed).not.toContain(secret)
    }
  })

  it('seals the same payload differently every time', async () => {
    const a = await sealMigrationPackage(payload(), PASS)
    const b = await sealMigrationPackage(payload(), PASS)
    expect(a).not.toBe(b)
    expect(await openMigrationPackage(a, PASS)).toEqual(await openMigrationPackage(b, PASS))
  })

  it('refuses a wrong passphrase without leaking plaintext', async () => {
    const sealed = await sealMigrationPackage(payload(), PASS)
    expect(await codeOf(openMigrationPackage(sealed, 'wrong horse battery'))).toBe('wrong-passphrase')
  })

  it('refuses a tampered ciphertext, tag or iv without leaking partial plaintext', async () => {
    const sealed = await sealMigrationPackage(payload(), PASS)
    const flip = (b64: string): string => {
      const buf = Buffer.from(b64, 'base64')
      buf[0] ^= 0xff
      return buf.toString('base64')
    }
    for (const field of ['data', 'tag', 'iv'] as const) {
      const broken = mutate(sealed, (pkg) => {
        pkg[field] = flip(pkg[field])
      })
      expect(await codeOf(openMigrationPackage(broken, PASS))).toBe('wrong-passphrase')
    }
  })

  it('refuses a passphrase below the minimum length, and a blank one', async () => {
    const short = 'a'.repeat(MIN_PASSPHRASE_LENGTH - 1)
    expect(await codeOf(sealMigrationPackage(payload(), short))).toBe('weak-passphrase')
    expect(await codeOf(sealMigrationPackage(payload(), 'a'.repeat(MIN_PASSPHRASE_LENGTH)))).toBe(null)
    // Long enough by count, but nothing to guess against
    expect(await codeOf(sealMigrationPackage(payload(), ' '.repeat(12)))).toBe('weak-passphrase')
    expect(await codeOf(sealMigrationPackage(payload(), '\u0009\u000a'.repeat(8)))).toBe('weak-passphrase')
  })

  it('refuses to seal a payload that could not be opened again', async () => {
    // base64 inflates by 4/3, so ~19 MB of JSON would exceed the 24 M char cap
    const huge = { ...payload(), padding: 'x'.repeat(19 * 1024 * 1024) }
    expect(await codeOf(sealMigrationPackage(huge, PASS))).toBe('bad-request')
  })

  it('refuses a payload that is not a JSON object, and a non-string passphrase', async () => {
    expect(await codeOf(sealMigrationPackage(['not', 'an', 'object'], PASS))).toBe('bad-request')
    expect(await codeOf(sealMigrationPackage(null, PASS))).toBe('bad-request')
    expect(await codeOf(sealMigrationPackage(payload(), 12345 as unknown as string))).toBe('bad-request')
    expect(await codeOf(openMigrationPackage('{}', 12345 as unknown as string))).toBe('bad-request')
  })

  it('reads anything that is not a package as bad-package', async () => {
    const sealed = await sealMigrationPackage(payload(), PASS)
    const cases = [
      'not json at all',
      '[]',
      JSON.stringify({ app: 'coding-usage', v: 1 }),
      // A plain backup is not a migration package, even though it is valid JSON.
      JSON.stringify(payload()),
      mutate(sealed, (pkg) => {
        pkg.v = 2
      }),
      mutate(sealed, (pkg) => {
        pkg.app = 'something-else'
      }),
      mutate(sealed, (pkg) => {
        pkg.cipher = 'aes-128-cbc'
      }),
      mutate(sealed, (pkg) => {
        pkg.kdf.name = 'pbkdf2'
      }),
      mutate(sealed, (pkg) => {
        pkg.data = 'not base64!!'
      }),
      mutate(sealed, (pkg) => {
        pkg.iv = Buffer.alloc(8).toString('base64')
      }),
      mutate(sealed, (pkg) => {
        pkg.data = ''
      }),
    ]
    for (const text of cases) {
      expect(await codeOf(openMigrationPackage(text, PASS))).toBe('bad-package')
    }
  })

  it('refuses any key-derivation cost that is not the v1 one', async () => {
    const sealed = await sealMigrationPackage(payload(), PASS)
    // Cheaper, dearer, or simply different: v1 pins one cost, so nothing here
    // reaches scrypt at all.
    const changes: ((pkg: Record<string, any>) => void)[] = [
      (pkg) => { pkg.kdf.n = 1 << 30 },
      (pkg) => { pkg.kdf.n = 1 << 15 },
      (pkg) => { pkg.kdf.n = 1 << 18 },
      (pkg) => { pkg.kdf.n = 0 },
      (pkg) => { pkg.kdf.n = 3 },
      (pkg) => { pkg.kdf.n = -1 },
      (pkg) => { pkg.kdf.r = 32 },
      (pkg) => { pkg.kdf.r = 4096 },
      (pkg) => { pkg.kdf.p = 16 },
      (pkg) => { pkg.kdf.p = 0 },
      (pkg) => { pkg.kdf.n = '131072' },
    ]
    for (const change of changes) {
      const hostile = mutate(sealed, change)
      expect(await codeOf(openMigrationPackage(hostile, PASS))).toBe('bad-package')
    }
  })

  it('rejects an empty or oversized package text', async () => {
    expect(await codeOf(openMigrationPackage('', PASS))).toBe('bad-package')
    expect(await codeOf(openMigrationPackage('x'.repeat(25 * 1024 * 1024), PASS))).toBe('bad-package')
  })
})
