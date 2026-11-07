import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchingZones, pickZone, rrKey, velocityGain, normalizeZones, type SamplerZone } from '../src/shared/music/samplerZones'

const z = (id: string, lo: number, hi: number, lv: number, hv: number, rr = 0): SamplerZone => ({ id, lowNote: lo, highNote: hi, lowVel: lv, highVel: hv, rootNote: lo, rrIndex: rr })

test('key ranges and velocity layers select inclusively', () => {
  const zs = [z('lowSoft', 36, 59, 1, 63), z('lowHard', 36, 59, 64, 127), z('high', 60, 96, 1, 127)]
  assert.equal(pickZone(zs, 40, 10, 0)?.id, 'lowSoft')
  assert.equal(pickZone(zs, 40, 64, 0)?.id, 'lowHard')
  assert.equal(pickZone(zs, 59, 63, 0)?.id, 'lowSoft')
  assert.equal(pickZone(zs, 60, 127, 0)?.id, 'high')
  assert.equal(pickZone(zs, 20, 100, 0), null)
  assert.equal(pickZone(zs, 40, 0, 0), null)
})

test('round-robin cycles deterministically by rrIndex then order', () => {
  const zs = [z('b', 60, 60, 1, 127, 1), z('a', 60, 60, 1, 127, 0), z('c', 60, 60, 1, 127, 2)]
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => pickZone(zs, 60, 100, i)?.id), ['a', 'b', 'c', 'a', 'b'])
  assert.equal(rrKey(zs, 60, 100), 'a|b|c')
  assert.equal(pickZone(zs, 60, 100, -3)?.id, 'a')
  assert.equal(pickZone(zs, 60, 100, Number.NaN)?.id, 'a')
})

test('invalid zones are dropped and values clamped, never throw', () => {
  const bad = [{ id: '', lowNote: 0, highNote: 1 }, { id: 'x', lowNote: 70, highNote: 60 }, z('ok', -5, 500, 0, 999)] as SamplerZone[]
  const n = normalizeZones(bad)
  assert.equal(n.length, 1)
  assert.deepEqual([n[0].lowNote, n[0].highNote, n[0].lowVel, n[0].highVel], [0, 127, 1, 127])
  assert.equal(matchingZones(bad, 64, 64).length, 1)
})

test('velocity gain: 127 is exact unity, 0 silent, monotonic', () => {
  assert.equal(velocityGain(127), 1)
  assert.equal(velocityGain(0), 0)
  for (let v = 1; v <= 127; v++) assert.ok(velocityGain(v) >= velocityGain(v - 1))
})
