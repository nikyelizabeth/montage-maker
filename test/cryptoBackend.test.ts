import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { JsCryptoBackend, RevokedError } from '../src/main/vault/cryptoBackend'
import { Keyring } from '../src/main/keyring'
import { HEADER_LEN, decryptChunked, encryptChunked, makeHeader } from '../src/main/chunked'

const nonceOf = (prefix: Buffer, index: number, last: boolean): Buffer => {
  const n = Buffer.alloc(12)
  prefix.copy(n, 0)
  n.writeUInt32BE(index, 7)
  n[11] = last ? 1 : 0
  return n
}

test('backend seal is the existing MMENC2 chunk format (readable by decryptChunked) and opens it back', () => {
  const b = new JsCryptoBackend()
  const dom = randomBytes(16)
  const key = randomBytes(32)
  const hd = b.adopt(dom.toString('hex'), key)
  const h = makeHeader(dom)
  const plain = randomBytes(1234)
  const sealed = b.sealChunk(hd, h.fileId, h.raw, nonceOf(h.prefix, 0, true), plain)
  assert.equal(h.raw.length, HEADER_LEN)
  assert.deepEqual(decryptChunked(key, Buffer.concat([h.raw, sealed])), plain)
  // and the reverse: a file written by chunked.ts opens through the backend
  const file = encryptChunked(key, dom, plain)
  const hh = file.subarray(0, HEADER_LEN)
  const back = b.openChunk(hd, hh.subarray(24, 40), hh, nonceOf(hh.subarray(40, 47), 0, true), file.subarray(HEADER_LEN))
  assert.deepEqual(back, plain)
})

test('encryptBuffer/decryptBuffer: a handle and the raw key produce interoperable MMENC1 buffers; revoke and tamper fail', async () => {
  const { encryptBuffer, decryptBuffer } = await import('../src/main/crypto')
  const b = new JsCryptoBackend()
  const key = randomBytes(32)
  const h = b.adopt('a'.repeat(32), key)
  const plain = randomBytes(1000)
  // Handle-based calls go through the global backend, so adopt there for the crypto.ts helpers.
  const { cryptoBackend } = await import('../src/main/vault/cryptoBackend')
  const gh = cryptoBackend.adopt('b'.repeat(32), key)
  assert.deepEqual(decryptBuffer(key, encryptBuffer(gh, plain)), plain)
  assert.deepEqual(decryptBuffer(gh, encryptBuffer(key, plain)), plain)
  const sealed = encryptBuffer(gh, plain)
  sealed[sealed.length - 1] ^= 1
  assert.throws(() => decryptBuffer(gh, sealed))
  cryptoBackend.revoke('b'.repeat(32))
  assert.throws(() => encryptBuffer(gh, plain), RevokedError)
  assert.ok(h)
})

test('subKey: a handle derives the same purpose-bound key as the raw data key (assistant chats stay readable)', async () => {
  const { subKey } = await import('../src/main/crypto')
  const { cryptoBackend } = await import('../src/main/vault/cryptoBackend')
  const key = randomBytes(32)
  const gh = cryptoBackend.adopt('c'.repeat(32), key)
  assert.deepEqual(subKey(gh, 'assistant-chats'), subKey(key, 'assistant-chats'))
  assert.notDeepEqual(subKey(gh, 'assistant-chats'), subKey(gh, 'other'))
  cryptoBackend.revoke('c'.repeat(32))
  assert.throws(() => subKey(gh, 'assistant-chats'), RevokedError)
})

test('lease survives revoke (recording flush) until released, then fails; leaseCopy copies the bytes', () => {
  const b = new JsCryptoBackend()
  const id = randomBytes(16).toString('hex')
  const key = randomBytes(32)
  const h = b.adopt(id, key)
  const lease = b.lease(h)
  const iv = randomBytes(12)
  const sealed = b.sealDirect(h, iv, Buffer.from('take'))
  b.revoke(id)
  key.fill(0) // the keyring zeroes the live key on lock
  assert.throws(() => b.openDirect(h, iv, sealed), RevokedError)
  assert.equal(b.openDirect(lease, iv, sealed).toString(), 'take')
  assert.equal(b.isLive(lease), true)
  b.release(lease)
  assert.throws(() => b.openDirect(lease, iv, sealed), RevokedError)
  b.release(lease) // idempotent
  const raw = randomBytes(32)
  const l2 = b.leaseCopy(id, raw)
  const s2 = b.sealDirect(l2, iv, Buffer.from('x'))
  raw.fill(0)
  assert.equal(b.openDirect(l2, iv, s2).toString(), 'x')
  b.release(l2)
})

test('tampered chunk or wrong last flag fails authentication and never returns plaintext', () => {
  const b = new JsCryptoBackend()
  const dom = randomBytes(16)
  const hd = b.adopt(dom.toString('hex'), randomBytes(32))
  const h = makeHeader(dom)
  const sealed = b.sealChunk(hd, h.fileId, h.raw, nonceOf(h.prefix, 0, true), Buffer.from('secret'))
  const bad = Buffer.from(sealed)
  bad[0] ^= 1
  assert.throws(() => b.openChunk(hd, h.fileId, h.raw, nonceOf(h.prefix, 0, true), bad), /auth/)
  assert.throws(() => b.openChunk(hd, h.fileId, h.raw, nonceOf(h.prefix, 0, false), sealed), /auth/)
  assert.throws(() => b.openChunk(hd, h.fileId, h.raw, nonceOf(h.prefix, 0, true), Buffer.alloc(3)), /auth/)
})

test('revoke makes old handles fail and a re-adopted key gets a new epoch', () => {
  const b = new JsCryptoBackend()
  const id = randomBytes(16).toString('hex')
  const k1 = randomBytes(32)
  const h1 = b.adopt(id, k1)
  assert.deepEqual(b.adopt(id, k1), h1)
  assert.equal(b.isLive(h1), true)
  b.revoke(id)
  assert.equal(b.isLive(h1), false)
  const hd = makeHeader(Buffer.from(id, 'hex'))
  assert.throws(() => b.sealChunk(h1, hd.fileId, hd.raw, nonceOf(hd.prefix, 0, true), Buffer.alloc(1)), RevokedError)
  const h2 = b.adopt(id, randomBytes(32))
  assert.ok(h2.epoch > h1.epoch && h2.h !== h1.h)
  assert.equal(b.isLive(h1), false)
  assert.equal(b.isLive(h2), true)
})

test('keyring.handleFor follows lock and the scope rules of keyFor', async () => {
  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const { record } = await k.create('folder', 'pw')
  assert.equal(k.handleFor(record.id, 'project'), null)
  const { cryptoBackend } = await import('../src/main/vault/cryptoBackend')
  const hd = k.handleFor(record.id, 'area')
  assert.ok(hd)
  assert.equal(cryptoBackend.isLive(hd), true)
  k.lock([record.id])
  assert.equal(cryptoBackend.isLive(hd), false)
  assert.equal(k.handleFor(record.id), null)
})

test('chunked.ts accepts a handle: whole-buffer, writer and reader interoperate with raw-key files and fail after revoke', async () => {
  const { cryptoBackend } = await import('../src/main/vault/cryptoBackend')
  const { ChunkedWriter, EncryptedReader } = await import('../src/main/chunked')
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dom = randomBytes(16)
  const key = randomBytes(32)
  const hd = cryptoBackend.adopt(dom.toString('hex'), key)
  const plain = randomBytes(200_000)
  // handle-sealed buffer opens with the raw key, and raw-sealed opens with the handle
  assert.deepEqual(decryptChunked(key, encryptChunked(hd, dom, plain)), plain)
  assert.deepEqual(decryptChunked(hd, encryptChunked(key, dom, plain)), plain)
  const dir = await mkdtemp(join(tmpdir(), 'mm-cb-'))
  try {
    const f = join(dir, 'a.enc')
    const w = await ChunkedWriter.create(hd, dom, f)
    await w.write(plain)
    await w.finish()
    const r = await EncryptedReader.open(f, () => key)
    assert.deepEqual(await r.read(0, plain.length - 1), plain)
    await r.close()
    const r2 = await EncryptedReader.open(f, () => hd)
    assert.deepEqual(await r2.read(70_000, 70_009), plain.subarray(70_000, 70_010))
    cryptoBackend.revoke(dom.toString('hex'))
    await assert.rejects(r2.read(0, 5), RevokedError)
    await r2.close()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
