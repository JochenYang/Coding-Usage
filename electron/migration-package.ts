/**
 * Encrypted migration package: the only path that carries credentials off the
 * machine, and it never carries them in the clear.
 *
 * A plain export (src/lib/settings-export.ts) strips every credential, so it
 * cannot restore accounts on a new machine. This module seals the full backup
 * document — credentials included — under a passphrase the user picks:
 *
 *   key      = scrypt(passphrase, salt, 32 bytes)
 *   payload  = AES-256-GCM(key, iv, plaintext) + 16-byte auth tag
 *
 * Everything happens in the main process: the renderer hands over the
 * passphrase and the ciphertext, and never sees the crypto. The passphrase,
 * the derived key and the plaintext are never logged and never written to
 * disk (AGENTS.md hard rule).
 */
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto'

/** Marker + version of the sealed document; bump `v` on any format change. */
const APP_MARKER = 'coding-usage-migration'
const FORMAT_VERSION = 1

const KEY_BYTES = 32
const SALT_BYTES = 16
const IV_BYTES = 12
const TAG_BYTES = 16

/**
 * scrypt cost for format v1. N=2^17/r=8/p=1 is the OWASP recommendation for
 * scrypt (~128 MB, ~0.3 s): the package is a static file, so its strength is
 * whatever the derivation costs an offline attacker. Both seal and open use
 * exactly these values — see the version gate below.
 */
const SCRYPT_N = 1 << 17
const SCRYPT_R = 8
const SCRYPT_P = 1
/** 128 * r * N is ~134 MB at this cost, over Node's 32 MB default ceiling. */
const SCRYPT_MAXMEM = 256 * 1024 * 1024

/** A passphrase shorter than this is refused outright — no silent weak keys. */
export const MIN_PASSPHRASE_LENGTH = 8
const MAX_PASSPHRASE_LENGTH = 256

/** Upper bound on the sealed text (base64 inflates ~4/3); also caps the plaintext. */
export const MAX_PACKAGE_CHARS = 24 * 1024 * 1024
/** Room for the envelope around the base64 fields, so seal can never build a package open would refuse. */
const ENVELOPE_CHARS = 1024

export type MigrationErrorCode = 'bad-request' | 'weak-passphrase' | 'bad-package' | 'wrong-passphrase'

/** A refusal with a stable code the UI maps to its own copy; never carries the passphrase. */
export class MigrationPackageError extends Error {
  constructor(
    readonly code: MigrationErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'MigrationPackageError'
  }
}

/** The sealed document, as written to disk. Every binary field is base64. */
interface SealedPackage {
  app: string
  v: number
  kdf: { name: string; n: number; r: number; p: number; salt: string }
  cipher: string
  iv: string
  tag: string
  data: string
}

function deriveKey(passphrase: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(passphrase, salt, KEY_BYTES, { N: n, r, p, maxmem: SCRYPT_MAXMEM }, (err, key) => {
      if (err) reject(err)
      else resolve(key)
    })
  })
}

function isBase64(value: unknown): value is string {
  if (typeof value !== 'string' || value.length % 4 !== 0) return false
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return false
  // Buffer.from ignores junk; the round-trip rejects anything non-canonical.
  return Buffer.from(value, 'base64').toString('base64') === value
}

/** A JSON object and nothing else: a Date, Map or typed array is not a backup document. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Seal a backup document under `passphrase` and return the package text.
 * The payload must be a JSON object (the `BackupPayload`); arrays and scalars
 * are refused so a malformed caller cannot produce an unimportable file.
 */
export async function sealMigrationPackage(payload: unknown, passphrase: unknown): Promise<string> {
  if (!isPlainObject(payload)) {
    throw new MigrationPackageError('bad-request', 'payload must be a JSON object')
  }
  if (typeof passphrase !== 'string' || passphrase.length > MAX_PASSPHRASE_LENGTH) {
    throw new MigrationPackageError('bad-request', 'passphrase must be a string')
  }
  // Length in code points, and all-whitespace is not a passphrase: the key is
  // derived from the string as typed, so trimming here would silently change it.
  if (passphrase.length < MIN_PASSPHRASE_LENGTH || passphrase.trim().length === 0) {
    throw new MigrationPackageError('weak-passphrase', 'passphrase is too short')
  }

  const json = JSON.stringify(payload)
  // base64 inflates by 4/3; refusing here means seal can never write a package
  // that open would reject as too large.
  if (Math.ceil(json.length * 4 / 3) + ENVELOPE_CHARS > MAX_PACKAGE_CHARS) {
    throw new MigrationPackageError('bad-request', 'payload is too large to seal')
  }

  const salt = randomBytes(SALT_BYTES)
  const iv = randomBytes(IV_BYTES)
  const key = await deriveKey(passphrase, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P)
  try {
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const data = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()])
    const sealed: SealedPackage = {
      app: APP_MARKER,
      v: FORMAT_VERSION,
      kdf: { name: 'scrypt', n: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, salt: salt.toString('base64') },
      cipher: 'aes-256-gcm',
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
      data: data.toString('base64'),
    }
    return JSON.stringify(sealed)
  } finally {
    key.fill(0)
  }
}

/**
 * Open a package produced by `sealMigrationPackage`.
 *
 * A wrong passphrase and a tampered file are indistinguishable under GCM, and
 * telling them apart would only help an attacker — both surface as
 * `wrong-passphrase` and no partial plaintext is ever returned.
 */
export async function openMigrationPackage(text: unknown, passphrase: unknown): Promise<unknown> {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_PACKAGE_CHARS) {
    throw new MigrationPackageError('bad-package', 'package text is missing or too large')
  }
  if (typeof passphrase !== 'string' || passphrase.length === 0 || passphrase.length > MAX_PASSPHRASE_LENGTH) {
    throw new MigrationPackageError('bad-request', 'passphrase must be a string')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new MigrationPackageError('bad-package', 'package is not JSON')
  }
  if (!isPlainObject(parsed)) throw new MigrationPackageError('bad-package', 'package is not an object')
  if (parsed.app !== APP_MARKER) throw new MigrationPackageError('bad-package', 'not a migration package')
  if (parsed.v !== FORMAT_VERSION) throw new MigrationPackageError('bad-package', 'unsupported package version')
  if (parsed.cipher !== 'aes-256-gcm') throw new MigrationPackageError('bad-package', 'unsupported cipher')

  const kdf = parsed.kdf
  if (!isPlainObject(kdf) || kdf.name !== 'scrypt') {
    throw new MigrationPackageError('bad-package', 'unsupported key derivation')
  }
  // Format v1 defines exactly one cost, so anything else is not a package we
  // wrote: a hostile file cannot ask for a bigger (or cheaper) derivation, and
  // scrypt can never fail on parameters we did not choose.
  const { n, r, p } = kdf
  if (n !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P) {
    throw new MigrationPackageError('bad-package', 'key derivation parameters are not v1')
  }
  if (!isBase64(kdf.salt) || !isBase64(parsed.iv) || !isBase64(parsed.tag) || !isBase64(parsed.data)) {
    throw new MigrationPackageError('bad-package', 'package fields are not base64')
  }

  const salt = Buffer.from(kdf.salt, 'base64')
  const iv = Buffer.from(parsed.iv, 'base64')
  const tag = Buffer.from(parsed.tag, 'base64')
  const data = Buffer.from(parsed.data, 'base64')
  if (salt.length < SALT_BYTES || iv.length !== IV_BYTES || tag.length !== TAG_BYTES || data.length === 0) {
    throw new MigrationPackageError('bad-package', 'package field has the wrong length')
  }

  const key = await deriveKey(passphrase, salt, n, r, p)
  let plaintext: Buffer
  let head: Buffer | null = null
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    // `update()` already yields real plaintext before the tag is checked, so a
    // failed `final()` must wipe it rather than leave it to the collector.
    head = decipher.update(data)
    plaintext = Buffer.concat([head, decipher.final()])
  } catch {
    head?.fill(0)
    throw new MigrationPackageError('wrong-passphrase', 'wrong passphrase or damaged package')
  } finally {
    key.fill(0)
  }

  try {
    return JSON.parse(plaintext.toString('utf8'))
  } catch {
    throw new MigrationPackageError('bad-package', 'package payload is not JSON')
  } finally {
    plaintext.fill(0)
  }
}
