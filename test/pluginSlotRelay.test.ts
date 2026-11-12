// DAW-E3a2 cp3: main's plugin slot relay (src/main/audioPluginSlots.ts) and the pure planner (shared/plugins/slotPlan.ts):
// scan-cache lookup (never a renderer path), load policy, stereo-only bus rule, 4-slot limit, add/set/remove diffs,
// stale-epoch events ignored, crash notice, re-enable, resync after a service restart.
import assert from 'node:assert/strict'
import test from 'node:test'
import { PluginSlotRelay, type PluginSlotNotice, type SlotStager } from '../src/main/audioPluginSlots'
import { validatePluginSlotEvent } from '../src/shared/plugins/pluginSlotProtocol'
import { newSlot } from '../src/shared/plugins/pluginState'
import { planSlot, slotDetailText, slotStateText, type SlotPlanContext } from '../src/shared/plugins/slotPlan'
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
    sent, fire: (data: Record<string, unknown>, name: 'pluginSlot' | 'pluginEditor' = 'pluginSlot') => ev.forEach((f) => f({ type: 'event', name, data })), restart: () => ready.forEach((f) => f(true)),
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

test('DAW-E3d: sandboxed slots are staged (sweep first, staged path sent), refused stages discarded, unknown outcome kept, remove released', async () => {
  const log: string[] = []
  const stager: SlotStager = {
    sweep: async () => { log.push('sweep') },
    stage: async (p) => { log.push(`stage ${p}`); return p.includes('Big') ? { ok: false, why: 'too-large' } : { ok: true, dir: `S:\\slots\\${log.length.toString(16).padStart(16, '0')}`, plugin: `S:\\slots\\${log.length.toString(16).padStart(16, '0')}\\Stub.vst3` } },
    discard: async (d) => { log.push(`discard ${d}`) },
    released: (d) => { log.push(`released ${d}`) },
  }
  const svc = fakeService()
  let answer: AudioReply | null = null
  const request = svc.request
  svc.request = async (r) => { if (answer && r['type'] === 'pluginSlotAdd') { svc.sent.push(r); return answer } return request(r) }
  const notices: PluginSlotNotice[] = []
  const sandboxed = cache({ trustedScan: undefined })
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: sandboxed, ctx: open }), emit: (n) => notices.push(n), stager })
  await relay.sync(section([newSlot('s1', desc())]))
  assert.deepEqual(log.slice(0, 2), ['sweep', 'stage C:\\VST3\\Stub.vst3'], 'swept once before the first add, then staged from the scan path')
  const add = svc.sent.find((r) => r['type'] === 'pluginSlotAdd')!
  assert.match(String(add['path']), /^S:\\slots\\[0-9a-f]{16}\\Stub\.vst3$/)
  assert.equal(add['trusted'], false)
  assert.equal(add['size'], 1234, 'size/mtime stay the scan record (the copy keeps the mtime; the service re-checks it)')
  // remove -> the service owns and deletes the stage; main only releases its budget
  await relay.sync(section([]))
  assert.ok(log.some((l) => l.startsWith('released S:\\slots\\')))
  assert.equal(log.filter((l) => l === 'sweep').length, 1, 'no sweep while the same service runs')
  // explicit refusal -> discarded; timeout -> kept (the service may own it)
  answer = { type: 'reply', id: 1, ok: false, error: 'plugin stage refused: name' }
  await relay.sync(section([newSlot('s2', desc())]))
  assert.ok(log.at(-1)!.startsWith('discard S:\\slots\\'))
  assert.match(notices.at(-1)!.message ?? '', /could not start/)
  answer = { type: 'reply', id: 1, ok: false, error: 'timeout' }
  const before = log.length
  await relay.sync(section([newSlot('s3', desc())]))
  assert.ok(!log.slice(before).some((l) => l.startsWith('discard')), 'unknown outcome: not deleted by main')
  // a copy refused by the caps: plain words, nothing sent
  answer = null
  const sent = svc.sent.length
  const big = cache({ trustedScan: undefined, displayPath: 'C:\\VST3\\Big.vst3' })
  const relay2 = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: big, ctx: open }), emit: (n) => notices.push(n), stager })
  await relay2.sync(section([newSlot('s4', desc())]))
  assert.equal(svc.sent.length, sent)
  assert.match(notices.at(-1)!.message ?? '', /too large to copy into the plugin sandbox\. Audio passes through\./)
  // service restart -> swept again before re-adding
  svc.restart()
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(log.filter((l) => l === 'sweep').length, 4, 'relay 1 first add, relay 2 first add, then both again after the restart')
  // no stager -> a sandboxed slot is refused with plain words, never launched unstaged
  const relay3 = new PluginSlotRelay({ service: fakeService(), hostContext: async () => ({ cache: sandboxed, ctx: open }), emit: (n) => notices.push(n) })
  await relay3.sync(section([newSlot('s5', desc())]))
  assert.match(notices.at(-1)!.message ?? '', /plugin sandbox is not available/)
})

test('DAW-E3d: fileSlotStager copies host + plugin into <root>\\<16 hex>, keeps the mtime, enforces the total budget, sweeps', async () => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const { fileSlotStager } = await import('../src/main/audioPluginSlots')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-e3d-stager-'))
  try {
    const host = path.join(tmp, 'host.exe')
    fs.writeFileSync(host, 'HOST')
    const plugin = path.join(tmp, 'Fx.vst3')
    fs.writeFileSync(plugin, Buffer.alloc(100))
    fs.utimesSync(plugin, new Date(1700000000000), new Date(1700000000000))
    const root = path.join(tmp, 'plugin-slots')
    const st = fileSlotStager(root, host, 150)
    const a = await st.stage(plugin)
    assert.ok(a.ok)
    assert.match(path.basename(a.dir), /^[0-9a-f]{16}$/)
    assert.equal(fs.readFileSync(path.join(a.dir, 'mm-plugin-host.exe'), 'utf8'), 'HOST')
    assert.equal(Math.round(fs.statSync(a.plugin).mtimeMs), 1700000000000, 'the copy keeps the mtime the service re-checks')
    const b = await st.stage(plugin)
    assert.deepEqual(b, { ok: false, why: 'budget' })
    assert.equal(fs.readdirSync(root).length, 1, 'the over-budget copy is removed')
    st.released(a.dir)
    assert.ok((await st.stage(plugin)).ok, 'a released stage frees its budget')
    await st.sweep()
    assert.deepEqual(fs.readdirSync(root), [])
    const missing = fileSlotStager(root, path.join(tmp, 'nope.exe'))
    assert.deepEqual(await missing.stage(plugin), { ok: false, why: 'host-missing' })
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('DAW-E3d: launch detail token -> plain words; unknown token from a newer service -> other; never a path', () => {
  const base = { track: 't1', slot: 0, epoch: 1, state: 'refused', reason: 'launch-failed', latency: 0, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false }
  const v = validatePluginSlotEvent({ ...base, detail: 'host-hash' })
  assert.ok(v.ok && v.value.detail === 'host-hash')
  const u = validatePluginSlotEvent({ ...base, detail: 'brand-new' })
  assert.ok(u.ok && u.value.detail === 'other')
  assert.ok(!validatePluginSlotEvent({ ...base, detail: 'C:\\Users\\x\\AppData\\Roaming\\Mirage\\plugin-slots\\x' }).ok, 'long text refused')
  assert.ok(!validatePluginSlotEvent({ ...base, detail: 5 }).ok)
  assert.equal(slotStateText('Stub', 'refused', 'launch-failed', false, false, 'host-hash'), 'Stub could not start. The plugin host could not start. The plugin host copy did not match the installed one. Audio passes through.')
  assert.equal(slotStateText('Stub', 'refused', 'launch-failed', false, true, 'other'), 'Stub could not start. The plugin host could not start. The track is silent.')
  assert.equal(slotDetailText('access-denied'), 'Windows refused to start the sandboxed plugin host.')
})

test('relay (DAW-E6-3): counters event -> notice metrics (numbers only); no cpu = no metrics', async () => {
  const svc = fakeService()
  const notices: PluginSlotNotice[] = []
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: (n) => notices.push(n) })
  await relay.sync(section([newSlot('s1', desc())]))
  const base = { track: 't1', slot: 0, epoch: 1, state: 'ready', latency: 512, crashes: 0, restarts: 0, hostLate: 2, sanitised: 0, forcedBypass: false }
  svc.fire(base)
  assert.equal(notices.at(-1)!.metrics, undefined)
  svc.fire({ ...base, cpu: 0.192, peakCpu: 0.201, memoryMb: 4, underruns: 1 })
  assert.deepEqual(notices.at(-1)!.metrics, { cpu: 0.192, peakCpu: 0.201, memoryMb: 4, underruns: 1, hostLate: 2 })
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

test('DAW-E5a relay: editor requests for running slots only (current epoch), editor events by project slot id, restart -> editors lost', async () => {
  const svc = fakeService()
  const events: { chain: string; slotId: string; kind: string }[] = []
  let lost = 0
  const relay = new PluginSlotRelay({
    service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: () => {},
    editorEvent: (chain, slotId, e) => events.push({ chain, slotId, kind: e.kind }), editorsLost: () => { lost++ },
  })
  await relay.sync(section([newSlot('s1', desc())]))
  assert.equal(relay.hosts('t1', 's1'), true)
  assert.equal(relay.hosts('t1', 'nope'), false)
  assert.equal(relay.pluginName('t1', 's1'), 'Stub Gain')
  assert.equal(await relay.editor('t1', 's1', { op: 'show', x: 10, y: 20, w: 0, h: 0, title: 'Stub Gain - t1' }), true)
  assert.deepEqual(svc.sent.at(-1), { type: 'pluginEditor', track: 't1', slot: 0, epoch: 1, op: 'show', x: 10, y: 20, w: 0, h: 0, title: 'Stub Gain - t1' })
  assert.equal(await relay.editor('t2', 's1', { op: 'hide' }), false, 'not running: nothing sent')
  const closed = { track: 't1', slot: 0, kind: 'closed', state: 'closed', reason: 'host-ended' }
  svc.fire({ ...closed, epoch: 7 }, 'pluginEditor')
  svc.fire({ ...closed, epoch: 1, reason: 'C:\\x.vst3' }, 'pluginEditor')
  assert.equal(events.length, 0, 'other epoch / invalid reason ignored')
  svc.fire({ ...closed, epoch: 1 }, 'pluginEditor')
  assert.deepEqual(events, [{ chain: 't1', slotId: 's1', kind: 'closed' }])
  svc.restart()
  assert.equal(lost, 1, 'service restart: every editor went with its host')
})
