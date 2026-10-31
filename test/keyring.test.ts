import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { APP_DOMAIN, Keyring, calibrateKdf, unwrapDomainKey } from '../src/main/keyring'
import { decryptChunked, encryptChunked } from '../src/main/chunked'

const FAST = { N: 1024, r: 8, p: 1 }
const ring = (): Keyring => {
  const k = new Keyring()
  k.setKdf(FAST)
  return k
}

test('a domain opens with its password only, and the wrap stores its cost', async () => {
  const k = ring()
  const { record, recoveryKey } = await k.create('folder', 'correct horse')
  assert.equal(recoveryKey, undefined)
  assert.deepEqual(record.wrap.kdf, FAST)
  assert.match(record.id, /^[0-9a-f]{32}$/)
  k.lock([record.id])
  assert.equal(k.isUnlocked(record.id), false)
  assert.equal(await k.unlock(record, 'wrong'), false)
  assert.equal(await k.unlock(record, 'correct horse'), true)
  assert.ok(k.keyFor(record.id))
})

test('a wrap cannot be moved to another domain', async () => {
  const k = ring()
  const a = (await k.create('folder', 'pw')).record
  const b = (await k.create('folder', 'pw')).record
  assert.equal(await unwrapDomainKey('pw', a.wrap, b.id), null)
  k.lockAll()
  assert.equal(await k.unlock({ ...b, wrap: a.wrap }, 'pw'), false)
})

test('changing the password rewraps the same key; the old password stops working', async () => {
  const k = ring()
  const { record } = await k.create('library', 'old')
  const sealed = encryptChunked(k.keyFor(record.id)!, Buffer.from(record.id, 'hex'), Buffer.from('index'))
  assert.equal(await k.changePassword(record, 'nope', 'new'), null)
  const changed = (await k.changePassword(record, 'old', 'new'))!
  assert.notEqual(changed.wrap.data, record.wrap.data)
  k.lockAll()
  assert.equal(await k.unlock(changed, 'old'), false)
  assert.equal(await k.unlock(changed, 'new'), true)
  assert.equal(decryptChunked(k.keyFor(record.id)!, sealed).toString(), 'index')
})

test('a recovery key opens its own domain only and sets a new password', async () => {
  const k = ring()
  const a = await k.create('folder', 'pa', { recovery: true })
  const b = await k.create('folder', 'pb', { recovery: true })
  assert.match(a.recoveryKey!, /^([0-9A-Z]{4}-){6}[0-9A-Z]{4}$/)
  k.lockAll()
  assert.equal(await k.recover(b.record, a.recoveryKey!, 'x'), null)
  const fixed = (await k.recover(a.record, a.recoveryKey!.toLowerCase().replace(/-/g, ' '), 'fresh'))!
  assert.ok(k.isUnlocked(a.record.id))
  assert.equal(k.isUnlocked(b.record.id), false)
  k.lockAll()
  assert.equal(await k.unlock(fixed, 'pa'), false)
  assert.equal(await k.unlock(fixed, 'fresh'), true)
  const noRecovery = k.removeRecovery(fixed)
  assert.equal(noRecovery.recovery, undefined)
  assert.equal(await k.recover(noRecovery, a.recoveryKey!, 'y'), null)
})

test('a new recovery key replaces the old one and needs the domain open', async () => {
  const k = ring()
  const { record, recoveryKey } = await k.create('project', 'pw', { recovery: true })
  const { record: r2, recoveryKey: key2 } = await k.setRecovery(record)
  assert.notEqual(key2, recoveryKey)
  k.lockAll()
  await assert.rejects(k.setRecovery(r2), /Unlock/)
  assert.equal(await k.recover(r2, recoveryKey!, 'z'), null)
  assert.ok(await k.recover(r2, key2, 'z'))
})

test('unlocking a parent never opens a child with its own password', async () => {
  const k = ring()
  const parent = (await k.create('library', 'shared')).record
  const child = (await k.create('folder', 'own', { parent: parent.id })).record
  k.lockAll()
  assert.equal(await k.unlock(child, 'own'), false, 'needs the parent open first')
  assert.equal(await k.unlock(parent, 'shared'), true)
  assert.equal(k.isUnlocked(child.id), false)
  assert.equal(await k.unlock(child, 'shared'), false)
  assert.equal(await k.unlock(child, 'own'), true)
  k.lock([parent.id])
  assert.equal(k.isUnlocked(child.id), true, 'lock affects only the domains named')
  k.lockAll()
  await assert.rejects(k.create('folder', 'x', { parent: parent.id }), /Unlock/)
})

test('locking zeroes the key and tells listeners first', async () => {
  const k = ring()
  const { record } = await k.create('folder', 'pw')
  const key = k.keyFor(record.id)!
  const seen: string[][] = []
  k.onLock((ids) => {
    assert.ok(key.some((b) => b !== 0), 'listener runs before zeroing')
    seen.push(ids)
  })
  k.onLock(() => {
    throw new Error('a broken listener must not keep the key')
  })
  k.lockAll()
  assert.deepEqual(seen, [[record.id]])
  assert.ok(key.every((b) => b === 0))
  assert.equal(k.keyFor(record.id), null)
  k.lockAll()
  assert.equal(seen.length, 1, 'nothing to lock, no event')
})

test('the app vault stands in for the App domain without its own wraps', () => {
  const k = ring()
  let dataKey: Buffer | null = null
  k.setAppKeySource(() => dataKey)
  assert.equal(k.isUnlocked(APP_DOMAIN), false)
  dataKey = randomBytes(32)
  assert.equal(k.keyFor(Buffer.alloc(16)), dataKey)
  k.lockAll()
  assert.equal(k.keyFor(APP_DOMAIN), dataKey, 'Lock all here does not lock the app vault; that has its own lock')
})

test('verify checks a password without changing the lock state', async () => {
  const k = ring()
  const { record } = await k.create('folder', 'pw')
  k.lockAll()
  assert.equal(await k.verify(record, 'pw'), true)
  assert.equal(await k.verify(record, 'no'), false)
  assert.equal(k.isUnlocked(record.id), false)
})

test('calibration picks a cost within bounds', async () => {
  Keyring.resetCalibration()
  const p = await calibrateKdf(50)
  assert.ok(p.N >= 2 ** 15 && p.N <= 2 ** 20 && (p.N & (p.N - 1)) === 0)
  assert.equal(p.r, 8)
})
