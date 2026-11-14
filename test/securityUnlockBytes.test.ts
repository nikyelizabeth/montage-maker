import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setClock, setDataDir, setSealer } from '../src/main/platform'
import { __resetForTests, __settled, getSecurityState, initSecurity, isLocked, lock, setMaster, setPrimary, unlock } from '../src/main/security'
import { secretFromDigits, secretFromRaw } from '../src/shared/secretBytes'

// Secrets as bytes (SEC-secrets-as-bytes cp2): the lock-screen unlock takes Uint8Array and wipes it afterwards.
setSealer({
  available: () => true,
  seal: (t) => Buffer.from('SEAL' + Buffer.from(t).toString('base64')),
  unseal: (b) => Buffer.from(b.toString().slice(4), 'base64').toString()
})
setClock(() => 1_800_000_000_000)

const hooks = { onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {} }
const fresh = (): void => {
  setDataDir(mkdtempSync(path.join(os.tmpdir(), 'mm-secbytes-')))
  __resetForTests()
  initSecurity(hooks)
}
const restart = async (): Promise<void> => {
  await __settled()
  __resetForTests()
  initSecurity(hooks)
}
const zeroed = (b: Uint8Array): boolean => b.every((x) => x === 0)

test('a PIN as bytes unlocks, sets the PIN length, and the buffer is zeroed on success and on failure', async () => {
  fresh()
  assert.equal((await setPrimary('', 'pin', '482913')).ok, true)
  lock()
  await restart()
  const wrong = secretFromDigits([0, 0, 0, 0, 0, 0])
  assert.equal((await unlock('primary', wrong)).ok, false)
  assert.ok(zeroed(wrong), 'wrong PIN bytes are zeroed')
  const right = secretFromDigits([4, 8, 2, 9, 1, 3])
  assert.equal((await unlock('primary', right)).ok, true)
  assert.ok(zeroed(right), 'right PIN bytes are zeroed')
  assert.equal(isLocked(), false)
  assert.equal(getSecurityState().pinLength, 6)
})

test('a password typed with non-ASCII text matches whether sent as text or as raw UTF-8 bytes (NFKC applied in main)', async () => {
  fresh()
  const typed = 'pässwörd １２３ long enough' // fullwidth digits: NFKC changes them
  assert.equal((await setPrimary('', 'password', typed)).ok, true)
  lock()
  await restart()
  const bytes = secretFromRaw(typed)
  assert.equal((await unlock('primary', bytes)).ok, true)
  assert.ok(zeroed(bytes))
  lock()
  await restart()
  assert.equal((await unlock('primary', typed)).ok, true, 'text still works')
  lock()
  await restart()
  const wrong = secretFromRaw(typed + 'x')
  assert.equal((await unlock('primary', wrong)).ok, false)
  assert.ok(zeroed(wrong))
})

test('a master password as bytes unlocks and is zeroed', async () => {
  fresh()
  assert.equal((await setPrimary('', 'pin', '482913')).ok, true)
  assert.equal((await setMaster('482913', 'a long master pw')).ok, true)
  lock()
  await restart()
  const bad = secretFromRaw('not the master')
  assert.equal((await unlock('master', bad)).ok, false)
  assert.ok(zeroed(bad))
  const good = secretFromRaw('a long master pw')
  assert.equal((await unlock('master', good)).ok, true)
  assert.ok(zeroed(good))
})
