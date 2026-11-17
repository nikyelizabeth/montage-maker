import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCipheriv, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { VaultClient, VaultError } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const opts = { skip: process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)' }
const iv = Buffer.alloc(12, 9)
const plain = Buffer.from('worker kdf')

test('async Argon2id/scrypt (worker thread) equal the sync path and leave the event loop running', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const pw = Buffer.from('correct horse')
    const salt = randomBytes(16)
    const hSync = v.argon2id(Buffer.from(pw), salt, 65536, 3, 1)
    const expect = v.sealDirect(hSync, iv, plain)
    let ticks = 0
    const timer = setInterval(() => { ticks++ }, 5)
    const hAsync = await v.argon2idAsync(Buffer.from(pw), salt, 65536, 3, 1)
    clearInterval(timer)
    assert.deepEqual(v.sealDirect(hAsync, iv, plain), expect)
    assert.ok(ticks >= 3, `event loop ran ${ticks} timer ticks during Argon2id`)
    const sSync = v.scrypt(Buffer.from(pw), salt, 1024, 8, 1)
    const sAsync = await v.scryptAsync(Buffer.from(pw), salt, 1024, 8, 1)
    assert.deepEqual(v.sealDirect(sAsync, iv, plain), v.sealDirect(sSync, iv, plain))
    for (const h of [hSync, hAsync, sSync, sAsync]) v.revoke(h)
  } finally {
    v.close()
  }
})

test('control-thread vault calls made during an async KDF are serialised, never interleaved', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const key = randomBytes(32)
    const h = v.importKey(key)
    const pending = v.argon2idAsync(Buffer.from('pw'), randomBytes(16), 65536, 3, 1)
    for (let i = 0; i < 20; i++) assert.equal(v.openDirect(h, iv, v.sealDirect(h, iv, plain)).toString(), plain.toString())
    const kh = await pending
    v.revoke(kh)
    v.revoke(h)
    // Parameters the vault refuses surface as a VaultError from the worker path too.
    await assert.rejects(v.argon2idAsync(Buffer.from('pw'), randomBytes(16), 1, 1, 1), VaultError)
    // The pipe still works after a refusal.
    assert.equal(v.ping().protocol > 0, true)
    createCipheriv('aes-256-gcm', key, iv).destroy()
  } finally {
    v.close()
  }
})
