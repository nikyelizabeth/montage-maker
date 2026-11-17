import { createCipheriv, createDecipheriv, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import type { DomainKind, DomainRecord, DomainWrap, KdfParams, ScryptParams } from '../shared/library'
import { nfkcBytes, secretFromText, wipeSecret, type SecretInput } from '../shared/secretBytes'
import { ARGON2_DEFAULT, deriveArgon2, isAcceptedArgon2 } from './kdf'
import { generateRecoveryKey, normalizeRecoveryKey } from './recoverykey'
import { cryptoBackend, type KeyHandle } from './vault/cryptoBackend'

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
/**
 * Costs accepted from a wrap read from a file. The upper bound stops a crafted file from asking for
 * gigabytes of memory; the lower one admits the cheap cost tests use (calibration never goes below 2^15).
 */
const ACCEPT_MIN_LOG2 = 10
const ACCEPT_MAX_LOG2 = 21

const ID_RE = /^[0-9a-f]{32}$/

/** True for the scrypt costs this app writes (N a power of two within bounds, r = 8, p = 1). */
export function isAcceptedKdf(p: unknown): p is KdfParams {
  if (isAcceptedArgon2(p)) return true
  const k = p as Partial<ScryptParams> | null
  if (!k || typeof k !== 'object' || k.r !== 8 || k.p !== 1) return false
  const N = k.N
  return typeof N === 'number' && Number.isInteger(N) && N >= 2 ** ACCEPT_MIN_LOG2 && N <= 2 ** ACCEPT_MAX_LOG2 && (N & (N - 1)) === 0
}

const scrypt = (secret: Uint8Array, salt: Buffer, p: KdfParams): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    if (!isAcceptedKdf(p)) return reject(new Error('Unsupported password cost in this file.'))
    if ('alg' in p) return deriveArgon2(secret, salt, p).then(resolve, reject)
    scryptCb(secret, salt, KEY_LEN, { N: p.N, r: p.r, p: p.p, maxmem: 256 * p.N * p.r + 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)))
  })

/** Associated data: the domain, and for Argon2id the parameters too, so they cannot be altered in the file. */
const aadOf = (domainId: string, p: KdfParams): Buffer =>
  Buffer.from('alg' in p ? `${domainId}|argon2id|${p.v}|${p.m}|${p.t}|${p.p}` : domainId, 'utf8')

/**
 * Runs a KDF on a secret's bytes. Text and non-ASCII bytes are NFKC-normalised into a new array that is wiped afterwards
 * (NFKC is idempotent, so already-normalised bytes are unchanged); a caller's own array stays the caller's to wipe.
 */
async function withBytes<T>(secret: SecretInput, fn: (b: Uint8Array) => Promise<T>): Promise<T> {
  const bytes = typeof secret === 'string' ? secretFromText(secret) : nfkcBytes(secret)
  try {
    return await fn(bytes)
  } finally {
    if (bytes !== secret) wipeSecret(bytes)
  }
}

let calibrated: ScryptParams | null = null

/** Picks the scrypt cost that takes about `targetMs` here (bounded to 2^15..2^20, r=8). Measured once per run. */
export async function calibrateKdf(targetMs = 700): Promise<ScryptParams> {
  if (calibrated) return calibrated
  const probe = { N: 2 ** 14, r: 8, p: 1 }
  const t0 = performance.now()
  await scrypt(Buffer.from('probe'), randomBytes(16), probe)
  const ms = Math.max(1, performance.now() - t0)
  const log2 = Math.round(14 + Math.log2(targetMs / ms))
  calibrated = { N: 2 ** Math.min(MAX_LOG2, Math.max(MIN_LOG2, log2)), r: 8, p: 1 }
  return calibrated
}

export async function wrapDomainKey(secret: SecretInput, key: Buffer, domainId: string, kdf: KdfParams): Promise<DomainWrap> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const kek = await withBytes(secret, (b) => scrypt(b, salt, kdf))
  const c = createCipheriv('aes-256-gcm', kek, iv)
  c.setAAD(aadOf(domainId, kdf))
  const data = Buffer.concat([c.update(key), c.final()])
  kek.fill(0)
  return { kdf: { ...kdf }, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') }
}

/** The domain key, or null when the secret is wrong or the wrap belongs to another domain. */
export async function unwrapDomainKey(secret: SecretInput, w: DomainWrap, domainId: string): Promise<Buffer | null> {
  if (!w || !isAcceptedKdf(w.kdf)) return null
  const kek = await withBytes(secret, (b) => scrypt(b, Buffer.from(w.salt, 'base64'), w.kdf))
  try {
    const d = createDecipheriv('aes-256-gcm', kek, Buffer.from(w.iv, 'base64'))
    d.setAAD(aadOf(domainId, w.kdf))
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

/**
 * Which kind of key a caller may use: one domain kind, or 'area' for any Library area (Library or
 * folder; the app domain counts as one too). A held key is only handed out to callers of its own kind,
 * so a project file naming a Library area's id (or the other way round) never gets that key.
 */
export type KeyScope = DomainKind | 'area'

interface Held {
  /** The raw key: held only with the in-process JS backend; null when the key lives in mm-vault (then `handle` is set). */
  key: Buffer | null
  /** Vault backend only: lease-kind handle for the domain key (the key never exists in this process). */
  handle?: KeyHandle
  kind: DomainKind
  parent: string | null
}

const sameKey = (a: Buffer, b: Buffer): boolean => a.length === b.length && timingSafeEqual(a, b)

const useVault = (): boolean => cryptoBackend.name === 'vault'

/** A freshly opened domain key: raw bytes (JS backend) or a vault handle (vault backend), never both. */
interface Opened {
  key: Buffer | null
  handle?: KeyHandle
}

const FP_SALT = Buffer.alloc(32)
/** Key-equality check that needs no raw key: compares purpose-bound HKDF fingerprints inside the backend. */
const fingerprint = (h: KeyHandle): Buffer => cryptoBackend.derive(h, FP_SALT, 'mm-keyring-same-v1', 32)

function sameOpened(held: Held, o: Opened): boolean {
  if (held.key && o.key) return sameKey(held.key, o.key)
  if (held.handle && o.handle) {
    const a = fingerprint(held.handle)
    const b = fingerprint(o.handle)
    const ok = sameKey(a, b)
    a.fill(0)
    b.fill(0)
    return ok
  }
  return false
}

function discardOpened(o: Opened): void {
  if (o.key) o.key.fill(0)
  if (o.handle) cryptoBackend.release(o.handle)
}

/** Opens a wrap: with the vault backend the KDF, unwrap and key all stay in mm-vault. */
async function openWrap(secret: SecretInput, w: DomainWrap, domainId: string): Promise<Opened | null> {
  if (!useVault()) {
    const key = await unwrapDomainKey(secret, w, domainId)
    return key ? { key } : null
  }
  if (!w || !isAcceptedKdf(w.kdf)) return null
  const sealed = Buffer.concat([Buffer.from(w.data, 'base64'), Buffer.from(w.tag, 'base64')])
  const handle = await withBytes(secret, (b) =>
    cryptoBackend.unwrapLease(domainId, b, w.kdf, Buffer.from(w.salt, 'base64'), Buffer.from(w.iv, 'base64'), aadOf(domainId, w.kdf), sealed)
  )
  return handle ? { key: null, handle } : null
}

/** Wraps an opened or held key under a new secret (same format as wrapDomainKey). */
async function wrapOpened(secret: SecretInput, k: Opened, domainId: string, kdf: KdfParams): Promise<DomainWrap> {
  if (k.key) return wrapDomainKey(secret, k.key, domainId, kdf)
  if (!isAcceptedKdf(kdf)) throw new Error('Unsupported password cost in this file.')
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const out = await withBytes(secret, (b) => cryptoBackend.wrapWith(b, kdf, salt, iv, aadOf(domainId, kdf), k.handle!))
  const n = out.length - 16
  return { kdf: { ...kdf }, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: out.subarray(n).toString('base64'), data: out.subarray(0, n).toString('base64') }
}

/** A record's id may name a domain held here (never the app domain, which has its own lock). */
const ownId = (rec: DomainRecord | null | undefined): boolean => !!rec && typeof rec.id === 'string' && ID_RE.test(rec.id) && rec.id !== APP_DOMAIN

export class Keyring {
  private keys = new Map<string, Held>()
  private appKey: () => Buffer | KeyHandle | null = () => null
  private listeners = new Set<LockListener>()
  private kdfOverride: KdfParams | null = null

  /** Tests use a cheap cost; the app calibrates. */
  setKdf(p: KdfParams | null): void {
    this.kdfOverride = p
  }

  private async kdf(o?: CreateOptions): Promise<KdfParams> {
    return o?.kdf ?? this.kdfOverride ?? ARGON2_DEFAULT
  }

  /** The app vault's data key stands in for APP_DOMAIN (null while the app is locked or unencrypted). */
  setAppKeySource(fn: () => Buffer | KeyHandle | null): void {
    this.appKey = fn
  }

  onLock(fn: LockListener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private static fits(h: Held, scope?: KeyScope): boolean {
    return !scope || (scope === 'area' ? h.kind !== 'project' : h.kind === scope)
  }

  /** With a scope, only a key of that kind counts (the app domain counts for 'area' only). */
  isUnlocked(id: string, scope?: KeyScope): boolean {
    if (id === APP_DOMAIN) return this.keyFor(id, scope) !== null
    const h = this.keys.get(id)
    return !!h && Keyring.fits(h, scope)
  }

  unlockedIds(): string[] {
    return [...this.keys.keys()]
  }

  /** The key for a domain id (hex string or the 16 header bytes), or null while locked. */
  keyFor(id: string | Buffer, scope?: KeyScope): Buffer | null {
    const hex = typeof id === 'string' ? id : id.toString('hex')
    if (hex === APP_DOMAIN) {
      if (scope && scope !== 'area') return null
      const k = this.appKey()
      return Buffer.isBuffer(k) ? k : null // a handle (vault) is never a raw key: use handleFor
    }
    const h = this.keys.get(hex)
    return h && Keyring.fits(h, scope) ? h.key : null // null too when the key lives in mm-vault: use handleFor
  }

  /**
   * Opaque handle for a held domain key (same scope rules as keyFor), or null while locked. New code uses
   * this with `cryptoBackend`; keyFor stays only for modules not yet migrated (SEC-key-vault-process).
   */
  handleFor(id: string | Buffer, scope?: KeyScope): KeyHandle | null {
    const hex = typeof id === 'string' ? id : id.toString('hex')
    if (hex !== APP_DOMAIN) {
      const h = this.keys.get(hex)
      if (h?.handle) return Keyring.fits(h, scope) ? h.handle : null
    }
    if (hex === APP_DOMAIN) {
      if (scope && scope !== 'area') return null
      const k = this.appKey()
      if (k && !Buffer.isBuffer(k)) return k
    }
    const key = this.keyFor(hex, scope)
    return key ? cryptoBackend.adopt(hex, key) : null
  }

  /** The held entry for a record: present only when the key held under its id is of the record's kind. */
  private heldFor(rec: DomainRecord): Held | null {
    if (!ownId(rec)) return null
    const h = this.keys.get(rec.id)
    return h && h.kind === rec.kind ? h : null
  }

  async create(kind: DomainKind, password: SecretInput, o: CreateOptions = {}): Promise<{ record: DomainRecord; recoveryKey?: string }> {
    if (!password.length) throw new Error('A password is required.')
    if (o.parent && !this.isUnlocked(o.parent)) throw new Error('Unlock the containing area first.')
    const id = newDomainId()
    const raw = randomBytes(KEY_LEN)
    // Vault backend: the new key moves into mm-vault at once and the raw bytes are wiped (the only time it exists here).
    const k: Opened = useVault() ? { key: null, handle: cryptoBackend.leaseCopy(id, raw) } : { key: raw }
    if (k.handle) raw.fill(0)
    try {
      const kdf = await this.kdf(o)
      const now = new Date().toISOString()
      const record: DomainRecord = { id, kind, parent: o.parent ?? null, wrap: await wrapOpened(password, k, id, kdf), createdAt: now, changedAt: now }
      let recoveryKey: string | undefined
      if (o.recovery) {
        recoveryKey = generateRecoveryKey()
        record.recovery = await wrapOpened(recoveryKey, k, id, kdf)
      }
      this.keys.set(id, { key: k.key, handle: k.handle, kind, parent: record.parent })
      return { record, recoveryKey }
    } catch (e) {
      discardOpened(k)
      throw e
    }
  }

  /**
   * Opens a domain with its password. The password is always checked against the record's wrap, also
   * when the id is already open: then it counts only if it opens the very key held, of the same kind.
   */
  async unlock(rec: DomainRecord, password: SecretInput): Promise<boolean> {
    if (!ownId(rec)) return false
    const held = this.keys.get(rec.id)
    if (!held && rec.parent && !this.isUnlocked(rec.parent)) return false
    const key = await openWrap(password, rec.wrap, rec.id)
    if (!key) return false
    if (held) {
      const ok = held.kind === rec.kind && sameOpened(held, key)
      discardOpened(key)
      return ok
    }
    this.keys.set(rec.id, { key: key.key, handle: key.handle, kind: rec.kind, parent: rec.parent ?? null })
    return true
  }

  /** Checks a password without changing the lock state. */
  async verify(rec: DomainRecord, password: SecretInput): Promise<boolean> {
    if (!ownId(rec)) return false
    const key = await openWrap(password, rec.wrap, rec.id)
    if (!key) return false
    const held = this.keys.get(rec.id)
    const same = !held || (held.kind === rec.kind && sameOpened(held, key))
    discardOpened(key)
    return same
  }

  /** Rewraps the same key under a new password; files need no re-encryption. */
  async changePassword(rec: DomainRecord, current: SecretInput, next: SecretInput): Promise<DomainRecord | null> {
    if (!next.length) throw new Error('A password is required.')
    if (!ownId(rec)) return null
    const key = await openWrap(current, rec.wrap, rec.id)
    if (!key) return null
    try {
      const held = this.keys.get(rec.id)
      if (held && !(held.kind === rec.kind && sameOpened(held, key))) return null
      const kdf = await this.kdf()
      return { ...rec, wrap: await wrapOpened(next, key, rec.id, kdf), changedAt: new Date().toISOString() }
    } finally {
      discardOpened(key)
    }
  }

  /** Opens the domain with its recovery key and sets a new password. The recovery key stays valid. */
  async recover(rec: DomainRecord, recoveryKey: string, next: SecretInput): Promise<DomainRecord | null> {
    const norm = normalizeRecoveryKey(recoveryKey)
    if (!ownId(rec) || !rec.recovery || !norm || !next.length) return null
    const key = await openWrap(norm, rec.recovery, rec.id)
    if (!key) return null
    const held = this.keys.get(rec.id)
    // An open domain keeps its key: a recovery wrap of some other key (or of another kind) under its id is refused.
    if (held && !(held.kind === rec.kind && sameOpened(held, key))) {
      discardOpened(key)
      return null
    }
    try {
      const kdf = await this.kdf()
      const updated = { ...rec, wrap: await wrapOpened(next, key, rec.id, kdf), changedAt: new Date().toISOString() }
      if (held) discardOpened(key)
      else this.keys.set(rec.id, { key: key.key, handle: key.handle, kind: rec.kind, parent: rec.parent ?? null })
      return updated
    } catch (e) {
      discardOpened(key)
      throw e
    }
  }

  /** Creates (or replaces) the domain's recovery key; the domain must be unlocked. */
  async setRecovery(rec: DomainRecord): Promise<{ record: DomainRecord; recoveryKey: string }> {
    const held = this.heldFor(rec)
    if (!held) throw new Error('Unlock this area first.')
    const recoveryKey = generateRecoveryKey()
    const kdf = await this.kdf()
    return { record: { ...rec, recovery: await wrapOpened(recoveryKey, held, rec.id, kdf), changedAt: new Date().toISOString() }, recoveryKey }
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
      cryptoBackend.revoke(id)
      const h = this.keys.get(id)
      h?.key?.fill(0)
      if (h?.handle) cryptoBackend.release(h.handle)
      this.keys.delete(id)
    }
  }

  lockAll(): void {
    this.lock([...this.keys.keys()])
  }

  /**
   * Synchronous wipe for suspend/hibernate: listeners (which only start async cleanup) run, then every held
   * key is zeroed and forgotten in the same tick, before any slower orderly lock. Returns how many were wiped.
   */
  zeroAll(): number {
    const n = this.keys.size
    this.lockAll()
    return n
  }

  /** Testing aid: forget the calibrated cost. */
  static resetCalibration(): void {
    calibrated = null
  }
}

export const keyring = new Keyring()
