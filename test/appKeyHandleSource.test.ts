import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Keyring } from '../src/main/keyring'
import { cryptoBackend } from '../src/main/vault/cryptoBackend'

const APP = '00000000000000000000000000000000'

test('keyring app-key source may be a handle: handleFor returns it, keyFor never exposes bytes', () => {
  const k = new Keyring()
  const h = cryptoBackend.leaseCopy(APP, randomBytes(32))
  try {
    k.setAppKeySource(() => h)
    assert.equal(k.keyFor(APP, 'area'), null, 'a handle is not a raw key')
    assert.equal(k.handleFor(APP, 'area'), h, 'the same handle comes back, no adopt copy')
    assert.equal(k.handleFor(APP, 'project'), null, 'scope rules unchanged')
    k.setAppKeySource(() => null)
    assert.equal(k.handleFor(APP, 'area'), null)
  } finally {
    cryptoBackend.release(h)
  }
})

test('keyring app-key source as a Buffer still works (JS path)', () => {
  const k = new Keyring()
  const raw = randomBytes(32)
  k.setAppKeySource(() => raw)
  assert.equal(k.keyFor(APP, 'area'), raw)
  assert.ok(k.handleFor(APP, 'area'))
})
