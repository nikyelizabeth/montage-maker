import { spawn, type ChildProcess } from 'node:child_process'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { closeSync, openSync, readSync, writeSync } from 'node:fs'
import { Worker } from 'node:worker_threads'

/** Worker-thread side of `callAsync` (plain JS, eval'd so it needs no separate bundled file). Takes the shared pipe lock per exchange. */
const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads')
const { readSync, writeSync } = require('node:fs')
const { fd, maxFrame } = workerData
const lock = new Int32Array(workerData.lock)
function readExact(n) {
  const out = Buffer.allocUnsafe(n)
  let at = 0
  while (at < n) {
    const got = readSync(fd, out, at, n - at, null)
    if (got === 0) throw new Error('vault closed the pipe')
    at += got
  }
  return out
}
parentPort.on('message', ({ id, frame }) => {
  const buf = Buffer.from(frame)
  while (Atomics.compareExchange(lock, 0, 0, 1) !== 0) Atomics.wait(lock, 0, 1)
  try {
    let at = 0
    while (at < buf.length) at += writeSync(fd, buf, at, buf.length - at)
    buf.fill(0)
    const len = readExact(4).readUInt32LE(0)
    if (len < 5 || len > maxFrame) throw new Error('bad vault frame')
    const body = readExact(len)
    if (body.readUInt32LE(1) !== id) throw new Error('vault reply out of order')
    parentPort.postMessage({ id, status: body[0], body: Uint8Array.from(body.subarray(5)) })
  } catch (e) {
    buf.fill(0)
    parentPort.postMessage({ id, error: String(e && e.message || e) })
  } finally {
    Atomics.store(lock, 0, 0)
    Atomics.notify(lock, 0, 1)
  }
})
`

/**
 * Client for `mm-vault.exe` (native/vault). Control/main thread only. The vault holds the keys; this module only
 * ever sees opaque bigint handles. Calls are synchronous (blocking pipe I/O) so a vault backend can implement the
 * synchronous CryptoBackend interface. Protocol: native/vault/src/main.cpp header comment.
 */
export const VAULT_OP = { hello: 1, ping: 2, importKey: 3, revoke: 4, seal: 5, open: 6, derive: 7, sealDirect: 8, openDirect: 9, dup: 10, kdf: 11, wrap: 12, generate: 13, testSlabScan: 14 } as const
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
      child.once('exit', () => { if (!client.closed) client.notifyDeath() })
      child.unref()
      return client
    } catch (e) {
      child.kill()
      throw e
    }
  }

  private deathListeners: (() => void)[] = []

  /** Called once if the vault process exits while the client is still open (crash or kill). Keys are gone; callers must lock. */
  onDeath(cb: () => void): void {
    this.deathListeners.push(cb)
  }

  private notifyDeath(): void {
    const ls = this.deathListeners
    this.deathListeners = []
    for (const cb of ls) { try { cb() } catch { /* a listener failure must not hide the others */ } }
  }

  private hello(secret: Buffer): void {
    const nonce = randomBytes(16)
    const proof = createHmac('sha256', secret).update(Buffer.concat([Buffer.from('c'), nonce])).digest()
    const reply = this.call(VAULT_OP.hello, Buffer.concat([nonce, proof]))
    const expect = createHmac('sha256', secret).update(Buffer.concat([Buffer.from('s'), nonce])).digest()
    if (reply.length !== 32 || !timingSafeEqual(reply, expect)) throw new VaultError(VAULT_STATUS.notAuthenticated, 'vault failed authentication')
  }

  /**
   * Pipe lock shared with the KDF worker thread: one request/response exchange at a time on the single pipe. Control
   * thread and worker both take it; whoever finds it held blocks (Atomics.wait) until the exchange completes.
   */
  private readonly lock = new Int32Array(new SharedArrayBuffer(4))
  private worker: Worker | null = null
  private pending = new Map<number, { resolve: (b: Buffer) => void; reject: (e: Error) => void }>()

  private acquire(): void {
    while (Atomics.compareExchange(this.lock, 0, 0, 1) !== 0) Atomics.wait(this.lock, 0, 1)
  }

  private releaseLock(): void {
    Atomics.store(this.lock, 0, 0)
    Atomics.notify(this.lock, 0, 1)
  }

  private call(op: number, payload: Buffer): Buffer {
    if (this.closed) throw new Error('vault closed')
    const id = this.reqId++ >>> 0
    const frame = Buffer.alloc(9 + payload.length)
    frame.writeUInt32LE(5 + payload.length, 0)
    frame[4] = op
    frame.writeUInt32LE(id, 5)
    payload.copy(frame, 9)
    this.acquire()
    try {
      this.writeAll(frame)
      const head = this.readExact(4)
      const len = head.readUInt32LE(0)
      if (len < 5 || len > MAX_FRAME) throw new VaultError(VAULT_STATUS.internal, 'bad vault frame')
      const body = this.readExact(len)
      if (body.readUInt32LE(1) !== id) throw new VaultError(VAULT_STATUS.internal, 'vault reply out of order')
      if (body[0] !== VAULT_STATUS.ok) throw new VaultError(body[0], body[0] === VAULT_STATUS.authFail ? 'auth' : `vault status ${body[0]}`)
      return body.subarray(5)
    } finally {
      this.releaseLock()
    }
  }

  /**
   * Same exchange as `call`, run on a worker thread so a long op (Argon2id/scrypt) does not stall the control thread's
   * event loop. The frame (which carries the password) is transferred, not copied, and the worker zeroes it after the
   * write. A control-thread vault call made meanwhile waits on the pipe lock; it is never interleaved.
   */
  private callAsync(op: number, payload: Buffer): Promise<Buffer> {
    if (this.closed) return Promise.reject(new Error('vault closed'))
    const id = this.reqId++ >>> 0
    const frame = Buffer.alloc(9 + payload.length)
    frame.writeUInt32LE(5 + payload.length, 0)
    frame[4] = op
    frame.writeUInt32LE(id, 5)
    payload.copy(frame, 9)
    const w = this.ensureWorker()
    return new Promise<Buffer>((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      const ab = frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.length) as ArrayBuffer
      frame.fill(0)
      w.postMessage({ id, frame: ab }, [ab])
    })
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker
    const w = new Worker(WORKER_SOURCE, { eval: true, workerData: { fd: this.fd, lock: this.lock.buffer, maxFrame: MAX_FRAME } })
    w.on('message', (m: { id: number; status: number; body?: Uint8Array; error?: string }) => {
      const p = this.pending.get(m.id)
      if (!p) return
      this.pending.delete(m.id)
      if (m.error) p.reject(new VaultError(VAULT_STATUS.internal, m.error))
      else if (m.status !== VAULT_STATUS.ok) p.reject(new VaultError(m.status, m.status === VAULT_STATUS.authFail ? 'auth' : `vault status ${m.status}`))
      else p.resolve(Buffer.from(m.body!))
    })
    const failAll = (e: Error): void => {
      for (const p of this.pending.values()) p.reject(e)
      this.pending.clear()
      this.worker = null
    }
    w.on('error', failAll)
    w.on('exit', () => failAll(new VaultError(VAULT_STATUS.internal, 'vault worker exited')))
    w.unref()
    this.worker = w
    return w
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

  /** Makes a fresh random 32-byte key inside the vault and returns its handle; the bytes never reach this process. */
  generateKey(): bigint {
    return this.call(VAULT_OP.generate, Buffer.alloc(0)).readBigUInt64LE(0)
  }

  /** Test hook (vault must be launched with MM_VAULT_TEST_SLAB set, else it refuses): is this key visible in the vault's key slab? */
  testSlabContains(key: Buffer): boolean {
    return this.call(VAULT_OP.testSlabScan, key)[0] === 1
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

  private kdfPayload(alg: number, a: number, b: number, c: number, password: Buffer, salt: Buffer, context: Buffer): Buffer {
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
    return p
  }

  private kdf(alg: number, a: number, b: number, c: number, password: Buffer, salt: Buffer, context: Buffer): bigint {
    const p = this.kdfPayload(alg, a, b, c, password, salt, context)
    try {
      return this.call(VAULT_OP.kdf, p).readBigUInt64LE(0)
    } finally {
      p.fill(0)
    }
  }

  private async kdfAsync(alg: number, a: number, b: number, c: number, password: Buffer, salt: Buffer, context: Buffer): Promise<bigint> {
    const p = this.kdfPayload(alg, a, b, c, password, salt, context)
    try {
      return (await this.callAsync(VAULT_OP.kdf, p)).readBigUInt64LE(0)
    } finally {
      p.fill(0)
    }
  }

  /** `argon2id` on the worker thread: the control thread's event loop keeps running while the vault computes. */
  argon2idAsync(password: Buffer, salt: Buffer, m: number, t: number, p: number, context: Buffer = Buffer.alloc(0)): Promise<bigint> {
    return this.kdfAsync(2, m, t, p, password, salt, context)
  }

  scryptAsync(password: Buffer, salt: Buffer, N: number, r: number, p: number): Promise<bigint> {
    return this.kdfAsync(1, N, r, p, password, salt, Buffer.alloc(0))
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
    this.acquire()
    try {
      return this.chunksLocked(op, handle, fileId, headerRaw, items, window)
    } finally {
      this.releaseLock()
    }
  }

  private chunksLocked(op: number, handle: bigint, fileId: Buffer, headerRaw: Buffer, items: { nonce: Buffer; data: Buffer }[], window: number): Buffer[] {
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
    void this.worker?.terminate()
    this.worker = null
    try { closeSync(this.fd) } catch { /* already closed */ }
    this.child.kill()
  }
}
