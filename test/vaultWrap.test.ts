import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCipheriv, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { wrapDomainKey, unwrapDomainKey, newDomainId } from '../src/main/keyring'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const opts = { skip: process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)' }

// Same aad as keyring.ts aadOf (not exported): domain id, plus Argon2id parameters.
const aadScrypt = (id: string): Buffer => Buffer.from(id, 'utf8')
const aadArgon = (id: string, p: { v: number; m: number; t: number; p: number }): Buffer => Buffer.from(`${id}|argon2id|${p.v}|${p.m}|${p.t}|${p.p}`, 'utf8')
const iv0 = Buffer.alloc(12, 3)
const plain = Buffer.from('wrap known answer')
const sealRef = (key: Buffer): Buffer => {
  const c = createCipheriv('aes-256-gcm', key, iv0)
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()])
}

test('vault unwraps records written by keyring.wrapDomainKey (scrypt and Argon2id) and refuses wrong secret / AAD', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const key = randomBytes(32)
    const id = newDomainId()
    const sc = await wrapDomainKey('correct horse', key, id, { N: 2 ** 15, r: 8, p: 1 })
    const kdfS = sc.kdf as { N: number; r: number; p: number }
    const kekS = v.scrypt(Buffer.from('correct horse'), Buffer.from(sc.salt, 'base64'), kdfS.N, kdfS.r, kdfS.p)
    const sealed = Buffer.concat([Buffer.from(sc.data, 'base64'), Buffer.from(sc.tag, 'base64')])
    const h = v.unwrapKey(kekS, Buffer.from(sc.iv, 'base64'), aadScrypt(id), sealed)
    assert.deepEqual(v.sealDirect(h, iv0, plain), sealRef(key))
    assert.throws(() => v.unwrapKey(kekS, Buffer.from(sc.iv, 'base64'), aadScrypt(newDomainId()), sealed), /auth/)
    const badKek = v.scrypt(Buffer.from('wrong'), Buffer.from(sc.salt, 'base64'), kdfS.N, kdfS.r, kdfS.p)
    assert.throws(() => v.unwrapKey(badKek, Buffer.from(sc.iv, 'base64'), aadScrypt(id), sealed), /auth/)

    const ar = await wrapDomainKey('hunter2', key, id, { alg: 'argon2id', v: 19, m: 65536, t: 3, p: 1 })
    const k = ar.kdf as { v: number; m: number; t: number; p: number }
    const kekA = v.argon2id(Buffer.from('hunter2'), Buffer.from(ar.salt, 'base64'), k.m, k.t, k.p)
    const h2 = v.unwrapKey(kekA, Buffer.from(ar.iv, 'base64'), aadArgon(id, k), Buffer.concat([Buffer.from(ar.data, 'base64'), Buffer.from(ar.tag, 'base64')]))
    assert.deepEqual(v.sealDirect(h2, iv0, plain), sealRef(key))
    v.revoke(h); v.revoke(h2); v.revoke(kekS); v.revoke(badKek); v.revoke(kekA)
  } finally {
    v.close()
  }
})

test('vault wrapKey output is opened by keyring.unwrapDomainKey; wrap/unwrap round trip stays in handles', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const key = randomBytes(32)
    const id = newDomainId()
    const salt = randomBytes(16)
    const kek = v.scrypt(Buffer.from('pw'), salt, 2 ** 15, 8, 1)
    const keyH = v.importKey(key)
    const iv = randomBytes(12)
    const sealed = v.wrapKey(kek, iv, aadScrypt(id), keyH)
    assert.equal(sealed.length, 48)
    const rec = { kdf: { N: 2 ** 15, r: 8, p: 1 }, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: sealed.subarray(32).toString('base64'), data: sealed.subarray(0, 32).toString('base64') }
    const back = await unwrapDomainKey('pw', rec as never, id)
    assert.deepEqual(back, key)
    const h = v.unwrapKey(kek, iv, aadScrypt(id), sealed)
    assert.deepEqual(v.sealDirect(h, iv0, plain), sealRef(key))
    // bad requests: unknown handle, wrong length, bad mode-shaped payload; vault stays alive
    assert.throws(() => v.wrapKey(kek, iv, aadScrypt(id), 12345n), /status 3/)
    assert.throws(() => v.unwrapKey(kek, iv, aadScrypt(id), sealed.subarray(0, 40)), /status 1/)
    assert.equal(v.ping().protocol, 1)
  } finally {
    v.close()
  }
})
