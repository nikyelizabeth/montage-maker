import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyDialogueConform,
  DialogueConformError,
  importPictureChangeMap,
  mapSample,
  parsePictureChangeMap,
  planDialogueConform
} from '../src/shared/music/dialogueConform'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicClip, type MusicSection, type MusicTrack } from '../src/shared/music/model'

const clip = (id: string, start: number, length: number, sourceStart = 0, extra: Record<string, unknown> = {}): MusicClip => ({
  id, media: { kind: 'music', id: 'src' }, sourceStart, length, start, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0, ...extra
})
const track = (id: string, clips: MusicClip[]): MusicTrack => ({ id, type: 'audio', name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips })
const del = (id: string, at: number, length: number) => ({ id, kind: 'delete', at, length })
const ins = (id: string, at: number, length: number) => ({ id, kind: 'insert', at, length })
const map = (...changes: unknown[]) => parsePictureChangeMap({ changes })

test('mapSample: inserts shift later material, deletes pull it earlier, positions inside a delete collapse', () => {
  const m = map(ins('i', 1000, 200), del('d', 3000, 500))
  assert.equal(mapSample(m, 500, 'start'), 500)
  assert.equal(mapSample(m, 1000, 'start'), 1200) // starts at the insert move later
  assert.equal(mapSample(m, 1000, 'end'), 1000) // ends at the insert stay
  assert.equal(mapSample(m, 3200, 'start'), 3200) // inside the delete: collapses to its start 3000, plus the 200 insert
  assert.equal(mapSample(m, 4000, 'start'), 3700)
})

test('plan: moves clips after an insert, trims clips cut by a delete, never changes the input', () => {
  const tracks = [track('dx', [clip('a', 0, 500), clip('b', 1500, 1000, 100), clip('c', 2900, 400, 50), clip('d', 5000, 300)])]
  const before = JSON.stringify(tracks)
  const plan = planDialogueConform(tracks, map(ins('i', 1000, 200), del('d', 3000, 500)), ['dx'])
  assert.equal(JSON.stringify(tracks), before)
  assert.equal(plan.unchanged, 1) // a is before every change
  const by = Object.fromEntries(plan.moves.map((m) => [m.clipId, m]))
  assert.equal(by.b.kind, 'move')
  assert.equal(by.b.toStart, 1700)
  // c [2900,3300) loses its tail from 3000: shorter, shifted by the insert only
  assert.equal(by.c.kind, 'trim')
  assert.equal(by.c.toStart, 3100)
  assert.equal(by.c.toLength, 100)
  assert.equal(by.c.toSourceStart, 50)
  assert.equal(by.d.toStart, 4700) // +200 - 500
  assert.deepEqual(plan.review, [])
})

test('plan: head of a clip inside a delete is trimmed from the source start', () => {
  const tracks = [track('dx', [clip('h', 2900, 600, 1000)])]
  const plan = planDialogueConform(tracks, map(del('d', 2500, 500)), ['dx'])
  const m = plan.moves[0]
  assert.equal(m.kind, 'trim')
  assert.equal(m.toSourceStart, 1000 + 100) // 100 samples of head cut (2900..3000)
  assert.equal(m.toLength, 500)
  assert.equal(m.toStart, 2500) // 3000 - 500
})

test('plan: a change inside a clip, a clip wholly deleted, and a processed clip go to review, unchanged', () => {
  const tracks = [track('dx', [clip('s', 900, 400), clip('w', 3100, 200), clip('p', 2900, 400, 0, { stretch: { ratio: 1.1 } }), clip('i', 100, 300)])]
  const plan = planDialogueConform(tracks, map(ins('i1', 1000, 100), del('d', 3000, 500)), ['dx'])
  const why = Object.fromEntries(plan.review.map((r) => [r.clipId, r.reason]))
  assert.equal(why.s, 'split-needed')
  assert.equal(why.w, 'removed')
  assert.equal(why.p, 'processed-clip')
  assert.equal(plan.moves.length, 0)
  const split = planDialogueConform([track('dx', [clip('m', 2800, 1000)])], map(del('d', 3000, 100)), ['dx'])
  assert.equal(split.review[0].reason, 'split-needed')
})

test('plan only looks at the chosen audio tracks', () => {
  const tracks = [track('dx', [clip('a', 2000, 100)]), track('mx', [clip('m', 2000, 100)])]
  const plan = planDialogueConform(tracks, map(ins('i', 1000, 50)), ['dx'])
  assert.deepEqual(plan.moves.map((m) => m.trackId), ['dx'])
})

test('apply: returns new tracks, refuses a stale plan, never reads past the source', () => {
  const tracks = [track('dx', [clip('b', 1500, 1000, 100)])]
  const plan = planDialogueConform(tracks, map(ins('i', 1000, 200)), ['dx'])
  const next = applyDialogueConform(tracks, plan.moves)
  assert.equal(next[0].clips![0].start, 1700)
  assert.equal(tracks[0].clips![0].start, 1500)
  assert.throws(() => applyDialogueConform([track('dx', [clip('b', 1600, 1000, 100)])], plan.moves), DialogueConformError)
  assert.throws(() => applyDialogueConform(tracks, [{ ...plan.moves[0], toLength: 5000 }]), DialogueConformError)
  assert.throws(() => applyDialogueConform([track('dx', [])], plan.moves), DialogueConformError)
})

test('parse refuses overlaps, zero length, unknown kinds, duplicate ids and oversize lists', () => {
  assert.throws(() => map(del('a', 100, 100), del('b', 150, 100)), DialogueConformError)
  assert.throws(() => map(ins('a', 100, 5), ins('b', 100, 6)), DialogueConformError)
  assert.throws(() => map(ins('a', 100, 0)), DialogueConformError)
  assert.throws(() => map({ id: 'a', kind: 'slip', at: 1, length: 1 }), DialogueConformError)
  assert.throws(() => map(ins('a', 1, 1), ins('a', 5, 1)), DialogueConformError)
  assert.throws(() => parsePictureChangeMap({ changes: new Array(2001).fill(0) }), DialogueConformError)
  assert.doesNotThrow(() => map(del('a', 100, 100), ins('b', 200, 50))) // touching at a boundary is fine
})

test('import accepts only our JSON; EDL, XML, AAF and junk are refused with a clear message', () => {
  assert.equal(importPictureChangeMap('{"changes":[{"id":"a","kind":"insert","at":10,"length":5}]}').changes.length, 1)
  for (const bad of ['TITLE: X\n001 AX V C 00:00:00:00', '<xmeml version="5"/>', 'AAF\u0000\u0001', '{not json', '[]']) {
    assert.throws(() => importPictureChangeMap(bad), (e: Error) => e instanceof DialogueConformError && /picture/i.test(e.message), bad)
  }
  assert.throws(() => importPictureChangeMap('{"changes":[]}'.padEnd(300_000, ' ')), DialogueConformError)
})

test('music commands: setPictureChange is additive/byte-stable; conformDialogue is one step that consumes the map', () => {
  const base: MusicSection = { ...emptyMusicSection(), tracks: [track('dx', [clip('b', 1500, 1000, 100)])] }
  const before = JSON.stringify(base)
  const set = applyMusicCommand(base, { op: 'setPictureChange', pictureChange: { changes: [ins('i', 1000, 200)], vendor: 'kept' } })
  assert.ok(set.ok)
  if (!set.ok) return
  assert.equal(readMusic(JSON.parse(JSON.stringify(set.section))).status, 'ok')
  assert.equal((set.section.pictureChange as { vendor?: string }).vendor, 'kept') // unknown fields retained
  const plan = planDialogueConform(set.section.tracks, set.section.pictureChange!, ['dx'])
  const done = applyMusicCommand(set.section, { op: 'conformDialogue', moves: plan.moves })
  assert.ok(done.ok)
  if (!done.ok) return
  assert.equal(done.section.tracks[0].clips![0].start, 1700)
  assert.equal('pictureChange' in done.section, false)
  // Undo is restoring the previous section value: the original is untouched.
  assert.equal(set.section.tracks[0].clips![0].start, 1500)
  const cleared = applyMusicCommand(set.section, { op: 'setPictureChange', pictureChange: { changes: [] } })
  assert.ok(cleared.ok)
  assert.equal(JSON.stringify((cleared as { section: MusicSection }).section), before)
  assert.equal(applyMusicCommand(base, { op: 'setPictureChange', pictureChange: { changes: [del('a', 1, 10), del('b', 5, 10)] } }).ok, false)
  assert.equal(applyMusicCommand(base, { op: 'conformDialogue', moves: [] }).ok, false)
})
