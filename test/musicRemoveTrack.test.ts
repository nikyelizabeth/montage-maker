/**
 * PARITY-DAW-track-punch: removeTrack clip count + confirm gate (pure helpers).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { removeTrackNeedsConfirm, routingImpact, trackClipCount } from '../src/renderer/src/store/musicRemoveTrack'
import { removeTrackMessage } from '../src/renderer/src/components/music/RemoveTrackDialog'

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

type Sec = ReturnType<typeof emptyMusicSection>
const ok = (s: Sec, cmd: Parameters<typeof applyMusicCommand>[1]): Sec => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, JSON.stringify(r))
  return (r as { ok: true; section: Sec }).section
}

test('removing a group sends its tracks back to master; the original section is untouched (undo snapshot)', () => {
  let s = emptyMusicSection()
  s = ok(s, { op: 'addTrack', id: 'g1', name: 'Group 1', type: 'bus' })
  s = ok(s, { op: 'addTrack', id: 'a1', name: 'Audio 1', type: 'audio' })
  s = ok(s, { op: 'addTrack', id: 'a2', name: 'Audio 2', type: 'audio' })
  s = ok(s, { op: 'setOutput', id: 'a1', to: 'g1' })
  s = ok(s, { op: 'setOutput', id: 'a2', to: 'g1' })
  assert.deepEqual(routingImpact(s, 'g1'), { tracks: 2, sends: 0 })
  const gone = ok(s, { op: 'removeTrack', id: 'g1' })
  assert.equal(gone.tracks.some((t) => t.id === 'g1'), false)
  assert.equal(gone.tracks.find((t) => t.id === 'a1')?.output, undefined)
  assert.equal(gone.tracks.find((t) => t.id === 'a2')?.output, undefined)
  assert.equal(s.tracks.find((t) => t.id === 'a1')?.output?.to, 'g1')
  const msg = removeTrackMessage({ id: 'g1', name: 'Group 1', clips: 0, kind: 'bus', routedTracks: 2, sends: 0 })
  assert.match(msg, /2 tracks play into this group/)
})

test('removing a return drops the sends to it', () => {
  let s = emptyMusicSection()
  s = ok(s, { op: 'addTrack', id: 'r1', name: 'Return 1', type: 'aux' })
  s = ok(s, { op: 'addTrack', id: 'a1', name: 'Audio 1', type: 'audio' })
  s = ok(s, { op: 'setSend', trackId: 'a1', send: { id: 's1', to: 'r1', level: 0.5, post: true } })
  assert.deepEqual(routingImpact(s, 'r1'), { tracks: 0, sends: 1 })
  const gone = ok(s, { op: 'removeTrack', id: 'r1' })
  assert.equal(gone.tracks.some((t) => t.id === 'r1'), false)
  assert.deepEqual(gone.tracks.find((t) => t.id === 'a1')?.sends ?? [], [])
  assert.equal(s.tracks.find((t) => t.id === 'a1')?.sends?.length, 1)
  assert.match(removeTrackMessage({ id: 'r1', name: 'Return 1', clips: 0, kind: 'aux', routedTracks: 0, sends: 1 }), /1 send goes to this return/)
})

test('removeTrack clears the track from the section', () => {
  let s = emptyMusicSection()
  s = (applyMusicCommand(s, { op: 'addTrack', id: 'a1', name: 'Audio 1', type: 'audio' }) as { ok: true; section: typeof s }).section
  const gone = applyMusicCommand(s, { op: 'removeTrack', id: 'a1' })
  assert.equal(gone.ok, true)
  if (!gone.ok) return
  assert.equal(gone.section.tracks.some((t) => t.id === 'a1'), false)
})
