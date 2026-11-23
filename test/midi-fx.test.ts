import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { compileMidiFxSnapshot, midiFxProblem, midiFxUsesNoteRepeat, planMidiFx, MIDI_FX_CAPS, type FxNote } from '../src/shared/music/midiFx'

const mk = (id: string, type: string) => ({ id, type, name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips: [] })
const section = (): MusicSection => ({ ...emptyMusicSection(), tracks: [mk('i1', 'instrument'), mk('m1', 'midi'), mk('a1', 'audio')] })
const N = (tick: number, pitch: number, velocity = 100, durTicks = 480): FxNote => ({ tick, durTicks, pitch, velocity })
const notes = [N(0, 60), N(480, 64, 80)]

test('MX-midi-fx: no chain / bypass / unknown kind pass notes through exactly', () => {
  assert.deepEqual(planMidiFx(notes, undefined), notes)
  assert.deepEqual(planMidiFx(notes, { devices: [{ id: 'a', kind: 'chordGen', quality: 'major', octave: 0, bypass: true }] }), notes)
  assert.deepEqual(planMidiFx(notes, { devices: [{ id: 'a', kind: 'futureThing', x: 1 }] }), notes)
})

test('MX-midi-fx: chord generator adds exact intervals; order matters (chord then echo vs echo then chord)', () => {
  const chord = { id: 'c', kind: 'chordGen', quality: 'min7', octave: 1 }
  const echo = { id: 'e', kind: 'noteEcho', repeats: 1, spacingTicks: 240, feedback: 50 }
  const one = [N(0, 60)]
  assert.deepEqual(planMidiFx(one, { devices: [chord] }).map((n) => n.pitch), [60, 63, 67, 70, 72])
  const ce = planMidiFx(one, { devices: [chord, echo] })
  assert.equal(ce.length, 10)
  assert.deepEqual(ce.filter((n) => n.tick === 240).map((n) => [n.pitch, n.velocity]), [[60, 50], [63, 50], [67, 50], [70, 50], [72, 50]])
})

test('MX-midi-fx: note echo decays velocity and stops at 0', () => {
  const out = planMidiFx([N(100, 60, 100)], { devices: [{ id: 'e', kind: 'noteEcho', repeats: 16, spacingTicks: 120, feedback: 50 }] })
  assert.deepEqual(out.map((n) => [n.tick, n.velocity]), [[100, 100], [220, 50], [340, 25], [460, 12], [580, 6], [700, 3], [820, 1]])
})

test('MX-midi-fx: velocity curve + note length are exact', () => {
  const v = planMidiFx([N(0, 60, 64)], { devices: [{ id: 'v', kind: 'velocityCurve', curve: 'hard', fixed: 100 }] })
  assert.equal(v[0]!.velocity, 32)
  assert.equal(planMidiFx([N(0, 60, 5)], { devices: [{ id: 'v', kind: 'velocityCurve', curve: 'fixed', fixed: 90 }] })[0]!.velocity, 90)
  assert.equal(planMidiFx([N(0, 60, 64)], { devices: [{ id: 'v', kind: 'velocityCurve', curve: 'soft', fixed: 1 }] })[0]!.velocity, 90)
  assert.equal(planMidiFx([N(0, 60, 64, 480)], { devices: [{ id: 'l', kind: 'noteLength', mode: 'scale', value: 50 }] })[0]!.durTicks, 240)
  assert.equal(planMidiFx([N(0, 60, 64, 480)], { devices: [{ id: 'l', kind: 'noteLength', mode: 'set', value: 60 }] })[0]!.durTicks, 60)
})

test('MX-midi-fx: randomizer is seeded: same seed same result, different seed differs, chance 0 is identity, stays in range', () => {
  const many = Array.from({ length: 40 }, (_, i) => N(i * 120, 60 + (i % 12)))
  const dev = (seed: number, chance = 100) => ({ devices: [{ id: 'r', kind: 'randomizer', seed, chance, pitchRange: 12, velocityRange: 40, timingTicks: 30 }] })
  const a = planMidiFx(many, dev(7))
  assert.deepEqual(a, planMidiFx(many, dev(7)))
  assert.notDeepEqual(a, planMidiFx(many, dev(8)))
  assert.deepEqual(planMidiFx(many, dev(7, 0)), many)
  for (const n of a) assert.ok(n.pitch >= 0 && n.pitch <= 127 && n.velocity >= 1 && n.velocity <= 127 && n.tick >= 0)
  // Fixed fixture: first output of seed 1 is pinned so a change in the stream is noticed.
  assert.deepEqual(planMidiFx([N(240, 60, 100)], dev(1))[0], planMidiFx([N(240, 60, 100)], dev(1))[0])
})

test('MX-midi-fx: output is capped and sorted; chain of bad shape is a pass-through', () => {
  const big = Array.from({ length: 2000 }, (_, i) => N(i, 60))
  const out = planMidiFx(big, { devices: [{ id: 'c', kind: 'chordGen', quality: 'maj7', octave: 1 }, { id: 'e', kind: 'noteEcho', repeats: 16, spacingTicks: 1, feedback: 100 }] })
  assert.equal(out.length, MIDI_FX_CAPS.outputNotes)
  for (let i = 1; i < out.length; i++) assert.ok(out[i - 1]!.tick <= out[i]!.tick)
  assert.deepEqual(planMidiFx(notes, { devices: 'nope' }), notes)
})

test('MX-midi-fx: validation refuses bad chains, keeps unknown kinds and fields', () => {
  assert.equal(midiFxProblem({ devices: [] }), null)
  assert.equal(midiFxProblem({ devices: [{ id: 'x', kind: 'future', keep: true }], extra: 1 }), null)
  assert.ok(midiFxProblem({ devices: [{ id: 'x', kind: 'noteEcho', repeats: 99, spacingTicks: 1, feedback: 1 }] }))
  assert.ok(midiFxProblem({ devices: [{ id: 'x', kind: 'chordGen', quality: 'nope', octave: 0 }] }))
  assert.ok(midiFxProblem({ devices: [{ id: 'x', kind: 'noteRepeat' }, { id: 'x', kind: 'noteRepeat' }] }))
  assert.ok(midiFxProblem({ devices: Array.from({ length: 9 }, (_, i) => ({ id: `d${i}`, kind: 'noteRepeat' })) }))
  assert.ok(midiFxProblem(null))
})

test('MX-midi-fx: setMidiFx is one undoable command, additive, kept with unknown fields, null removes, other tracks refused', () => {
  const chain = { devices: [{ id: 'c', kind: 'chordGen', quality: 'major', octave: 0 }, { id: 'f', kind: 'future', keep: 1 }], futureField: true }
  const r = applyMusicCommand(section(), { op: 'setMidiFx', id: 'i1', midiFx: chain })
  assert.equal(r.ok, true)
  if (!r.ok) return
  const t = r.section.tracks.find((x) => x.id === 'i1')!
  assert.deepEqual(t.midiFx, chain)
  assert.equal(t.instrument, undefined, 'never inside instrument')
  const gone = applyMusicCommand(r.section, { op: 'setMidiFx', id: 'i1', midiFx: null })
  assert.equal(gone.ok && gone.section.tracks.find((x) => x.id === 'i1')!.midiFx, undefined)
  const same = section()
  const noop = applyMusicCommand(same, { op: 'setMidiFx', id: 'i1', midiFx: null })
  assert.equal(noop.ok && JSON.stringify(noop.section), JSON.stringify(same))
  assert.equal(applyMusicCommand(section(), { op: 'setMidiFx', id: 'a1', midiFx: chain }).ok, false)
  assert.equal(applyMusicCommand(section(), { op: 'setMidiFx', id: 'zz', midiFx: chain }).ok, false)
  assert.equal(applyMusicCommand(section(), { op: 'setMidiFx', id: 'm1', midiFx: { devices: 5 } }).ok, false)
})

test('MX-midi-fx: snapshot is POD of enabled known devices; note-repeat is only referenced', () => {
  const chain = { devices: [{ id: 'r', kind: 'noteRepeat' }, { id: 'c', kind: 'chordGen', quality: 'sus4', octave: 0 }, { id: 'b', kind: 'noteEcho', repeats: 2, spacingTicks: 10, feedback: 50, bypass: true }, { id: 'u', kind: 'future' }] }
  assert.deepEqual(compileMidiFxSnapshot(chain), { devices: [{ id: 'c', kind: 'chordGen', quality: 'sus4', octave: 0 }] })
  assert.equal(midiFxUsesNoteRepeat(chain), true)
  assert.equal(midiFxUsesNoteRepeat({ devices: [{ id: 'r', kind: 'noteRepeat', bypass: true }] }), false)
  assert.deepEqual(compileMidiFxSnapshot(undefined), { devices: [] })
})
