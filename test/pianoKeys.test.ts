import test from 'node:test'
import assert from 'node:assert/strict'
import { auditionKey, isBlackPitch, keyLabel, noteName, outOfScale } from '../src/shared/music/pianoKeys'

test('note names include sharps and octaves', () => {
  assert.equal(noteName(60), 'C4')
  assert.equal(noteName(70), 'A#4')
  assert.equal(noteName(0), 'C-1')
  assert.equal(noteName(127), 'G9')
  assert.equal(isBlackPitch(61), true)
  assert.equal(keyLabel(61), '')
  assert.equal(keyLabel(62), 'D4')
})

test('audition emits note on/off and ignores invalid pitches', () => {
  const seen: unknown[] = []
  assert.deepEqual(auditionKey(e => seen.push(e), 64, true), { kind: 'noteOn', pitch: 64, velocity: 96 })
  assert.deepEqual(auditionKey(e => seen.push(e), 64, false), { kind: 'noteOff', pitch: 64, velocity: 0 })
  assert.equal(auditionKey(e => seen.push(e), 128, true), null)
  assert.equal(seen.length, 2)
})

test('out of scale', () => {
  const major = [0, 2, 4, 5, 7, 9, 11]
  assert.equal(outOfScale(61, 0, major), true)
  assert.equal(outOfScale(64, 0, major), false)
})
