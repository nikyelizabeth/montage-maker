import { RevokedError, type CryptoBackend, type KeyHandle } from './cryptoBackend'
import type { KdfParams } from '../../shared/library'
import { VAULT_STATUS, VaultError, type VaultClient } from '../vaultClient'

interface Slot {
  domainId: string
  epoch: number
  /** The vault's handle for the key. Never leaves this module. */
  vh: bigint
  /** The caller's buffer, kept only to recognise a repeated adopt of the same held key (never read). */
  src?: Buffer
}

/**
 * CryptoBackend over mm-vault.exe: key bytes live only in the vault; this side keeps a slot table from the opaque
 * KeyHandle to the vault handle, with the same epoch/revoke semantics as JsCryptoBackend. Main/control thread only;
 * calls block on pipe I/O. A vault failure (client closed, process gone) is thrown as-is and never falls back to
 * the JS backend here: switching backends is an explicit, logged choice made by the caller.
 */
export class VaultCryptoBackend implements CryptoBackend {
  readonly name = 'vault' as const
  private slots = new Map<number, Slot>()
  private byDomain = new Map<string, number>()
  private epochs = new Map<string, number>()
  private next = 1

  private readonly client: VaultClient

  constructor(client: VaultClient) {
    this.client = client
  }

  /** Number of live handles (domain keys and leases). */
  liveCount(): number {
    return this.slots.size
  }

  adopt(domainId: string, key: Buffer): KeyHandle {
    const existing = this.byDomain.get(domainId)
    if (existing !== undefined) {
      // Keyring.handleFor adopts on every call with the same held buffer: identity means "same key", keep the handle.
      // A different buffer under the same id is a replaced key (epoch bump).
      const s = this.slots.get(existing)!
      if (s.src === key) return { h: existing, epoch: s.epoch, domainId }
      this.revoke(domainId)
    }
    const vh = this.client.importKey(key)
    const epoch = (this.epochs.get(domainId) ?? 0) + 1
    this.epochs.set(domainId, epoch)
    const h = this.next++
    this.slots.set(h, { domainId, epoch, vh, src: key })
    this.byDomain.set(domainId, h)
    return { h, epoch, domainId }
  }

  revoke(domainId: string): void {
    const h = this.byDomain.get(domainId)
    if (h === undefined) return
    const s = this.slots.get(h)
    this.slots.delete(h)
    this.byDomain.delete(domainId)
    if (s) this.client.revoke(s.vh)
  }

  isLive(handle: KeyHandle): boolean {
    const s = this.slots.get(handle.h)
    return !!s && s.epoch === handle.epoch && s.domainId === handle.domainId
  }

  private vh(handle: KeyHandle): bigint {
    const s = this.slots.get(handle.h)
    if (!s || s.epoch !== handle.epoch || s.domainId !== handle.domainId) throw new RevokedError()
    return s.vh
  }

  private map<T>(fn: () => T): T {
    try {
      return fn()
    } catch (e) {
      if (e instanceof VaultError) {
        if (e.status === VAULT_STATUS.authFail) throw new Error('auth')
        if (e.status === VAULT_STATUS.noHandle) throw new RevokedError()
      }
      throw e
    }
  }

  derive(handle: KeyHandle, salt: Buffer, info: string, length: number): Buffer {
    return this.map(() => this.client.derive(this.vh(handle), salt, info, length))
  }

  sealChunk(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, plain: Buffer): Buffer {
    return this.map(() => this.client.sealChunk(this.vh(handle), fileId, headerRaw, nonce, plain))
  }

  openChunk(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, sealed: Buffer): Buffer {
    return this.map(() => this.client.openChunk(this.vh(handle), fileId, headerRaw, nonce, sealed))
  }

  sealChunks(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; plain: Buffer }[]): Buffer[] {
    return this.map(() => this.client.sealChunks(this.vh(handle), fileId, headerRaw, items))
  }

  openChunks(handle: KeyHandle, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; sealed: Buffer }[]): Buffer[] {
    return this.map(() => this.client.openChunks(this.vh(handle), fileId, headerRaw, items))
  }

  sealDirect(handle: KeyHandle, iv: Buffer, plain: Buffer): Buffer {
    return this.map(() => this.client.sealDirect(this.vh(handle), iv, plain))
  }

  openDirect(handle: KeyHandle, iv: Buffer, sealed: Buffer): Buffer {
    return this.map(() => this.client.openDirect(this.vh(handle), iv, sealed))
  }

  lease(handle: KeyHandle): KeyHandle {
    const vh = this.map(() => this.client.dup(this.vh(handle)))
    return this.registerLease(handle.domainId, vh)
  }

  leaseCopy(domainId: string, key: Buffer): KeyHandle {
    return this.registerLease(domainId, this.client.importKey(key))
  }

  generateLease(domainId: string): KeyHandle {
    return this.registerLease(domainId, this.client.generateKey())
  }

  /** KDF in the vault; returns the KEK's vault handle (caller revokes it). The secret copy is wiped here. */
  private async kek(secret: Uint8Array, kdf: KdfParams, salt: Buffer): Promise<bigint> {
    const pw = Buffer.from(secret)
    try {
      // On the vault client's worker thread: the control thread's event loop stays free while the KDF runs.
      return await ('alg' in kdf ? this.client.argon2idAsync(pw, salt, kdf.m, kdf.t, kdf.p) : this.client.scryptAsync(pw, salt, kdf.N, kdf.r, kdf.p))
    } finally {
      pw.fill(0)
    }
  }

  async unwrapLease(domainId: string, secret: Uint8Array, kdf: KdfParams, salt: Buffer, iv: Buffer, aad: Buffer, sealed: Buffer): Promise<KeyHandle | null> {
    const kek = await this.kek(secret, kdf, salt)
    try {
      return this.registerLease(domainId, this.client.unwrapKey(kek, iv, aad, sealed))
    } catch (e) {
      // A wrong secret/AAD or a malformed record is "not unlocked"; a dead vault must still surface.
      if (e instanceof VaultError && (e.status === VAULT_STATUS.authFail || e.status === VAULT_STATUS.badRequest)) return null
      throw e
    } finally {
      this.client.revoke(kek)
    }
  }

  async wrapWith(secret: Uint8Array, kdf: KdfParams, salt: Buffer, iv: Buffer, aad: Buffer, handle: KeyHandle): Promise<Buffer> {
    const vh = this.vh(handle)
    const kek = await this.kek(secret, kdf, salt)
    try {
      return this.map(() => this.client.wrapKey(kek, iv, aad, vh))
    } finally {
      this.client.revoke(kek)
    }
  }

  private registerLease(domainId: string, vh: bigint): KeyHandle {
    const h = this.next++
    // Epoch 0 marks a lease, as in the JS backend; not in byDomain, so revoke(domainId) never reaches it.
    this.slots.set(h, { domainId, epoch: 0, vh })
    return { h, epoch: 0, domainId }
  }

  release(lease: KeyHandle): void {
    const s = this.slots.get(lease.h)
    if (!s || s.epoch !== 0) return
    this.slots.delete(lease.h)
    this.client.revoke(s.vh)
  }
}
