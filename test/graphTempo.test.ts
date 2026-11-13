// Graph tempo map (protocol 24): validation, the protocol gate, and the project tempo map -> timeline-sample segments.
import assert from 'node:assert/strict'
import test from 'node:test'
import { buildGraphDescription, serializeGraph, validateGraphDescription, type GraphInsert } from '../src/shared/audioGraph'
import { TEMPO_MAP_PROTOCOL, requiredVersion } from '../src/shared/audioProtocol'
import { newInsert } from '../src/shared/audioInserts'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { emptyMusicSection } from '../src/shared/music/model'
import { graphTempoMap } from '../src/shared/music/graphTempo'
import { planClicks } from '../src/shared/music/metronome'
import { TICKS_PER_QUARTER, TempoMap } from '../src/shared/music/timebase'

const graph = (tempo: unknown) => validateGraphDescription({ tracks: [], tempo })

test('graph tempo: valid maps pass, unsorted / out-of-range / oversize maps are refused', () => {
  assert.ok(graph([[0, 120]]).ok)
  assert.ok(graph([[0, 120], [96000, 90]]).ok)
  assert.ok(graph([[0, 20], [1, 999]]).ok)
  assert.ok(graph(Array.from({ length: 4096 }, (_, i) => [i * 10, 120])).ok)
  for (const bad of [
    [], [[96000, 90], [0, 120]], [[0, 120], [0, 90]], [[0, 19.9]], [[0, 999.1]], [[0.5, 120]], [[0, Number.NaN]], [[0]], [[0, 120, 1]], 'x', [{ sample: 0, bpm: 120 }],
    Array.from({ length: 4097 }, (_, i) => [i * 10, 120])
  ]) assert.equal(graph(bad).ok, false, JSON.stringify(bad).slice(0, 80))
})

test('graph tempo: protocol 24 gate (tempo field, chorus / flanger kinds), older requests unchanged', () => {
  const ins = (kind: number): GraphInsert => ({ kind, bypass: false, mix: 0.5, params: [] })
  assert.equal(TEMPO_MAP_PROTOCOL, 24)
  assert.equal(requiredVersion('setGraph', { type: 'setGraph', id: 1, graph: { tracks: [], tempo: [[0, 120]] } }), 24)
  assert.equal(requiredVersion('setGraph', { type: 'setGraph', id: 1, graph: { tracks: [{ id: 't', inserts: [ins(12)] }] } }), 24)
  assert.equal(requiredVersion('setGraph', { type: 'setGraph', id: 1, graph: { tracks: [], masterInserts: [ins(13)] } }), 24)
  assert.equal(requiredVersion('setInsert', { type: 'setInsert', id: 1, track: 't', pos: 0, kind: 12, bypass: false, mix: 0.5, params: [] }), 24)
  assert.equal(requiredVersion('setInsert', { type: 'setInsert', id: 1, track: 't', pos: 0, kind: 9, bypass: false, mix: 1, params: [] }), 23)
  assert.equal(requiredVersion('setGraph', { type: 'setGraph', id: 1, graph: { tracks: [{ id: 't', inserts: [ins(7)] }] } }), 1)
})

test('graph tempo: 120 -> 90 BPM at bar 3 = [[0,120],[S,90]] with S = the click planner sample of bar 3', () => {
  const s = { ...emptyMusicSection(48000), tempoMap: [{ tick: 0, bpm: 120 }, { tick: 2 * 4 * TICKS_PER_QUARTER, bpm: 90 }] }
  const map = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const bar3 = planClicks(map, { subdivision: 1 }, 0, 200000).find((c) => c.bar === 3 && c.beat === 1)
  assert.ok(bar3)
  assert.equal(bar3.sample, 192000) // 8 beats at 120 BPM = 4 s
  assert.deepEqual(graphTempoMap(s), [[0, 120], [bar3.sample, 90]])
})

test('graph tempo: a ramp becomes 1/16 steps whose edges sit exactly on the ramp; invalid map = none; BPM clamped', () => {
  const s = { ...emptyMusicSection(48000), tempoMap: [{ tick: 0, bpm: 100, ramp: true }, { tick: 4 * TICKS_PER_QUARTER, bpm: 140 }] }
  const map = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const segs = graphTempoMap(s)!
  assert.equal(segs.length, 17) // 16 sixteenths of ramp + the final 140
  assert.ok(graph(segs).ok)
  // integrating the steps reaches each 1/16 edge within one sample
  let samples = 0
  for (let i = 0; i < 16; i++) {
    assert.ok(Math.abs(segs[i][0] - map.ticksToSamples(i * 120)) <= 1)
    samples += (48000 * 60 * 120) / TICKS_PER_QUARTER / segs[i][1]
  }
  assert.ok(Math.abs(samples - map.ticksToSamplesExact(4 * TICKS_PER_QUARTER)) < 1e-6 * samples)
  assert.deepEqual(segs[16], [map.ticksToSamples(4 * TICKS_PER_QUARTER), 140])
  assert.equal(graphTempoMap({ ...s, tempoMap: [{ tick: 5, bpm: 120 }] }), undefined)
  assert.deepEqual(graphTempoMap({ ...s, tempoMap: [{ tick: 0, bpm: 5 }, { tick: 480, bpm: 1000 }] }), [[0, 20], [48000 * 12, 999]]) // one beat at the project's 5 BPM = 12 s
})

test('graph tempo: written only when a chain has a synced insert (other graphs stay byte-equal)', () => {
  const delay = (sync: number): GraphInsert => ({ kind: 7, bypass: false, mix: 0.3, params: [250, 0.3, 0.5, 0, sync, 9] })
  const base = { sampleRate: 48000, tempo: [[0, 120], [96000, 90]] as [number, number][] }
  const off = buildGraphDescription({ ...base, tracks: [{ id: 't', clips: [], inserts: [delay(0)] }] })
  const on = buildGraphDescription({ ...base, tracks: [{ id: 't', clips: [], inserts: [delay(1)] }] })
  const master = buildGraphDescription({ ...base, masterInserts: [{ kind: 12, bypass: false, mix: 0.5, params: [0.8, 3, 15, 2, 1, 1, 9] }], tracks: [] })
  assert.ok(off.ok && on.ok && master.ok)
  assert.equal(off.value.tempo, undefined)
  const noMap = buildGraphDescription({ sampleRate: 48000, tracks: [{ id: 't', clips: [], inserts: [delay(0)] }] })
  assert.ok(noMap.ok)
  assert.equal(serializeGraph(off.value), serializeGraph(noMap.value))
  assert.deepEqual(on.value.tempo, [[0, 120], [96000, 90]])
  assert.match(serializeGraph(on.value), /"tempo":\[\[0,120\],\[96000,90\]\]/)
  assert.deepEqual(master.value.tempo, [[0, 120], [96000, 90]])
  // the project path: sectionToGraph fills it from the section's tempo map
  const s = { ...emptyMusicSection(48000), tempoMap: [{ tick: 0, bpm: 120 }, { tick: 3840, bpm: 90 }] }
  const d = newInsert('d', 'delay')
  const synced = { ...d, params: [350, 0.35, 6000, 0, 1, 9] } // stored params are canonical (1.6.10 delays keep 4)
  const g = sectionToGraph({ ...s, master: { ...s.master, inserts: [synced] } }, () => undefined)
  assert.ok(g.ok, g.ok ? '' : g.error)
  assert.deepEqual(g.value.tempo, [[0, 120], [192000, 90]])
  const plain = sectionToGraph({ ...s, master: { ...s.master, inserts: [d] } }, () => undefined)
  assert.ok(plain.ok)
  assert.equal(plain.value.tempo, undefined)
})
