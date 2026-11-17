import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scrypt as scryptCb } from 'node:crypto'
import type { KdfParams, ScryptParams } from '../../shared/library'
import { deriveArgon2 } from '../kdf'

/**
 * CryptoBackend: the one interface through which main-process code uses a held domain key without
 * holding the key bytes itself. Today only the in-process JS backend exists; the `mm-vault.exe`
 * backend (SEC-key-vault-process, design in planning/reports/SEC-key-vault-process.md) implements the
 * same interface, so callers never change. Threads: main/control only, never the audio thread.
 *
 * Handles are opaque and never cross backends. `epoch` increases every time the key behind an id is
 * revoked or replaced, so a stale handle fails with RevokedError instead of using a new key.
 */
export interface KeyHandle {
  /** Backend-private slot number (positive integer, never reused within a process). */
  readonly h: number
  /** Revocation counter of the domain id when this handle was issued (integer >= 1). */
  readonly epoch: number
  /** 32 lowercase hex characters (16 bytes). */
  readonly domainId: string
}

/** The handle's key was locked, wiped or replaced. Callers treat it as a lock-induced failure. */
export class RevokedError extends Error {
  constructor() {
    super('This area was locked.')
  }
}

export interface CryptoBackend {
  readonly name: 'js' | 'vault'
  /**
   * Registers (or re-uses) a handle for a held domain key. The JS backend copies nothing and keeps the
   * caller's buffer; a vault backend would move the bytes into the vault and the caller must wipe them.
   */
  adopt(domainId: string, key: Buffer): KeyHandle
  /** Revokes every handle of a domain id (idempotent). In-flight and later calls throw RevokedError. */
  revoke(domainId: string): void
  /** True while the handle is still valid. */
  isLive(handle: KeyHandle): boolean
  /**
   * HKDF-SHA256(domain key, salt, info) -> `length` bytes: a purpose-bound sub-key (e.g. "mm-vec-v1"), never the
   * domain key itself. The caller owns and wipes the result. Throws RevokedError for a stale handle.
   */
  derive(handle: KeyHandle, salt: Buffer, info: string, length: number): Buffer
  /**
   * HKDF-SHA256(domain key, salt = fileId, info = "mm-file-v2") then AES-256-GCM over one chunk, exactly
   * the MMENC2 chunk format (AAD = whole 48-byte header, nonce = header prefix | index | last flag).
   * `headerRaw` is the 48-byte header; `fileId` and `nonce` are passed explicitly so the format logic
   * stays in chunked.ts. Output is ciphertext followed by the 16-byte tag.
   */
  sealChunk(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, plain: Buffer): Buffer
  /** Inverse of sealChunk; throws Error('auth') (never partial plaintext) when the tag does not verify. */
  openChunk(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, sealed: Buffer): Buffer
  /**
   * Several chunks of ONE file in one call (same bytes as repeated sealChunk/openChunk, in order). The vault backend
   * pipelines the requests over its pipe, which is what keeps it near JS speed; openChunks throws Error('auth') on the
   * first bad tag and returns no plaintext at all.
   */
  sealChunks(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; plain: Buffer }[]): Buffer[]
  openChunks(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; sealed: Buffer }[]): Buffer[]
  /**
   * Legacy whole-buffer format (MMENC1, crypto.ts): AES-256-GCM directly under the domain key, 12-byte `iv`,
   * no AAD. Output is ciphertext followed by the 16-byte tag. The caller owns the framing (magic | iv | tag | body).
   */
  sealDirect(handle: KeyHandle, iv: Buffer, plain: Buffer): Buffer
  /** Inverse of sealDirect; throws Error('auth') when the tag does not verify. */
  openDirect(handle: KeyHandle, iv: Buffer, sealed: Buffer): Buffer
  /**
   * Recording safety: a private copy of a live key that SURVIVES `revoke` (lock/logout) so audio already captured
   * can still be sealed and flushed. Returns a handle valid until `release`. Never used for anything but a flush.
   */
  lease(handle: KeyHandle): KeyHandle
  /** Same as `lease`, for the synchronous lock hook that only holds the raw key bytes (copied, caller keeps its buffer). */
  leaseCopy(domainId: string, key: Buffer): KeyHandle
  /** Wipes the leased key (idempotent). */
  release(lease: KeyHandle): void
  /**
   * Password unlock in one step: derives the key-encryption key from `secret` (already NFKC-normalised bytes; the
   * caller wipes them) with `kdf`, opens the wrapped 32-byte domain key (AES-256-GCM, 12-byte `iv`, `aad`, `sealed` =
   * ciphertext | 16-byte tag) and returns it as a lease-kind handle (epoch 0, not bound to the domain id; `release` it).
   * Null when the secret or AAD is wrong. Rejects (never null) for unsupported KDF costs or a dead backend.
   * Vault backend: neither the KEK nor the key ever exist in this process; it blocks the main thread while the KDF runs.
   */
  unwrapLease(domainId: string, secret: Uint8Array, kdf: KdfParams, salt: Buffer, iv: Buffer, aad: Buffer, sealed: Buffer): Promise<KeyHandle | null>
  /** Seals the key behind `handle` under a KEK derived from `secret`/`kdf`/`salt`; returns ciphertext | 16-byte tag. */
  wrapWith(secret: Uint8Array, kdf: KdfParams, salt: Buffer, iv: Buffer, aad: Buffer, handle: KeyHandle): Promise<Buffer>
  /**
   * A fresh random 32-byte domain key as a lease-kind handle (epoch 0; `release` it). Vault backend: generated inside
   * the vault, the bytes never exist in this process. Throws on a dead backend.
   */
  generateLease(domainId: string): KeyHandle
  /** Number of live handles (domain keys and leases); a backend may only be swapped out at zero. */
  liveCount(): number
}

const TAG = 16

/** Bounds for an scrypt cost read from a file (mirrors keyring.isAcceptedKdf; the vault enforces its own too). */
function checkScrypt(p: ScryptParams): void {
  const N = p.N
  if (p.r !== 8 || p.p !== 1 || !Number.isInteger(N) || N < 2 ** 10 || N > 2 ** 21 || (N & (N - 1)) !== 0) throw new Error('Unsupported password cost in this file.')
}

async function jsKek(secret: Uint8Array, kdf: KdfParams, salt: Buffer): Promise<Buffer> {
  if ('alg' in kdf) return deriveArgon2(secret, salt, kdf)
  checkScrypt(kdf)
  return new Promise((resolve, reject) =>
    scryptCb(secret, salt, 32, { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: 256 * kdf.N * kdf.r + 1024 * 1024 }, (e, k) => (e ? reject(e) : resolve(k)))
  )
}

interface Slot {
  domainId: string
  key: Buffer
  epoch: number
  /** Per-file keys, derived on first use (small, wiped on revoke). */
  files: Map<string, Buffer>
}

const FILE_KEY_CACHE = 64

export class JsCryptoBackend implements CryptoBackend {
  readonly name = 'js' as const
  private slots = new Map<number, Slot>()
  private byDomain = new Map<string, number>()
  private epochs = new Map<string, number>()
  private next = 1

  /** Number of live handles (domain keys and leases). */
  liveCount(): number {
    return this.slots.size
  }

  adopt(domainId: string, key: Buffer): KeyHandle {
    const existing = this.byDomain.get(domainId)
    if (existing !== undefined) {
      const s = this.slots.get(existing)!
      // Same buffer: reuse. A different buffer under the same id means the key was replaced.
      if (s.key === key) return { h: existing, epoch: s.epoch, domainId }
      this.revoke(domainId)
    }
    const epoch = (this.epochs.get(domainId) ?? 0) + 1
    this.epochs.set(domainId, epoch)
    const h = this.next++
    this.slots.set(h, { domainId, key, epoch, files: new Map() })
    this.byDomain.set(domainId, h)
    return { h, epoch, domainId }
  }

  revoke(domainId: string): void {
    const h = this.byDomain.get(domainId)
    if (h === undefined) return
    const s = this.slots.get(h)
    // The keyring zeroes the domain key itself; per-file keys are ours to wipe.
    if (s) for (const k of s.files.values()) k.fill(0)
    this.slots.delete(h)
    this.byDomain.delete(domainId)
  }

  isLive(handle: KeyHandle): boolean {
    const s = this.slots.get(handle.h)
    return !!s && s.epoch === handle.epoch && s.domainId === handle.domainId
  }

  derive(handle: KeyHandle, salt: Buffer, info: string, length: number): Buffer {
    const s = this.slots.get(handle.h)
    if (!s || s.epoch !== handle.epoch || s.domainId !== handle.domainId) throw new RevokedError()
    return Buffer.from(hkdfSync('sha256', s.key, salt, info, length))
  }

  private fileKey(handle: KeyHandle, fileId: Buffer): Buffer {
    const s = this.slots.get(handle.h)
    if (!s || s.epoch !== handle.epoch || s.domainId !== handle.domainId) throw new RevokedError()
    const id = fileId.toString('hex')
    let k = s.files.get(id)
    if (!k) {
      k = Buffer.from(hkdfSync('sha256', s.key, fileId, 'mm-file-v2', 32))
      if (s.files.size >= FILE_KEY_CACHE) {
        const first = s.files.keys().next().value as string
        s.files.get(first)?.fill(0)
        s.files.delete(first)
      }
      s.files.set(id, k)
    }
    return k
  }

  sealChunk(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, plain: Buffer): Buffer {
    const c = createCipheriv('aes-256-gcm', this.fileKey(handle, fileId), nonce)
    c.setAAD(headerRaw)
    return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()])
  }

  openChunk(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, sealed: Buffer): Buffer {
    if (sealed.length < TAG) throw new Error('auth')
    const d = createDecipheriv('aes-256-gcm', this.fileKey(handle, fileId), nonce)
    d.setAAD(headerRaw)
    d.setAuthTag(sealed.subarray(sealed.length - TAG))
    try {
      return Buffer.concat([d.update(sealed.subarray(0, sealed.length - TAG)), d.final()])
    } catch {
      throw new Error('auth')
    }
  }

  sealChunks(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; plain: Buffer }[]): Buffer[] {
    return items.map((i) => this.sealChunk(handle, fileId, headerRaw, i.nonce, i.plain))
  }

  openChunks(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; sealed: Buffer }[]): Buffer[] {
    return items.map((i) => this.openChunk(handle, fileId, headerRaw, i.nonce, i.sealed))
  }

  private slotKey(handle: KeyHandle): Buffer {
    const s = this.slots.get(handle.h)
    if (!s || s.epoch !== handle.epoch || s.domainId !== handle.domainId) throw new RevokedError()
    return s.key
  }

  lease(handle: KeyHandle): KeyHandle {
    return this.leaseCopy(handle.domainId, this.slotKey(handle))
  }

  leaseCopy(domainId: string, key: Buffer): KeyHandle {
    const h = this.next++
    // Not registered in byDomain: revoke(domainId) never reaches it. Epoch 0 marks a lease.
    this.slots.set(h, { domainId, key: Buffer.from(key), epoch: 0, files: new Map() })
    return { h, epoch: 0, domainId }
  }

  release(lease: KeyHandle): void {
    const s = this.slots.get(lease.h)
    if (!s || s.epoch !== 0) return
    s.key.fill(0)
    for (const k of s.files.values()) k.fill(0)
    this.slots.delete(lease.h)
  }

  generateLease(domainId: string): KeyHandle {
    const key = randomBytes(32)
    const lease = this.leaseCopy(domainId, key)
    key.fill(0)
    return lease
  }

  async unwrapLease(domainId: string, secret: Uint8Array, kdf: KdfParams, salt: Buffer, iv: Buffer, aad: Buffer, sealed: Buffer): Promise<KeyHandle | null> {
    const kek = await jsKek(secret, kdf, salt)
    try {
      if (sealed.length !== 32 + TAG) return null
      const d = createDecipheriv('aes-256-gcm', kek, iv)
      d.setAAD(aad)
      d.setAuthTag(sealed.subarray(32))
      const key = Buffer.concat([d.update(sealed.subarray(0, 32)), d.final()])
      const lease = this.leaseCopy(domainId, key)
      key.fill(0)
      return lease
    } catch {
      return null
    } finally {
      kek.fill(0)
    }
  }

  async wrapWith(secret: Uint8Array, kdf: KdfParams, salt: Buffer, iv: Buffer, aad: Buffer, handle: KeyHandle): Promise<Buffer> {
    const kek = await jsKek(secret, kdf, salt)
    try {
      const c = createCipheriv('aes-256-gcm', kek, iv)
      c.setAAD(aad)
      return Buffer.concat([c.update(this.slotKey(handle)), c.final(), c.getAuthTag()])
    } finally {
      kek.fill(0)
    }
  }

  sealDirect(handle: KeyHandle, iv: Buffer, plain: Buffer): Buffer {
    const c = createCipheriv('aes-256-gcm', this.slotKey(handle), iv)
    return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()])
  }

  openDirect(handle: KeyHandle, iv: Buffer, sealed: Buffer): Buffer {
    if (sealed.length < TAG) throw new Error('auth')
    const d = createDecipheriv('aes-256-gcm', this.slotKey(handle), iv)
    d.setAuthTag(sealed.subarray(sealed.length - TAG))
    try {
      return Buffer.concat([d.update(sealed.subarray(0, sealed.length - TAG)), d.final()])
    } catch {
      throw new Error('auth')
    }
  }
}

/**
 * The backend in use: a stable facade so callers keep importing `cryptoBackend` while the implementation is chosen
 * at runtime (JS by default; mm-vault after `installCryptoBackend`). Handles never cross backends, so a swap is only
 * allowed while no handle is live (before the first unlock, or after everything was revoked); otherwise it throws
 * and nothing changes. Every swap is reported through the optional logger so a downgrade is never silent.
 */
class SwitchableCryptoBackend implements CryptoBackend {
  private cur: CryptoBackend = new JsCryptoBackend()
  get name(): 'js' | 'vault' {
    return this.cur.name
  }
  /** Replaces the implementation. Throws (no change) when any handle of the current backend is still live. */
  install(next: CryptoBackend, log?: (line: string) => void): void {
    if (next === this.cur) return
    const live = this.cur.liveCount()
    if (live > 0) throw new Error(`cannot switch crypto backend: ${live} key handle(s) still live`)
    log?.(`crypto backend ${this.cur.name} -> ${next.name}`)
    this.cur = next
  }
  adopt(d: string, k: Buffer): KeyHandle { return this.cur.adopt(d, k) }
  revoke(d: string): void { this.cur.revoke(d) }
  isLive(h: KeyHandle): boolean { return this.cur.isLive(h) }
  derive(h: KeyHandle, s: Buffer, i: string, l: number): Buffer { return this.cur.derive(h, s, i, l) }
  sealChunk(h: KeyHandle, f: Buffer, hr: Buffer, n: Buffer, p: Buffer): Buffer { return this.cur.sealChunk(h, f, hr, n, p) }
  openChunk(h: KeyHandle, f: Buffer, hr: Buffer, n: Buffer, s: Buffer): Buffer { return this.cur.openChunk(h, f, hr, n, s) }
  sealChunks(h: KeyHandle, f: Buffer, hr: Buffer, i: { nonce: Buffer; plain: Buffer }[]): Buffer[] { return this.cur.sealChunks(h, f, hr, i) }
  openChunks(h: KeyHandle, f: Buffer, hr: Buffer, i: { nonce: Buffer; sealed: Buffer }[]): Buffer[] { return this.cur.openChunks(h, f, hr, i) }
  sealDirect(h: KeyHandle, iv: Buffer, p: Buffer): Buffer { return this.cur.sealDirect(h, iv, p) }
  openDirect(h: KeyHandle, iv: Buffer, s: Buffer): Buffer { return this.cur.openDirect(h, iv, s) }
  lease(h: KeyHandle): KeyHandle { return this.cur.lease(h) }
  leaseCopy(d: string, k: Buffer): KeyHandle { return this.cur.leaseCopy(d, k) }
  release(l: KeyHandle): void { this.cur.release(l) }
  generateLease(d: string): KeyHandle { return this.cur.generateLease(d) }
  unwrapLease(d: string, s: Uint8Array, k: KdfParams, sa: Buffer, iv: Buffer, aad: Buffer, sealed: Buffer): Promise<KeyHandle | null> { return this.cur.unwrapLease(d, s, k, sa, iv, aad, sealed) }
  wrapWith(s: Uint8Array, k: KdfParams, sa: Buffer, iv: Buffer, aad: Buffer, h: KeyHandle): Promise<Buffer> { return this.cur.wrapWith(s, k, sa, iv, aad, h) }
  liveCount(): number { return this.cur.liveCount() }
}

const switchable = new SwitchableCryptoBackend()
export const cryptoBackend: CryptoBackend = switchable

/** Installs a backend (see SwitchableCryptoBackend). Only the vault selection code and tests call this. */
export function installCryptoBackend(next: CryptoBackend, log?: (line: string) => void): void {
  switchable.install(next, log)
}
