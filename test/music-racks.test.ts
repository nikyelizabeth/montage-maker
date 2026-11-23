import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { compileRackSnapshot, foldRackMacros, rackProblem, readRack, routeRackNote, RackVoices, RACK_CAPS, type Rack } from '../src/shared/music/rack'

const slot = (id: string) => ({ id, plugin: { uid: `uid-${id}` }, bypass: false, mix: 1 })
const mk = (id: string, type: string, extra: Record<string, unknown> = {}) => ({ id, type, name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...extra })
const section = (): MusicSection => ({
  ...emptyMusicSection(),
  tracks: [mk('i1', 'instrument', { pluginSlots: [slot('s0'), slot('s1'), slot('s2'), slot('s3'), slot('s4')] }), mk('bus1', 'bus')]
})
const rack = (): Rack => ({
  layers: [
    { id: 'low', deviceRef: 's0', keyRange: [0, 59], keyFade: 4 },
    { id: 'high', deviceRef: 's1', keyRange: [60, 127], velocityRange: [64, 127], gainDb: -6 }
  ],
  macros: [{ id: 'm1', name: 'Blend', value: 0.5, targets: [{ prop: 'layerGainDb', layer: 'high', from: -24, to: 0 }, { prop: 'pluginParam', layer: 'low', paramId: 7, from: 0, to: 1 }] }],
  voiceCap: 4,
  futureField: { keep: true }
})
const SLOTS = ['s0', 's1', 's2', 's3', 's4']

test('MX-racks: a rack is set, undone as one command, kept with unknown fields, and removed with null', () => {
  const s = section()
  const r = applyMusicCommand(s, { op: 'setRack', id: 'i1', rack: rack() })
  assert.equal(r.ok, true)
  if (!r.ok) return
  const t = r.section.tracks.find((x) => x.id === 'i1')!
  assert.deepEqual((t.rack as Rack).futureField, { keep: true })
  assert.equal(t.instrument, undefined, 'never inside instrument')
  assert.equal(s.tracks[0].rack, undefined, 'input not mutated')
  const gone = applyMusicCommand(r.section, { op: 'setRack', id: 'i1', rack: null })
  assert.equal(gone.ok && gone.section.tracks[0].rack, undefined)
  assert.equal(gone.ok && 'rack' in gone.section.tracks[0], false)
})

test('MX-racks: refuses layers that do not name a slot of the same track, bad ranges, caps and unknown tracks', () => {
  const bad = (mut: (r: Rack) => void, re: RegExp) => {
    const r = rack(); mut(r)
    const out = applyMusicCommand(section(), { op: 'setRack', id: 'i1', rack: r })
    assert.equal(out.ok, false)
    if (!out.ok) assert.match(out.reason, re)
  }
  bad((r) => { r.layers[0].deviceRef = 'C:\\plugins\\x.vst3' }, /plugin slot/)
  bad((r) => { r.layers[0].deviceRef = 'nope' }, /plugin slot/)
  bad((r) => { r.layers[0].keyRange = [70, 60] }, /above/)
  bad((r) => { r.layers[0].velocityRange = [0, 10] }, /velocity range/)
  bad((r) => { r.layers.push({ id: 'low', deviceRef: 's2' }) }, /repeated/)
  bad((r) => { r.voiceCap = 65 }, /voice cap/)
  bad((r) => { r.macros![0].targets[0].layer = 'ghost' }, /missing layer/)
  bad((r) => { r.macros![0].targets[1].paramId = undefined }, /parameter id/)
  bad((r) => { r.layers = Array.from({ length: RACK_CAPS.layers + 1 }, (_, i) => ({ id: `l${i}`, deviceRef: 's0' })) }, /layers/)
  assert.equal(applyMusicCommand(section(), { op: 'setRack', id: 'zz', rack: rack() }).ok, false)
  assert.equal(applyMusicCommand(section(), { op: 'setRack', id: 'bus1', rack: rack() }).ok, false)
})

test('MX-racks: an unreadable stored blob is kept and bypassed, never an error', () => {
  assert.equal(readRack({ layers: 'future format' }, SLOTS), null)
  assert.equal(readRack(undefined, SLOTS), null)
  assert.notEqual(readRack(rack(), SLOTS), null)
  assert.equal(rackProblem(rack(), []), 'a layer must point at a plugin slot of this track')
})

test('MX-racks: zones route notes, edges fade linearly, velocity split applies, layer gain applies', () => {
  const { snapshot } = compileRackSnapshot(rack(), SLOTS)
  const at = (k: number, v: number) => routeRackNote(snapshot, k, v).map((x) => `${x.layer}:${x.gain.toFixed(3)}`)
  // m1 at 0.5: high layer gain = -12 dB (macro overrides the layer's own -6)
  assert.deepEqual(at(30, 100), ['0:1.000'])
  assert.deepEqual(at(59, 100), ['0:0.200'], 'top edge of the low layer is the first fade step (1/5)')
  assert.deepEqual(at(57, 100), ['0:0.600'])
  assert.deepEqual(at(55, 100), ['0:1.000'], 'a fade of 4 steps ends 4 keys inside')
  assert.deepEqual(at(60, 63), [], 'velocity split: below 64 the high layer is silent')
  const hi = routeRackNote(snapshot, 72, 100)
  assert.equal(hi.length, 1)
  assert.ok(Math.abs(hi[0].gain - 10 ** (-12 / 20)) < 1e-12)
})

test('MX-racks: macros fold on the control plane, last macro wins a shared target', () => {
  const r = rack()
  const f = foldRackMacros(r)
  assert.equal(f.layerGainDb.high, -12)
  assert.equal(f.layerGainDb.low, 0)
  assert.deepEqual(f.params, [{ layer: 'low', id: 7, value: 0.5 }])
  r.macros!.push({ id: 'm2', name: 'Two', value: 1, targets: [{ prop: 'layerGainDb', layer: 'high', from: -24, to: 3 }] })
  assert.equal(foldRackMacros(r).layerGainDb.high, 3)
})

test('MX-racks: slots past the hosted limit, missing slots and bypassed layers pass through with a notice', () => {
  const r: Rack = { layers: [{ id: 'a', deviceRef: 's4' }, { id: 'b', deviceRef: 's0', bypass: true }, { id: 'c', deviceRef: 's1' }] }
  const { snapshot, notices } = compileRackSnapshot(r, SLOTS)
  assert.deepEqual(snapshot.layers.map((l) => l.passThrough), [true, true, false])
  assert.equal(notices.length, 1)
  assert.match(notices[0].message, /first 4 hosted plugins/)
  assert.deepEqual(routeRackNote(snapshot, 60, 100).map((x) => x.layer), [2])
  const gone = compileRackSnapshot(r, ['s0'])
  assert.match(gone.notices.map((n) => n.message).join(' '), /not on this track/)
  assert.equal(snapshot.voiceCap, 16, 'default cap')
  const json = JSON.stringify(snapshot)
  assert.equal(json.includes('uid-'), false, 'snapshot holds numbers only, no plugin identity')
})

test('MX-racks: the voice cap holds under overload (dropOldest steals, dropNewest refuses the whole note)', () => {
  const v = new RackVoices(4, 'dropOldest')
  for (let k = 60; k < 68; k++) v.noteOn(k, 1)
  assert.equal(v.active, 4)
  assert.equal(v.dropped, 4)
  const s = v.noteOn(80, 2)
  assert.deepEqual(s.stolen, [64, 65])
  assert.equal(v.active, 4)
  assert.equal(v.noteOff(80), 2)
  const n = new RackVoices(4, 'dropNewest')
  assert.equal(n.noteOn(60, 3).started, 3)
  assert.equal(n.noteOn(61, 2).started, 0, 'would exceed the cap: dropped whole')
  assert.equal(n.active, 3)
  assert.equal(n.dropped, 2)
  const big = new RackVoices(2, 'dropOldest')
  assert.equal(big.noteOn(60, 5).started, 2, 'a note wider than the cap is clamped, never over it')
  assert.equal(big.active, 2)
})
