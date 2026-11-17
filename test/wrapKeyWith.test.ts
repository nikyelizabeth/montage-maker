import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { JsCryptoBackend, cryptoBackend, installCryptoBackend } from '../src/main/vault/cryptoBackend'
import { wrapKey, wrapKeyWith, unwrapKey } from '../src/main/crypto'
import type { Argon2Spec } from '../src/main/kdf'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const haveVault = process.platform === 'win32' && existsSync(EXE)
const spec: Argon2Spec = { alg: 'argon2id', v: 19, m: 8192, t: 2, p: 1 }

/** Runs against whatever backend the facade currently uses. */
async function run(): Promise<void> {
  const key = randomBytes(32)
  const h = cryptoBackend.adopt('test-domain', Buffer.from(key))
  try {
    // A record written from a handle opens with the raw-key reader.
    const w = await wrapKeyWith('open sesame', h, false, 'primary', spec)
    assert.deepEqual(w.kdf, spec)
    assert.equal(w.sealed, false)
    assert.deepEqual(await unwrapKey('open sesame', w, 'primary'), key, `${cryptoBackend.name}: wrapKeyWith -> unwrapKey`)
    assert.equal(await unwrapKey('wrong', w, 'primary'), null)
    assert.equal(await unwrapKey('open sesame', w, 'master'), null, 'method is bound in the AAD')
    // Same record shape as the raw-key writer.
    const raw = await wrapKey('open sesame', key, false, 'primary', spec)
    assert.deepEqual(Object.keys(raw).sort(), Object.keys(w).sort())
    // Byte secrets work as well as text.
    const wb = await wrapKeyWith(Buffer.from('bytes secret'), h, false, 'recovery', spec)
    assert.deepEqual(await unwrapKey(Buffer.from('bytes secret'), wb, 'recovery'), key)
    // An unsupported cost is refused before any work.
    await assert.rejects(wrapKeyWith('x', h, false, 'primary', { ...spec, m: 1 << 30 }))
  } finally {
    cryptoBackend.revoke('test-domain')
  }
}

test('wrapKeyWith (JS backend) is readable by unwrapKey', async () => {
  installCryptoBackend(new JsCryptoBackend())
  await run()
})

test('wrapKeyWith (vault backend) is readable by unwrapKey', { skip: haveVault ? false : 'mm-vault.exe not built (npm run build:vault)' }, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    installCryptoBackend(new VaultCryptoBackend(v))
    assert.equal(cryptoBackend.name, 'vault')
    await run()
  } finally {
    v.close()
  }
})
