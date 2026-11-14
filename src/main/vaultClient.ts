import { spawn, type ChildProcess } from 'node:child_process'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { closeSync, openSync, readSync, writeSync } from 'node:fs'

/**
 * Client for `mm-vault.exe` (native/vault). Control/main thread only. The vault holds the keys; this module only
 * ever sees opaque bigint handles. Calls are synchronous (blocking pipe I/O) so a vault backend can implement the
 * synchronous CryptoBackend interface. Protocol: native/vault/src/main.cpp header comment.
 */
export const VAULT_OP = { hello: 1, ping: 2, importKey: 3, revoke: 4, seal: 5, open: 6, derive: 7, sealDirect: 8, openDirect: 9, dup: 10, kdf: 11, wrap: 12 } as const
export const VAULT_STATUS = { ok: 0, badRequest: 1, authFail: 2, noHandle: 3, notAuthenticated: 4, internal: 5 } as const

export class VaultError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const MAX_FRAME = 16 * 1024 * 1024

export class VaultClient {
  private reqId = 1
  private closed = false
  private readonly fd: number
  private readonly child: ChildProcess
  private constructor(fd: number, child: ChildProcess) {
    this.fd = fd
    this.child = child
  }

  /**
   * Starts the vault and authenticates both directions. `exePath` = mm-vault.exe. The 32-byte launch secret goes to the
   * child's stdin (argv is readable by other same-user processes); the pipe name is random per launch. Rejects when the
   * vault does not become ready, the pipe cannot be opened, or the server fails the HMAC proof (a squatter).
   */
  static async launch(exePath: string, timeoutMs = 10_000): Promise<VaultClient> {
    const name = randomBytes(16).toString('hex')
    const secret = randomBytes(32)
    const child = spawn(exePath, ['--pipe', name, '--parent', String(process.pid)], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    try {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('mm-vault did not become ready')), timeoutMs)
        let out = ''
        child.stdout!.on('data', (d: Buffer) => {
          out += d.toString('utf8')
          if (out.includes('ready')) {
            clearTimeout(timer)
            resolve()
          }
        })
        child.once('error', (e) => { clearTimeout(timer); reject(e) })
        child.once('exit', (code) => { clearTimeout(timer); reject(new Error(`mm-vault exited with code ${code}`)) })
        child.stdin!.write(secret)
      })
      child.removeAllListeners('exit')
      const fd = openSync(`\\\\.\\pipe\\mm-vault-${name}`, 'r+')
      const client = new VaultClient(fd, child)
      try {
        client.hello(secret)
      } catch (e) {
        client.close()
        throw e
      }
      child.unref()
      return client
    } catch (e) {
      child.kill()
      throw e
    }
  }

  private hello(secret: Buffer): void {
    const nonce = randomBytes(16)
    const proof = createHmac('sha256', secret).update(Buffer.concat([Buffer.from('c'), nonce])).digest()
    const reply = this.call(VAULT_OP.hello, Buffer.concat([nonce, proof]))
    const expect = createHmac('sha256', secret).update(Buffer.concat([Buffer.from('s'), nonce])).digest()
    if (reply.length !== 32 || !timingSafeEqual(reply, expect)) throw new VaultError(VAULT_STATUS.notAuthenticated, 'vault failed authentication')
  }

  private call(op: number, payload: Buffer): Buffer {
    if (this.closed) throw new Error('vault closed')
    const id = this.reqId++ >>> 0
    const frame = Buffer.alloc(9 + payload.length)
    frame.writeUInt32LE(5 + payload.length, 0)
    frame[4] = op
    frame.writeUInt32LE(id, 5)
    payload.copy(frame, 9)
    this.writeAll(frame)
    const head = this.readExact(4)
    const len = head.readUInt32LE(0)
    if (len < 5 || len > MAX_FRAME) throw new VaultError(VAULT_STATUS.internal, 'bad vault frame')
    const body = this.readExact(len)
    if (body.readUInt32LE(1) !== id) throw new VaultError(VAULT_STATUS.internal, 'vault reply out of order')
    if (body[0] !== VAULT_STATUS.ok) throw new VaultError(body[0], body[0] === VAULT_STATUS.authFail ? 'auth' : `vault status ${body[0]}`)
    return body.subarray(5)
  }

  private writeAll(buf: Buffer): void {
    let at = 0
    while (at < buf.length) at += writeSync(this.fd, buf, at, buf.length - at)
  }

  private readExact(n: number): Buffer {
    const out = Buffer.allocUnsafe(n)
    let at = 0
    while (at < n) {
      const got = readSync(this.fd, out, at, n - at, null)
      if (got === 0) throw new VaultError(VAULT_STATUS.internal, 'vault closed the pipe')
      at += got
    }
    return out
  }

  /** Protocol version and whether the key pages are VirtualLock'ed (false = lock quota refused; surfaced, never silent). */
  ping(): { protocol: number; keysLocked: boolean } {
    const r = this.call(VAULT_OP.ping, Buffer.alloc(0))
    return { protocol: r[0], keysLocked: r[1] === 1 }
  }

  /** Copies a 32-byte key into the vault and returns its handle. The caller wipes its own copy. */
  importKey(key: Buffer): bigint {
    if (key.length !== 32) throw new RangeError('key must be 32 bytes')
    return this.call(VAULT_OP.importKey, key).readBigUInt64LE(0)
  }

  /** Wipes the key behind the handle (idempotent). */
  revoke(handle: bigint): void {
    const p = Buffer.alloc(8)
    p.writeBigUInt64LE(handle)
    this.call(VAULT_OP.revoke, p)
  }

  /** HKDF-SHA256(key, salt, info) -> `length` bytes (1..8160). The derived bytes cross the pipe by design (sub-keys). */
  derive(handle: bigint, salt: Buffer, info: string, length: number): Buffer {
    if (!Number.isInteger(length) || length < 1 || length > 255 * 32 || salt.length > 0xffff) throw new RangeError('bad derive request')
    const infoBuf = Buffer.from(info, 'utf8')
    const p = Buffer.alloc(12 + salt.length + infoBuf.length)
    p.writeBigUInt64LE(handle, 0)
    p.writeUInt16LE(length, 8)
    p.writeUInt16LE(salt.length, 10)
    salt.copy(p, 12)
    infoBuf.copy(p, 12 + salt.length)
    return Buffer.from(this.call(VAULT_OP.derive, p))
  }

  private direct(op: number, handle: bigint, iv: Buffer, data: Buffer): Buffer {
    if (iv.length !== 12) throw new RangeError('iv must be 12 bytes')
    const p = Buffer.alloc(8 + 12 + data.length)
    p.writeBigUInt64LE(handle, 0)
    iv.copy(p, 8)
    data.copy(p, 20)
    return Buffer.from(this.call(op, p))
  }

  /** MMENC1: AES-256-GCM directly under the held key, no AAD. Output = ciphertext + 16-byte tag. */
  sealDirect(handle: bigint, iv: Buffer, plain: Buffer): Buffer {
    return this.direct(VAULT_OP.sealDirect, handle, iv, plain)
  }

  openDirect(handle: bigint, iv: Buffer, sealed: Buffer): Buffer {
    return this.direct(VAULT_OP.openDirect, handle, iv, sealed)
  }

  private kdf(alg: number, a: number, b: number, c: number, password: Buffer, salt: Buffer, context: Buffer): bigint {
    if (password.length > 0xffff || salt.length > 0xffff) throw new RangeError('bad kdf request')
    const p = Buffer.alloc(13 + 2 + password.length + 2 + salt.length + context.length)
    p.writeUInt8(alg, 0)
    p.writeUInt32LE(a, 1)
    p.writeUInt32LE(b, 5)
    p.writeUInt32LE(c, 9)
    p.writeUInt16LE(password.length, 13)
    password.copy(p, 15)
    p.writeUInt16LE(salt.length, 15 + password.length)
    salt.copy(p, 17 + password.length)
    context.copy(p, 17 + password.length + salt.length)
    try {
      return this.call(VAULT_OP.kdf, p).readBigUInt64LE(0)
    } finally {
      p.fill(0)
    }
  }

  /** Argon2id v1.3 (32-byte tag; `context` = secret K) computed in the vault; the key stays there, only its handle returns. Blocks while it runs. */
  argon2id(password: Buffer, salt: Buffer, m: number, t: number, p: number, context: Buffer = Buffer.alloc(0)): bigint {
    return this.kdf(2, m, t, p, password, salt, context)
  }

  /** scrypt (32-byte output) computed in the vault; the key stays there, only its handle returns. */
  scrypt(password: Buffer, salt: Buffer, N: number, r: number, p: number): bigint {
    return this.kdf(1, N, r, p, password, salt, Buffer.alloc(0))
  }

  private wrapCall(mode: 0 | 1, kek: bigint, iv: Buffer, aad: Buffer, data: Buffer): Buffer {
    if (iv.length !== 12 || aad.length > 0xffff) throw new RangeError('bad wrap request')
    const p = Buffer.alloc(1 + 8 + 12 + 2 + aad.length + data.length)
    p.writeUInt8(mode, 0)
    p.writeBigUInt64LE(kek, 1)
    iv.copy(p, 9)
    p.writeUInt16LE(aad.length, 21)
    aad.copy(p, 23)
    data.copy(p, 23 + aad.length)
    return Buffer.from(this.call(VAULT_OP.wrap, p))
  }

  /**
   * Opens a wrapped 32-byte key (AES-256-GCM, `aad`) under the KEK handle; the key is adopted inside the vault and only
   * its handle returns. Throws VaultError(authFail) when the secret or AAD is wrong.
   */
  unwrapKey(kek: bigint, iv: Buffer, aad: Buffer, sealed: Buffer): bigint {
    return this.wrapCall(0, kek, iv, aad, sealed).readBigUInt64LE(0)
  }

  /** Seals the key behind `key` under the KEK handle (ciphertext + 16-byte tag); the key is never exported. */
  wrapKey(kek: bigint, iv: Buffer, aad: Buffer, key: bigint): Buffer {
    const h = Buffer.alloc(8)
    h.writeBigUInt64LE(key)
    return this.wrapCall(1, kek, iv, aad, h)
  }

  /** A new handle holding a copy of the key (survives revoke of the original; revoke it separately). */
  dup(handle: bigint): bigint {
    const p = Buffer.alloc(8)
    p.writeBigUInt64LE(handle)
    return this.call(VAULT_OP.dup, p).readBigUInt64LE(0)
  }

  private chunkPayload(handle: bigint, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, data: Buffer): Buffer {
    const p = Buffer.alloc(8 + 2 + fileId.length + 2 + headerRaw.length + 2 + nonce.length + data.length)
    let at = p.writeBigUInt64LE(handle, 0)
    for (const part of [fileId, headerRaw, nonce]) {
      at = p.writeUInt16LE(part.length, at)
      at += part.copy(p, at)
    }
    data.copy(p, at)
    return p
  }

  private chunk(op: number, handle: bigint, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, data: Buffer): Buffer {
    return Buffer.from(this.call(op, this.chunkPayload(handle, fileId, headerRaw, nonce, data)))
  }

  /**
   * Pipelined multi-chunk call: all requests are written before the first reply is read, so the vault encrypts while
   * this side is still writing and the per-call latency is paid once per window. `window` x chunk size must stay
   * below the 1 MiB pipe buffer in each direction (default 8 x 64 KiB). All-or-nothing: if any chunk fails (e.g. auth)
   * the call throws and returns no plaintext for any chunk.
   */
  private chunks(op: number, handle: bigint, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; data: Buffer }[], window = 8): Buffer[] {
    const out: Buffer[] = []
    let failure: VaultError | undefined
    for (let i = 0; i < items.length; i += window) {
      const group = items.slice(i, i + window)
      const ids: number[] = []
      for (const it of group) {
        const payload = this.chunkPayload(handle, fileId, headerRaw, it.nonce, it.data)
        const id = this.reqId++ >>> 0
        ids.push(id)
        const frame = Buffer.alloc(9 + payload.length)
        frame.writeUInt32LE(5 + payload.length, 0)
        frame[4] = op
        frame.writeUInt32LE(id, 5)
        payload.copy(frame, 9)
        this.writeAll(frame)
      }
      for (const id of ids) {
        const len = this.readExact(4).readUInt32LE(0)
        if (len < 5 || len > MAX_FRAME) throw new VaultError(VAULT_STATUS.internal, 'bad vault frame')
        const body = this.readExact(len)
        if (body.readUInt32LE(1) !== id) throw new VaultError(VAULT_STATUS.internal, 'vault reply out of order')
        if (body[0] !== VAULT_STATUS.ok) failure ??= new VaultError(body[0], body[0] === VAULT_STATUS.authFail ? 'auth' : `vault status ${body[0]}`)
        else out.push(body.subarray(5))
      }
      if (failure) break
    }
    if (failure) throw failure
    return out
  }

  /** Seals several chunks of one file in one pipelined call (see `chunks`). */
  sealChunks(handle: bigint, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; plain: Buffer }[]): Buffer[] {
    return this.chunks(VAULT_OP.seal, handle, fileId, headerRaw, items.map((i) => ({ nonce: i.nonce, data: i.plain })))
  }

  /** Opens several chunks of one file in one pipelined call; throws on the first bad tag and returns nothing. */
  openChunks(handle: bigint, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; sealed: Buffer }[]): Buffer[] {
    return this.chunks(VAULT_OP.open, handle, fileId, headerRaw, items.map((i) => ({ nonce: i.nonce, data: i.sealed })))
  }

  /** HKDF(file key) + AES-256-GCM seal: ciphertext followed by the 16-byte tag (same bytes as the JS backend). */
  sealChunk(handle: bigint, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, plain: Buffer): Buffer {
    return this.chunk(VAULT_OP.seal, handle, fileId, headerRaw, nonce, plain)
  }

  /** Throws VaultError(authFail, 'auth') and returns no plaintext when the tag does not verify. */
  openChunk(handle: bigint, fileId: Buffer, headerRaw: Buffer, nonce: Buffer, sealed: Buffer): Buffer {
    return this.chunk(VAULT_OP.open, handle, fileId, headerRaw, nonce, sealed)
  }

  /** Closes the pipe; the vault wipes all keys and exits when its client disconnects. */
  close(): void {
    if (this.closed) return
    this.closed = true
    try { closeSync(this.fd) } catch { /* already closed */ }
    this.child.kill()
  }
}
