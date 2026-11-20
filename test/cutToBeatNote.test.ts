import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cutToBeatNote, NO_BEATS_REASON } from '../src/renderer/src/store/musicVideo/cutToBeatRun'

// FIX-R14-cut-beat-K7-ui-review #1: one short line, zero counts left out, no jargon.
test('cut to beat note: only moved cuts', () => {
  assert.equal(cutToBeatNote('Moved 3, already on the beat 0, out of tolerance 0, refused 0'), 'Moved 3 cuts onto the beat')
  assert.equal(cutToBeatNote('Moved 1, already on the beat 2, out of tolerance 0, refused 0'), 'Moved 1 cut onto the beat')
})

test('cut to beat note: too far and blocked cuts are named, zeros left out', () => {
  assert.equal(cutToBeatNote('Moved 2, already on the beat 0, out of tolerance 1, refused 0'), 'Moved 2 cuts onto the beat · 1 too far (At most)')
  assert.equal(cutToBeatNote('Moved 0, already on the beat 0, out of tolerance 0, refused 2'), 'Moved no cuts · 2 could not move')
})

test('cut to beat note: nothing to move', () => {
  assert.equal(cutToBeatNote('Moved 0, already on the beat 3, out of tolerance 0, refused 0'), 'Nothing to move: every cut is already on the beat')
  assert.equal(cutToBeatNote('Moved 0, already on the beat 0, out of tolerance 0, refused 0'), 'Nothing to move: no cuts yet')
})

test('cut to beat note: unknown fact and no-beats reason stay short', () => {
  assert.equal(cutToBeatNote(undefined), 'Cuts moved onto the beat (Ctrl+Z undoes it).')
  assert.ok(!/refused|tolerance/.test(NO_BEATS_REASON))
  for (const s of [cutToBeatNote('Moved 12, already on the beat 4, out of tolerance 3, refused 2'), NO_BEATS_REASON]) assert.ok(s.length <= 80, s)
})
