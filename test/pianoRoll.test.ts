import test from 'node:test'
import assert from 'node:assert/strict'
import { editPianoNotes, hitPianoNote, pianoNoteRange, pianoPoint, visiblePianoNotes } from '../src/shared/music/pianoRoll'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { musicKindOf } from '../src/shared/music/inspectorKinds'
import { musicRenderRefusal } from '../src/shared/music/availability'
import * as store from '../src/renderer/src/store/project'
import { musicCommand, pianoCommand } from '../src/renderer/src/store/musicEdits'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import type { MidiClip } from '../src/shared/music/midi'
import { commandForKey, scopeActive } from '../src/shared/shortcuts'
import { COMMANDS, validateCommands } from '../src/shared/commands'

const clip = (): MidiClip => ({ id: 'c', trackId: 'm', startTick: 960, lengthTicks: 1920, futureClip: { keep: true }, notes: [
  { id: 'n', tick: 120, duration: 240, pitch: 60, velocity: 100, channel: 3, releaseVelocity: 17, futureNote: { keep: true } },
  { id: 'n2', tick: 480, duration: 120, pitch: 64, velocity: 70, channel: 2 }
], events: [{ id: 'e', type: 'cc', channel: 3, tick: 120, number: 64, value: 127, futureController: true }] })
const section = () => ({ ...emptyMusicSection(), futureMusic: true, tracks: [{ id: 'm', name: 'MIDI', type: 'midi', gainDb: 0, pan: 0, mute: false, solo: false }], midi: { formatVersion: 1, clips: [clip()], futureMidi: true } })

test('piano shortcuts cannot globally dispatch or overlap within their focused scope', () => {
  assert.equal(scopeActive('piano', 'music', 'music'), false)
  assert.equal(commandForKey({ key: 'Insert', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }, 'win32', { typing: false, unlocked: true, studio: 'music' }), null)
  const piano = COMMANDS.find(c => c.id === 'piano.addNote')!
  assert.ok(validateCommands([{ ...piano, local: false }]).some(p => p.includes('component-local')))
  assert.ok(validateCommands([piano, { ...piano, id: 'piano.other' }]).some(p => p.includes('share')))
})

test('piano hit boundaries and viewport include long intersecting notes, overlap winner and extreme pitches', () => {
  const c = clip()
  assert.equal(hitPianoNote(c, 120, 60)?.id, 'n'); assert.equal(hitPianoNote(c, 359.99, 60)?.id, 'n')
  assert.equal(hitPianoNote(c, 360, 60), null); assert.equal(hitPianoNote(c, 120, 61), null)
  c.notes.push({ ...c.notes[0], id: 'overlap' }); assert.equal(hitPianoNote(c, 120, 60)?.id, 'overlap')
  const view = { tick: 300, ticksPerPixel: 2, topPitch: 64, rowHeight: 20, width: 60, height: 100 }
  assert.deepEqual(visiblePianoNotes(c, view).map(n => n.id), ['n', 'overlap'])
  assert.deepEqual(pianoPoint(12, 40, view, 120), { tick: 360, pitch: 62 })
  assert.equal(pianoPoint(0, 99999, view, 120).pitch, 0)
  assert.throws(() => pianoPoint(0, 0, { ...view, ticksPerPixel: 0 }, 120))
  assert.deepEqual(pianoNoteRange(c, 'n', 'n2'), ['n', 'n2'])
  assert.deepEqual(pianoNoteRange(c, 'n2', 'n'), ['n', 'n2'])
  assert.deepEqual(pianoNoteRange(c, 'removed-anchor', 'n'), ['n'])
})

test('note edits preserve unknown data/controllers and refuse entire invalid selections/boundary edits', () => {
  const s = section(), before = structuredClone(s), ids = ['n', 'n2']
  const r = applyMusicCommand(s, editPianoNotes(s.midi.clips[0], { type: 'move', ids, ticks: 120, pitches: 2 }))
  assert.ok(r.ok); assert.deepEqual(s, before)
  const next = r.section.midi!.clips[0]
  assert.deepEqual(next.notes.map(n => [n.tick, n.pitch]), [[240, 62], [600, 66]])
  assert.deepEqual(next.notes[0].futureNote, { keep: true }); assert.equal(next.notes[0].releaseVelocity, 17)
  assert.deepEqual(next.events, before.midi.clips[0].events); assert.equal(r.section.midi!.futureMidi, true)
  for (const edit of [
    { type: 'move', ids, ticks: -121, pitches: 0 }, { type: 'move', ids, ticks: 0, pitches: 64 },
    { type: 'resize', ids, ticks: -120 }, { type: 'resize', ids, ticks: 1920 },
    { type: 'velocity', ids, velocity: 0 }, { type: 'velocity', ids, velocity: 128 },
    { type: 'move', ids, ticks: 0.5, pitches: 0 }, { type: 'delete', ids: ['unknown'] }, { type: 'delete', ids: ['n', 'n'] }
  ] as const) assert.throws(() => editPianoNotes(s.midi.clips[0], edit))
  assert.deepEqual(s, before)
})

test('create MIDI track+clip is atomic data only, future sections refuse and old APIs keep unsupported tracks closed', () => {
  const command = { op: 'batch' as const, label: 'Add MIDI clip', commands: [{ op: 'addMidiTrack' as const, id: 'm', name: 'MIDI' }, { op: 'midi' as const, command: { op: 'putClip' as const, clip: clip() } }] }
  const r = applyMusicCommand(undefined, command); assert.ok(r.ok)
  assert.equal(r.section.tracks[0].type, 'midi'); assert.match(musicRenderRefusal(r.section)!, /MIDI playback/)
  assert.equal(applyMusicCommand(r.section, command).ok, false)
  assert.equal(applyMusicCommand({ ...section(), version: 999 }, command).ok, false)
  assert.equal(applyMusicCommand(emptyMusicSection(), { op: 'addTrack', id: 'm', name: 'MIDI', type: 'midi' }).ok, false)
  assert.equal(musicKindOf({ clips: [], track: null, midi: { clipId: 'c', noteIds: ['n'] } }, r.section), 'midiNotes')
  assert.equal(applyMusicCommand(r.section, { op: 'removeEmptyMidiTrack', id: 'm' }).ok, false)
  const removedClip = applyMusicCommand(r.section, { op: 'midi', command: { op: 'removeClip', id: 'c' } }); assert.ok(removedClip.ok)
  const removedTrack = applyMusicCommand(removedClip.section, { op: 'removeEmptyMidiTrack', id: 'm' }); assert.ok(removedTrack.ok)
  assert.equal(musicRenderRefusal(removedTrack.section), null)
})

test('create/move/resize/velocity/delete each use shared scoped undo and never edit video', () => {
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: section() }, null)
  for (const edit of [
    { type: 'add', note: { id: 'new', tick: 960, duration: 120, pitch: 67, velocity: 90, channel: 0 } },
    { type: 'move', ids: ['n', 'n2'], ticks: 120, pitches: 1 },
    { type: 'resize', ids: ['n', 'n2'], ticks: 120 },
    { type: 'velocity', ids: ['n', 'n2'], velocity: 80 },
    { type: 'delete', ids: ['n', 'n2'] }
  ] as const) {
    const before = store.getState().project, c = (before.music as ReturnType<typeof section>).midi.clips[0]
    assert.equal(musicCommand(editPianoNotes(c, edit)), null)
    const after = store.getState().project
    assert.equal(after.media, before.media); assert.equal(after.arrangement, before.arrangement)
    assert.equal(store.undoScope('music'), true); assert.deepEqual(store.getState().project.music, before.music)
    store.redo(); assert.deepEqual(store.getState().project.music, after.music)
  }
})

test('stale renderer/Inspector snapshots refuse replacing new clip edits or a new document with reused ids', () => {
  const load = (): void => store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: section() }, null)
  load()
  const old = (store.getState().project.music as ReturnType<typeof section>).midi.clips[0], serial = store.getDocumentSerial()
  assert.equal(pianoCommand(old, { type: 'velocity', ids: ['n'], velocity: 65 }, serial), null)
  const changed = structuredClone(store.getState().project.music)
  assert.match(pianoCommand(old, { type: 'delete', ids: ['n'] }, serial)!, /changed/)
  assert.deepEqual(store.getState().project.music, changed)
  const current = (store.getState().project.music as ReturnType<typeof section>).midi.clips[0]
  load()
  const newDocument = structuredClone(store.getState().project.music)
  assert.match(pianoCommand(current, { type: 'delete', ids: ['n'] }, serial)!, /changed/)
  assert.deepEqual(store.getState().project.music, newDocument)
})

test('full supported note selection stays bounded and viewport culling does not drop saved notes', () => {
  const c = clip()
  c.notes = Array.from({ length: 50000 }, (_, i) => ({ id: `n${i}`, tick: i * 120, duration: 120, pitch: i % 128, velocity: 100, channel: 0 }))
  c.lengthTicks = 6000000
  const before = performance.now()
  const command = editPianoNotes(c, { type: 'velocity', ids: c.notes.map(n => n.id), velocity: 70 })
  console.log(`50000-note whole-selection validation/edit: ${(performance.now() - before).toFixed(2)}ms (observation, not a budget pass)`)
  assert.equal(command.op, 'batch')
  assert.equal(c.notes[0].velocity, 100)
  const visible = visiblePianoNotes(c, { tick: 0, ticksPerPixel: 4, topPitch: 127, rowHeight: 20, width: 800, height: 260 })
  assert.ok(visible.length < 50000); assert.equal(c.notes.length, 50000)
})
