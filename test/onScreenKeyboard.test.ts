import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HeldNotes, adjustPrefs, DEFAULT_PREFS, isTypingTarget, parsePrefs, pitchForKey, velocityAt, type NoteEvent } from '../src/shared/music/onScreenKeyboard'

test('computer key map and octave shift', () => {
  assert.equal(pitchForKey('a', 4), 60)
  assert.equal(pitchForKey('W', 4), 61)
  assert.equal(pitchForKey("'", 4), 77)
  assert.equal(pitchForKey('a', 5), 72)
  assert.equal(pitchForKey('q', 4), null)
  assert.equal(pitchForKey(';', 8), 124)
  assert.equal(adjustPrefs(DEFAULT_PREFS, 'x')?.octave, 5)
  assert.equal(adjustPrefs(DEFAULT_PREFS, 'z')?.octave, 3)
  assert.equal(adjustPrefs({ ...DEFAULT_PREFS, octave: 0 }, 'z')?.octave, 0)
  assert.equal(adjustPrefs(DEFAULT_PREFS, 'v')?.velocity, 104)
  assert.equal(adjustPrefs(DEFAULT_PREFS, 'q'), null)
})

test('no notes while typing in a text field', () => {
  assert.equal(isTypingTarget({ tagName: 'input' }), true)
  assert.equal(isTypingTarget({ tagName: 'TEXTAREA' }), true)
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isTypingTarget({ tagName: 'BUTTON' }), false)
  assert.equal(isTypingTarget(null), false)
})

test('note-on/off pairing: releaseAll on blur leaves no stuck notes', () => {
  const ev: NoteEvent[] = []
  const h = new HeldNotes(e => ev.push(e))
  h.press('kb:a', 60, 100)
  h.press('kb:a', 60, 100)
  h.press('ptr:1', 64, 90)
  assert.deepEqual(h.pitches(), [60, 64])
  h.release('kb:a')
  h.release('kb:a')
  h.releaseAll()
  assert.equal(ev.filter(e => e.kind === 'noteOn').length, 2)
  assert.equal(ev.filter(e => e.kind === 'noteOff').length, 2)
  assert.deepEqual(h.pitches(), [])
})

test('velocity modes and prefs parsing', () => {
  assert.equal(velocityAt('fixed', 96, 0), 96)
  assert.ok(velocityAt('position', 96, 1) > velocityAt('position', 96, 0))
  assert.ok(velocityAt('curve', 96, 0.5) < velocityAt('position', 96, 0.5))
  assert.deepEqual(parsePrefs({ octave: 99, velocity: 0, velocityMode: 'x' }), { ...DEFAULT_PREFS, octave: 8, velocity: 1 })
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS)
})
