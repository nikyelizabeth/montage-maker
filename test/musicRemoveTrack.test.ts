/**
 * PARITY-DAW-track-punch: removeTrack clip count + confirm gate (pure helpers).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { removeTrackNeedsConfirm, trackClipCount } from '../src/renderer/src/store/musicRemoveTrack'

test('empty audio track needs no confirm', () => {
  let s = emptyMusicSection()
  const add = applyMusicCommand(s, { op: 'addTrack', id: 'a1', name: 'Audio 1', type: 'audio' })
  assert.equal(add.ok, true)
  if (!add.ok) return
  s = add.section
  assert.equal(trackClipCount(s, 'a1'), 0)
  assert.equal(removeTrackNeedsConfirm(s, 'a1'), false)
})

test('audio track with a clip needs confirm', () => {
  let s = emptyMusicSection()
  s = (applyMusicCommand(s, { op: 'addTrack', id: 'a1', name: 'Audio 1', type: 'audio' }) as { ok: true; section: typeof s }).section
  const clip = {
    id: 'c1',
    start: 0,
    length: 1000,
    fadeIn: 0,
    fadeOut: 0,
    media: { kind: 'library' as const, id: 'lib-1' }
  }
  const placed = applyMusicCommand(s, { op: 'addClip', trackId: 'a1', clip })
  assert.equal(placed.ok, true)
  if (!placed.ok) return
  assert.equal(trackClipCount(placed.section, 'a1'), 1)
  assert.equal(removeTrackNeedsConfirm(placed.section, 'a1'), true)
})

test('removeTrack clears the track from the section', () => {
  let s = emptyMusicSection()
  s = (applyMusicCommand(s, { op: 'addTrack', id: 'a1', name: 'Audio 1', type: 'audio' }) as { ok: true; section: typeof s }).section
  const gone = applyMusicCommand(s, { op: 'removeTrack', id: 'a1' })
  assert.equal(gone.ok, true)
  if (!gone.ok) return
  assert.equal(gone.section.tracks.some((t) => t.id === 'a1'), false)
})
