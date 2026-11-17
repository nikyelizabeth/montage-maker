import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { JsCryptoBackend, cryptoBackend, installCryptoBackend, type CryptoBackend, type KeyHandle } from '../src/main/vault/cryptoBackend'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { VaultClient } from '../src/main/vaultClient'
import { HEADER_LEN, IntegrityError, decryptChunked, encryptChunked } from '../src/main/chunked'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const skip = process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)'

// 4 KiB chunks keep multi-chunk files small.
const LOG2 = 12
const CHUNK = 1 << LOG2
const SIZES = [0, 1, CHUNK - 1, CHUNK, CHUNK + 1, 5 * CHUNK + 77]

async function withVault(fn: (vault: CryptoBackend) => void): Promise<void> {
  const client = await VaultClient.launch(EXE)
  try {
    fn(new VaultCryptoBackend(client))
  } finally {
    client.close()
  }
}

/** Installs the vault as the facade backend for fn (handles adopted through the facade), revoking them before restoring JS. */
async function withFacadeVault(fn: (adopt: (dom: Buffer, key: Buffer) => KeyHandle) => void): Promise<void> {
  const client = await VaultClient.launch(EXE)
  const doms: string[] = []
  installCryptoBackend(new VaultCryptoBackend(client))
  try {
    fn((dom, key) => {
      doms.push(dom.toString('hex'))
      return cryptoBackend.adopt(dom.toString('hex'), Buffer.from(key))
    })
  } finally {
    for (const d of doms) cryptoBackend.revoke(d)
    installCryptoBackend(new JsCryptoBackend())
    client.close()
  }
}

test('KAT: vault and JS seal the same chunk to identical bytes', { skip }, async () => {
  await withVault((vault) => {
    const js = new JsCryptoBackend()
    const dom = randomBytes(16)
    const key = randomBytes(32)
    const hj = js.adopt(dom.toString('hex'), Buffer.from(key))
    const hv = vault.adopt(dom.toString('hex'), Buffer.from(key))
    const header = Buffer.concat([Buffer.from('MMENC2'), randomBytes(HEADER_LEN - 6)])
    const fileId = header.subarray(24, 40)
    for (const n of SIZES) {
      const plain = randomBytes(n)
      const nonce = randomBytes(12)
      const a = js.sealChunk(hj, fileId, header, nonce, plain)
      const b = vault.sealChunk(hv, fileId, header, nonce, plain)
      assert.deepEqual(b, a, `seal differs at ${n} bytes`)
      assert.deepEqual(js.openChunk(hj, fileId, header, nonce, b), plain)
      assert.deepEqual(vault.openChunk(hv, fileId, header, nonce, a), plain)
    }
    js.revoke(dom.toString('hex'))
    vault.revoke(dom.toString('hex'))
  })
})

test('files sealed by the vault open with the raw key, and the reverse (every size)', { skip }, async () => {
  await withFacadeVault((adopt) => {
    const dom = randomBytes(16)
    const key = randomBytes(32)
    const hv = adopt(dom, key)
    for (const n of SIZES) {
      const plain = randomBytes(n)
      const viaVault = encryptChunked(hv, dom, plain, LOG2)
      assert.deepEqual(decryptChunked(key, viaVault), plain, `vault->raw at ${n}`)
      const viaRaw = encryptChunked(key, dom, plain, LOG2)
      assert.deepEqual(decryptChunked(hv, viaRaw), plain, `raw->vault at ${n}`)
    }
  })
})

test('vault rejects a flipped bit, truncation, a dropped last chunk, swapped chunks and a header edit', { skip }, async () => {
  await withFacadeVault((adopt) => {
    const dom = randomBytes(16)
    const key = randomBytes(32)
    const hv = adopt(dom, key)
    const plain = randomBytes(5 * CHUNK + 77)
    const file = encryptChunked(key, dom, plain, LOG2)
    const open = (buf: Buffer): Buffer => decryptChunked(hv, buf)
    assert.deepEqual(open(file), plain)

    for (const at of [HEADER_LEN, HEADER_LEN + CHUNK + 20, file.length - 1]) {
      const bad = Buffer.from(file)
      bad[at] ^= 1
      assert.throws(() => open(bad), IntegrityError, `flip at ${at}`)
    }
    const sealedChunk = CHUNK + 16
    // The previous chunk was sealed with last=false, so it must not verify as the final one.
    assert.throws(() => open(file.subarray(0, HEADER_LEN + 5 * sealedChunk)), IntegrityError, 'dropped last chunk')
    assert.throws(() => open(file.subarray(0, file.length - 10)), IntegrityError, 'truncated')
    const swapped = Buffer.from(file)
    file.copy(swapped, HEADER_LEN + sealedChunk, HEADER_LEN + 2 * sealedChunk, HEADER_LEN + 3 * sealedChunk)
    file.copy(swapped, HEADER_LEN + 2 * sealedChunk, HEADER_LEN + sealedChunk, HEADER_LEN + 2 * sealedChunk)
    assert.throws(() => open(swapped), IntegrityError, 'swapped chunks')
    const hdr = Buffer.from(file)
    hdr[10] ^= 1
    assert.throws(() => open(hdr), Error, 'header edit')
  })
})
