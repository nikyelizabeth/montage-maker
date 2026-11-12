// DAW-E3a2 cp3: main's plugin slot relay (src/main/audioPluginSlots.ts) and the pure planner (shared/plugins/slotPlan.ts):
// scan-cache lookup (never a renderer path), load policy, stereo-only bus rule, 4-slot limit, add/set/remove diffs,
// stale-epoch events ignored, crash notice, re-enable, resync after a service restart.
import assert from 'node:assert/strict'
import test from 'node:test'
import { PluginSlotRelay, type PluginSlotNotice } from '../src/main/audioPluginSlots'
import { newSlot } from '../src/shared/plugins/pluginState'
import { planSlot, type SlotPlanContext } from '../src/shared/plugins/slotPlan'
import type { PluginDescription, ScanCache } from '../src/shared/plugins/scan'
import type { AudioEvent, AudioReply } from '../src/shared/audioProtocol'

const desc = (over: Partial<PluginDescription> = {}): PluginDescription => ({ uid: 'ABC123', name: 'Stub Gain', vendor: 'Mirage', version: '1.0', format: 'VST3', category: 'effect', layouts: [{ inputs: [2], outputs: [2] }], ...over })
const cache = (over: Partial<ScanCache['entries'][number]> = {}, d: PluginDescription[] = [desc()]): ScanCache => ({
  version: 1 as ScanCache['version'], folders: [],
  entries: [{ path: 'c:\\vst3\\stub.vst3', displayPath: 'C:\\VST3\\Stub.vst3', size: 1234, mtimeMs: 1700000000000, scannedAt: '2026-11-11T00:00:00Z', plugins: d, quarantine: null, trustedScan: true, ...over }],
})
const open: SlotPlanContext = { protectedProject: false, protectedSessionUnlocked: false, protectedProfile: false, denyRoots: [] }
const section = (slots: unknown[]) => ({ tracks: [{ id: 't1', pluginSlots: slots }, { id: 't2' }], master: {} })

function fakeService() {
  const sent: Record<string, unknown>[] = []
  let epoch = 0
  const ev: ((e: AudioEvent) => void)[] = []
  const ready: ((r: boolean) => void)[] = []
  return {
    sent, fire: (data: Record<string, unknown>) => ev.forEach((f) => f({ type: 'event', name: 'pluginSlot', data })), restart: () => ready.forEach((f) => f(true)),
    request: async (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      return { type: 'reply', id: 1, ok: true, result: r['type'] === 'pluginSlotAdd' ? { accepted: true, epoch: ++epoch } : {} }
    },
    addEventListener: (f: (e: AudioEvent) => void) => { ev.push(f) },
    addReadyListener: (f: (r: boolean) => void) => { ready.push(f); return () => {} },
  }
}

test('planSlot: trusted effect from the scan cache -> launch request with the cache path, size and mtime', () => {
  const p = planSlot(newSlot('s1', desc()).plugin, cache(), open)
  assert.ok(p.ok)
  assert.deepEqual(p.ok && p.launch, { path: 'C:\\VST3\\Stub.vst3', uid: 'ABC123', trusted: true, container: '', memoryLimitMb: 2048, protectedProfile: false, size: 1234, mtimeMs: 1700000000000 })
})

test('planSlot: refusals (missing, quarantined, instrument, protected rules, non-stereo, path)', () => {
  const ref = newSlot('s1', desc()).plugin
  const r = (c: ScanCache, ctx = open, d = ref) => { const p = planSlot(d, c, ctx); return p.ok ? 'ok' : p.message }
  assert.match(r(cache({}, [desc({ uid: 'OTHER' })])), /not installed/)
  assert.match(r(cache({ quarantine: { reason: 'crash', detail: '', at: '' } })), /quarantined/)
  // DAW-E3b: an instrument slot needs an instrument scan record (category is part of the lookup)
  assert.match(r(cache(), open, { ...ref, category: 'instrument' }), /not installed/)
  assert.match(r(cache(), { ...open, protectedSessionUnlocked: true }), /Trusted plugins are not loaded while a protected profile is unlocked/)
  assert.match(r(cache(), { ...open, protectedProject: true }), /Trusted plugins are not allowed in this protected project/)
  const sandboxed = planSlot(ref, cache({ trustedScan: undefined }), { ...open, protectedProject: true })
  assert.ok(sandboxed.ok && !sandboxed.launch.trusted && /^MontageMirage\.Plugin\.[0-9a-f]{16}$/.test(sandboxed.launch.container), 'a sandboxed plugin may run in a protected project, with its container')
  assert.match(r(cache({}, [desc({ layouts: [{ inputs: [1], outputs: [1] }] })])), /cannot carry every channel/)
  assert.match(r(cache({}, [desc({ layouts: [{ inputs: [6], outputs: [6] }] })])), /cannot carry every channel|only stereo plugins/)
  assert.match(r(cache({}, [desc({ layouts: [] })])), /no matching input\/output layout/)
  assert.match(r(cache({ displayPath: '\\\\server\\share\\Stub.vst3' })), /path is not supported/)
})

test('relay: add, set on change, remove when gone; 5th slot reported as not running', async () => {
  const svc = fakeService()
  const notices: PluginSlotNotice[] = []
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: (n) => notices.push(n) })
  const s1 = newSlot('s1', desc())
  await relay.sync(section([s1]))
  assert.deepEqual(svc.sent.map((r) => r['type']), ['pluginSlotAdd'])
  assert.equal(svc.sent[0]!['path'], 'C:\\VST3\\Stub.vst3')
  assert.equal(svc.sent[0]!['track'], 't1')
  assert.deepEqual(relay.runningKeys, ['t1#0'])
  await relay.sync(section([{ ...s1, mix: 0.5 }]))
  assert.deepEqual(svc.sent.at(-1), { type: 'pluginSlotSet', track: 't1', slot: 0, bypass: false, mix: 0.5 })
  await relay.sync(section([{ ...s1, mix: 0.5 }]))
  assert.equal(svc.sent.length, 2, 'no change, nothing sent')
  const five = ['a', 'b', 'c', 'd', 'e'].map((id) => newSlot(id, desc()))
  await relay.sync(section(five))
  assert.equal(svc.sent.filter((r) => r['type'] === 'pluginSlotAdd').length, 1 + 4, 's1, then a (replaces s1 in slot 0: other slot id), b, c, d')
  assert.ok(notices.some((n) => n.slotId === 'e' && n.state === 'not-running' && /up to 4 hosted plugins/.test(n.message ?? '')))
  await relay.sync(section([]))
  assert.deepEqual(relay.runningKeys, [])
  assert.equal(svc.sent.filter((r) => r['type'] === 'pluginSlotRemove').length, 1 + 4)
})

test('DAW-E3b: the first instrument slot of a track runs as slot -1 (stereo out, no input), others and the master are not running', async () => {
  const inst = desc({ uid: 'INST1', name: 'Stub Instrument', category: 'instrument', layouts: [{ inputs: [], outputs: [2] }] })
  const c = cache({}, [desc(), inst])
  const p = planSlot(newSlot('i1', inst).plugin, c, open)
  assert.ok(p.ok, p.ok ? '' : p.message)
  const mono = planSlot(newSlot('i1', inst).plugin, cache({}, [{ ...inst, layouts: [{ inputs: [], outputs: [1] }] }]), open)
  assert.ok(mono.ok ? mono.notice !== null : true, 'a mono instrument is adapted with a notice or refused, never silently')
  const svc = fakeService()
  const notices: PluginSlotNotice[] = []
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: c, ctx: open }), emit: (n) => notices.push(n) })
  const sec = { tracks: [{ id: 't1', type: 'instrument', pluginSlots: [newSlot('i1', inst), newSlot('e1', desc()), newSlot('i2', inst)] }, { id: 'au', type: 'audio', pluginSlots: [newSlot('ia', inst)] }], master: { pluginSlots: [newSlot('im', inst)] } }
  await relay.sync(sec)
  const adds = svc.sent.filter((r) => r['type'] === 'pluginSlotAdd')
  assert.deepEqual(adds.map((r) => [r['track'], r['slot'], r['uid']]), [['t1', -1, 'INST1'], ['t1', 0, 'ABC123']])
  assert.deepEqual(relay.runningKeys, ['t1#-1', 't1#0'])
  assert.deepEqual([...relay.instrumentTracks()], ['t1'])
  assert.ok(notices.some((n) => n.slotId === 'i2' && n.state === 'not-running' && /one instrument plugin/.test(n.message ?? '')))
  assert.ok(notices.some((n) => n.slotId === 'im' && n.state === 'not-running' && /needs an instrument track/.test(n.message ?? '')))
  assert.ok(notices.some((n) => n.slotId === 'ia' && n.state === 'not-running' && /needs an instrument track/.test(n.message ?? '')), 'audio track: not running')
  // crash of the instrument -> notice naming it; re-enable sends slot -1
  svc.fire({ track: 't1', slot: -1, epoch: 1, state: 'crashed', reason: 'crashed', latency: 256, crashes: 1, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: true })
  assert.ok(notices.some((n) => n.slotId === 'i1' && n.crashed && /Stub Instrument stopped responding/.test(n.message ?? '')))
  svc.fire({ track: 't1', slot: -1, epoch: 1, state: 'unavailable', reason: 'crashed', latency: 256, crashes: 3, restarts: 2, hostLate: 0, sanitised: 0, forcedBypass: true })
  assert.ok(notices.some((n) => n.slotId === 'i1' && /The track is silent/.test(n.message ?? '')), 'instrument: no "audio passes through"')
  assert.equal(await relay.reenable('t1', 'i1'), true)
  assert.deepEqual(svc.sent.at(-1), { type: 'pluginSlotSet', track: 't1', slot: -1, bypass: false })
  await relay.sync({ tracks: [{ id: 't1', type: 'instrument', pluginSlots: [newSlot('e1', desc())] }], master: {} })
  assert.deepEqual([...relay.instrumentTracks()], [])
})

test('DAW-E3b: attachSamplers sends a hosted-instrument track as plugin: true (no voice, no sampler)', async () => {
  const { attachSamplers } = await import('../src/main/instrumentLive')
  const loaded: number[] = []
  const r = await attachSamplers([{ id: 't1', track: 1, voice: undefined }, { id: 't2', track: 2 }], {
    plan: () => null, loader: { load: async () => ({ ok: false, error: 'x' }), unload: async () => {} }, plugin: (id) => id === 't1',
  }, loaded)
  assert.ok(r.ok)
  assert.deepEqual(r.ok && r.tracks, [{ id: 't1', track: 1, plugin: true }, { id: 't2', track: 2 }])
})

test('relay: events -> notices (crash toast once), stale epoch ignored, re-enable, resync after restart, no host context = nothing runs', async () => {
  const svc = fakeService()
  const notices: PluginSlotNotice[] = []
  let ctx: { cache: ScanCache; ctx: SlotPlanContext } | null = { cache: cache(), ctx: open }
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ctx, emit: (n) => notices.push(n) })
  await relay.sync(section([newSlot('s1', desc())]))
  const base = { track: 't1', slot: 0, latency: 512, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false }
  svc.fire({ ...base, epoch: 99, state: 'crashed', reason: 'crashed' })
  assert.equal(notices.length, 0, 'event of another epoch ignored')
  svc.fire({ ...base, epoch: 1, state: 'crashed', reason: 'crashed', crashes: 1, forcedBypass: true })
  svc.fire({ ...base, epoch: 1, state: 'restarted', crashes: 1, restarts: 1, forcedBypass: true })
  assert.equal(notices.filter((n) => n.crashed).length, 1)
  const crash = notices.find((n) => n.crashed)!
  assert.equal(crash.slotId, 's1')
  assert.equal(crash.pluginName, 'Stub Gain')
  assert.match(crash.message ?? '', /stopped responding and was bypassed/)
  assert.equal(notices.at(-1)!.forcedBypass, true)
  svc.fire({ ...base, epoch: 1, state: 'bogus' })
  assert.equal(notices.length, 2, 'invalid event dropped')
  assert.equal(await relay.reenable('t1', 's1'), true)
  assert.deepEqual(svc.sent.at(-1), { type: 'pluginSlotSet', track: 't1', slot: 0, bypass: false })
  assert.equal(await relay.reenable('t1', 'nope'), false)
  // service restart: everything is added again
  const adds = () => svc.sent.filter((r) => r['type'] === 'pluginSlotAdd').length
  svc.restart()
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(adds(), 2)
  // decoy / guest / locked cache: slots are removed, nothing added
  ctx = null
  await relay.sync(section([newSlot('s1', desc())]))
  assert.deepEqual(relay.runningKeys, [])
  assert.equal(svc.sent.at(-1)!['type'], 'pluginSlotRemove')
})
