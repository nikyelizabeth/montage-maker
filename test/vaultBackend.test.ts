import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { JsCryptoBackend, RevokedError, installCryptoBackend } from '../src/main/vault/cryptoBackend'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { makeHeader, encryptChunked, decryptChunked, IntegrityError } from '../src/main/chunked'
import { VaultClient } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const opts = { skip: process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)' }

const nonce = (): Buffer => randomBytes(12)

test('VaultCryptoBackend matches JsCryptoBackend for derive, chunk and direct ops', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const vb = new VaultCryptoBackend(v)
    const jb = new JsCryptoBackend()
    const dom = randomBytes(16)
    const id = dom.toString('hex')
    const key = randomBytes(32)
    const vh = vb.adopt(id, key)
    const jh = jb.adopt(id, Buffer.from(key))
    assert.equal(vb.name, 'vault')
    // HKDF: sub-keys of several lengths, empty and non-empty salt
    for (const [salt, info, len] of [[Buffer.alloc(0), 'mm-vec-v1', 32], [randomBytes(16), 'x', 64], [randomBytes(40), 'long-info-'.repeat(20), 100]] as const) {
      assert.deepEqual(vb.derive(vh, salt, info, len), jb.derive(jh, salt, info, len))
    }
    // MMENC2 chunk: vault-sealed file opens in the existing JS reader, and the reverse
    const hdr = makeHeader(dom)
    const n = nonce()
    const plain = randomBytes(7000)
    const sealed = vb.sealChunk(vh, hdr.fileId, hdr.raw, n, plain)
    assert.deepEqual(sealed, jb.sealChunk(jh, hdr.fileId, hdr.raw, n, plain))
    assert.deepEqual(vb.openChunk(vh, hdr.fileId, hdr.raw, n, sealed), plain)
    const file = encryptChunked(key, dom, plain)
    assert.deepEqual(decryptChunked(key, file), plain)
    // MMENC1 direct
    const iv = nonce()
    const d = vb.sealDirect(vh, iv, plain)
    assert.deepEqual(d, jb.sealDirect(jh, iv, plain))
    assert.deepEqual(vb.openDirect(vh, iv, d), plain)
    // tamper -> 'auth', no plaintext
    const bad = Buffer.from(d)
    bad[3] ^= 1
    assert.throws(() => vb.openDirect(vh, iv, bad), /auth/)
    const badChunk = Buffer.from(sealed)
    badChunk[0] ^= 1
    assert.throws(() => vb.openChunk(vh, hdr.fileId, hdr.raw, n, badChunk), /auth/)
  } finally {
    v.close()
  }
})

test('batched chunk ops: a multi-batch MMENC2 file sealed through the vault opens with raw JS and the reverse', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const vb = new VaultCryptoBackend(v)
    const dom = randomBytes(16)
    const key = randomBytes(32)
    const vh = vb.adopt(dom.toString('hex'), Buffer.from(key))
    installCryptoBackend(vb)
    try {
      // 4 KiB chunks, 45 of them: more than two batches, with a short last chunk
      const plain = randomBytes(45 * 4096 - 1234)
      const viaVault = encryptChunked(vh, dom, plain, 12)
      assert.deepEqual(decryptChunked(key, viaVault), plain)
      assert.deepEqual(decryptChunked(vh, viaVault), plain)
      const viaJs = encryptChunked(key, dom, plain, 12)
      assert.deepEqual(decryptChunked(vh, viaJs), plain)
      // a flipped bit in a late batch fails as a whole, no partial plaintext
      const bad = Buffer.from(viaJs)
      bad[bad.length - 5000] ^= 1
      assert.throws(() => decryptChunked(vh, bad), IntegrityError)
    } finally {
      vb.revoke(dom.toString('hex'))
    }
  } finally {
    v.close()
  }
})

test('VaultCryptoBackend: adopt is idempotent for the same buffer, revoke makes handles stale, leases survive revoke', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const vb = new VaultCryptoBackend(v)
    const id = randomBytes(16).toString('hex')
    const key = randomBytes(32)
    const a = vb.adopt(id, key)
    assert.deepEqual(vb.adopt(id, key), a)
    const iv = nonce()
    const sealed = vb.sealDirect(a, iv, Buffer.from('hello'))
    const lease = vb.lease(a)
    const copy = vb.leaseCopy(id, key)
    vb.revoke(id)
    assert.equal(vb.isLive(a), false)
    assert.throws(() => vb.sealDirect(a, iv, Buffer.from('x')), RevokedError)
    assert.throws(() => vb.derive(a, Buffer.alloc(0), 'i', 32), RevokedError)
    assert.equal(vb.openDirect(lease, iv, sealed).toString(), 'hello')
    assert.equal(vb.openDirect(copy, iv, sealed).toString(), 'hello')
    vb.release(lease)
    vb.release(copy)
    assert.throws(() => vb.openDirect(lease, iv, sealed), RevokedError)
    // a replaced key bumps the epoch and invalidates the old handle
    const b = vb.adopt(id, randomBytes(32))
    assert.ok(b.epoch > a.epoch)
    assert.equal(vb.isLive(b), true)
    vb.revoke(id)
  } finally {
    v.close()
  }
})
