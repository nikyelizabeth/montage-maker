import test from 'node:test'
import assert from 'node:assert/strict'
import { addKeyInGap, moveKey, RAMP_PRESETS, rampOutcome, removeKeyAt, startKeys } from '../src/renderer/src/components/speedRampMath'
import { cleanRamp } from '../src/shared/montage/speed'

test('every preset is a valid ramp for any clip length', () => {
  for (const p of RAMP_PRESETS) for (const play of [0.5, 4, 30]) assert.ok(cleanRamp(p.keys(play)), `${p.id} @ ${play}`)
})

test('startKeys: constant speed gives a flat (not yet valid) draft; a ramp is copied', () => {
  const flat = startKeys({ speed: 2 }, 4)
  assert.deepEqual(flat, [{ t: 0, speed: 2 }, { t: 4, speed: 2 }])
  assert.equal(cleanRamp(flat), undefined)
  const r = [{ t: 0, speed: 1 }, { t: 4, speed: 2 }]
  const s = startKeys({ ramp: r }, 4)
  assert.deepEqual(s, r)
  assert.notEqual(s[0], r[0])
})

test('moveKey keeps order, first key at 0 and speed in range', () => {
  const k = [{ t: 0, speed: 1 }, { t: 2, speed: 1 }, { t: 4, speed: 1 }]
  assert.deepEqual(moveKey(k, 1, 9, 9)[1], { t: 3.99, speed: 4 })
  assert.deepEqual(moveKey(k, 0, 1, 0)[0], { t: 0, speed: 0.25 })
})

test('add / remove key', () => {
  const k = [{ t: 0, speed: 1 }, { t: 4, speed: 3 }]
  const a = addKeyInGap(k)!
  assert.deepEqual(a[1], { t: 2, speed: 2 })
  assert.equal(removeKeyAt(a, 1).length, 2)
  assert.equal(removeKeyAt(k, 0).length, 2)
  assert.equal(addKeyInGap(Array.from({ length: 32 }, (_, i) => ({ t: i, speed: 1 }))), null)
})

test('rampOutcome: ripple refits the length for the same source; no ripple keeps the length', () => {
  const ramp = [{ t: 0, speed: 2 }, { t: 10, speed: 2 }]
  const keys = [{ t: 0, speed: 1 }, { t: 10, speed: 2 }]
  assert.ok(Math.abs(rampOutcome({ speed: 1 }, 4, keys, true).sourceBefore - 4) < 1e-9)
  const rip = rampOutcome({ speed: 1 }, 4, keys, true)
  assert.ok(rip.valid && rip.playAfter < 4 && rip.playAfter > 2)
  const keep = rampOutcome({ speed: 1 }, 4, keys, false)
  assert.equal(keep.playAfter, 4)
  assert.ok(keep.sourceAfter > 4)
  assert.equal(rampOutcome({ speed: 1 }, 4, [{ t: 0, speed: 2 }, { t: 4, speed: 2 }], true).valid, false)
  void ramp
})
