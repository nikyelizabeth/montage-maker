import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { open, rename, rm, stat, type FileHandle } from 'node:fs/promises'
import { cryptoBackend, RevokedError, type KeyHandle } from './vault/cryptoBackend'

/**
 * MMENC2: chunked authenticated encryption for large files (media, caches).
 *
 * Header (48 bytes, authenticated as additional data of every chunk):
 *   magic "MMENC2" | version 1 | log2(chunk size) | domain id (16) | file id (16) | nonce prefix (7) | reserved (1)
 * Then chunks of `chunk size` plaintext bytes, each AES-256-GCM ciphertext followed by its 16-byte tag.
 * Chunk i's nonce is prefix | i (32-bit) | last flag, so changed, reordered, removed or appended chunks
 * and a file cut at a chunk boundary all fail authentication. The last chunk may be shorter (or empty).
 * Each file has its own key: HKDF-SHA256(domain key, salt = file id, info = "mm-file-v2").
 */
export const MAGIC2 = Buffer.from('MMENC2')
export const HEADER_LEN = 48
const VERSION = 1
const TAG = 16
export const DEFAULT_CHUNK_LOG2 = 16

export class IntegrityError extends Error {
  constructor(what = 'The encrypted file is damaged or was changed.') {
    super(what)
  }
}

export interface Header {
  chunkSize: number
  domain: Buffer
  fileId: Buffer
  prefix: Buffer
  raw: Buffer
}

export const fileKey = (domainKey: Buffer, fileId: Buffer): Buffer =>
  Buffer.from(hkdfSync('sha256', domainKey, fileId, 'mm-file-v2', 32))

export function makeHeader(domain: Buffer, chunkLog2 = DEFAULT_CHUNK_LOG2): Header {
  if (domain.length !== 16) throw new Error('Domain ids are 16 bytes.')
  const raw = Buffer.alloc(HEADER_LEN)
  MAGIC2.copy(raw, 0)
  raw[6] = VERSION
  raw[7] = chunkLog2
  domain.copy(raw, 8)
  const fileId = randomBytes(16)
  fileId.copy(raw, 24)
  const prefix = randomBytes(7)
  prefix.copy(raw, 40)
  return { chunkSize: 2 ** chunkLog2, domain: Buffer.from(domain), fileId, prefix, raw }
}

export function parseHeader(raw: Buffer): Header {
  if (raw.length < HEADER_LEN || !raw.subarray(0, 6).equals(MAGIC2)) throw new IntegrityError('Not an encrypted Montage Maker file.')
  if (raw[6] !== VERSION) throw new IntegrityError('This encrypted file was made by a newer version.')
  const log2 = raw[7]
  if (log2 < 10 || log2 > 24) throw new IntegrityError()
  const h = Buffer.from(raw.subarray(0, HEADER_LEN))
  return { chunkSize: 2 ** log2, domain: h.subarray(8, 24), fileId: h.subarray(24, 40), prefix: h.subarray(40, 47), raw: h }
}

export const isChunkedBuffer = (buf: Buffer): boolean => buf.length >= HEADER_LEN && buf.subarray(0, 6).equals(MAGIC2)

function nonce(h: Header, index: number, last: boolean): Buffer {
  const n = Buffer.alloc(12)
  h.prefix.copy(n, 0)
  n.writeUInt32BE(index, 7)
  n[11] = last ? 1 : 0
  return n
}

/**
 * A held domain key: raw bytes (legacy, still accepted) or an opaque handle into `cryptoBackend`
 * (SEC-key-vault-process). New callers pass handles from `keyring.handleFor`.
 */
export type DomainKey = Buffer | KeyHandle

const isHandle = (k: DomainKey): k is KeyHandle => !Buffer.isBuffer(k)

/** Per-file sealing/opening bound to one header; `wipe` clears any per-file key held here. */
interface ChunkCipher {
  seal(h: Header, index: number, last: boolean, plain: Buffer): Buffer
  open(h: Header, index: number, last: boolean, sealed: Buffer): Buffer
  /** Chunks `first..first+items.length-1` in one call (pipelined by the vault backend); `last` = index of the file's final chunk. */
  sealMany(h: Header, first: number, lastIndex: number, plains: Buffer[]): Buffer[]
  openMany(h: Header, first: number, lastIndex: number, sealed: Buffer[]): Buffer[]
  wipe(): void
}

/** Chunks per batched call: bounds memory (about 16 x chunk size in flight) while keeping the vault pipe full. */
const BATCH = 16

function cipherFor(domainKey: DomainKey, h: Header): ChunkCipher {
  if (isHandle(domainKey)) {
    return {
      seal: (hd, i, last, plain) => cryptoBackend.sealChunk(domainKey, hd.fileId, hd.raw, nonce(hd, i, last), plain),
      open: (hd, i, last, sealed) => {
        try {
          return cryptoBackend.openChunk(domainKey, hd.fileId, hd.raw, nonce(hd, i, last), sealed)
        } catch (err) {
          if (err instanceof RevokedError) throw err
          throw new IntegrityError()
        }
      },
      sealMany: (hd, first, lastIndex, plains) =>
        cryptoBackend.sealChunks(domainKey, hd.fileId, hd.raw, plains.map((plain, k) => ({ nonce: nonce(hd, first + k, first + k === lastIndex), plain }))),
      openMany: (hd, first, lastIndex, sealed) => {
        try {
          return cryptoBackend.openChunks(domainKey, hd.fileId, hd.raw, sealed.map((s, k) => ({ nonce: nonce(hd, first + k, first + k === lastIndex), sealed: s })))
        } catch (err) {
          if (err instanceof RevokedError) throw err
          throw new IntegrityError()
        }
      },
      wipe: () => {}
    }
  }
  const key = fileKey(domainKey, h.fileId)
  return {
    seal: (hd, i, last, plain) => sealChunk(key, hd, i, last, plain),
    open: (hd, i, last, sealed) => openChunk(key, hd, i, last, sealed),
    sealMany: (hd, first, lastIndex, plains) => plains.map((p, k) => sealChunk(key, hd, first + k, first + k === lastIndex, p)),
    openMany: (hd, first, lastIndex, sealed) => sealed.map((s, k) => openChunk(key, hd, first + k, first + k === lastIndex, s)),
    wipe: () => {
      key.fill(0)
    }
  }
}

function sealChunk(key: Buffer, h: Header, index: number, last: boolean, plain: Buffer): Buffer {
  const c = createCipheriv('aes-256-gcm', key, nonce(h, index, last))
  c.setAAD(h.raw)
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()])
}

function openChunk(key: Buffer, h: Header, index: number, last: boolean, sealed: Buffer): Buffer {
  if (sealed.length < TAG) throw new IntegrityError()
  const d = createDecipheriv('aes-256-gcm', key, nonce(h, index, last))
  d.setAAD(h.raw)
  d.setAuthTag(sealed.subarray(sealed.length - TAG))
  try {
    return Buffer.concat([d.update(sealed.subarray(0, sealed.length - TAG)), d.final()])
  } catch {
    throw new IntegrityError()
  }
}

/** Plaintext size and chunk count from the encrypted size; null when the size can't be a valid file. */
export function layout(encSize: number, chunkSize: number): { chunks: number; size: number } | null {
  const body = encSize - HEADER_LEN
  if (body < TAG) return null
  const per = chunkSize + TAG
  const chunks = Math.ceil(body / per)
  const lastLen = body - (chunks - 1) * per - TAG
  if (lastLen < 0) return null
  return { chunks, size: (chunks - 1) * chunkSize + lastLen }
}

/** Whole-buffer forms (small files, tests). */
export function encryptChunked(domainKey: DomainKey, domain: Buffer, plain: Buffer, chunkLog2 = DEFAULT_CHUNK_LOG2): Buffer {
  const h = makeHeader(domain, chunkLog2)
  const cipher = cipherFor(domainKey, h)
  const parts = [h.raw]
  const n = Math.max(1, Math.ceil(plain.length / h.chunkSize))
  try {
    for (let i = 0; i < n; i += BATCH) {
      const plains: Buffer[] = []
      for (let j = i; j < Math.min(n, i + BATCH); j++) plains.push(plain.subarray(j * h.chunkSize, (j + 1) * h.chunkSize))
      parts.push(...cipher.sealMany(h, i, n - 1, plains))
    }
  } finally {
    cipher.wipe()
  }
  return Buffer.concat(parts)
}

export function decryptChunked(domainKey: DomainKey, buf: Buffer): Buffer {
  const h = parseHeader(buf)
  const l = layout(buf.length, h.chunkSize)
  if (!l) throw new IntegrityError()
  const cipher = cipherFor(domainKey, h)
  const per = h.chunkSize + TAG
  const out: Buffer[] = []
  try {
    for (let i = 0; i < l.chunks; i += BATCH) {
      const sealed: Buffer[] = []
      for (let j = i; j < Math.min(l.chunks, i + BATCH); j++) {
        const at = HEADER_LEN + j * per
        sealed.push(buf.subarray(at, Math.min(at + per, buf.length)))
      }
      out.push(...cipher.openMany(h, i, l.chunks - 1, sealed))
    }
  } finally {
    cipher.wipe()
  }
  return Buffer.concat(out)
}

/** The domain id stored in an encrypted file's header (to find which key opens it). */
export async function domainOfFile(file: string): Promise<Buffer> {
  const fh = await open(file, 'r')
  try {
    const raw = Buffer.alloc(HEADER_LEN)
    const { bytesRead } = await fh.read(raw, 0, HEADER_LEN, 0)
    return Buffer.from(parseHeader(raw.subarray(0, bytesRead)).domain)
  } finally {
    await fh.close()
  }
}

export interface EncryptProgress {
  (doneBytes: number): void
}

/**
 * Encrypts `src` into `dst` with bounded memory (one chunk at a time), writing `dst.part` first and
 * renaming when complete. Returns the plaintext size.
 */
export async function encryptFile(
  domainKey: DomainKey,
  domain: Buffer,
  src: string,
  dst: string,
  opts: EncryptOptions = {}
): Promise<number> {
  const size = (await stat(src)).size
  const input = await open(src, 'r')
  try {
    return await encryptFrom(domainKey, domain, size, async (buf, pos) => (await input.read(buf, 0, buf.length, pos)).bytesRead, dst, opts)
  } finally {
    await input.close().catch(() => {})
  }
}

/**
 * Encrypts another encrypted file's plaintext under a different key (or the same key, as a new file)
 * without writing the plaintext anywhere: it's decrypted a chunk at a time and sealed again.
 */
export async function reencryptFile(
  src: string,
  keyFor: (domain: Buffer) => DomainKey | null,
  domainKey: DomainKey,
  domain: Buffer,
  dst: string,
  opts: EncryptOptions = {}
): Promise<number> {
  const r = await EncryptedReader.open(src, keyFor)
  try {
    return await encryptFrom(
      domainKey,
      domain,
      r.size,
      async (buf, pos) => {
        const end = Math.min(r.size, pos + buf.length) - 1
        if (end < pos) return 0
        const data = await r.read(pos, end)
        data.copy(buf)
        data.fill(0)
        return end - pos + 1
      },
      dst,
      opts
    )
  } finally {
    await r.close()
  }
}

export interface EncryptOptions {
  signal?: AbortSignal
  onProgress?: EncryptProgress
  chunkLog2?: number
  onPlain?: (chunk: Buffer) => void
}

async function encryptFrom(
  domainKey: DomainKey,
  domain: Buffer,
  size: number,
  read: (buf: Buffer, pos: number) => Promise<number>,
  dst: string,
  opts: EncryptOptions
): Promise<number> {
  const h = makeHeader(domain, opts.chunkLog2)
  const cipher = cipherFor(domainKey, h)
  const tmp = `${dst}.part`
  const n = Math.max(1, Math.ceil(size / h.chunkSize))
  let output: FileHandle | null = null
  try {
    output = await open(tmp, 'w')
    await output.write(h.raw, 0, HEADER_LEN, 0)
    const buf = Buffer.alloc(h.chunkSize)
    let pos = HEADER_LEN
    for (let i = 0; i < n; i++) {
      if (opts.signal?.aborted) throw new Error('Cancelled.')
      const bytesRead = await read(buf, i * h.chunkSize)
      opts.onPlain?.(buf.subarray(0, bytesRead))
      const sealed = cipher.seal(h, i, i === n - 1, buf.subarray(0, bytesRead))
      await output.write(sealed, 0, sealed.length, pos)
      pos += sealed.length
      opts.onProgress?.((i + 1) * h.chunkSize > size ? size : (i + 1) * h.chunkSize)
    }
    buf.fill(0)
    await output.sync()
    await output.close()
    output = null
    await rename(tmp, dst)
    return size
  } catch (err) {
    await output?.close().catch(() => {})
    output = null
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  } finally {
    cipher.wipe()
  }
}

/**
 * Streaming encryption for output whose size is not known up front, or that is produced piece by piece (an audio render): the
 * same MMENC2 format as `encryptFile`, written to `dst.part` and renamed on `finish`. Only whole chunks are sealed as they fill; the
 * final chunk (flagged "last") is sealed in `finish`, so the file is byte-compatible with `decryptChunked`/`EncryptedReader`.
 * Plain bytes are held in memory (at most one chunk); nothing plaintext reaches the disk.
 */
export class ChunkedWriter {
  private pending: Buffer[] = []
  private pendingLen = 0
  private index = 0
  private pos = HEADER_LEN
  private done = false
  private readonly out: FileHandle
  private readonly h: Header
  private readonly key: ChunkCipher
  private readonly dst: string
  private constructor(out: FileHandle, h: Header, key: ChunkCipher, dst: string) {
    this.out = out
    this.h = h
    this.key = key
    this.dst = dst
  }

  static async create(domainKey: DomainKey, domain: Buffer, dst: string, chunkLog2 = DEFAULT_CHUNK_LOG2): Promise<ChunkedWriter> {
    const h = makeHeader(domain, chunkLog2)
    const key = cipherFor(domainKey, h)
    const out = await open(`${dst}.part`, 'w')
    try {
      await out.write(h.raw, 0, HEADER_LEN, 0)
    } catch (err) {
      await out.close().catch(() => {})
      await rm(`${dst}.part`, { force: true }).catch(() => {})
      key.wipe()
      throw err
    }
    return new ChunkedWriter(out, h, key, dst)
  }

  async write(data: Uint8Array): Promise<void> {
    if (this.done) throw new Error('The encrypted file is already finished.')
    this.pending.push(Buffer.from(data))
    this.pendingLen += data.length
    // Seal only while MORE than a chunk is waiting: the final chunk must be sealed as the last one.
    while (this.pendingLen > this.h.chunkSize) {
      const all = Buffer.concat(this.pending)
      await this.seal(all.subarray(0, this.h.chunkSize), false)
      const rest = Buffer.from(all.subarray(this.h.chunkSize))
      all.fill(0)
      this.pending = [rest]
      this.pendingLen = rest.length
    }
  }

  private async seal(plain: Buffer, last: boolean): Promise<void> {
    const sealed = this.key.seal(this.h, this.index++, last, plain)
    await this.out.write(sealed, 0, sealed.length, this.pos)
    this.pos += sealed.length
  }

  async finish(): Promise<void> {
    if (this.done) return
    this.done = true
    try {
      const all = Buffer.concat(this.pending)
      this.pending = []
      await this.seal(all, true)
      all.fill(0)
      await this.out.sync()
      await this.out.close()
      await rename(`${this.dst}.part`, this.dst)
    } catch (err) {
      await this.discard()
      throw err
    } finally {
      this.key.wipe()
    }
  }

  /** Cancel or failure: nothing is left behind. */
  async abort(): Promise<void> {
    this.done = true
    await this.discard()
    this.key.wipe()
  }

  private async discard(): Promise<void> {
    for (const b of this.pending) b.fill(0)
    this.pending = []
    await this.out.close().catch(() => {})
    await rm(`${this.dst}.part`, { force: true }).catch(() => {})
  }
}

/**
 * Random access to an encrypted file: `read(start, end)` returns plaintext bytes start..end inclusive,
 * decrypting only the chunks that cover them. The last chunk is checked when opening, so a cut-off
 * file is refused at once.
 */
export class EncryptedReader {
  private fh: FileHandle
  private h: Header
  private key: ChunkCipher
  readonly size: number
  private chunks: number

  private constructor(fh: FileHandle, h: Header, key: ChunkCipher, size: number, chunks: number) {
    this.fh = fh
    this.h = h
    this.key = key
    this.size = size
    this.chunks = chunks
  }

  static async open(file: string, keyFor: (domain: Buffer) => DomainKey | null): Promise<EncryptedReader> {
    const fh = await open(file, 'r')
    try {
      const raw = Buffer.alloc(HEADER_LEN)
      const { bytesRead } = await fh.read(raw, 0, HEADER_LEN, 0)
      const h = parseHeader(raw.subarray(0, bytesRead))
      const domainKey = keyFor(h.domain)
      if (!domainKey) throw new Error('This file is in a locked area.')
      const l = layout((await fh.stat()).size, h.chunkSize)
      if (!l) throw new IntegrityError()
      const r = new EncryptedReader(fh, h, cipherFor(domainKey, h), l.size, l.chunks)
      await r.chunk(l.chunks - 1)
      return r
    } catch (err) {
      await fh.close().catch(() => {})
      throw err
    }
  }

  private cache: { index: number; data: Buffer } | null = null

  private async chunk(index: number): Promise<Buffer> {
    if (this.cache?.index === index) return this.cache.data
    const per = this.h.chunkSize + TAG
    const last = index === this.chunks - 1
    const len = last ? this.size - index * this.h.chunkSize + TAG : per
    const sealed = Buffer.alloc(len)
    const { bytesRead } = await this.fh.read(sealed, 0, len, HEADER_LEN + index * per)
    if (bytesRead !== len) throw new IntegrityError()
    const data = this.key.open(this.h, index, last, sealed)
    this.cache?.data.fill(0)
    this.cache = { index, data }
    return data
  }

  /** The protection domain (hex) the file belongs to. */
  get domain(): string {
    return this.h.domain.toString('hex')
  }

  async read(start: number, end: number): Promise<Buffer> {
    if (start < 0 || end >= this.size || start > end) throw new RangeError('Outside the file.')
    const cs = this.h.chunkSize
    const parts: Buffer[] = []
    const take = (i: number, data: Buffer): void => {
      const from = i * cs
      parts.push(Buffer.from(data.subarray(Math.max(0, start - from), Math.min(data.length, end - from + 1))))
    }
    const lastNeeded = Math.floor(end / cs)
    for (let i = Math.floor(start / cs); i <= lastNeeded; ) {
      if (this.cache?.index === i || i === lastNeeded) {
        take(i, await this.chunk(i))
        i++
        continue
      }
      // A run of whole chunks: read them, then open them in one batched call.
      const stop = Math.min(lastNeeded, i + BATCH - 1)
      const per = cs + TAG
      const sealed: Buffer[] = []
      for (let j = i; j <= stop; j++) {
        const lastChunk = j === this.chunks - 1
        const len = lastChunk ? this.size - j * cs + TAG : per
        const s = Buffer.alloc(len)
        const { bytesRead } = await this.fh.read(s, 0, len, HEADER_LEN + j * per)
        if (bytesRead !== len) throw new IntegrityError()
        sealed.push(s)
      }
      const opened = this.key.openMany(this.h, i, this.chunks - 1, sealed)
      opened.forEach((d, k) => take(i + k, d))
      opened.forEach((d) => d.fill(0))
      i = stop + 1
    }
    return Buffer.concat(parts)
  }

  async close(): Promise<void> {
    this.key.wipe()
    this.cache?.data.fill(0)
    this.cache = null
    await this.fh.close().catch(() => {})
  }
}

/** Decrypts a whole file to `dst` (staging), chunk by chunk; `dst.part` until complete. */
export async function decryptFile(file: string, dst: string, keyFor: (domain: Buffer) => DomainKey | null, signal?: AbortSignal): Promise<number> {
  const r = await EncryptedReader.open(file, keyFor)
  const tmp = `${dst}.part`
  let out: FileHandle | null = null
  try {
    out = await open(tmp, 'w')
    const step = 1 << 20
    for (let at = 0; at < r.size; at += step) {
      if (signal?.aborted) throw new Error('Cancelled.')
      const data = await r.read(at, Math.min(r.size, at + step) - 1)
      await out.write(data, 0, data.length, at)
      data.fill(0)
    }
    await out.close()
    out = null
    await rename(tmp, dst)
    return r.size
  } catch (err) {
    await out?.close().catch(() => {})
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  } finally {
    await r.close()
  }
}
