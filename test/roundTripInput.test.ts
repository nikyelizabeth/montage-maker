import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadRoundTripInput, normalizeRoundTripInput, saveRoundTripInput, type KeyValueStore } from '../src/shared/roundTripInput'

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v) } }
}

test('normalizeRoundTripInput keeps whole 1..64 and falls back to 1', () => {
  assert.equal(normalizeRoundTripInput(2), 2)
  assert.equal(normalizeRoundTripInput('3'), 3)
  for (const bad of [0, 65, 1.5, NaN, 'x', null, undefined]) assert.equal(normalizeRoundTripInput(bad), 1)
})

test('input choice is remembered per device and defaults to 1', () => {
  const s = memory()
  assert.equal(loadRoundTripInput(s, 'scarlett'), 1)
  saveRoundTripInput(s, 'scarlett', 2)
  saveRoundTripInput(s, 'other', 4)
  assert.equal(loadRoundTripInput(s, 'scarlett'), 2)
  assert.equal(loadRoundTripInput(s, 'other'), 4)
  saveRoundTripInput(s, 'scarlett', 1)
  assert.equal(loadRoundTripInput(s, 'scarlett'), 1)
  assert.equal(loadRoundTripInput(s, 'other'), 4)
})

test('corrupt storage reads as input 1', () => {
  const s = memory()
  s.data.set('mm.roundTripInput', '[1,2')
  assert.equal(loadRoundTripInput(s, 'x'), 1)
  s.data.set('mm.roundTripInput', '[3]')
  assert.equal(loadRoundTripInput(s, 'x'), 1)
})
