import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCipheriv, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { JsCryptoBackend, type CryptoBackend } from '../src/main/vault/cryptoBackend'
import { wrapDomainKey, unwrapDomainKey, newDomainId } from '../src/main/keyring'
import type { DomainWrap, KdfParams } from '../src/shared/library'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const haveVault = process.platform === 'win32' && existsSync(EXE)

// Same AAD as keyring.ts aadOf: the domain id, plus the Argon2id parameters.
const aadOf = (id: string, p: KdfParams): Buffer => Buffer.from('alg' in p ? `${id}|argon2id|${p.v}|${p.m}|${p.t}|${p.p}` : id, 'utf8')
const iv0 = Buffer.alloc(12, 5)
const plain = Buffer.from('lease known answer')
const ref = (key: Buffer): Buffer => {
  const c = createCipheriv('aes-256-gcm', key, iv0)
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()])
}
const sealedOf = (w: DomainWrap): Buffer => Buffer.concat([Buffer.from(w.data, 'base64'), Buffer.from(w.tag, 'base64')])

async function run(b: CryptoBackend): Promise<void> {
  const kdfs: KdfParams[] = [
    { N: 2 ** 15, r: 8, p: 1 },
    { alg: 'argon2id', v: 19, m: 8192, t: 2, p: 1 }
  ]
  for (const kdf of kdfs) {
    const key = randomBytes(32)
    const id = newDomainId()
    const w = await wrapDomainKey('correct horse', key, id, kdf)
    const salt = Buffer.from(w.salt, 'base64')
    const iv = Buffer.from(w.iv, 'base64')
    const secret = Buffer.from('correct horse')

    // Opens a record written by keyring.wrapDomainKey, as a handle that uses the same key.
    const lease = await b.unwrapLease(id, secret, kdf, salt, iv, aadOf(id, kdf), sealedOf(w))
    assert.ok(lease, `${b.name}: unwrap`)
    assert.equal(lease.epoch, 0, 'a lease, not bound to the domain id')
    assert.deepEqual(b.sealDirect(lease, iv0, plain), ref(key))

    // Wrong secret, wrong AAD and a truncated record are "not unlocked", never a throw and never a handle.
    const before = b.liveCount()
    assert.equal(await b.unwrapLease(id, Buffer.from('wrong'), kdf, salt, iv, aadOf(id, kdf), sealedOf(w)), null)
    assert.equal(await b.unwrapLease(id, secret, kdf, salt, iv, aadOf(newDomainId(), kdf), sealedOf(w)), null)
    assert.equal(await b.unwrapLease(id, secret, kdf, salt, iv, aadOf(id, kdf), sealedOf(w).subarray(0, 40)), null)
    assert.equal(b.liveCount(), before, 'failed unlocks leave no handle behind')

    // A record written from a handle is opened by the existing keyring.unwrapDomainKey.
    const salt2 = randomBytes(16)
    const iv2 = randomBytes(12)
    const sealed = await b.wrapWith(secret, kdf, salt2, iv2, aadOf(id, kdf), lease)
    assert.equal(sealed.length, 48)
    const rec: DomainWrap = { kdf, salt: salt2.toString('base64'), iv: iv2.toString('base64'), tag: sealed.subarray(32).toString('base64'), data: sealed.subarray(0, 32).toString('base64') }
    assert.deepEqual(await unwrapDomainKey('correct horse', rec, id), key)

    b.release(lease)
    assert.equal(b.liveCount(), before - 1)
    assert.throws(() => b.sealDirect(lease, iv0, plain), /locked/)
  }
  // Costs outside the accepted range are refused outright.
  await assert.rejects(() => b.unwrapLease(newDomainId(), Buffer.from('x'), { N: 2 ** 22, r: 8, p: 1 }, randomBytes(16), randomBytes(12), Buffer.alloc(0), Buffer.alloc(48)))
}

test('JS backend: password unwrap/wrap in one step matches keyring wrap records', async () => {
  await run(new JsCryptoBackend())
})

test('vault backend: password unwrap/wrap in one step matches keyring wrap records', { skip: haveVault ? false : 'mm-vault.exe not built (npm run build:vault)' }, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    await run(new VaultCryptoBackend(v))
  } finally {
    v.close()
  }
})
