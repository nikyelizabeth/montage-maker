// MX-racksb cp1/cp2: the TS routing/voice-cap semantics that native/audio-service/test/rack_route_test.cpp mirrors
// (same snapshot, same cases, same expected numbers), and macro 0 / 0.5 / 1 reaching the snapshot and parameters.
import test from 'node:test'
import assert from 'node:assert/strict'
import { compileRackSnapshot, foldRackMacros, routeRackNote, RackVoices, type Rack, type RackSnapshot } from '../src/shared/music/rack'

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6

test('MX-racksb: native-parity routing cases (same numbers as rack_route_test.cpp)', () => {
  const snap: RackSnapshot = {
    voiceCap: 16, policy: 'dropOldest',
    layers: [
      { slot: 0, keyLo: 0, keyHi: 59, keyFade: 4, velLo: 1, velHi: 127, velFade: 0, gain: 1, passThrough: false },
      { slot: 1, keyLo: 60, keyHi: 127, keyFade: 0, velLo: 64, velHi: 127, velFade: 0, gain: 10 ** (-12 / 20), passThrough: false },
      { slot: 2, keyLo: 0, keyHi: 127, keyFade: 0, velLo: 1, velHi: 127, velFade: 0, gain: 1, passThrough: true }
    ]
  }
  const one = (k: number, v: number) => { const r = routeRackNote(snap, k, v); assert.equal(r.length, 1); return r[0] }
  assert.ok(near(one(30, 100).gain, 1))
  assert.ok(near(one(59, 100).gain, 0.2))
  assert.ok(near(one(57, 100).gain, 0.6))
  assert.ok(near(one(55, 100).gain, 1))
  assert.equal(routeRackNote(snap, 60, 63).length, 0)
  const hi = one(72, 100)
  assert.equal(hi.layer, 1)
  assert.equal(hi.slot, 1)
  assert.ok(near(hi.gain, 10 ** (-12 / 20)))
})

test('MX-racksb: native-parity voice cap cases', () => {
  const v = new RackVoices(4, 'dropOldest')
  for (let k = 60; k < 68; k++) v.noteOn(k, 1)
  assert.equal(v.active, 4)
  assert.equal(v.dropped, 4)
  const s = v.noteOn(80, 2)
  assert.deepEqual(s.stolen, [64, 65])
  assert.equal(v.noteOff(80), 2)
  const d = new RackVoices(4, 'dropNewest')
  assert.equal(d.noteOn(60, 3).started, 3)
  assert.equal(d.noteOn(61, 2).started, 0)
  assert.equal(d.dropped, 2)
})

test('MX-racksb: macro 0 / 0.5 / 1 reach the snapshot layer gains and the plugin parameter values', () => {
  const slots = ['s0', 's1']
  const mk = (value: number): Rack => ({
    layers: [{ id: 'a', deviceRef: 's0' }, { id: 'b', deviceRef: 's1' }],
    macros: [{ id: 'm', name: 'Blend', value, targets: [
      { prop: 'layerGainDb', layer: 'b', from: -24, to: 0 },
      { prop: 'pluginParam', layer: 'a', paramId: 3, from: 0.2, to: 0.8 }
    ] }]
  })
  const expectDb = [-24, -12, 0]
  const expectParam = [0.2, 0.5, 0.8]
  ;[0, 0.5, 1].forEach((m, i) => {
    const rack = mk(m)
    const { snapshot } = compileRackSnapshot(rack, slots)
    assert.ok(near(snapshot.layers[1].gain, 10 ** (expectDb[i] / 20)), `gain at macro ${m}`)
    assert.ok(near(snapshot.layers[0].gain, 1))
    const p = foldRackMacros(rack).params
    assert.equal(p.length, 1)
    assert.equal(p[0].layer, 'a')
    assert.equal(p[0].id, 3)
    assert.ok(near(p[0].value, expectParam[i]), `param at macro ${m}`)
  })
})
