import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  EncryptedReader,
  HEADER_LEN,
  IntegrityError,
  decryptChunked,
  decryptFile,
  domainOfFile,
  encryptChunked,
  encryptFile,
  layout
} from '../src/main/chunked'

const KEY = randomBytes(32)
const DOMAIN = randomBytes(16)
const LOG2 = 10
const CS = 1 << LOG2
const PER = CS + 16

const enc = (plain: Buffer): Buffer => encryptChunked(KEY, DOMAIN, plain, LOG2)
const fails = (buf: Buffer, key = KEY): void => assert.throws(() => decryptChunked(key, buf), IntegrityError)

test('round trips sizes around chunk boundaries, including empty', () => {
  for (const n of [0, 1, CS - 1, CS, CS + 1, 3 * CS, 3 * CS + 17]) {
    const plain = randomBytes(n)
    const sealed = enc(plain)
    assert.deepEqual(decryptChunked(KEY, sealed), plain, `size ${n}`)
    assert.equal(layout(sealed.length, CS)?.size, n)
  }
})

test('the same plaintext encrypts differently each time', () => {
  const plain = Buffer.alloc(2000, 7)
  assert.notDeepEqual(enc(plain), enc(plain))
})

test('a changed byte in any chunk is detected', () => {
  const sealed = enc(randomBytes(3 * CS + 5))
  for (const at of [HEADER_LEN + 3, HEADER_LEN + PER + 100, sealed.length - 1]) {
    const bad = Buffer.from(sealed)
    bad[at] ^= 1
    fails(bad)
  }
})

test('reordered chunks are detected', () => {
  const sealed = enc(randomBytes(3 * CS))
  const head = sealed.subarray(0, HEADER_LEN)
  const c0 = sealed.subarray(HEADER_LEN, HEADER_LEN + PER)
  const c1 = sealed.subarray(HEADER_LEN + PER, HEADER_LEN + 2 * PER)
  const rest = sealed.subarray(HEADER_LEN + 2 * PER)
  fails(Buffer.concat([head, c1, c0, rest]))
})

test('a missing middle chunk is detected', () => {
  const sealed = enc(randomBytes(3 * CS + 9))
  fails(Buffer.concat([sealed.subarray(0, HEADER_LEN + PER), sealed.subarray(HEADER_LEN + 2 * PER)]))
})

test('truncation at a chunk boundary is detected (the last chunk is marked)', () => {
  const sealed = enc(randomBytes(3 * CS + 9))
  fails(sealed.subarray(0, HEADER_LEN + 3 * PER))
  fails(sealed.subarray(0, HEADER_LEN + 2 * PER))
  fails(sealed.subarray(0, sealed.length - 4))
  fails(sealed.subarray(0, HEADER_LEN))
})

test('appended data is detected', () => {
  const sealed = enc(randomBytes(2 * CS))
  fails(Buffer.concat([sealed, randomBytes(PER)]))
  fails(Buffer.concat([sealed, Buffer.alloc(1)]))
  const other = enc(randomBytes(CS))
  fails(Buffer.concat([sealed, other.subarray(HEADER_LEN)]))
})

test('chunks from another file with the same key are rejected', () => {
  const a = enc(randomBytes(2 * CS))
  const b = enc(randomBytes(2 * CS))
  fails(Buffer.concat([a.subarray(0, HEADER_LEN + PER), b.subarray(HEADER_LEN + PER)]))
})

test('a changed header is detected', () => {
  const sealed = enc(randomBytes(CS + 3))
  for (const at of [8, 24, 40, 47]) {
    const bad = Buffer.from(sealed)
    bad[at] ^= 1
    fails(bad)
  }
  const size = Buffer.from(sealed)
  size[7] = LOG2 + 1
  fails(size)
  const magic = Buffer.from(sealed)
  magic[0] = 0
  fails(magic)
})

test('the wrong key is refused', () => {
  fails(enc(randomBytes(100)), randomBytes(32))
})

test('random-access reads match the plaintext and check the end on open', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mmenc2-'))
  try {
    const plain = randomBytes(5 * CS + 123)
    const src = path.join(dir, 'src.bin')
    const dst = path.join(dir, 'obj')
    await writeFile(src, plain)
    const size = await encryptFile(KEY, DOMAIN, src, dst, { chunkLog2: LOG2 })
    assert.equal(size, plain.length)
    assert.deepEqual(await domainOfFile(dst), DOMAIN)
    const keyFor = (d: Buffer): Buffer | null => (d.equals(DOMAIN) ? KEY : null)
    const r = await EncryptedReader.open(dst, keyFor)
    assert.equal(r.size, plain.length)
    for (const [s, e] of [[0, 0], [0, CS - 1], [CS - 5, CS + 5], [1000, 4000], [plain.length - 1, plain.length - 1], [0, plain.length - 1]]) {
      assert.deepEqual(await r.read(s, e), plain.subarray(s, e + 1), `${s}-${e}`)
    }
    await assert.rejects(r.read(0, plain.length), RangeError)
    await r.close()

    const out = path.join(dir, 'out.bin')
    await decryptFile(dst, out, keyFor)
    assert.deepEqual(await readFile(out), plain)

    const whole = await readFile(dst)
    const cut = path.join(dir, 'cut')
    await writeFile(cut, whole.subarray(0, whole.length - PER))
    await assert.rejects(EncryptedReader.open(cut, keyFor), IntegrityError)
    await assert.rejects(EncryptedReader.open(dst, () => null), /locked/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a cancelled encryption leaves no output', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mmenc2-'))
  try {
    const src = path.join(dir, 'src.bin')
    await writeFile(src, randomBytes(4 * CS))
    const ac = new AbortController()
    ac.abort()
    await assert.rejects(encryptFile(KEY, DOMAIN, src, path.join(dir, 'obj'), { chunkLog2: LOG2, signal: ac.signal }))
    const { readdir } = await import('node:fs/promises')
    assert.deepEqual((await readdir(dir)).sort(), ['src.bin'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
