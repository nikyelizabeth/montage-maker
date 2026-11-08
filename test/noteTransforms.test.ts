import test from 'node:test'
import assert from 'node:assert/strict'
import { grooveNotes, humanizeNotes, quantizeNotes, seededRandom, swingNotes, transformMidiCommand, transformNotes } from '../src/shared/music/noteTransforms'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import type { MidiClip, MidiNote } from '../src/shared/music/midi'

const notes = (): MidiNote[] => [
  { id: 'a', tick: 0, duration: 240, pitch: 60, velocity: 100, channel: 0, futureNote: { keep: true } },
  { id: 'b', tick: 250, duration: 120, pitch: 62, velocity: 90, channel: 0 },
  { id: 'c', tick: 480, duration: 240, pitch: 64, velocity: 80, channel: 0 },
  { id: 'd', tick: 730, duration: 60, pitch: 65, velocity: 70, channel: 0 },
]
const clip = (): MidiClip => ({ id: 'c1', trackId: 'm', startTick: 0, lengthTicks: 1920, events: [], notes: notes() })
const isInt = (n: number) => Number.isInteger(n)

test('seeded random repeats exactly for the same seed and differs across seeds', () => {
  const a = seededRandom(42), b = seededRandom(42), c = seededRandom(43)
  const sa = Array.from({ length: 8 }, () => a()), sb = Array.from({ length: 8 }, () => b()), sc = Array.from({ length: 8 }, () => c())
  assert.deepEqual(sa, sb)
  assert.notDeepEqual(sa, sc)
  assert.ok(sa.every(v => v >= 0 && v < 1))
  assert.throws(() => seededRandom(-1))
  assert.throws(() => seededRandom(1.5))
})

test('humanize is seed-repeatable, keeps integer ticks, durations and valid velocities', () => {
  const t = { type: 'humanize' as const, seed: 7, timingTicks: 30, velocity: 20 }
  const first = transformNotes(notes(), t), second = transformNotes(notes(), t)
  assert.deepEqual(first, second)
  for (const n of first) {
    assert.ok(isInt(n.tick) && n.tick >= 0)
    assert.ok(n.velocity >= 1 && n.velocity <= 127)
    assert.ok(isInt(n.duration) && n.duration >= 1)
  }
  assert.deepEqual(first.map(n => n.duration), notes().map(n => n.duration))
  assert.notDeepEqual(humanizeNotes(notes(), { seed: 8, timingTicks: 30, velocity: 20 }), first)
  assert.throws(() => humanizeNotes(notes(), { seed: 1, timingTicks: 241, velocity: 0 }))
  assert.throws(() => humanizeNotes(notes(), { seed: 1, timingTicks: 0, velocity: 128 }))
})

test('quantize strength 0 is a no-op, 100 snaps to the grid, durations never change', () => {
  const src = notes()
  assert.deepEqual(quantizeNotes(src, '1/8', 0).map(n => n.tick), src.map(n => n.tick))
  const full = quantizeNotes(src, '1/8', 100)
  assert.deepEqual(full.map(n => n.tick), [0, 240, 480, 720])
  assert.deepEqual(full.map(n => n.duration), src.map(n => n.duration))
  const half = quantizeNotes(src, '1/8', 50)
  assert.ok(half.every(n => isInt(n.tick) && n.tick >= 0))
  assert.throws(() => quantizeNotes(src, '1/8', 101))
  assert.throws(() => quantizeNotes(src, '1/3' as never, 50))
})

test('swing delays only off-beat cells, by at most grid/3, and never produces negative ticks', () => {
  const out = swingNotes(notes(), '1/8', 100)
  assert.equal(out[0].tick, 0)
  assert.equal(out[2].tick, 480)
  assert.ok(out[1].tick > 250 && out[1].tick <= 250 + 80)
  assert.ok(out.every(n => isInt(n.tick) && n.tick >= 0))
  assert.deepEqual(swingNotes(notes(), '1/8', 0).map(n => n.tick), notes().map(n => n.tick))
})

test('groove applies template steps deterministically and keeps data valid', () => {
  const out = grooveNotes(notes(), '1/8', 'shuffle', 100)
  assert.ok(out.every(n => isInt(n.tick) && n.tick >= 0 && n.duration >= 1))
  assert.deepEqual(grooveNotes(notes(), '1/8', 'shuffle', 100), out)
  assert.deepEqual(grooveNotes(notes(), '1/8', 'straight', 100).map(n => n.tick), notes().map(n => n.tick))
  assert.throws(() => grooveNotes(notes(), '1/8', 'nope' as never, 50))
})

test('preview never mutates the input and a selection transforms only selected notes', () => {
  const src = notes()
  const snapshot = JSON.parse(JSON.stringify(src))
  const out = transformNotes(src, { type: 'quantize', grid: '1/4', strength: 100 }, ['b'])
  assert.deepEqual(src, snapshot)
  assert.equal(out.find(n => n.id === 'b')!.tick, 480)
  assert.equal(out.find(n => n.id === 'd')!.tick, 730)
  assert.deepEqual(out[0].futureNote, { keep: true })
})

test('apply is one undoable batch with refusal for bad selections', () => {
  const c = clip()
  const cmd = transformMidiCommand(c, { type: 'swing', grid: '1/8', amount: 50 }, ['b', 'd'])
  assert.equal(cmd.op, 'batch')
  assert.equal(cmd.commands.length, 1)
  const section = { ...emptyMusicSection(), tracks: [{ id: 'm', name: 'MIDI', type: 'midi', gainDb: 0, pan: 0, mute: false, solo: false }], midi: { formatVersion: 1, clips: [c] } }
  const res = applyMusicCommand(section, cmd)
  assert.equal(res.ok, true)
  if (!res.ok) return
  const applied = res.section.midi as { clips: MidiClip[] }
  assert.equal(applied.clips[0].notes.find(n => n.id === 'a')!.tick, 0)
  assert.notEqual(applied.clips[0].notes.find(n => n.id === 'd')!.tick, 730)
  assert.throws(() => transformMidiCommand(c, { type: 'quantize', grid: '1/4', strength: 50 }, []))
  assert.throws(() => transformMidiCommand(c, { type: 'quantize', grid: '1/4', strength: 50 }, ['missing']))
  assert.throws(() => transformMidiCommand(c, { type: 'quantize', grid: '1/4', strength: 50 }, ['a', 'a']))
})
