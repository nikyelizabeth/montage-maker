/**
 * Browser MMENC2 adapter (WebCrypto). Byte-identical to src/main/chunked.ts:
 *   header 48 bytes: "MMENC2" | version 1 | log2(chunk) | domain(16) | fileId(16) | nonce prefix(7) | reserved(1)
 *   then chunks of 2^log2 plaintext bytes, each AES-256-GCM ciphertext + 16-byte tag, AAD = whole header,
 *   nonce = prefix(7) | index u32 BE | last flag; file key = HKDF-SHA256(domainKey, salt=fileId, info="mm-file-v2").
 * Browser-safe: no Node imports (uses globalThis.crypto).
 */
export const HEADER_LEN = 48
export const DEFAULT_CHUNK_LOG2 = 16
const TAG = 16
const VERSION = 1
const MAGIC = [0x4d, 0x4d, 0x45, 0x4e, 0x43, 0x32] // "MMENC2"

export class IntegrityError extends Error {
  constructor(what = 'The encrypted file is damaged or was changed.') {
    super(what)
  }
}

export interface Header {
  chunkSize: number
  domain: Uint8Array
  fileId: Uint8Array
  prefix: Uint8Array
  raw: Uint8Array
}

const subtle = (): SubtleCrypto => globalThis.crypto.subtle

export function isChunked(buf: Uint8Array): boolean {
  return buf.length >= HEADER_LEN && MAGIC.every((b, i) => buf[i] === b)
}

export function parseHeader(buf: Uint8Array): Header {
  if (!isChunked(buf)) throw new IntegrityError('Not an encrypted Montage Maker file.')
  if (buf[6] !== VERSION) throw new IntegrityError('This encrypted file was made by a newer version.')
  const log2 = buf[7]
  if (log2 < 10 || log2 > 24) throw new IntegrityError()
  const raw = buf.slice(0, HEADER_LEN)
  return { chunkSize: 2 ** log2, domain: raw.slice(8, 24), fileId: raw.slice(24, 40), prefix: raw.slice(40, 47), raw }
}

export function makeHeader(domain: Uint8Array, chunkLog2 = DEFAULT_CHUNK_LOG2): Header {
  if (domain.length !== 16) throw new Error('Domain ids are 16 bytes.')
  const raw = new Uint8Array(HEADER_LEN)
  raw.set(MAGIC, 0)
  raw[6] = VERSION
  raw[7] = chunkLog2
  raw.set(domain, 8)
  globalThis.crypto.getRandomValues(raw.subarray(24, 40))
  globalThis.crypto.getRandomValues(raw.subarray(40, 47))
  return parseHeader(raw)
}

async function deriveFileKey(domainKey: Uint8Array, fileId: Uint8Array): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', domainKey as BufferSource, 'HKDF', false, ['deriveKey'])
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: fileId as BufferSource, info: new TextEncoder().encode('mm-file-v2') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

function nonce(h: Header, index: number, last: boolean): Uint8Array {
  const n = new Uint8Array(12)
  n.set(h.prefix, 0)
  new DataView(n.buffer).setUint32(7, index, false)
  n[11] = last ? 1 : 0
  return n
}

export function layout(encSize: number, chunkSize: number): { chunks: number; size: number } | null {
  const body = encSize - HEADER_LEN
  if (body < TAG) return null
  const per = chunkSize + TAG
  const chunks = Math.ceil(body / per)
  const lastLen = body - (chunks - 1) * per - TAG
  if (lastLen < 0) return null
  return { chunks, size: (chunks - 1) * chunkSize + lastLen }
}

export async function encryptChunked(domainKey: Uint8Array, domain: Uint8Array, plain: Uint8Array, chunkLog2 = DEFAULT_CHUNK_LOG2): Promise<Uint8Array> {
  const h = makeHeader(domain, chunkLog2)
  const key = await deriveFileKey(domainKey, h.fileId)
  const n = Math.max(1, Math.ceil(plain.length / h.chunkSize))
  const parts: Uint8Array[] = [h.raw]
  for (let i = 0; i < n; i++) {
    const part = plain.subarray(i * h.chunkSize, (i + 1) * h.chunkSize)
    const sealed = await subtle().encrypt(
      { name: 'AES-GCM', iv: nonce(h, i, i === n - 1) as BufferSource, additionalData: h.raw as BufferSource, tagLength: 128 },
      key,
      part as BufferSource
    )
    parts.push(new Uint8Array(sealed))
  }
  return concat(parts)
}

export async function decryptChunked(domainKey: Uint8Array, buf: Uint8Array): Promise<Uint8Array> {
  const h = parseHeader(buf)
  const l = layout(buf.length, h.chunkSize)
  if (!l) throw new IntegrityError()
  const key = await deriveFileKey(domainKey, h.fileId)
  const per = h.chunkSize + TAG
  const out: Uint8Array[] = []
  for (let i = 0; i < l.chunks; i++) {
    const at = HEADER_LEN + i * per
    try {
      const plain = await subtle().decrypt(
        { name: 'AES-GCM', iv: nonce(h, i, i === l.chunks - 1) as BufferSource, additionalData: h.raw as BufferSource, tagLength: 128 },
        key,
        buf.subarray(at, Math.min(at + per, buf.length)) as BufferSource
      )
      out.push(new Uint8Array(plain))
    } catch {
      throw new IntegrityError()
    }
  }
  return concat(out)
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}
