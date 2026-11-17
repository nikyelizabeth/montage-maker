import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { HEADER_LEN, decryptChunked, encryptChunked, makeHeader } from '../src/main/chunked'
import { VaultClient } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const have = process.platform === 'win32' && existsSync(EXE)
const opts = { skip: have ? false : 'mm-vault.exe not built (npm run build:vault)' }

const nonceOf = (prefix: Buffer, index: number, last: boolean): Buffer => {
  const n = Buffer.alloc(12)
  prefix.copy(n, 0)
  n.writeUInt32BE(index, 7)
  n[11] = last ? 1 : 0
  return n
}

test('vault key slab holds no clear key between operations (session wrap)', opts, async () => {
  const prev = process.env.MM_VAULT_TEST_SLAB
  process.env.MM_VAULT_TEST_SLAB = '1'
  const v = await VaultClient.launch(EXE)
  try {
    const key = randomBytes(32)
    const h = v.importKey(key)
    assert.equal(v.testSlabContains(key), false, 'key must not sit in the slab after import')
    const dom = randomBytes(16)
    const hdr = makeHeader(dom)
    const plain = randomBytes(1000)
    const sealed = v.sealChunk(h, hdr.fileId, hdr.raw, nonceOf(hdr.prefix, 0, true), plain)
    assert.deepEqual(decryptChunked(key, Buffer.concat([hdr.raw, sealed])), plain, 'wrapped key still seals correctly')
    const file = encryptChunked(key, dom, plain)
    const fh = file.subarray(0, HEADER_LEN)
    assert.deepEqual(v.openChunk(h, fh.subarray(24, 40), fh, nonceOf(fh.subarray(40, 47), 0, true), file.subarray(HEADER_LEN)), plain)
    assert.equal(v.testSlabContains(key), false, 'key must not sit in the slab after operations')
    const d = v.dup(h)
    v.revoke(h)
    assert.equal(v.testSlabContains(key), false)
    assert.equal(v.derive(d, Buffer.alloc(0), 'x', 16).length, 16)
  } finally {
    v.close()
    if (prev === undefined) delete process.env.MM_VAULT_TEST_SLAB
    else process.env.MM_VAULT_TEST_SLAB = prev
  }
})

test('vault test hook refuses without MM_VAULT_TEST_SLAB', opts, async () => {
  delete process.env.MM_VAULT_TEST_SLAB
  const v = await VaultClient.launch(EXE)
  try {
    assert.throws(() => v.testSlabContains(randomBytes(32)))
  } finally {
    v.close()
  }
})
