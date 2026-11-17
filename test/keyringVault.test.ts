import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { Keyring, unwrapDomainKey } from '../src/main/keyring'
import { cryptoBackend, installCryptoBackend } from '../src/main/vault/cryptoBackend'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { VaultClient } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const opts = { skip: process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)' }
const CHEAP = { N: 2 ** 10, r: 8, p: 1 }

test('Keyring with the vault backend: no raw key in this process; unlock/verify/change/recover/lock behave as with JS', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    installCryptoBackend(new VaultCryptoBackend(v))
    assert.equal(cryptoBackend.name, 'vault')
    const k = new Keyring()
    k.setKdf(CHEAP)
    const { record, recoveryKey } = await k.create('project', 'pw one', { recovery: true })
    assert.ok(recoveryKey)
    assert.ok(k.isUnlocked(record.id, 'project'))
    assert.equal(k.isUnlocked(record.id, 'area'), false, 'scope rules unchanged')
    assert.equal(k.keyFor(record.id), null, 'the raw key is not held here')
    const h = k.handleFor(record.id, 'project')!
    assert.ok(h && cryptoBackend.isLive(h))
    assert.equal(k.handleFor(record.id, 'area'), null)

    // the wrap written through the vault is the normal wrap format: raw JS opens it and gets the same key
    const raw = (await unwrapDomainKey('pw one', record.wrap, record.id))!
    assert.ok(raw)
    const iv = randomBytes(12)
    const sealed = cryptoBackend.sealDirect(h, iv, Buffer.from('hello'))
    const h2 = cryptoBackend.leaseCopy(record.id, raw)
    assert.deepEqual(cryptoBackend.openDirect(h2, iv, sealed), Buffer.from('hello'))
    cryptoBackend.release(h2)
    raw.fill(0)

    assert.equal(await k.verify(record, 'wrong'), false)
    assert.equal(await k.verify(record, 'pw one'), true)
    assert.equal(await k.unlock(record, 'wrong'), false)
    assert.equal(await k.unlock(record, 'pw one'), true, 'same key while open')

    const changed = (await k.changePassword(record, 'pw one', 'pw two'))!
    assert.ok(changed)
    assert.equal(await k.changePassword(record, 'bad', 'x'), null)
    k.lock([record.id])
    assert.equal(k.isUnlocked(record.id), false)
    assert.equal(k.handleFor(record.id), null)
    assert.throws(() => cryptoBackend.sealDirect(h, iv, Buffer.from('x')))

    assert.equal(await k.unlock(changed, 'pw one'), false)
    assert.equal(await k.unlock(changed, 'pw two'), true)
    const h3 = k.handleFor(record.id, 'project')!
    assert.deepEqual(cryptoBackend.openDirect(h3, iv, sealed), Buffer.from('hello'), 'same key after the password change')

    // recovery wrap opens the same key and sets a new password
    k.lock([record.id])
    const recovered = (await k.recover(changed, recoveryKey!, 'pw three'))!
    assert.ok(recovered)
    const h4 = k.handleFor(record.id, 'project')!
    assert.deepEqual(cryptoBackend.openDirect(h4, iv, sealed), Buffer.from('hello'))
    assert.equal(await k.verify(recovered, 'pw three'), true)

    // a new recovery key for the open domain
    const again = await k.setRecovery(recovered)
    assert.ok(again.recoveryKey)
    k.lockAll()
    assert.equal(cryptoBackend.liveCount(), 0, 'every handle released on lock')
  } finally {
    v.close()
  }
})
