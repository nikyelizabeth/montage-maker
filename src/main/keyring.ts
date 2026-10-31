import { createCipheriv, createDecipheriv, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import type { DomainKind, DomainRecord, DomainWrap, KdfParams } from '../shared/library'
import { generateRecoveryKey, normalizeRecoveryKey } from './recoverykey'

export type { DomainKind, DomainRecord, DomainWrap, KdfParams }

/**
 * Protection domains beyond the app's own vault: the Library's shared password, folders with their own
 * password, and individual projects. Each domain has a random 256-bit key; that key is stored only
 * wrapped (AES-256-GCM under a scrypt-derived key) by the domain's password and, optionally, by a
 * recovery key that opens this domain only. Unwrapped keys live in memory while unlocked and are
 * zeroed on lock. A parent's key never opens a child with its own password.
 */

/** The existing app vault (UI lock and app-data encryption) as a domain id for MMENC2 headers. */
export const APP_DOMAIN = '0'.repeat(32)

const KEY_LEN = 32
const MIN_LOG2 = 15
const MAX_LOG2 = 20

const scrypt = (secret: Buffer, salt: Buffer, p: KdfParams): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scryptCb(secret, salt, KEY_LEN, { N: p.N, r: p.r, p: p.p, maxmem: 256 * p.N * p.r + 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)))
  )

const secretBytes = (s: string): Buffer => Buffer.from(s.normalize('NFKC'), 'utf8')

let calibrated: KdfParams | null = null

/** Picks the scrypt cost that takes about `targetMs` here (bounded to 2^15..2^20, r=8). Measured once per run. */
export async function calibrateKdf(targetMs = 700): Promise<KdfParams> {
  if (calibrated) return calibrated
  const probe = { N: 2 ** 14, r: 8, p: 1 }
  const t0 = performance.now()
  await scrypt(Buffer.from('probe'), randomBytes(16), probe)
  const ms = Math.max(1, performance.now() - t0)
  const log2 = Math.round(14 + Math.log2(targetMs / ms))
  calibrated = { N: 2 ** Math.min(MAX_LOG2, Math.max(MIN_LOG2, log2)), r: 8, p: 1 }
  return calibrated
}

export async function wrapDomainKey(secret: string, key: Buffer, domainId: string, kdf: KdfParams): Promise<DomainWrap> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const kek = await scrypt(secretBytes(secret), salt, kdf)
  const c = createCipheriv('aes-256-gcm', kek, iv)
  c.setAAD(Buffer.from(domainId, 'utf8'))
  const data = Buffer.concat([c.update(key), c.final()])
  kek.fill(0)
  return { kdf: { ...kdf }, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') }
}

/** The domain key, or null when the secret is wrong or the wrap belongs to another domain. */
export async function unwrapDomainKey(secret: string, w: DomainWrap, domainId: string): Promise<Buffer | null> {
  const kek = await scrypt(secretBytes(secret), Buffer.from(w.salt, 'base64'), w.kdf)
  try {
    const d = createDecipheriv('aes-256-gcm', kek, Buffer.from(w.iv, 'base64'))
    d.setAAD(Buffer.from(domainId, 'utf8'))
    d.setAuthTag(Buffer.from(w.tag, 'base64'))
    return Buffer.concat([d.update(Buffer.from(w.data, 'base64')), d.final()])
  } catch {
    return null
  } finally {
    kek.fill(0)
  }
}

export const newDomainId = (): string => randomBytes(16).toString('hex')

export interface CreateOptions {
  parent?: string | null
  recovery?: boolean
  kdf?: KdfParams
}

export type LockListener = (ids: string[]) => void

export class Keyring {
  private keys = new Map<string, Buffer>()
  private appKey: () => Buffer | null = () => null
  private listeners = new Set<LockListener>()
  private kdfOverride: KdfParams | null = null

  /** Tests use a cheap cost; the app calibrates. */
  setKdf(p: KdfParams | null): void {
    this.kdfOverride = p
  }

  private async kdf(o?: CreateOptions): Promise<KdfParams> {
    return o?.kdf ?? this.kdfOverride ?? (await calibrateKdf())
  }

  /** The app vault's data key stands in for APP_DOMAIN (null while the app is locked or unencrypted). */
  setAppKeySource(fn: () => Buffer | null): void {
    this.appKey = fn
  }

  onLock(fn: LockListener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  isUnlocked(id: string): boolean {
    return id === APP_DOMAIN ? this.appKey() !== null : this.keys.has(id)
  }

  unlockedIds(): string[] {
    return [...this.keys.keys()]
  }

  /** The key for a domain id (hex string or the 16 header bytes), or null while locked. */
  keyFor(id: string | Buffer): Buffer | null {
    const hex = typeof id === 'string' ? id : id.toString('hex')
    return hex === APP_DOMAIN ? this.appKey() : (this.keys.get(hex) ?? null)
  }

  async create(kind: DomainKind, password: string, o: CreateOptions = {}): Promise<{ record: DomainRecord; recoveryKey?: string }> {
    if (!password) throw new Error('A password is required.')
    if (o.parent && !this.isUnlocked(o.parent)) throw new Error('Unlock the containing area first.')
    const id = newDomainId()
    const key = randomBytes(KEY_LEN)
    const kdf = await this.kdf(o)
    const now = new Date().toISOString()
    const record: DomainRecord = { id, kind, parent: o.parent ?? null, wrap: await wrapDomainKey(password, key, id, kdf), createdAt: now, changedAt: now }
    let recoveryKey: string | undefined
    if (o.recovery) {
      recoveryKey = generateRecoveryKey()
      record.recovery = await wrapDomainKey(recoveryKey, key, id, kdf)
    }
    this.keys.set(id, key)
    return { record, recoveryKey }
  }

  async unlock(rec: DomainRecord, password: string): Promise<boolean> {
    if (this.keys.has(rec.id)) return true
    if (rec.parent && !this.isUnlocked(rec.parent)) return false
    const key = await unwrapDomainKey(password, rec.wrap, rec.id)
    if (!key) return false
    this.keys.set(rec.id, key)
    return true
  }

  /** Checks a password without changing the lock state. */
  async verify(rec: DomainRecord, password: string): Promise<boolean> {
    const key = await unwrapDomainKey(password, rec.wrap, rec.id)
    if (!key) return false
    const held = this.keys.get(rec.id)
    const same = !held || (held.length === key.length && timingSafeEqual(held, key))
    key.fill(0)
    return same
  }

  /** Rewraps the same key under a new password; files need no re-encryption. */
  async changePassword(rec: DomainRecord, current: string, next: string): Promise<DomainRecord | null> {
    if (!next) throw new Error('A password is required.')
    const key = await unwrapDomainKey(current, rec.wrap, rec.id)
    if (!key) return null
    try {
      const held = this.keys.get(rec.id)
      if (held && !(held.length === key.length && timingSafeEqual(held, key))) return null
      const kdf = await this.kdf()
      return { ...rec, wrap: await wrapDomainKey(next, key, rec.id, kdf), changedAt: new Date().toISOString() }
    } finally {
      key.fill(0)
    }
  }

  /** Opens the domain with its recovery key and sets a new password. The recovery key stays valid. */
  async recover(rec: DomainRecord, recoveryKey: string, next: string): Promise<DomainRecord | null> {
    const norm = normalizeRecoveryKey(recoveryKey)
    if (!rec.recovery || !norm || !next) return null
    const key = await unwrapDomainKey(norm, rec.recovery, rec.id)
    if (!key) return null
    const kdf = await this.kdf()
    const updated = { ...rec, wrap: await wrapDomainKey(next, key, rec.id, kdf), changedAt: new Date().toISOString() }
    this.keys.get(rec.id)?.fill(0)
    this.keys.set(rec.id, key)
    return updated
  }

  /** Creates (or replaces) the domain's recovery key; the domain must be unlocked. */
  async setRecovery(rec: DomainRecord): Promise<{ record: DomainRecord; recoveryKey: string }> {
    const key = this.keys.get(rec.id)
    if (!key) throw new Error('Unlock this area first.')
    const recoveryKey = generateRecoveryKey()
    const kdf = await this.kdf()
    return { record: { ...rec, recovery: await wrapDomainKey(recoveryKey, key, rec.id, kdf), changedAt: new Date().toISOString() }, recoveryKey }
  }

  removeRecovery(rec: DomainRecord): DomainRecord {
    const { recovery: _drop, ...rest } = rec
    return { ...rest, changedAt: new Date().toISOString() }
  }

  /** Locks the given domains (and nothing else); listeners run before keys are zeroed so they can stop streams. */
  lock(ids: string[]): void {
    const held = ids.filter((id) => this.keys.has(id))
    if (!held.length) return
    for (const fn of this.listeners) {
      try {
        fn(held)
      } catch {
        /* a listener failing must not keep a key open */
      }
    }
    for (const id of held) {
      this.keys.get(id)?.fill(0)
      this.keys.delete(id)
    }
  }

  lockAll(): void {
    this.lock([...this.keys.keys()])
  }

  /** Testing aid: forget the calibrated cost. */
  static resetCalibration(): void {
    calibrated = null
  }
}

export const keyring = new Keyring()
