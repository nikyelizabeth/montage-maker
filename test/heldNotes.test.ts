import test from 'node:test'
import assert from 'node:assert/strict'
import { heldPitchesFromInputState, samePitches } from '../src/shared/heldNotes'

test('held pitches are merged, sorted and validated', () => {
  const reply = { streams: [{ heldNotes: [64, 60, 300, -1, 1.5, 'x'] }, { heldNotes: [60, 67] }, { id: 'none' }] }
  assert.deepEqual(heldPitchesFromInputState(reply), [60, 64, 67])
})
test('malformed replies give no pitches', () => {
  for (const r of [null, undefined, 5, {}, { streams: 'x' }]) assert.deepEqual(heldPitchesFromInputState(r), [])
})
test('samePitches compares in order', () => {
  assert.equal(samePitches([1, 2], [1, 2]), true)
  assert.equal(samePitches([1, 2], [2, 1]), false)
  assert.equal(samePitches([], [1]), false)
})
