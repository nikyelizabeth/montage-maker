import { safeStorage } from 'electron'
import { createCipheriv, createDecipheriv, randomBytes, randomInt, scryptSync } from 'node:crypto'

/** File container: MAGIC | iv (12) | tag (16) | ciphertext */
const MAGIC = Buffer.from('MMENC1')
const ALGO = 'aes-256-gcm'
const KDF = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const RECOVERY_LENGTH = 28

export interface WrappedKey {
  salt: string
  iv: string
  tag: string
  data: string
  /** Ciphertext is additionally sealed with the Windows account (safeStorage). */
  sealed: boolean
}

export const generateDataKey = (): Buffer => randomBytes(32)

const deriveKey = (secret: string, salt: Buffer): Buffer => scryptSync(secret.normalize('NFKC'), salt, 32, KDF)

export function wrapKey(secret: string, dataKey: Buffer, seal: boolean): WrappedKey {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGO, deriveKey(secret, salt), iv)
  let data: Buffer = Buffer.concat([cipher.update(dataKey), cipher.final()])
  const sealed = seal && safeStorage.isEncryptionAvailable()
  if (sealed) data = safeStorage.encryptString(data.toString('base64'))
  return {
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
    sealed
  }
}

/** Returns the data key, or null if the secret is wrong. */
export function unwrapKey(secret: string, w: WrappedKey): Buffer | null {
  try {
    let data = Buffer.from(w.data, 'base64')
    if (w.sealed) data = Buffer.from(safeStorage.decryptString(data), 'base64')
    const decipher = createDecipheriv(ALGO, deriveKey(secret, Buffer.from(w.salt, 'base64')), Buffer.from(w.iv, 'base64'))
    decipher.setAuthTag(Buffer.from(w.tag, 'base64'))
    return Buffer.concat([decipher.update(data), decipher.final()])
  } catch {
    return null
  }
}

export const isEncryptedBuffer = (buf: Buffer): boolean =>
  buf.length > MAGIC.length + 28 && buf.subarray(0, MAGIC.length).equals(MAGIC)

export function encryptBuffer(key: Buffer, plain: Buffer): Buffer {
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGO, key, iv)
  const body = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body])
}

export function decryptBuffer(key: Buffer, buf: Buffer): Buffer {
  if (!isEncryptedBuffer(buf)) throw new Error('Not an encrypted Montage Maker file.')
  const iv = buf.subarray(MAGIC.length, MAGIC.length + 12)
  const tag = buf.subarray(MAGIC.length + 12, MAGIC.length + 28)
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(buf.subarray(MAGIC.length + 28)), decipher.final()])
}

/** Answers ignore case, surrounding spaces and repeated spaces. */
export const normalizeAnswers = (answers: string[]): string =>
  answers.map((a) => a.trim().toLowerCase().replace(/\s+/g, ' ')).join('\u0000')

/** 28 Crockford base32 characters (140 bits), grouped XXXX-XXXX-... */
export function generateRecoveryKey(): string {
  const chars = Array.from({ length: RECOVERY_LENGTH }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)])
  return chars.join('').match(/.{4}/g)!.join('-')
}

/** Accepts the key with or without dashes, any case, and common look-alike characters. */
export function normalizeRecoveryKey(input: string): string | null {
  const raw = input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V')
  if (raw.length !== RECOVERY_LENGTH) return null
  return raw.match(/.{4}/g)!.join('-')
}

/** Small JSON blobs sealed with the Windows account, readable without the user's secret. */
export function sealJson(value: unknown): Buffer {
  const text = JSON.stringify(value)
  return safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(text) : Buffer.from(text, 'utf8')
}

export function unsealJson<T>(buf: Buffer): T {
  try {
    return JSON.parse(safeStorage.decryptString(buf)) as T
  } catch {
    return JSON.parse(buf.toString('utf8')) as T
  }
}
