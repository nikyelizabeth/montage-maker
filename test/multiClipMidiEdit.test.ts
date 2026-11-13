import test from 'node:test'
import assert from 'node:assert/strict'
import { LABS_FLAGS } from '../src/shared/flags'
import { MULTI_CLIP_MIDI_LABS_ID, editMultiClipNotes, multiClipVisibleNotes, type PianoViewport } from '../src/shared/music/pianoRoll'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import type { MidiClip } from '../src/shared/music/midi'

const note = (id: string, tick: number, pitch: number) => ({ id, tick, duration: 240, pitch, channel: 0, velocity: 90 })
const clipA: MidiClip = { id: 'a', trackId: 't1', startTick: 0, lengthTicks: 1920, notes: [note('a1', 0, 60), note('a2', 480, 64)], events: [] }
const clipB: MidiClip = { id: 'b', trackId: 't2', startTick: 480, lengthTicks: 1920, notes: [note('b1', 0, 48)], events: [] }
const view: PianoViewport = { tick: 0, ticksPerPixel: 4, topPitch: 127, rowHeight: 20, width: 800, height: 2600 }

test('labs.multiClipMidiEdit is listed and defaults off', () => {
  const flag = LABS_FLAGS.find(f => f.id === MULTI_CLIP_MIDI_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
})

test('one batch edits notes of two clips (single undo step)', () => {
  const cmd = editMultiClipNotes([clipA, clipB], [{ clipId: 'a', noteId: 'a1' }, { clipId: 'b', noteId: 'b1' }], { type: 'move', ticks: 120, pitches: 2 })
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  assert.equal(cmd.commands.length, 2)
  const put = cmd.commands.map(c => (c.op === 'midi' && c.command.op === 'putClip' ? c.command.clip : null))
  assert.deepEqual(put[0]!.notes.find(n => n.id === 'a1'), { ...note('a1', 120, 62) })
  assert.deepEqual(put[1]!.notes[0], note('b1', 120, 50))
  assert.equal(put[0]!.notes.find(n => n.id === 'a2')!.tick, 480)
})

test('delete and velocity across clips; stale or duplicate refs refuse whole edit', () => {
  const del = editMultiClipNotes([clipA, clipB], [{ clipId: 'a', noteId: 'a2' }, { clipId: 'b', noteId: 'b1' }], { type: 'delete' })
  assert.equal(del.op === 'batch' && del.commands.length, 2)
  assert.throws(() => editMultiClipNotes([clipA, clipB], [{ clipId: 'a', noteId: 'nope' }], { type: 'velocity', velocity: 50 }))
  assert.throws(() => editMultiClipNotes([clipA, clipB], [{ clipId: 'z', noteId: 'a1' }], { type: 'delete' }))
  assert.throws(() => editMultiClipNotes([clipA], [{ clipId: 'a', noteId: 'a1' }, { clipId: 'a', noteId: 'a1' }], { type: 'delete' }))
  assert.throws(() => editMultiClipNotes([clipA], [], { type: 'delete' }))
  assert.throws(() => editMultiClipNotes([clipA, clipB], [{ clipId: 'a', noteId: 'a1' }, { clipId: 'b', noteId: 'b1' }], { type: 'move', ticks: -10, pitches: 0 }), 'negative tick refused by validation')
})

test('batch applies through the music model as one command', () => {
  let s = emptyMusicSection()
  for (const id of ['t1', 't2']) {
    const r = applyMusicCommand(s, { op: 'addMidiTrack', id, name: id }); assert.ok(r.ok); if (r.ok) s = r.section
  }
  for (const c of [clipA, clipB]) {
    const r = applyMusicCommand(s, { op: 'midi', command: { op: 'putClip', clip: c } }); assert.ok(r.ok); if (r.ok) s = r.section
  }
  const r = applyMusicCommand(s, editMultiClipNotes([clipA, clipB], [{ clipId: 'a', noteId: 'a1' }, { clipId: 'b', noteId: 'b1' }], { type: 'velocity', velocity: 33 }))
  assert.ok(r.ok)
  if (!r.ok) return
  const clips = r.section.midi!.clips
  assert.equal(clips.find(c => c.id === 'a')!.notes.find(n => n.id === 'a1')!.velocity, 33)
  assert.equal(clips.find(c => c.id === 'b')!.notes[0].velocity, 33)
})

test('multiClipVisibleNotes places other clips in the active clip tick space', () => {
  const list = multiClipVisibleNotes([clipA, clipB], 'a', view)
  assert.equal(list.length, 3)
  assert.equal(list.find(n => n.clipId === 'b')!.tick, 480)
  assert.equal(list.find(n => n.clipId === 'b')!.trackId, 't2')
  const fromB = multiClipVisibleNotes([clipA, clipB], 'b', view)
  assert.equal(fromB.find(n => n.key === 'a:a1'), undefined, 'a1 ends before clip b starts')
  assert.equal(fromB.find(n => n.key === 'a:a2')!.tick, 0)
  assert.deepEqual(multiClipVisibleNotes([clipA], 'missing', view), [])
  assert.equal(multiClipVisibleNotes([clipA, clipB], 'a', view, { max: 1 }).length, 1)
})
