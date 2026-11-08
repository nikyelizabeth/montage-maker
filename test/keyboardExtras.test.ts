import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BEND_CENTER, BEND_MAX, assistPitch, bendFromPosition, chordName, inKey, keyScaleFor, modFromPosition, octaveFromRangeFraction, parseScaleAssist, rangeWindow
} from '../src/shared/music/keyboardExtras'
import { screenNoteToMessages } from '../src/shared/screenNote'

test('bend wheel maps to 14-bit and springs to centre', () => {
  assert.equal(bendFromPosition(0), BEND_CENTER)
  assert.equal(bendFromPosition(-1), 0)
  assert.equal(bendFromPosition(1), BEND_MAX)
  assert.equal(bendFromPosition(9), BEND_MAX)
  assert.equal(bendFromPosition(NaN), BEND_CENTER)
  for (const p of [-1, -0.3, 0, 0.7, 1]) assert.ok(screenNoteToMessages([{ kind: 'bend', value: bendFromPosition(p) }]))
})
test('mod wheel maps to CC1 range', () => {
  assert.equal(modFromPosition(0), 0)
  assert.equal(modFromPosition(1), 127)
  assert.equal(modFromPosition(-4), 0)
  assert.equal(modFromPosition(NaN), 0)
  assert.ok(screenNoteToMessages([{ kind: 'cc', controller: 1, value: modFromPosition(0.5) }]))
})
test('range bar window and octave click', () => {
  const w = rangeWindow(21, 88)
  assert.equal(w.left, 0)
  assert.ok(Math.abs(w.width - 1) < 1e-9)
  assert.ok(rangeWindow(60, 36).left > 0.4)
  assert.equal(octaveFromRangeFraction(0), 0)
  assert.equal(octaveFromRangeFraction(1), 8)
  assert.equal(octaveFromRangeFraction(NaN), octaveFromRangeFraction(0.5))
})
test('scale assist: dim leaves pitch, snap moves out-of-key notes in range', () => {
  const c = keyScaleFor(0, 'major')
  assert.equal(inKey(61, c), false)
  assert.equal(inKey(62, c), true)
  assert.equal(assistPitch(61, 'dim', c), 61)
  assert.equal(assistPitch(61, 'off', c), 61)
  assert.equal(assistPitch(61, 'snap', c), 60)
  assert.equal(assistPitch(60, 'snap', c), 60)
  assert.equal(parseScaleAssist('bogus'), 'off')
  assert.equal(parseScaleAssist('snap'), 'snap')
})
test('chord readout names triads and sevenths in any inversion', () => {
  assert.equal(chordName([60, 64, 67]), 'C maj')
  assert.equal(chordName([64, 67, 72]), 'C maj')
  assert.equal(chordName([57, 60, 64, 67]), 'A min7')
  assert.equal(chordName([60, 63, 66]), 'C dim')
  assert.equal(chordName([60, 62]), null)
  assert.equal(chordName([60, 61, 62]), null)
})
