import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, emptyMusicSection, readMusic, type MusicClip, type MusicCommand, type MusicSection } from '../src/shared/music/model'

// DAW-CARRY-3b: the Music Inspector's clip edits (split at playhead, duplicate, slip, clip gain, fades) as pure command mapping.
const edits = await import('../src/renderer/src/store/musicEdits')

const clip = (id: string, over: Partial<MusicClip> = {}): MusicClip => ({
  id, media: { kind: 'project', id: 'a1' }, sourceStart: 0, length: 48000, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0, ...over
})
const section = (clips: MusicClip[], extra: object = {}): MusicSection =>
  ({
    ...emptyMusicSection(),
    ...extra,
    tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, color: '#f00', clips }]
  }) as unknown as MusicSection
const clipsOf = (s: MusicSection): MusicClip[] => s.tracks[0]!.clips ?? []
const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const refusal = (s: MusicSection, cmd: MusicCommand): string => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, false)
  return (r as { reason: string }).reason
}

test('each clip edit maps to one command with its undo name', () => {
  const c = clip('c1', { start: 1000, length: 4000 })
  assert.deepEqual(edits.splitClipCommand(c, 2500, 'c2'), { op: 'splitClip', id: 'c1', at: 2500, newId: 'c2' })
  assert.deepEqual(edits.duplicateClipCommand(c, 'c2'), { op: 'duplicateClip', id: 'c1', newId: 'c2', start: 5000 })
  assert.deepEqual(edits.slipClipCommand(c, 480), { op: 'slipClip', id: 'c1', sourceStart: 480 })
  assert.deepEqual(edits.clipGainCommand(c, -6), { op: 'setClipGain', id: 'c1', gainDb: -6 })
  assert.deepEqual(edits.clipFadesCommand(c, 480, 960), { op: 'setClipFades', id: 'c1', fadeIn: 480, fadeOut: 960 })
  assert.deepEqual(
    [edits.splitClipCommand(c, 2500, 'c2'), edits.duplicateClipCommand(c, 'c2'), edits.slipClipCommand(c, 1), edits.clipGainCommand(c, 0), edits.clipFadesCommand(c, 0, 0)].map(commandLabel),
    ['Split clip', 'Duplicate clip', 'Slip clip', 'Change clip gain', 'Change clip fades']
  )
  assert.notEqual(edits.newClipId(), edits.newClipId())
})

test('Split at playhead is offered only strictly inside the clip', () => {
  const c = clip('c1', { start: 1000, length: 4000 })
  assert.equal(edits.playheadInsideClip(c, 1000), false, 'the start cannot be cut')
  assert.equal(edits.playheadInsideClip(c, 5000), false, 'the end cannot be cut')
  assert.equal(edits.playheadInsideClip(c, 1001), true)
  assert.equal(edits.playheadInsideClip(c, 4999), true)
})

test('split at the playhead makes two clips; undo leaves the prior state exactly as it was', () => {
  const before = section([clip('c1', { fadeOut: 4800, gainDb: -3 })])
  const snapshot = JSON.parse(JSON.stringify(before))
  const after = apply(before, edits.splitClipCommand(clip('c1'), 12000, 'c2'))
  const [left, right] = clipsOf(after)
  assert.deepEqual([left!.id, left!.start, left!.length, left!.fadeOut], ['c1', 0, 12000, 0])
  assert.deepEqual([right!.id, right!.start, right!.sourceStart, right!.length, right!.fadeOut, right!.gainDb], ['c2', 12000, 12000, 36000, 4800, -3])
  assert.deepEqual(before, snapshot, 'the prior state (what undo returns to) is not changed by the command')
})

test('duplicate copies the clip right after itself on the same track', () => {
  const before = section([clip('c1', { sourceStart: 960, fadeIn: 480 })])
  const snapshot = JSON.parse(JSON.stringify(before))
  const after = apply(before, edits.duplicateClipCommand(clip('c1', { length: 48000 }), 'c2'))
  const copy = clipsOf(after)[1]!
  assert.deepEqual([copy.id, copy.start, copy.sourceStart, copy.length, copy.fadeIn], ['c2', 48000, 960, 48000, 480])
  assert.deepEqual(before, snapshot)
})

test('slip, clip gain and fades each change only their own fields, and undo restores them', () => {
  const before = section([clip('c1', { sourceStart: 100, gainDb: 0, fadeIn: 0, fadeOut: 0 })])
  const snapshot = JSON.parse(JSON.stringify(before))
  const c = clip('c1', { sourceStart: 100 })
  const slipped = apply(before, edits.slipClipCommand(c, 480))
  assert.deepEqual({ ...clipsOf(slipped)[0], sourceStart: 100 }, clipsOf(before)[0], 'only sourceStart changed')
  assert.equal(clipsOf(slipped)[0]!.sourceStart, 480)
  const gained = apply(before, edits.clipGainCommand(c, -6))
  assert.equal(clipsOf(gained)[0]!.gainDb, -6)
  assert.equal(clipsOf(gained)[0]!.sourceStart, 100)
  const faded = apply(before, edits.clipFadesCommand(c, 480, 960))
  assert.deepEqual([clipsOf(faded)[0]!.fadeIn, clipsOf(faded)[0]!.fadeOut], [480, 960])
  assert.deepEqual(before, snapshot)
})

test('refused edits name the reason and leave the section unchanged', () => {
  const before = section([clip('c1', { length: 48000 }), clip('c2', { start: 96000 })])
  const snapshot = JSON.parse(JSON.stringify(before))
  const c1 = clip('c1', { length: 48000 })
  assert.equal(refusal(before, edits.splitClipCommand(c1, 0, 'c3')), 'split point is not inside the clip')
  assert.equal(refusal(before, edits.splitClipCommand(c1, 48000, 'c3')), 'split point is not inside the clip')
  assert.equal(refusal(before, edits.splitClipCommand(c1, 12000, 'c2')), 'a clip with this id exists')
  assert.equal(refusal(before, edits.duplicateClipCommand(c1, 'c2')), 'a clip with this id exists')
  assert.equal(refusal(before, edits.clipFadesCommand(c1, 40000, 20000)), 'fades are longer than the clip')
  assert.equal(refusal(before, edits.clipGainCommand(c1, 30)), 'clip gain out of range')
  assert.deepEqual(before, snapshot)
})

test('split and duplicate results survive save and reopen, with unknown fields kept', () => {
  const before = section([clip('c1', { warp: { mode: 'x' } } as Partial<MusicClip>)], { future: { a: [1, { b: 2 }] } })
  let s = apply(before, edits.splitClipCommand(clip('c1'), 12000, 'c2'))
  s = apply(s, edits.duplicateClipCommand(clip('c2', { start: 12000, length: 36000 }), 'c3'))
  const reopened = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(reopened.status, 'ok')
  const back = (reopened as { section: MusicSection }).section
  assert.deepEqual(clipsOf(back).map((c) => [c.id, c.start, c.length]), [['c1', 0, 12000], ['c2', 12000, 36000], ['c3', 48000, 36000]])
  assert.deepEqual(back.future, { a: [1, { b: 2 }] })
  assert.deepEqual((clipsOf(back)[1] as MusicClip & { warp?: unknown }).warp, { mode: 'x' })
})

// DAW-CARRY-3b1: the arrangement keys. S splits and Mod+D duplicates; Shift/Alt variants and Ctrl+S (save) are not clip edits.
test('clip edit keys: S splits, Mod+D duplicates, nothing else', () => {
  const k = (key: string, m: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean } = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...m })
  assert.equal(edits.clipEditKeyAction(k('s')), 'split')
  assert.equal(edits.clipEditKeyAction(k('S')), 'split')
  assert.equal(edits.clipEditKeyAction(k('d', { ctrlKey: true })), 'duplicate')
  assert.equal(edits.clipEditKeyAction(k('D', { metaKey: true })), 'duplicate')
  assert.equal(edits.clipEditKeyAction(k('s', { ctrlKey: true })), null, 'Ctrl+S is save')
  assert.equal(edits.clipEditKeyAction(k('S', { shiftKey: true })), null)
  assert.equal(edits.clipEditKeyAction(k('d', { ctrlKey: true, altKey: true })), null)
  assert.equal(edits.clipEditKeyAction(k('d')), null)
  assert.equal(edits.clipEditKeyAction(k('x')), null)
})
