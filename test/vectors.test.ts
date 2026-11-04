import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { decryptChunked, encryptChunked, IntegrityError } from '../src/main/chunked'
import {
  SHARD_MAX_VECTORS,
  VEC_DIM,
  cosine,
  decodeShard,
  encodeShard,
  joinShards,
  openShard,
  quantise,
  sealShard,
  shardRecords,
  type VecSet
} from '../src/main/library/vectors'
import { LibraryStore } from '../src/main/library/store'
import { libraryFiles } from '../src/main/library/backup'

const domain = randomBytes(16)
const dhex = domain.toString('hex')
const key = randomBytes(32)

const vec = (seed: number) => quantise(Array.from({ length: VEC_DIM }, (_, i) => Math.sin(seed * 31 + i)))
const sample = (): VecSet =>
  new Map([
    ['a-1', [vec(1)]],
    ['b-2', [vec(2), vec(3), vec(4)]]
  ])

test('shard round trip keeps ids, scales and int8 values', () => {
  const set = sample()
  const out = decodeShard(encodeShard(shardRecords(set)[0], 0, 1))
  assert.equal(out.records.length, 2)
  const m = joinShards([out])
  assert.deepEqual([...m.keys()].sort(), ['a-1', 'b-2'])
  assert.equal(m.get('b-2')!.length, 3)
  assert.deepEqual(m.get('a-1')![0].q, set.get('a-1')![0].q)
  assert.equal(m.get('a-1')![0].scale, set.get('a-1')![0].scale)
  assert.ok(cosine(m.get('a-1')![0], set.get('a-1')![0]) > 0.999)
})

test('sealed shard: wrong key, truncation and bit flips are refused', () => {
  const plain = encodeShard(shardRecords(sample())[0], 0, 1)
  const sealed = sealShard(key, domain, plain)
  assert.deepEqual(decodeShard(openShard(key, sealed)).records.length, 2)
  assert.throws(() => openShard(randomBytes(32), sealed), IntegrityError)
  assert.throws(() => openShard(key, sealed.subarray(0, sealed.length - 20)), IntegrityError)
  const flipped = Buffer.from(sealed)
  flipped[flipped.length - 30] ^= 1
  assert.throws(() => openShard(key, flipped), IntegrityError)
})

test('plaintext truncation or trailing bytes are detected by the record count', () => {
  const plain = encodeShard(shardRecords(sample())[0], 0, 1)
  assert.throws(() => decodeShard(plain.subarray(0, plain.length - 1)), IntegrityError)
  assert.throws(() => decodeShard(Buffer.concat([plain, Buffer.from([0])])), IntegrityError)
  const fewer = Buffer.from(plain)
  fewer.writeUInt32LE(1, 12)
  assert.throws(() => decodeShard(fewer), IntegrityError)
})

test('an index blob is not accepted as a vector blob, nor the other way round', () => {
  const asIndex = encryptChunked(key, domain, Buffer.from(JSON.stringify({ assets: [] })))
  assert.throws(() => openShard(key, asIndex), IntegrityError)
  const vecBlob = sealShard(key, domain, encodeShard(shardRecords(sample())[0], 0, 1))
  assert.throws(() => decryptChunked(key, vecBlob), IntegrityError)
  // Even a vector payload sealed the index way (same key and domain) does not open as a vector file.
  const indexWay = encryptChunked(key, domain, encodeShard(shardRecords(sample())[0], 0, 1))
  assert.throws(() => openShard(key, indexWay), IntegrityError)
})

test('shards: a missing, repeated or foreign shard is an integrity error', () => {
  const big: VecSet = new Map()
  for (let i = 0; i < 3; i++) big.set(`item-${i}`, Array.from({ length: 8 }, (_, j) => vec(i * 8 + j)))
  const shards = shardRecords(big)
  assert.equal(shards.length, 1)
  const many: VecSet = new Map()
  const v = vec(1)
  for (let i = 0; i < SHARD_MAX_VECTORS / 4 + 2; i++) many.set(`i${i}`, [v, v, v, v])
  const parts = shardRecords(many)
  assert.equal(parts.length, 2)
  const dec = parts.map((p, i) => decodeShard(encodeShard(p, i, parts.length)))
  assert.equal(joinShards(dec).size, many.size)
  assert.throws(() => joinShards([dec[0]]), IntegrityError)
  assert.throws(() => joinShards([dec[0], dec[0]]), IntegrityError)
  assert.throws(() => joinShards([dec[0], { ...dec[1], count: 3 }]), IntegrityError)
})

async function withStore(fn: (s: LibraryStore, keyFor: (d: string) => Buffer | null) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-vec-'))
  try {
    await fn(await LibraryStore.create(dir), (d) => (d === dhex ? key : null))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('store: protected vectors are encrypted on disk and reload; wrong area is locked', async () => {
  await withStore(async (s, keyFor) => {
    await s.loadVectors(dhex, keyFor)
    const set = s.vectors(dhex)!
    for (const [k, v] of sample()) set.set(k, v)
    await s.saveVectors(dhex, keyFor)
    const raw = await readFile(path.join(s.root, `vec-${dhex}.bin`))
    assert.ok(!raw.includes(Buffer.from('a-1')))
    s.unloadVectors(dhex)
    assert.equal(s.vectors(dhex), undefined)
    const back = await s.loadVectors(dhex, keyFor)
    assert.equal(back.damaged, false)
    assert.equal(back.vectors.size, 2)
    await assert.rejects(s.loadVectors(dhex, () => null), /locked/)
    s.unloadIndex(dhex)
    assert.equal(s.vectors(dhex), undefined)
  })
})

test('store: a cut, wrong-key or swapped file loads as empty and damaged, then is rewritten', async () => {
  await withStore(async (s, keyFor) => {
    await s.loadVectors(null, keyFor)
    for (const [k, v] of sample()) s.vectors(null)!.set(k, v)
    await s.saveVectors(null)
    const file = path.join(s.root, 'vec-plain.bin')
    const raw = await readFile(file)
    await writeFile(file, raw.subarray(0, raw.length - 3))
    const r = await s.loadVectors(null, keyFor)
    assert.equal(r.damaged, true)
    assert.equal(r.vectors.size, 0)
    await s.saveVectors(null)
    assert.equal((await s.loadVectors(null, keyFor)).damaged, false)
    // A protected file sealed under another key.
    await writeFile(path.join(s.root, `vec-${dhex}.bin`), sealShard(randomBytes(32), domain, encodeShard([], 0, 1)))
    assert.equal((await s.loadVectors(dhex, keyFor)).damaged, true)
    // The area's index blob copied over its vector file.
    await writeFile(path.join(s.root, `vec-${dhex}.bin`), encryptChunked(key, domain, Buffer.from('{}')))
    assert.equal((await s.loadVectors(dhex, keyFor)).damaged, true)
  })
})

test('store: purge removes an item from the files; a locked area is skipped', async () => {
  await withStore(async (s, keyFor) => {
    await s.loadVectors(null, keyFor)
    for (const [k, v] of sample()) s.vectors(null)!.set(k, v)
    await s.saveVectors(null)
    s.unloadVectors('x')
    await s.purgeVectors([null, dhex], ['a-1'], keyFor)
    assert.deepEqual([...(await s.loadVectors(null, keyFor)).vectors.keys()], ['b-2'])
    await s.purgeVectors([dhex], ['b-2'], () => null)
    assert.equal((await s.loadVectors(null, keyFor)).vectors.size, 1)
    await s.purgeVectors([null, dhex], ['b-2'], () => null)
    assert.equal((await s.loadVectors(null, keyFor)).vectors.size, 0)
  })
})

test('store: shrinking removes extra shard files; vector files are not carried by backups or moves', async () => {
  await withStore(async (s, keyFor) => {
    const v = vec(1)
    await s.loadVectors(dhex, keyFor)
    const set = s.vectors(dhex)!
    for (let i = 0; i < SHARD_MAX_VECTORS / 4 + 2; i++) set.set(`i${i}`, [v, v, v, v])
    await s.saveVectors(dhex, keyFor)
    const names = (await readdir(s.root)).filter((f) => f.startsWith('vec-'))
    assert.deepEqual(names.sort(), [`vec-${dhex}-1.bin`, `vec-${dhex}.bin`].sort())
    await s.saveIndex(null)
    const carried = (await libraryFiles(s.root)).map((f) => f.rel)
    assert.ok(carried.includes('library.json'))
    assert.ok(!carried.some((f) => f.startsWith('vec-')))
    set.clear()
    await s.saveVectors(dhex, keyFor)
    assert.deepEqual((await readdir(s.root)).filter((f) => f.startsWith('vec-')), [`vec-${dhex}.bin`])
  })
})
