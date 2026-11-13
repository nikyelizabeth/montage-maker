import test from 'node:test'
import assert from 'node:assert/strict'
import { LABS_FLAGS } from '../src/shared/flags'
import {
  clearEditGroups,
  EDIT_GROUPS_LABS_ID,
  editGroupIdForTrack,
  linkTracksForEditGroup,
  listEditGroups,
  parallelGroupClips,
  planGroupFades,
  planGroupMove,
  planGroupRemove,
  planGroupSplit,
  planGroupTrim,
  trackIdsForClips,
  unlinkTrackFromEditGroup
} from '../src/shared/music/editGroups'
import { applyMusicCommand, emptyMusicSection, type MusicClip, type MusicSection } from '../src/shared/music/model'

function audioClip(id: string, start: number, length: number, sourceStart = 0): MusicClip {
  return {
    id,
    media: { kind: 'music', id: 'm1' },
    start,
    sourceStart,
    length,
    fadeIn: 0,
    fadeOut: 0,
    gainDb: 0,
    anchor: 'musical'
  }
}

function sectionWithTwoAligned(): MusicSection {
  const s = emptyMusicSection(48000)
  return {
    ...s,
    tracks: [
      { id: 't1', type: 'audio', name: 'Kick', gainDb: 0, pan: 0, mute: false, solo: false, clips: [audioClip('c1', 1000, 5000, 100)] },
      { id: 't2', type: 'audio', name: 'OH', gainDb: 0, pan: 0, mute: false, solo: false, clips: [audioClip('c2', 1000, 5000, 100)] },
      { id: 't3', type: 'audio', name: 'Other', gainDb: 0, pan: 0, mute: false, solo: false, clips: [audioClip('c3', 2000, 1000, 0)] }
    ]
  }
}

test('labs.editGroups is listed and defaults off', () => {
  assert.equal(EDIT_GROUPS_LABS_ID, 'labs.editGroups')
  const flag = LABS_FLAGS.find((f) => f.id === EDIT_GROUPS_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
})

test('linkTracksForEditGroup requires two tracks and supports unlink', () => {
  clearEditGroups()
  assert.equal(linkTracksForEditGroup(['t1']), null)
  const gid = linkTracksForEditGroup(['t1', 't2', 't1'])
  assert.ok(gid)
  assert.equal(editGroupIdForTrack('t1'), gid)
  assert.equal(editGroupIdForTrack('t2'), gid)
  assert.deepEqual(listEditGroups()[0]!.trackIds.slice().sort(), ['t1', 't2'])
  unlinkTrackFromEditGroup('t1')
  assert.equal(listEditGroups().length, 0)
  assert.equal(editGroupIdForTrack('t2'), null)
})

test('parallelGroupClips matches phase-aligned mates only', () => {
  clearEditGroups()
  const s = sectionWithTwoAligned()
  const primary = s.tracks[0]!.clips![0]!
  const peers = parallelGroupClips(s, primary, ['t1', 't2', 't3'])
  assert.deepEqual(
    peers.map((c) => c.id),
    ['c2']
  )
})

test('planGroupMove batches delta across group when enabled', () => {
  clearEditGroups()
  linkTracksForEditGroup(['t1', 't2'])
  const s = sectionWithTwoAligned()
  const cmd = planGroupMove(s, 'c1', 1500, { enabled: true })
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  assert.equal(cmd.label, 'Move grouped clips')
  assert.equal(cmd.commands.length, 2)
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.section.tracks[0]!.clips![0]!.start, 1500)
  assert.equal(r.section.tracks[1]!.clips![0]!.start, 1500)
  assert.equal(r.section.tracks[2]!.clips![0]!.start, 2000)
})

test('planGroupMove stays single when Labs disabled or cross-track', () => {
  clearEditGroups()
  linkTracksForEditGroup(['t1', 't2'])
  const s = sectionWithTwoAligned()
  const off = planGroupMove(s, 'c1', 1500, { enabled: false })
  assert.equal(off.op, 'moveClip')
  const cross = planGroupMove(s, 'c1', 1500, { trackId: 't3', enabled: true })
  assert.equal(cross.op, 'moveClip')
})

test('planGroupTrim / planGroupFades / planGroupRemove / planGroupSplit are one undo each', () => {
  clearEditGroups()
  linkTracksForEditGroup(['t1', 't2'])
  let s = sectionWithTwoAligned()

  const trim = planGroupTrim(s, 'c1', { start: 1200, sourceStart: 300, length: 4600 }, true)
  assert.equal(trim.op, 'batch')
  let r = applyMusicCommand(s, trim)
  assert.ok(r.ok)
  if (!r.ok) return
  s = r.section
  assert.equal(s.tracks[0]!.clips![0]!.start, 1200)
  assert.equal(s.tracks[1]!.clips![0]!.start, 1200)
  assert.equal(s.tracks[0]!.clips![0]!.length, 4600)
  assert.equal(s.tracks[1]!.clips![0]!.length, 4600)

  const fades = planGroupFades(s, 'c1', 100, 200, true)
  assert.equal(fades.op, 'batch')
  r = applyMusicCommand(s, fades)
  assert.ok(r.ok)
  if (!r.ok) return
  s = r.section
  assert.equal(s.tracks[0]!.clips![0]!.fadeIn, 100)
  assert.equal(s.tracks[1]!.clips![0]!.fadeOut, 200)

  let n = 0
  const split = planGroupSplit(s, 'c1', 2000, () => `n${++n}`, true)
  assert.equal(split.op, 'batch')
  if (split.op === 'batch') assert.equal(split.commands.length, 2)
  r = applyMusicCommand(s, split)
  assert.ok(r.ok)
  if (!r.ok) return
  s = r.section
  assert.equal((s.tracks[0]!.clips ?? []).length, 2)
  assert.equal((s.tracks[1]!.clips ?? []).length, 2)

  // Re-align two short clips for delete expansion
  clearEditGroups()
  linkTracksForEditGroup(['t1', 't2'])
  s = sectionWithTwoAligned()
  const del = planGroupRemove(s, ['c1'], true)
  assert.equal(del.op, 'batch')
  r = applyMusicCommand(s, del)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal((r.section.tracks[0]!.clips ?? []).length, 0)
  assert.equal((r.section.tracks[1]!.clips ?? []).length, 0)
  assert.equal((r.section.tracks[2]!.clips ?? []).length, 1)
})

test('Inspector fade path: planGroupFades batches linked pair; Labs off stays single', () => {
  // MusicInspector commits via arrangementApplyGroupFades → planGroupFades(..., labsOn)
  clearEditGroups()
  linkTracksForEditGroup(['t1', 't2'])
  const s = sectionWithTwoAligned()
  const sampleRate = 48000
  const fadeIn = Math.round(0.01 * sampleRate)
  const fadeOut = Math.round(0.02 * sampleRate)

  const off = planGroupFades(s, 'c1', fadeIn, fadeOut, false)
  assert.equal(off.op, 'setClipFades')

  const on = planGroupFades(s, 'c1', fadeIn, fadeOut, true)
  assert.equal(on.op, 'batch')
  if (on.op !== 'batch') return
  assert.equal(on.label, 'Fade grouped clips')
  assert.equal(on.commands.length, 2)
  const r = applyMusicCommand(s, on)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.section.tracks[0]!.clips![0]!.fadeIn, fadeIn)
  assert.equal(r.section.tracks[0]!.clips![0]!.fadeOut, fadeOut)
  assert.equal(r.section.tracks[1]!.clips![0]!.fadeIn, fadeIn)
  assert.equal(r.section.tracks[1]!.clips![0]!.fadeOut, fadeOut)
  assert.equal(r.section.tracks[2]!.clips![0]!.fadeIn, 0)
})

test('trackIdsForClips collects unique tracks', () => {
  const s = sectionWithTwoAligned()
  assert.deepEqual(trackIdsForClips(s, ['c1', 'c2', 'c1']).sort(), ['t1', 't2'])
})
