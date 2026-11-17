import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { JsCryptoBackend, cryptoBackend, installCryptoBackend } from '../src/main/vault/cryptoBackend'
import { wrapKeyWith, unwrapKey } from '../src/main/crypto'
import type { Argon2Spec } from '../src/main/kdf'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const haveVault = process.platform === 'win32' && existsSync(EXE)
const spec: Argon2Spec = { alg: 'argon2id', v: 19, m: 8192, t: 2, p: 1 }
const salt = Buffer.alloc(16, 7)

async function run(): Promise<void> {
  const a = cryptoBackend.generateLease('gen-a')
  const b = cryptoBackend.generateLease('gen-b')
  try {
    assert.equal(a.epoch, 0, 'a generated key is a lease')
    assert.ok(cryptoBackend.isLive(a) && cryptoBackend.isLive(b))
    const da = cryptoBackend.derive(a, salt, 'gen-test', 32)
    assert.deepEqual(cryptoBackend.derive(a, salt, 'gen-test', 32), da, 'stable key')
    assert.notDeepEqual(cryptoBackend.derive(b, salt, 'gen-test', 32), da, 'two generated keys differ')
    assert.notDeepEqual(da, Buffer.alloc(32), 'not an all-zero key')
    // The key can be wrapped from its handle and the record opens to the same key.
    const w = await wrapKeyWith('pw', a, false, 'primary', spec)
    const raw = await unwrapKey('pw', w, 'primary')
    assert.ok(raw && raw.length === 32)
    const back = cryptoBackend.adopt('gen-check', Buffer.from(raw!))
    try {
      assert.deepEqual(cryptoBackend.derive(back, salt, 'gen-test', 32), da, `${cryptoBackend.name}: wrap round-trips the generated key`)
    } finally {
      cryptoBackend.revoke('gen-check')
    }
  } finally {
    cryptoBackend.release(a)
    cryptoBackend.release(b)
  }
  assert.equal(cryptoBackend.isLive(a), false, 'released lease is dead')
  assert.throws(() => cryptoBackend.derive(a, salt, 'gen-test', 32))
}

test('generateLease (JS backend)', async () => {
  installCryptoBackend(new JsCryptoBackend())
  await run()
})

test('generateLease (vault backend)', { skip: haveVault ? false : 'mm-vault.exe not built (npm run build:vault)' }, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    installCryptoBackend(new VaultCryptoBackend(v))
    assert.equal(cryptoBackend.name, 'vault')
    await run()
  } finally {
    v.close()
  }
})
