// MX-racksd3: state/editor protocols accept rack slots -4..-1 (instrument tracks only); macro plugin parameters fold to one send per changed target.
import assert from 'node:assert/strict'
import test from 'node:test'
import { validatePluginStateEvent, validatePluginStateRequest } from '../src/shared/plugins/pluginStateProtocol'
import { validatePluginEditorEvent, validatePluginEditorRequest } from '../src/shared/plugins/pluginEditorProtocol'
import { rackParamSends } from '../src/shared/music/rackWire'

test('state requests: slots -4..-1 pass, -5 fails, the master never has an instrument slot', () => {
  const req = (slot: number, track = 'a') => validatePluginStateRequest({ type: 'pluginStateGet', track, slot, epoch: 1 })
  for (const s of [-4, -3, -2, -1, 0, 3]) assert.equal(req(s), null, `slot ${s}`)
  for (const s of [-5, 4, 1.5]) assert.notEqual(req(s), null, `slot ${s}`)
  for (const s of [-1, -2, -4]) assert.notEqual(req(s, '@master'), null, `master slot ${s}`)
  const ev = (slot: number, track = 'a') => validatePluginStateEvent({ track, slot, epoch: 1, op: 'get', result: 'ready', bytes: 4, crc32: '00000000' }).ok
  assert.deepEqual([-4, -2, -5].map((s) => ev(s)), [true, true, false])
  assert.equal(ev(-3, '@master'), false)
})

test('editor requests: slots -4..-1 pass, -5 fails, the master never has an instrument slot', () => {
  const req = (slot: number, track = 'a') => validatePluginEditorRequest({ type: 'pluginEditor', track, slot, epoch: 3, op: 'hide' })
  for (const s of [-4, -3, -2, -1, 0]) assert.equal(req(s), null, `slot ${s}`)
  assert.notEqual(req(-5), null)
  assert.notEqual(req(-2, '@master'), null)
  assert.equal(typeof validatePluginEditorEvent, 'function')
})

const slot = (id: string) => ({ v: 1, id, plugin: { format: 'VST3', uid: 'A0000000000000000000000000000001', name: 'P', vendor: 'V', version: '1.0.0', category: 'instrument' }, bypass: false, mix: 1 })
const rack = (m1: number, m2 = 0) => ({
  layers: [{ id: 'l1', deviceRef: 's1' }, { id: 'l2', deviceRef: 's2' }],
  macros: [
    { id: 'm1', name: 'A', value: m1, targets: [{ prop: 'pluginParam', layer: 'l1', paramId: 7, from: 0, to: 1 }, { prop: 'pluginParam', layer: 'l2', paramId: 9, from: 0, to: 1 }] },
    { id: 'm2', name: 'B', value: m2, targets: [{ prop: 'layerGainDb', layer: 'l1', from: -6, to: 0 }] }
  ]
})
const track = (r: unknown) => ({ id: 'i1', type: 'instrument', pluginSlots: [slot('s1'), slot('s2')], rack: r })

test('macro plugin parameters: one send per changed target, to the layer\'s running slot', () => {
  const both = new Set([0, 1])
  assert.deepEqual(rackParamSends('i1', null, track(rack(0.25)), both), [
    { track: 'i1', slot: -1, id: 7, value: 0.25 }, { track: 'i1', slot: -2, id: 9, value: 0.25 }
  ])
  assert.equal(rackParamSends('i1', track(rack(0.25)), track(rack(0.25)), both).length, 0, 'unchanged = no send')
  assert.equal(rackParamSends('i1', track(rack(0.25)), track(rack(0.25, 1)), both).length, 0, 'a layer-gain macro is not a plugin parameter')
  assert.deepEqual(rackParamSends('i1', track(rack(0.25)), track(rack(0.5)), new Set([1])), [{ track: 'i1', slot: -2, id: 9, value: 0.5 }], 'only running slots')
  assert.deepEqual(rackParamSends('i1', null, track(undefined), both), [])
})
