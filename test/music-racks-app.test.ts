// MX-racksd2: the app (main process) sends the rack: slot mapping, instrumentPrepare/renderOffline shape, rackSet on a macro edit.
import test from 'node:test'
import assert from 'node:assert/strict'
import { hostedSlots } from '../src/shared/plugins/slotPlan'
import type { PluginDescription } from '../src/shared/plugins/scan'
import { rackWire, rackSnapshotOf } from '../src/shared/music/rackWire'
import { attachSamplers, rackOnlyChanges, LiveInstruments, type SamplerSources } from '../src/main/instrumentLive'
import { validateRequest, type WireInstrumentTrack } from '../src/shared/audioProtocol'
import type { MusicSection } from '../src/shared/music/model'

const d = (uid: string, category: 'instrument' | 'effect' = 'instrument'): PluginDescription => ({ uid, name: `P${uid}`, vendor: 'V', version: '1.0.0', format: 'VST3', category, layouts: [] }) as PluginDescription
const UIDS = ['A0000000000000000000000000000001', 'A0000000000000000000000000000002', 'A0000000000000000000000000000003']
const slot = (id: string, uid: string) => ({ v: 1, id, plugin: { format: 'VST3', uid, name: `P${uid}`, vendor: 'V', version: '1.0.0', category: 'instrument' }, bypass: false, mix: 1 })
const rack = (macro = 0) => ({
  layers: [{ id: 'l1', deviceRef: 's1', keyRange: [0, 59] }, { id: 'l2', deviceRef: 's2', keyRange: [60, 127] }],
  macros: [{ id: 'm1', name: 'Mix', value: macro, targets: [{ prop: 'layerGainDb', layer: 'l2', from: -12, to: 0 }] }]
})
const track = (r: unknown, extra: Record<string, unknown> = {}) => ({ id: 'i1', type: 'instrument', name: 'Rack', gainDb: 0, pan: 0, mute: false, solo: false, pluginSlots: [slot('s1', UIDS[0]!), slot('s2', UIDS[1]!)], ...(r ? { rack: r } : {}), ...extra })
const section = (t: unknown) => ({ tracks: [t] }) as unknown as MusicSection
const installed = UIDS.map((u) => d(u))

test('a 2-slot rack hosts its plugins at slots -1 and -2 (list index k = slot -1 - k)', () => {
  const { slots, skipped } = hostedSlots(section(track(rack())) as never, installed)
  assert.deepEqual(slots.map((s) => [s.chain, s.slot, s.slotId]), [['i1', -1, 's1'], ['i1', -2, 's2']])
  assert.deepEqual(skipped, [])
  // the same track without a rack keeps today's mapping: one instrument at -1, the second is skipped
  const plain = hostedSlots(section(track(null)) as never, installed)
  assert.deepEqual(plain.slots.map((s) => [s.slot, s.slotId]), [[-1, 's1']])
  assert.equal(plain.skipped.length, 1)
})

test('rack slots past the 4th and non-instrument plugins are skipped with a notice', () => {
  const five = [1, 2, 3, 4, 5].map((n) => slot(`s${n}`, UIDS[0]!))
  const r = { layers: [{ id: 'l1', deviceRef: 's1' }] }
  const out = hostedSlots(section(track(r, { pluginSlots: five })) as never, installed)
  assert.deepEqual(out.slots.map((s) => s.slot), [-1, -2, -3, -4])
  assert.equal(out.skipped.length, 1)
  const fx = hostedSlots(section(track(r)) as never, [d(UIDS[0]!, 'effect'), d(UIDS[1]!, 'effect')])
  assert.equal(fx.slots.length, 0)
})

test('rackWire: running slots route, a slot that is not running passes through, no rack / unreadable rack = null', () => {
  const w = rackWire(track(rack()) as never, new Set([0, 1]))!
  assert.equal(w.slots, 2)
  assert.deepEqual(w.snapshot.layers.map((l) => [l.slot, l.passThrough]), [[0, false], [1, false]])
  assert.equal(rackWire(track(rack()) as never, new Set([0]))!.snapshot.layers[1]!.passThrough, true)
  assert.equal(rackWire(track(rack()) as never, new Set()), null)
  assert.equal(rackWire(track(null) as never, new Set([0])), null)
  assert.equal(rackWire(track({ layers: [{ id: 'l1', deviceRef: 'gone' }] }) as never, new Set([0])), null)
  assert.ok(validateRequest({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'i1', track: 1, rack: w }] }).ok)
})

const loader = { load: async () => ({ ok: true as const, handle: 1 }), unload: async () => undefined }
test('attachSamplers: a rack track is sent as { id, track, rack } only; tracks without a rack are unchanged', async () => {
  const wire: WireInstrumentTrack[] = [{ id: 'i1', track: 1 }, { id: 'i2', track: 2 }]
  const src: SamplerSources = { plan: () => null, loader, plugin: () => true, rack: (id) => (id === 'i1' ? rackWire(track(rack()) as never, new Set([0, 1])) : null) }
  const r = await attachSamplers(wire, src, [])
  assert.ok(r.ok)
  if (!r.ok) return
  assert.deepEqual(Object.keys(r.tracks[0]!).sort(), ['id', 'rack', 'track'])
  assert.deepEqual(r.tracks[1], { id: 'i2', track: 2, plugin: true })
  const plain = await attachSamplers(wire, { plan: () => null, loader }, [])
  assert.deepEqual(plain.ok && plain.tracks, wire) // byte-identical to today without a rack
})

test('a macro change is one rackSet and no re-prepare; other changes take the full sync', async () => {
  const run = (_id: string) => new Set([0, 1])
  const a = section(track(rack(0))), b = section(track(rack(1)))
  const ch = rackOnlyChanges(a, b, run)!
  assert.equal(ch.length, 1)
  assert.equal(ch[0]!.track, 'i1')
  assert.equal(ch[0]!.snapshot.layers[1]!.gain, 1) // macro 1 -> 0 dB
  assert.ok(Math.abs(rackSnapshotOf(a.tracks[0] as never, run('i1'))!.layers[1]!.gain - 10 ** (-12 / 20)) < 1e-9)
  assert.equal(rackOnlyChanges(a, a, run), null) // nothing changed
  assert.equal(rackOnlyChanges(a, section(track(rack(1), { gainDb: -3 })), run), null) // fader change: not a rack-only edit
  assert.equal(rackOnlyChanges(a, section(track(null)), run), null) // rack removed
  assert.equal(rackOnlyChanges(a, b, () => new Set()), null) // nothing running: full sync
  const log: Record<string, unknown>[] = []
  const live = new LiveInstruments({ request: async (q: unknown) => { log.push(q as never); return { ok: true } } } as never)
  assert.deepEqual(await live.rackSet(ch[0]!.track, ch[0]!.snapshot), { ok: true })
  assert.deepEqual(log.map((q) => q['type']), ['rackSet'])
  assert.ok(validateRequest({ type: 'rackSet', id: 1, track: 'i1', snapshot: ch[0]!.snapshot }).ok)
})
