import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { ARGON2_DEFAULT, deriveArgon2, deriveScrypt, isAcceptedArgon2, type Argon2Spec } from './kdf'
import { secretBytesOf, wipeSecret, type SecretInput } from '../shared/secretBytes'
import { sealerAvailable, sealText, unsealText } from './platform'
import { cryptoBackend, RevokedError, type KeyHandle } from './vault/cryptoBackend'

/** File container: MAGIC | iv (12) | tag (16) | ciphertext */
const MAGIC = Buffer.from('MMENC1')
const ALGO = 'aes-256-gcm'

/**
 * A data key wrapped by a secret. `kdf` present = Argon2id (D10) with the method and parameters bound in the
 * AEAD's associated data; absent = the original scrypt form (N=2^15, r=8, p=1, no associated data).
 */
export interface WrappedKey {
  kdf?: Argon2Spec
  salt: string
  iv: string
  tag: string
  data: string
  /** Ciphertext is additionally sealed with the Windows account (DPAPI). */
  sealed: boolean
}

export const generateDataKey = (): Buffer => randomBytes(32)

export const isLegacyWrap = (w: WrappedKey): boolean => !w.kdf

const aadFor = (method: string, k: Argon2Spec): Buffer => Buffer.from(`mm:vault:${method}|${k.alg}|${k.v}|${k.m}|${k.t}|${k.p}`)

function finish(cipher: ReturnType<typeof createCipheriv>, dataKey: Buffer, salt: Buffer, iv: Buffer, seal: boolean, kdf?: Argon2Spec): WrappedKey {
  let data: Buffer = Buffer.concat([cipher.update(dataKey), cipher.final()])
  const sealed = seal && sealerAvailable()
  const tag = (cipher as unknown as { getAuthTag: () => Buffer }).getAuthTag().toString('base64')
  if (sealed) data = sealText(data.toString('base64'))
  const w = { salt: salt.toString('base64'), iv: iv.toString('base64'), tag, data: data.toString('base64'), sealed }
  return kdf ? { kdf, ...w } : w
}

/** A fresh wrap (new random salt and iv) of `dataKey` under `secret`. */
export async function wrapKey(secret: SecretInput, dataKey: Buffer, seal: boolean, method: string, spec: Argon2Spec = ARGON2_DEFAULT): Promise<WrappedKey> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const kek = await deriveArgon2(secret, salt, spec)
  const cipher = createCipheriv(ALGO, kek, iv)
  cipher.setAAD(aadFor(method, spec))
  kek.fill(0)
  return finish(cipher, dataKey, salt, iv, seal, { ...spec })
}

/**
 * Same record as `wrapKey`, for a key that lives behind the CryptoBackend: the KDF and the AES-GCM seal run in the backend
 * (mm-vault when selected), so the data key never exists as a Buffer in this process. Byte-identical format to `wrapKey`.
 */
export async function wrapKeyWith(secret: SecretInput, handle: KeyHandle, seal: boolean, method: string, spec: Argon2Spec = ARGON2_DEFAULT): Promise<WrappedKey> {
  if (!isAcceptedArgon2(spec)) throw new Error('Unsupported key derivation settings in this file.')
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const own = typeof secret === 'string'
  const bytes = secretBytesOf(secret)
  let out: Buffer
  try {
    out = await cryptoBackend.wrapWith(bytes, { ...spec }, salt, iv, aadFor(method, spec), handle)
  } finally {
    if (own) wipeSecret(bytes)
  }
  const n = out.length - 16
  let data: Buffer = out.subarray(0, n)
  const sealed = seal && sealerAvailable()
  if (sealed) data = sealText(data.toString('base64'))
  return { kdf: { ...spec }, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: out.subarray(n).toString('base64'), data: data.toString('base64'), sealed }
}

/** The pre-D10 form. Kept for migration tests and nothing else. */
export async function wrapKeyLegacy(secret: SecretInput, dataKey: Buffer, seal: boolean): Promise<WrappedKey> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const kek = await deriveScrypt(secret, salt)
  return finish(createCipheriv(ALGO, kek, iv), dataKey, salt, iv, seal)
}

/** Returns the data key, or null if the secret is wrong or the record is invalid. The format follows the `kdf` field, never the outcome. */
export async function unwrapKey(secret: SecretInput, w: WrappedKey, method: string): Promise<Buffer | null> {
  try {
    if (w.kdf !== undefined && !isAcceptedArgon2(w.kdf)) return null
    let data = Buffer.from(w.data, 'base64')
    if (w.sealed) data = Buffer.from(unsealText(data), 'base64')
    const salt = Buffer.from(w.salt, 'base64')
    const kek = w.kdf ? await deriveArgon2(secret, salt, w.kdf) : await deriveScrypt(secret, salt)
    const decipher = createDecipheriv(ALGO, kek, Buffer.from(w.iv, 'base64'))
    if (w.kdf) decipher.setAAD(aadFor(method, w.kdf))
    decipher.setAuthTag(Buffer.from(w.tag, 'base64'))
    kek.fill(0)
    return Buffer.concat([decipher.update(data), decipher.final()])
  } catch {
    return null
  }
}

/**
 * Same record as `unwrapKey`, but the KDF and AES-GCM unwrap run in the CryptoBackend (mm-vault when selected) and only a
 * lease handle under `domainId` comes back: the data key never exists as a Buffer in this process. Null on a wrong secret
 * or invalid record. Legacy (pre-D10) scrypt wraps are accepted: N=2^15, r=8, p=1, no associated data.
 */
export async function unwrapKeyLease(secret: SecretInput, w: WrappedKey, method: string, domainId: string): Promise<KeyHandle | null> {
  try {
    if (w.kdf !== undefined && !isAcceptedArgon2(w.kdf)) return null
    let data = Buffer.from(w.data, 'base64')
    if (w.sealed) data = Buffer.from(unsealText(data), 'base64')
    const sealed = Buffer.concat([data, Buffer.from(w.tag, 'base64')])
    const kdf = w.kdf ? { ...w.kdf } : { N: 2 ** 15, r: 8, p: 1 }
    const aad = w.kdf ? aadFor(method, w.kdf) : Buffer.alloc(0)
    const own = typeof secret === 'string'
    const bytes = secretBytesOf(secret)
    try {
      return await cryptoBackend.unwrapLease(domainId, bytes, kdf, Buffer.from(w.salt, 'base64'), Buffer.from(w.iv, 'base64'), aad, sealed)
    } finally {
      if (own) wipeSecret(bytes)
    }
  } catch {
    return null
  }
}

/** A purpose-bound subkey of the data key (escrow, security log), so the raw key is never used for them directly. */
export const subKey = (dataKey: Buffer | KeyHandle, purpose: string): Buffer =>
  Buffer.isBuffer(dataKey)
    ? Buffer.from(hkdfSync('sha256', dataKey, Buffer.alloc(0), `mm:subkey:${purpose}`, 32))
    : cryptoBackend.derive(dataKey, Buffer.alloc(0), `mm:subkey:${purpose}`, 32)

export const isEncryptedBuffer = (buf: Buffer): boolean =>
  buf.length > MAGIC.length + 28 && buf.subarray(0, MAGIC.length).equals(MAGIC)

/** A raw 32-byte key, or an opaque handle whose key stays behind the CryptoBackend. */
export type BufferKey = Buffer | KeyHandle

export function encryptBuffer(key: BufferKey, plain: Buffer): Buffer {
  const iv = randomBytes(12)
  if (Buffer.isBuffer(key)) {
    const cipher = createCipheriv(ALGO, key, iv)
    const body = Buffer.concat([cipher.update(plain), cipher.final()])
    return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body])
  }
  const sealed = cryptoBackend.sealDirect(key, iv, plain)
  return Buffer.concat([MAGIC, iv, sealed.subarray(sealed.length - 16), sealed.subarray(0, sealed.length - 16)])
}

export function decryptBuffer(key: BufferKey, buf: Buffer): Buffer {
  if (!isEncryptedBuffer(buf)) throw new Error('Not an encrypted Montage Maker file.')
  const iv = buf.subarray(MAGIC.length, MAGIC.length + 12)
  const tag = buf.subarray(MAGIC.length + 12, MAGIC.length + 28)
  const body = buf.subarray(MAGIC.length + 28)
  if (!Buffer.isBuffer(key)) {
    try { return cryptoBackend.openDirect(key, iv, Buffer.concat([body, tag])) } catch (err) {
      if (err instanceof RevokedError) throw err
      throw new Error('Unsupported state or unable to authenticate data')
    }
  }
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(body), decipher.final()])
}

/** Answers ignore case, surrounding spaces and repeated spaces. */
export const normalizeAnswers = (answers: string[]): string =>
  answers.map((a) => a.trim().toLowerCase().replace(/\s+/g, ' ')).join('\u0000')

export { generateRecoveryKey, normalizeRecoveryKey } from './recoverykey'

/** Small JSON blobs sealed with the Windows account, readable without the user's secret. */
export function sealJson(value: unknown): Buffer {
  const text = JSON.stringify(value)
  return sealerAvailable() ? sealText(text) : Buffer.from(text, 'utf8')
}

export function unsealJson<T>(buf: Buffer): T {
  try {
    return JSON.parse(unsealText(buf)) as T
  } catch {
    return JSON.parse(buf.toString('utf8')) as T
  }
}
