import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  abRepeatDecision,
  closePlayerDecision,
  kindName,
  playlistTotal,
  queueRowDurationLabel,
  queueRowMeta
} from '../src/renderer/src/components/mediaPlayerComplexityHelpers'
import { AB_HELP } from '../src/shared/player'

test('playlistTotal sums known lengths and ignores unknowns', () => {
  assert.equal(playlistTotal([]), '')
  assert.equal(playlistTotal([null, undefined, 0, NaN]), '')
  assert.equal(playlistTotal([1.5, null, 2.5]), '0:04')
})

test('kindName maps media kinds', () => {
  assert.equal(kindName('image'), 'Picture')
  assert.equal(kindName('gif'), 'GIF')
  assert.equal(kindName('audio'), 'Audio')
  assert.equal(kindName('video'), 'Video')
  assert.equal(kindName('other'), 'Video')
})

test('abRepeatDecision covers noop/off/note/on', () => {
  assert.deepEqual(abRepeatDecision({ timed: false, abOn: false, markA: 1, markB: 2, abValid: true }), { type: 'noop' })
  assert.deepEqual(abRepeatDecision({ timed: true, abOn: true, markA: 1, markB: 2, abValid: true }), { type: 'off' })
  assert.deepEqual(abRepeatDecision({ timed: true, abOn: false, markA: null, markB: null, abValid: false }), {
    type: 'note',
    text: AB_HELP
  })
  assert.deepEqual(abRepeatDecision({ timed: true, abOn: false, markA: 9, markB: null, abValid: false }), {
    type: 'note',
    text: 'The In mark is at the very end, so there is nothing to repeat. Mark an earlier In.'
  })
  assert.deepEqual(abRepeatDecision({ timed: true, abOn: false, markA: 2, markB: 1, abValid: false }), {
    type: 'note',
    text: 'The Out mark is at or before the In mark. Mark the Out again after the In, then switch A-B repeat on.'
  })
  assert.deepEqual(abRepeatDecision({ timed: true, abOn: false, markA: 1, markB: 2, abValid: true }), { type: 'on' })
})

test('closePlayerDecision priority cascade', () => {
  assert.equal(closePlayerDecision({ fullscreen: true, menuOpen: true, pickOpen: true, showQueue: true, onPage: false, comparing: true }).type, 'exitFullscreen')
  assert.equal(closePlayerDecision({ fullscreen: false, menuOpen: true, pickOpen: true, showQueue: true, onPage: false, comparing: true }).type, 'closeMenu')
  assert.equal(closePlayerDecision({ fullscreen: false, menuOpen: false, pickOpen: true, showQueue: true, onPage: false, comparing: true }).type, 'closePick')
  assert.equal(closePlayerDecision({ fullscreen: false, menuOpen: false, pickOpen: false, showQueue: true, onPage: false, comparing: true }).type, 'closeQueue')
  assert.equal(closePlayerDecision({ fullscreen: false, menuOpen: false, pickOpen: false, showQueue: true, onPage: true, comparing: true }).type, 'exitCompare')
  assert.equal(closePlayerDecision({ fullscreen: false, menuOpen: false, pickOpen: false, showQueue: false, onPage: false, comparing: false }).type, 'close')
})

test('queueRowMeta prefers size then extension', () => {
  assert.equal(queueRowMeta({ kind: 'video', path: 'a.mp4', width: 1920, height: 1080, protectedPath: false }), 'Video · 1920×1080')
  assert.equal(queueRowMeta({ kind: 'audio', path: 'a.wav', width: null, height: null, protectedPath: false }), 'Audio · WAV')
  assert.equal(queueRowMeta({ kind: 'audio', path: 'a.wav', width: null, height: null, protectedPath: true }), 'Audio')
})

test('queueRowDurationLabel variant and window layouts', () => {
  assert.equal(queueRowDurationLabel({ variant: true, isCurrent: true, currentDur: 12, stored: 3 }), '0:12')
  assert.equal(queueRowDurationLabel({ variant: true, isCurrent: false, currentDur: 12, stored: 3 }), '0:03')
  assert.equal(queueRowDurationLabel({ variant: true, isCurrent: false, currentDur: 12, stored: undefined }), '–')
  assert.equal(queueRowDurationLabel({ variant: false, isCurrent: true, currentDur: 5, stored: 9 }), '0:05')
  assert.equal(queueRowDurationLabel({ variant: false, isCurrent: false, currentDur: 5, stored: 9 }), null)
})
