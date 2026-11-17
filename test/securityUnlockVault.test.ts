import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hkdfSync } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { JsCryptoBackend, cryptoBackend, installCryptoBackend } from '../src/main/vault/cryptoBackend'
import { generateDataKey, isLegacyWrap, unwrapKey, wrapKeyLegacy } from '../src/main/crypto'
import { setClock, setDataDir, setSealer } from '../src/main/platform'
import {
  __resetForTests,
  __settled,
  getDataKey,
  getDataKeyHandle,
  getDataKeyLive,
  getVaultKey,
  getSecurityLog,
  initSecurity,
  lock,
  setPrimary,
  unlock,
  verifyAuth
} from '../src/main/security'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const haveVault = process.platform === 'win32' && existsSync(EXE)

setSealer({
  available: () => true,
  seal: (t) => Buffer.from('SEAL' + Buffer.from(t).toString('base64')),
  unseal: (b) => Buffer.from(b.toString().slice(4), 'base64').toString()
})
setClock(() => 1_800_000_000_000)
const hooks = { onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {} }
const fresh = (): string => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'mm-secv-'))
  setDataDir(d)
  __resetForTests()
  initSecurity(hooks)
  return d
}
const restart = async (): Promise<void> => {
  await __settled()
  __resetForTests()
  initSecurity(hooks)
}
const fp = (k: Buffer | NonNullable<ReturnType<typeof getDataKeyHandle>>): string =>
  (Buffer.isBuffer(k)
    ? Buffer.from(hkdfSync('sha256', k, Buffer.alloc(32), 'mm-keyring-same-v1', 32))
    : cryptoBackend.derive(k, Buffer.alloc(32), 'mm-keyring-same-v1', 32)
  ).toString('hex')

async function writeV2(d: string, key: Buffer): Promise<void> {
  const wraps = { primary: await wrapKeyLegacy('4821', key, true), master: await wrapKeyLegacy('a long old master', key, false) }
  writeFileSync(
    path.join(d, 'vault.json'),
    JSON.stringify({
      version: 2,
      mode: 'pin',
      wraps,
      questions: [],
      options: { lockOnMinimize: false, idleMinutes: 0 },
      policy: { maxAttempts: 0, action: 'wait', wipeScope: 'appData', requireMasterForSettings: false },
      failures: 0,
      lockedOut: false,
      encrypted: true
    })
  )
}

test('a new lock under the vault never puts the data key in main (setPrimary, lock, unlock)', { skip: haveVault ? false : 'mm-vault.exe not built (npm run build:vault)' }, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    installCryptoBackend(new VaultCryptoBackend(v))
    fresh()
    const r = await setPrimary('', 'pin', '4821')
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.equal(getDataKey(), null, 'no raw key in main after setPrimary')
    const live = getVaultKey()
    assert.ok(live && !Buffer.isBuffer(live), 'live key is an opaque handle')
    assert.equal(getDataKeyLive(), null, 'not encrypted: no data-key source yet')
    lock()
    assert.equal(cryptoBackend.liveCount(), 0, 'lock releases the handle')
    assert.equal(getVaultKey(), null)
    await restart()
    assert.equal((await unlock('primary', '4821')).ok, true)
    assert.equal(getDataKey(), null, 'no raw key in main after unlock')
    assert.ok(getVaultKey() && !Buffer.isBuffer(getVaultKey()))
    lock()
    await __settled()
    assert.equal(cryptoBackend.liveCount(), 0)
  } finally {
    __resetForTests()
    v.close()
    installCryptoBackend(new JsCryptoBackend())
  }
})

test('unlock under the vault keeps the data key as a handle (legacy upgrade, restart, master, auth, log)', { skip: haveVault ? false : 'mm-vault.exe not built (npm run build:vault)' }, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    installCryptoBackend(new VaultCryptoBackend(v))
    assert.equal(cryptoBackend.name, 'vault')
    const d = fresh()
    const key = generateDataKey()
    const want = fp(key)
    await writeV2(d, key)
    await restart()
    assert.equal((await unlock('primary', '0000')).ok, false, 'wrong PIN refused')
    assert.equal(cryptoBackend.liveCount(), 0, 'a failed unlock leaves no handle')
    assert.equal((await unlock('primary', '4821')).ok, true)
    assert.equal(getDataKey(), null, 'no raw key in main')
    const h = getDataKeyHandle()
    assert.ok(h, 'handle available')
    assert.equal(fp(h!), want, 'same data key inside the vault')
    await __settled()
    const j = JSON.parse(readFileSync(path.join(d, 'vault.json'), 'utf8'))
    assert.equal(j.wraps.primary.kdf.alg, 'argon2id', 'legacy wrap upgraded through the vault')
    assert.equal(isLegacyWrap(j.wraps.master), true)
    const raw = await unwrapKey('4821', j.wraps.primary, 'primary')
    assert.ok(raw && raw.equals(key), 'the vault-written wrap opens with the JS path')
    lock()
    assert.equal(cryptoBackend.liveCount(), 0, 'lock releases the handle')
    await restart()
    assert.equal((await unlock('primary', '4821')).ok, true, 'new wrap opens through the vault')
    assert.equal(fp(getDataKeyHandle()!), want)
    assert.equal(await verifyAuth('4821'), true, 'verifyAuth compares through derive')
    assert.equal(await verifyAuth('9999'), false)
    const log = await getSecurityLog('4821')
    assert.ok(log.ok && (log.entries?.length ?? 0) > 0, 'log readable under a handle')
    lock()
    await restart()
    assert.equal((await unlock('master', 'a long old master')).ok, true)
    assert.equal(fp(getDataKeyHandle()!), want)
    await __settled()
    assert.equal(JSON.parse(readFileSync(path.join(d, 'vault.json'), 'utf8')).wraps.master.kdf.alg, 'argon2id')
    lock()
    await __settled()
    assert.equal(cryptoBackend.liveCount(), 0)
  } finally {
    __resetForTests()
    v.close()
    installCryptoBackend(new JsCryptoBackend())
  }
})
