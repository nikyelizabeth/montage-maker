import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hkdfSync } from 'node:crypto'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { JsCryptoBackend, cryptoBackend, installCryptoBackend, type KeyHandle } from '../src/main/vault/cryptoBackend'
import { generateDataKey, wrapKeyLegacy } from '../src/main/crypto'
import { setClock, setDataDir, setSealer } from '../src/main/platform'
import { __resetForTests, __settled, getDataKey, initSecurity, lock, setEncrypted, unlock } from '../src/main/security'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const haveVault = process.platform === 'win32' && existsSync(EXE)

setSealer({
  available: () => true,
  seal: (t) => Buffer.from('SEAL' + Buffer.from(t).toString('base64')),
  unseal: (b) => Buffer.from(b.toString().slice(4), 'base64').toString()
})
setClock(() => 1_800_000_000_000)

const fp = (k: Buffer | KeyHandle): string =>
  (Buffer.isBuffer(k)
    ? Buffer.from(hkdfSync('sha256', k, Buffer.alloc(32), 'mm-keyring-same-v1', 32))
    : cryptoBackend.derive(k, Buffer.alloc(32), 'mm-keyring-same-v1', 32)
  ).toString('hex')

test('decryptAll and beforeLock get a handle under the vault: leased for the job, released after, key unchanged', { skip: haveVault ? false : 'mm-vault.exe not built (npm run build:vault)' }, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    installCryptoBackend(new VaultCryptoBackend(v))
    const d = mkdtempSync(path.join(os.tmpdir(), 'mm-sech-'))
    setDataDir(d)
    const key = generateDataKey()
    const want = fp(key)
    writeFileSync(path.join(d, 'vault.json'), JSON.stringify({
      version: 2, mode: 'pin', wraps: { primary: await wrapKeyLegacy('4821', key, true) }, questions: [],
      options: { lockOnMinimize: false, idleMinutes: 0 },
      policy: { maxAttempts: 0, action: 'wait', wipeScope: 'appData', requireMasterForSettings: false },
      failures: 0, lockedOut: false, encrypted: true
    }))
    const saw: { decrypt?: { raw: boolean; fp: string; live: number }; lock?: { raw: boolean; fp: string } | null } = {}
    __resetForTests()
    initSecurity({
      onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {},
      decryptAll: async (k) => {
        saw.decrypt = { raw: Buffer.isBuffer(k), fp: fp(k), live: cryptoBackend.liveCount() }
      },
      beforeLock: (k) => { saw.lock = k ? { raw: Buffer.isBuffer(k), fp: fp(k) } : null }
    })
    assert.equal((await unlock('primary', '4821')).ok, true)
    assert.equal(getDataKey(), null, 'no raw key in main')
    const before = cryptoBackend.liveCount()
    const r = await setEncrypted('4821', false)
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.ok(saw.decrypt, 'decryptAll ran')
    assert.equal(saw.decrypt.raw, false, 'decryptAll gets a handle, not bytes')
    assert.equal(saw.decrypt.fp, want, 'the handle is the real data key')
    assert.equal(saw.decrypt.live, before + 1, 'a lease was open during the job')
    assert.equal(cryptoBackend.liveCount(), before, 'the lease is released afterwards')
    lock()
    assert.ok(saw.lock, 'beforeLock ran with a key')
    assert.equal(saw.lock.raw, false, 'beforeLock gets a handle')
    assert.equal(saw.lock.fp, want)
    await __settled()
    assert.equal(cryptoBackend.liveCount(), 0, 'nothing left live after lock')
  } finally {
    __resetForTests()
    v.close()
    installCryptoBackend(new JsCryptoBackend())
  }
})
