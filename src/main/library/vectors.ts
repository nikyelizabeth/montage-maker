import { hkdfSync } from 'node:crypto'
import { decryptChunked, encryptChunked, IntegrityError, type DomainKey } from '../chunked'
import { cryptoBackend } from '../vault/cryptoBackend'

/**
 * The vector sidecar (`vec-<domain>.bin`, more shards as `vec-<domain>-<n>.bin`): embeddings of Library items,
 * one record per asset id. It is rebuildable, so it is never part of a backup or move, and a damaged file is
 * treated as empty (the items are embedded again) instead of failing the Library.
 *
 * Plaintext of a shard (little endian):
 *   "MMVEC" | format u8 | dim u16 | shard index u16 | shard count u16 | record count u32 | records
 *   record: id length u8 | id (utf8) | vector count u8 | vector count × (scale f32 | dim × int8)
 * A protected area's shard is that plaintext sealed with MMENC2 under a key derived for this purpose only
 * (HKDF "mm-vec-v1"), so an index file cannot be passed off as a vector file or the other way round; the
 * header inside the ciphertext detects a shard that was cut, one that is missing, and one of another set.
 */
export const VEC_FORMAT = 1
export const VEC_DIM = 512
/** Vectors per shard file (≈ 10 MB of int8). */
export const SHARD_MAX_VECTORS = 20_000
export const MAX_VECTORS_PER_ITEM = 8

const MAGIC = Buffer.from('MMVEC')
const HEAD = 16
const SCALE = 4

export interface QVec {
  scale: number
  q: Int8Array
}

/** Embeddings of one item: the mean vector first, then keyframes for a video. */
export type VecSet = Map<string, QVec[]>

export const vecKey = (domainKey: DomainKey, domain: Buffer): Buffer =>
  Buffer.isBuffer(domainKey) ? Buffer.from(hkdfSync('sha256', domainKey, domain, 'mm-vec-v1', 32)) : cryptoBackend.derive(domainKey, domain, 'mm-vec-v1', 32)

/** int8 quantisation of a unit-length (or any) float vector. */
export function quantise(v: ArrayLike<number>): QVec {
  if (v.length !== VEC_DIM) throw new Error('A vector has the wrong length.')
  let max = 0
  for (let i = 0; i < v.length; i++) max = Math.max(max, Math.abs(v[i]))
  const scale = max > 0 ? max / 127 : 1
  const q = new Int8Array(VEC_DIM)
  for (let i = 0; i < v.length; i++) q[i] = Math.max(-127, Math.min(127, Math.round(v[i] / scale)))
  return { scale: Math.fround(scale), q }
}

/** Cosine similarity of two quantised vectors. */
export function cosine(a: QVec, b: QVec): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < VEC_DIM; i++) {
    dot += a.q[i] * b.q[i]
    na += a.q[i] * a.q[i]
    nb += b.q[i] * b.q[i]
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

/** Splits a set into shards of at most SHARD_MAX_VECTORS vectors (a record is never split). Always at least one. */
export function shardRecords(set: VecSet): [string, QVec[]][][] {
  const shards: [string, QVec[]][][] = [[]]
  let n = 0
  for (const e of [...set].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    if (n && n + e[1].length > SHARD_MAX_VECTORS) {
      shards.push([])
      n = 0
    }
    shards[shards.length - 1].push(e)
    n += e[1].length
  }
  return shards
}

export function encodeShard(records: [string, QVec[]][], index: number, count: number): Buffer {
  const parts: Buffer[] = []
  const head = Buffer.alloc(HEAD)
  MAGIC.copy(head, 0)
  head[5] = VEC_FORMAT
  head.writeUInt16LE(VEC_DIM, 6)
  head.writeUInt16LE(index, 8)
  head.writeUInt16LE(count, 10)
  head.writeUInt32LE(records.length, 12)
  parts.push(head)
  for (const [id, vecs] of records) {
    const idb = Buffer.from(id, 'utf8')
    if (!idb.length || idb.length > 255 || !vecs.length || vecs.length > MAX_VECTORS_PER_ITEM) throw new Error('A vector record is not valid.')
    const r = Buffer.alloc(2 + idb.length + vecs.length * (SCALE + VEC_DIM))
    let at = 0
    r[at++] = idb.length
    idb.copy(r, at)
    at += idb.length
    r[at++] = vecs.length
    for (const v of vecs) {
      if (v.q.length !== VEC_DIM) throw new Error('A vector has the wrong length.')
      r.writeFloatLE(v.scale, at)
      at += SCALE
      Buffer.from(v.q.buffer, v.q.byteOffset, VEC_DIM).copy(r, at)
      at += VEC_DIM
    }
    parts.push(r)
  }
  return Buffer.concat(parts)
}

export interface DecodedShard {
  index: number
  count: number
  records: [string, QVec[]][]
}

/** Reads a shard's plaintext; throws IntegrityError for anything that is not exactly what encodeShard writes. */
export function decodeShard(buf: Buffer): DecodedShard {
  const bad = (): never => {
    throw new IntegrityError('The search data is damaged.')
  }
  if (buf.length < HEAD || !buf.subarray(0, 5).equals(MAGIC)) return bad()
  if (buf[5] !== VEC_FORMAT || buf.readUInt16LE(6) !== VEC_DIM) return bad()
  const index = buf.readUInt16LE(8)
  const count = buf.readUInt16LE(10)
  const n = buf.readUInt32LE(12)
  if (count < 1 || index >= count) return bad()
  const records: [string, QVec[]][] = []
  let at = HEAD
  for (let i = 0; i < n; i++) {
    if (at >= buf.length) return bad()
    const idLen = buf[at++]
    if (!idLen || at + idLen + 1 > buf.length) return bad()
    const id = buf.toString('utf8', at, at + idLen)
    at += idLen
    const k = buf[at++]
    if (!k || k > MAX_VECTORS_PER_ITEM || at + k * (SCALE + VEC_DIM) > buf.length) return bad()
    const vecs: QVec[] = []
    for (let j = 0; j < k; j++) {
      const scale = buf.readFloatLE(at)
      at += SCALE
      if (!Number.isFinite(scale)) return bad()
      vecs.push({ scale, q: new Int8Array(buf.subarray(at, at + VEC_DIM)) })
      at += VEC_DIM
    }
    records.push([id, vecs])
  }
  if (at !== buf.length) return bad()
  return { index, count, records }
}

export const sealShard = (domainKey: DomainKey, domain: Buffer, plain: Buffer): Buffer => {
  const k = vecKey(domainKey, domain)
  try {
    return encryptChunked(k, domain, plain)
  } finally {
    k.fill(0)
  }
}

export const openShard = (domainKey: DomainKey, sealed: Buffer): Buffer => {
  // The domain is in the sealed header; the key is derived from it the same way as when sealing.
  const domain = sealed.subarray(8, 24)
  const k = vecKey(domainKey, domain)
  try {
    return decryptChunked(k, sealed)
  } finally {
    k.fill(0)
  }
}

/** Joins decoded shards into one set; throws IntegrityError when a shard is missing, repeated or from another set. */
export function joinShards(shards: DecodedShard[]): VecSet {
  const count = shards[0]?.count ?? 0
  if (!count || shards.length !== count) throw new IntegrityError('The search data is incomplete.')
  const seen = new Set<number>()
  const out: VecSet = new Map()
  for (const s of shards) {
    if (s.count !== count || seen.has(s.index)) throw new IntegrityError('The search data is incomplete.')
    seen.add(s.index)
    for (const [id, v] of s.records) out.set(id, v)
  }
  return out
}
