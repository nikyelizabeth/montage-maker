import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { JsCryptoBackend, cryptoBackend, installCryptoBackend, type CryptoBackend } from '../src/main/vault/cryptoBackend'
import { selectCryptoBackend } from '../src/main/vault/selectBackend'
import { VaultClient } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const hasVault = process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)'

test('facade refuses a swap while a handle is live and keeps the old backend', () => {
  const dom = randomBytes(16).toString('hex')
  const h = cryptoBackend.adopt(dom, randomBytes(32))
  assert.equal(cryptoBackend.liveCount(), 1)
  assert.throws(() => installCryptoBackend(new JsCryptoBackend()), /still live/)
  assert.equal(cryptoBackend.isLive(h), true)
  cryptoBackend.revoke(dom)
  assert.equal(cryptoBackend.liveCount(), 0)
})

test('vault unavailable: no fallback unless the user accepted; declined aborts without installing', async () => {
  const log: string[] = []
  const installed: CryptoBackend[] = []
  const base = {
    launch: async (): Promise<VaultClient> => { throw new Error('mm-vault did not become ready') },
    log: (l: string) => log.push(l),
    install: (b: CryptoBackend) => { installed.push(b) },
  }
  await assert.rejects(selectCryptoBackend({ ...base, confirmJsFallback: async () => false }), /fallback was not accepted/)
  await assert.rejects(selectCryptoBackend({ ...base, confirmJsFallback: async () => { throw new Error('dialog closed') } }), /fallback was not accepted/)
  assert.equal(installed.length, 0)
  const r = await selectCryptoBackend({ ...base, confirmJsFallback: async () => true })
  assert.equal(r.backend, 'js')
  assert.equal(installed.length, 0, 'accepting the fallback keeps the current JS backend')
  assert.ok(log.some((l) => l.includes('ACCEPTED')), 'the downgrade is logged')
})

test('vault available: installs the vault backend that round-trips a chunk', { skip: hasVault }, async () => {
  const installed: CryptoBackend[] = []
  let client: VaultClient | undefined
  const r = await selectCryptoBackend({
    launch: async () => (client = await VaultClient.launch(EXE)),
    confirmJsFallback: async () => assert.fail('must not ask when the vault starts'),
    log: () => {},
    install: (b) => { installed.push(b) },
  })
  assert.equal(r.backend, 'vault')
  assert.equal(installed.length, 1)
  const b = installed[0]
  assert.equal(b.name, 'vault')
  const dom = randomBytes(16).toString('hex')
  const h = b.adopt(dom, randomBytes(32))
  const iv = randomBytes(12)
  const plain = randomBytes(1000)
  assert.deepEqual(b.openDirect(h, iv, b.sealDirect(h, iv, plain)), plain)
  b.revoke(dom)
  assert.equal(b.liveCount(), 0)
  client!.close()
})
