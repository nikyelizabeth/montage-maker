// MX-racksd: wire shape of the instrument rack (rack instrument tracks, rackSet, rack plugin slots -2 .. -4). Mirrors native
// parseWireRack / parseRackSnapshot; the real service refuses the same inputs (test/native/rackServiceNative.test.ts).
import assert from 'node:assert/strict'
import test from 'node:test'
import { requiredVersion, validateRequest, type WireRackSnapshot } from '../src/shared/audioProtocol'
import { validatePluginSlotEvent, validatePluginSlotRequest } from '../src/shared/plugins/pluginSlotProtocol'

const layer = { slot: 0, keyLo: 0, keyHi: 127, keyFade: 0, velLo: 1, velHi: 127, velFade: 0, gain: 1, passThrough: false }
const snap: WireRackSnapshot = { voiceCap: 16, policy: 'dropOldest', layers: [layer, { ...layer, slot: 1, gain: 0.5 }] }
const prep = (rack: unknown, extra: Record<string, unknown> = {}) => ({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'a', track: 1, rack, ...extra }] })
const ok = (m: unknown) => assert.equal(validateRequest(m as never).ok, true, JSON.stringify(m))
const no = (m: unknown) => assert.equal(validateRequest(m as never).ok, false, JSON.stringify(m))

test('MX-racksd: rack instrument tracks and rackSet validate; bad shapes are refused', () => {
  ok(prep({ slots: 2, snapshot: snap }))
  ok({ type: 'rackSet', id: 2, track: 'a', snapshot: snap })
  no(prep({ slots: 5, snapshot: snap }))
  no(prep({ slots: 1, snapshot: snap })) // a running layer names slot 1 of a one-slot rack
  no(prep({ slots: 2, snapshot: { ...snap, policy: 'nope' } }))
  no(prep({ slots: 2, snapshot: { ...snap, voiceCap: 65 } }))
  no(prep({ slots: 2, snapshot: { ...snap, layers: Array(9).fill(layer) } }))
  no(prep({ slots: 2, snapshot: { ...snap, layers: [{ ...layer, keyLo: 80, keyHi: 10 }] } }))
  no(prep({ slots: 2, snapshot: { ...snap, layers: [{ ...layer, gain: 17 }] } }))
  no(prep({ slots: 2, snapshot: { ...snap, layers: [{ ...layer, extra: 1 }] } }))
  no(prep({ slots: 2, snapshot: snap, extra: 1 }))
  no(prep({ slots: 2, snapshot: snap }, { plugin: true })) // a rack is its own source kind
  no(prep({ slots: 2, snapshot: snap }, { voice: {} }))
  no({ type: 'rackSet', id: 2, track: 'a', snapshot: { ...snap, layers: [{ ...layer, slot: 9 }] } })
  // a pass-through layer may name a missing / overflow slot (compileRackSnapshot marks it)
  ok({ type: 'rackSet', id: 2, track: 'a', snapshot: { ...snap, layers: [{ ...layer, slot: -1, passThrough: true }] } })
})

test('MX-racksd: racks need protocol 42 (no bump); rack plugin slots -2 .. -4 are instrument slots', () => {
  assert.equal(requiredVersion('rackSet'), 42)
  assert.equal(requiredVersion('instrumentPrepare', prep({ slots: 2, snapshot: snap }) as never), 42)
  assert.equal(requiredVersion('instrumentPrepare', { type: 'instrumentPrepare', tracks: [{ id: 'a', track: 1, plugin: true }] } as never), 14)
  const add = (slot: number, track = 'a') => ({
    type: 'pluginSlotAdd', track, slot, path: 'C:\\Plugins\\x.vst3', uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
    protectedProfile: false, size: 10, mtimeMs: 1, bypass: false, mix: 1
  })
  assert.equal(requiredVersion('pluginSlotAdd', add(-2) as never), 42)
  assert.equal(requiredVersion('pluginSlotAdd', add(-1) as never), 14)
  assert.equal(validatePluginSlotRequest(add(-4) as never), null)
  assert.notEqual(validatePluginSlotRequest(add(-5) as never), null)
  assert.notEqual(validatePluginSlotRequest(add(-2, '@master') as never), null, 'the master has no instrument')
  const event = { track: 'a', slot: -3, epoch: 1, state: 'ready', latency: 0, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false, outputs: 1, outputBuses: 1 }
  assert.equal(validatePluginSlotEvent(event).ok, true)
})
