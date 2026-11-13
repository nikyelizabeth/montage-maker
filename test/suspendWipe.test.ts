import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Keyring } from '../src/main/keyring'
import { bindSuspendWipe } from '../src/main/suspendWipe'

const rec = async (k: Keyring) => (await k.create('folder', 'pw')).record

test('suspend zeroes every key in the same tick, then the orderly lock runs', async () => {
  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const r = await rec(k)
  const key = k.keyFor(r.id)!
  assert.ok(key && key.some((b) => b !== 0))
  const power = new EventEmitter()
  const order: string[] = []
  bindSuspendWipe(power, {
    zeroKeys: () => { k.zeroAll(); order.push('wipe') },
    orderlyLock: () => { order.push(k.isUnlocked(r.id) ? 'lock-with-key' : 'lock'); },
    onSuspend: () => order.push('pause')
  })
  power.emit('suspend')
  assert.deepEqual(order, ['wipe', 'pause', 'lock'])
  assert.equal(k.isUnlocked(r.id), false)
  assert.ok(key.every((b) => b === 0), 'key bytes are zero')
})

test('lock-screen runs the orderly lock only (no forced wipe)', async () => {
  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const r = await rec(k)
  const power = new EventEmitter()
  let locked = 0
  bindSuspendWipe(power, { zeroKeys: () => k.zeroAll(), orderlyLock: () => { locked++ } })
  power.emit('lock-screen')
  assert.equal(locked, 1)
  assert.equal(k.isUnlocked(r.id), true)
})

test('a failing wipe still lets the orderly lock run', () => {
  const power = new EventEmitter()
  let locked = false
  bindSuspendWipe(power, { zeroKeys: () => { throw new Error('x') }, orderlyLock: () => { locked = true } })
  assert.throws(() => power.emit('suspend'))
  assert.equal(locked, true)
})
