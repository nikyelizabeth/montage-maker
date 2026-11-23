// MX-expression-maps-live checkpoint 1: offline instrument score applies the map; equals hand-placed keyswitch + CC + notes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildInstrumentScore } from '../src/shared/music/instrumentScore'
import type { MusicSection } from '../src/shared/music/model'

const map = {
  id: 'm1',
  active: 'stac',
  articulations: [
    { id: 'sus', name: 'Sustain', keyswitch: 24, cc: [{ cc: 1, value: 100 }] },
    { id: 'stac', name: 'Staccato', keyswitch: 25, outputNotes: [-12], cc: [{ cc: 2, value: 64 }] }
  ]
}

const mk = (withMap: boolean): MusicSection => ({
  version: 1, sampleRate: 48000,
  tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }],
  tracks: [{ id: 'i1', type: 'instrument', name: 'Strings', gainDb: 0, pan: 0, mute: false, solo: false, ...(withMap ? { expressionMap: map } : {}) }],
  master: { gainDb: 0 }, markers: [],
  midi: { formatVersion: 1, clips: [{ id: 'c1', trackId: 'i1', startTick: 960, lengthTicks: 1920, events: [], notes: [
    { id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 90 },
    { id: 'n2', tick: 480, duration: 480, channel: 0, pitch: 62, velocity: 90 }] }] }
} as unknown as MusicSection)

// 120 bpm, 480 ppq: 1 tick = 48000 * 0.5 / 480 = 50 samples.
const at = (tick: number): number => tick * 50
const row = (tick: number, kind: string, number: number, value: number) => ({ sample: at(tick), kind, channel: 0, number, value })
const norm = <T extends { sample: number; kind: string; number: number }>(a: T[]): T[] => [...a].sort((x, y) => x.sample - y.sample || x.kind.localeCompare(y.kind) || x.number - y.number)

test('expression map: score equals hand-placed keyswitch (once) + CC + notes + layered output notes', () => {
  const r = buildInstrumentScore(mk(true), 0, 480000)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const got = r.value.score.map((e) => ({ sample: e.sample, kind: e.kind, channel: e.channel, number: e.number, value: e.value }))
  const expected = [
    row(959, 'noteOn', 25, 1), row(960, 'noteOff', 25, 0),
    row(960, 'cc', 2, 64), row(960, 'noteOn', 60, 90), row(960, 'noteOn', 48, 90),
    row(1440, 'noteOff', 60, 0), row(1440, 'noteOff', 48, 0),
    row(1440, 'cc', 2, 64), row(1440, 'noteOn', 62, 90), row(1440, 'noteOn', 50, 90),
    row(1920, 'noteOff', 62, 0), row(1920, 'noteOff', 50, 0)
  ]
  assert.deepEqual(norm(got), norm(expected))
  assert.equal(got.filter((e) => e.kind === 'noteOn' && e.number === 25).length, 1)
})

test('mid-song start chases the articulation keyswitch to render sample 0; notes still sounding start at 0', () => {
  const r = buildInstrumentScore(mk(true), at(1200), 480000)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const ons = r.value.score.filter((e) => e.kind === 'noteOn').map((e) => [e.sample, e.number])
  assert.deepEqual(ons.sort((a, b) => a[0] - b[0] || a[1] - b[1]), [[0, 25], [0, 48], [0, 60], [at(1440) - at(1200), 50], [at(1440) - at(1200), 62]])
})

test('no map: plain notes only; the stored clip notes are never changed', () => {
  const s = mk(true)
  const before = JSON.stringify(s.midi)
  const r = buildInstrumentScore(s, 0, 480000)
  assert.equal(r.ok, true)
  assert.equal(JSON.stringify(s.midi), before)
  const plain = buildInstrumentScore(mk(false), 0, 480000)
  assert.equal(plain.ok, true)
  if (plain.ok) assert.deepEqual(plain.value.score.filter((e) => e.kind === 'noteOn').map((e) => e.number), [60, 62])
})
