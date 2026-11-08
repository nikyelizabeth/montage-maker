import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicClip, type MusicSection } from '../src/shared/music/model'
import { addPoint, createEnvelope, deletePoint, envelopeOk, movePoint, snapSample } from '../src/renderer/src/components/music/envelopeEdit'
import { clipEnvelopeCommand } from '../src/renderer/src/store/musicEdits'

// MX-3b cp2: gesture helpers return the full new point list; one gesture = one setClipEnvelope command.
const L = 48000
const clip: MusicClip = { id: 'c1', media: { kind: 'project', id: 'a1' }, sourceStart: 0, length: L, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }
const section = (locked?: boolean, c: MusicClip = clip): MusicSection =>
  ({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, ...(locked ? { locked } : {}), clips: [c] }] }) as unknown as MusicSection

test('create makes a flat two-point line over the whole clip, level snapped to 0.1 dB', () => {
  assert.deepEqual(createEnvelope(L, -3.04), [{ at: 0, db: -3 }, { at: L, db: -3 }])
  assert.equal(envelopeOk(createEnvelope(L, 40), L), true, 'a level above the range is clamped, not refused')
})

test('add inserts in time order, snaps time and level, refuses at 64 points', () => {
  const base = createEnvelope(L, 0)
  const r = addPoint(base, 10100, -6.26, L, 1000)!
  assert.deepEqual(r.points.map((p) => p.at), [0, 10000, L])
  assert.equal(r.points[r.index]!.db, -6.3)
  assert.equal(envelopeOk(r.points, L), true)
  assert.equal(addPoint(Array.from({ length: 64 }, (_, i) => ({ at: i, db: 0 })), 100, 0, L, 0), null)
  assert.equal(snapSample(-5, L, 0), 0)
  assert.equal(snapSample(L + 99, L, 0), L)
})

test('move clamps between neighbours, to the clip and to the dB range', () => {
  const pts = [{ at: 0, db: 0 }, { at: 20000, db: -6 }, { at: 30000, db: 0 }, { at: L, db: 0 }]
  assert.equal(movePoint(pts, 1, 99999, -6, L, 0)[1]!.at, 30000)
  assert.equal(movePoint(pts, 1, -50, -6, L, 0)[1]!.at, 0)
  assert.equal(movePoint(pts, 3, 99999, 50, L, 0)[3]!.db, 12)
  assert.equal(movePoint(pts, 1, 20000, -200, L, 0)[1]!.db, -48, 'the view floor, still inside the stored range')
  assert.deepEqual(pts[1], { at: 20000, db: -6 }, 'input not mutated')
  assert.equal(envelopeOk(movePoint(pts, 2, 25000, -3.33, L, 500), L), true)
})

test('delete removes one point; deleting the last one removes the envelope', () => {
  const pts = [{ at: 0, db: 0 }, { at: 100, db: -6 }, { at: L, db: 0 }]
  assert.deepEqual(deletePoint(pts, 1), [{ at: 0, db: 0 }, { at: L, db: 0 }])
  assert.equal(deletePoint([{ at: 5, db: 0 }], 0), null)
})

test('each gesture is one command; undo (the previous section) restores the exact prior points; double-click removes', () => {
  const s0 = section()
  const made = applyMusicCommand(s0, clipEnvelopeCommand(clip, createEnvelope(L, -6)))
  assert.equal(made.ok, true)
  const s1 = (made as { section: MusicSection }).section
  const c1 = s1.tracks[0]!.clips![0]!
  const moved = applyMusicCommand(s1, clipEnvelopeCommand(c1, movePoint(c1.gainEnv!, 1, 40000, -12, L, 0)))
  assert.equal(moved.ok, true)
  assert.deepEqual(s1.tracks[0]!.clips![0]!.gainEnv, [{ at: 0, db: -6 }, { at: L, db: -6 }], 'the earlier section (what undo restores) is untouched')
  const cleared = applyMusicCommand((moved as { section: MusicSection }).section, clipEnvelopeCommand(c1, null))
  assert.equal(cleared.ok, true)
  assert.equal('gainEnv' in (cleared as { section: MusicSection }).section.tracks[0]!.clips![0]!, false)
  assert.equal(clipEnvelopeCommand(c1, null).op, 'setClipEnvelope')
})

test('a locked track refuses the envelope edit and changes nothing', () => {
  const r = applyMusicCommand(section(true), clipEnvelopeCommand(clip, createEnvelope(L, 0)))
  assert.equal(r.ok, false)
  assert.match((r as { reason: string }).reason, /locked/)
})
