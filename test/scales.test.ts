import test from 'node:test'
import assert from 'node:assert/strict'
import { arpeggiate, chordPitches, diatonicChordPads, insertChordMidiCommand, isInScale, lockNotesToScale, scaleLockMidiCommand, scaleLockPitch, scalePitchClasses } from '../src/shared/music/scales'
import type { MidiClip, MidiNote } from '../src/shared/music/midi'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'

const clipFixture = (): MidiClip => ({ id: 'c1', trackId: 'm', startTick: 0, lengthTicks: 1920, events: [], notes: [
  { id: 'a', tick: 0, duration: 240, pitch: 61, velocity: 100, channel: 0 },
  { id: 'b', tick: 240, duration: 120, pitch: 66, velocity: 90, channel: 0 },
] })
const applyOn = (c: MidiClip, cmd: ReturnType<typeof scaleLockMidiCommand>) => {
  const section = { ...emptyMusicSection(), tracks: [{ id: 'm', name: 'MIDI', type: 'midi', gainDb: 0, pan: 0, mute: false, solo: false }], midi: { formatVersion: 1, clips: [c] } }
  const res = applyMusicCommand(section as never, cmd)
  assert.equal(res.ok, true)
  if (!res.ok) throw new Error('refused')
  return (res.section.midi as { clips: MidiClip[] }).clips[0]
}

test('scale pitch classes and membership for C major and A minor fixtures', () => {
  assert.deepEqual(scalePitchClasses(0, 'major'), [0, 2, 4, 5, 7, 9, 11])
  assert.deepEqual(scalePitchClasses(9, 'naturalMinor'), [0, 2, 4, 5, 7, 9, 11])
  assert.equal(isInScale(61, 0, 'major'), false)
  assert.equal(isInScale(64, 0, 'major'), true)
  assert.throws(() => scalePitchClasses(12, 'major'))
  assert.throws(() => scalePitchClasses(0, 'nope' as never))
})

test('scale lock snaps to nearest in-scale pitch, ties go down, and modes move up or down', () => {
  assert.equal(scaleLockPitch(61, 0, 'major'), 60)
  assert.equal(scaleLockPitch(66, 0, 'major'), 65)
  assert.equal(scaleLockPitch(61, 0, 'major', 'up'), 62)
  assert.equal(scaleLockPitch(61, 0, 'major', 'down'), 60)
  assert.equal(scaleLockPitch(64, 0, 'major'), 64)
  assert.throws(() => scaleLockPitch(128, 0, 'major'))
  assert.throws(() => scaleLockPitch(60, 0, 'major', 'sideways' as never))
})

test('scale lock keeps ticks, durations and ids and only moves selected notes', () => {
  const notes: MidiNote[] = [
    { id: 'a', tick: 0, duration: 240, pitch: 61, velocity: 100, channel: 0, futureNote: { keep: true } } as MidiNote,
    { id: 'b', tick: 240, duration: 120, pitch: 66, velocity: 90, channel: 0 },
  ]
  const locked = lockNotesToScale(notes, 0, 'major')
  assert.deepEqual(locked.map(n => [n.id, n.tick, n.duration, n.pitch]), [['a', 0, 240, 60], ['b', 240, 120, 65]])
  assert.deepEqual(locked[0], { ...notes[0], pitch: 60 })
  assert.equal(notes[0].pitch, 61)
  const onlyB = lockNotesToScale(notes, 0, 'major', ['b'])
  assert.equal(onlyB[0].pitch, 61)
  assert.equal(onlyB[1].pitch, 65)
})

test('chord voicing: root position, inversions, open and drop2', () => {
  assert.deepEqual(chordPitches(60, 'major'), [60, 64, 67])
  assert.deepEqual(chordPitches(60, 'major', { inversion: 1 }), [64, 67, 72])
  assert.deepEqual(chordPitches(60, 'major', { inversion: 2 }), [67, 72, 76])
  assert.deepEqual(chordPitches(60, 'major', { voicing: 'open' }), [52, 60, 67])
  assert.deepEqual(chordPitches(60, 'dominant7', { voicing: 'drop2' }), [55, 60, 64, 70])
  assert.deepEqual(chordPitches(60, 'minor7'), [60, 63, 67, 70])
  assert.throws(() => chordPitches(60, 'major', { inversion: 3 }))
  assert.throws(() => chordPitches(60, 'major', { voicing: 'nope' as never }))
  assert.throws(() => chordPitches(60, 'nope' as never))
  assert.throws(() => chordPitches(120, 'augmented', { inversion: 2 }))
})

test('diatonic chord pads for C major and A natural minor', () => {
  assert.deepEqual(diatonicChordPads(0, 'major').map(p => p.name), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'])
  assert.deepEqual(diatonicChordPads(9, 'naturalMinor').map(p => p.name), ['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G'])
  assert.equal(diatonicChordPads(0, 'major')[3].root, 5)
  assert.throws(() => diatonicChordPads(0, 'minorPentatonic'))
})

test('arpeggiator patterns, octaves, gate and integer ticks', () => {
  const up = arpeggiate([64, 60, 67], { pattern: 'up', stepTicks: 120, gatePercent: 50, steps: 4 })
  assert.deepEqual(up, [
    { tick: 0, duration: 60, pitch: 60 },
    { tick: 120, duration: 60, pitch: 64 },
    { tick: 240, duration: 60, pitch: 67 },
    { tick: 360, duration: 60, pitch: 60 },
  ])
  assert.deepEqual(arpeggiate([60, 64], { pattern: 'down', octaves: 2, stepTicks: 480, steps: 4 }).map(s => s.pitch), [76, 72, 64, 60])
  assert.deepEqual(arpeggiate([60, 64, 67], { pattern: 'upDown', stepTicks: 240, steps: 6 }).map(s => s.pitch), [60, 64, 67, 64, 60, 64])
  assert.deepEqual(arpeggiate([67, 60], { pattern: 'order', stepTicks: 240, steps: 3 }).map(s => s.pitch), [67, 60, 67])
  assert.ok(arpeggiate([60], { stepTicks: 100, gatePercent: 1, steps: 1 })[0].duration >= 1)
  assert.ok(arpeggiate([60], { stepTicks: 101, steps: 3 }).every(s => Number.isInteger(s.tick) && Number.isInteger(s.duration)))
  assert.throws(() => arpeggiate([]))
  assert.throws(() => arpeggiate([60], { stepTicks: 0 }))
})

test('scale lock command is one batch that moves only the selected notes', () => {
  const c = clipFixture()
  const cmd = scaleLockMidiCommand(c, 0, 'major', ['b'])
  assert.equal(cmd.op, 'batch')
  assert.equal(cmd.commands.length, 1)
  const out = applyOn(c, cmd)
  assert.deepEqual(out.notes.map(n => n.pitch), [61, 65])
  assert.throws(() => scaleLockMidiCommand(c, 0, 'major', []))
  assert.throws(() => scaleLockMidiCommand(c, 0, 'major', ['zz']))
  assert.throws(() => scaleLockMidiCommand(c, 0, 'major', ['a', 'a']))
})

test('insert chord adds one note per pitch at one position, as one batch', () => {
  const c = clipFixture()
  const cmd = insertChordMidiCommand(c, chordPitches(60, 'major', { inversion: 1 }), { tick: 480, duration: 480, idPrefix: 'chord-1' })
  assert.equal(cmd.op, 'batch')
  const out = applyOn(c, cmd)
  const added = out.notes.filter(n => n.id.startsWith('chord-1'))
  assert.deepEqual(added.map(n => [n.pitch, n.tick, n.duration]), [[64, 480, 480], [67, 480, 480], [72, 480, 480]])
  assert.equal(out.notes.length, 5)
  assert.throws(() => insertChordMidiCommand(c, [60], { tick: 1600, duration: 480, idPrefix: 'x' }))
  assert.throws(() => insertChordMidiCommand(c, [60], { tick: 0, duration: 10, idPrefix: '' }))
  assert.throws(() => insertChordMidiCommand({ ...c, notes: [{ ...c.notes[0], id: 'x-0' }] }, [60], { tick: 0, duration: 10, idPrefix: 'x' }))
  assert.throws(() => insertChordMidiCommand(c, [128], { tick: 0, duration: 10, idPrefix: 'y' }))
})
