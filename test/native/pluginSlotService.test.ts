// DAW-E3a2 cp2: hosted plugin slots through the REAL audio service (protocol 13, design section 14). The service runs the
// null clock (no device), hosts the test-only Mirage Stub Gain VST3 (trusted containment) on a graph track and reports
// every state change as a `pluginSlot` event: ready, crash (test-hook kill) -> restarted with forced bypass, user
// re-enable, refusals (changed file, unknown track, bad path, locked), remove/remove-all, graph without the track.
// The audio itself is proven by test/native/pluginEngineNative.test.ts. Skipped when the binaries are not built.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { validPdcChangedEvent, validPdcReport, type PdcChangedEvent, type PdcReport } from '../../src/shared/audioProtocol'
import { validatePluginSlotEvent, type PluginSlotEvent } from '../../src/shared/plugins/pluginSlotProtocol'
import { validatePluginEditorEvent, type PluginEditorEvent } from '../../src/shared/plugins/pluginEditorProtocol'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const stub = path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const binary = path.join(stub, 'Contents', 'x86_64-win', 'MirageStubGain.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(binary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or stub not built (npm run build:native)' : false

const graph = (ids: string[]): GraphDescription => ({
  master: 1,
  tracks: ids.map((id) => ({ id, gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'sine' as const, freq: 220, amp: 0.3 } }] })),
})

test('plugin slots in the real service: ready, crash -> restarted + forced bypass, re-enable, refusals, remove', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: PluginSlotEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pluginSlot') return
    const v = validatePluginSlotEvent(e.data)
    assert.ok(v.ok, `event passes the strict schema: ${JSON.stringify(e.data)}`)
    if (v.ok) events.push(v.value)
  })
  const waitFor = async (what: string, pred: (e: PluginSlotEvent) => boolean, ms = 20000): Promise<PluginSlotEvent> => {
    const until = Date.now() + ms
    for (;;) {
      const hit = events.find(pred)
      if (hit) return hit
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}; events: ${JSON.stringify(events)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const st = fs.statSync(binary)
  const add = (over: Record<string, unknown> = {}) => svc.request({
    type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
    protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1, ...over,
  } as never)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)

    // refusals before anything starts
    const changed = await add({ size: st.size + 1 })
    assert.ok(!changed.ok && /file changed since the scan/.test(changed.error), JSON.stringify(changed))
    const unknown = await add({ track: 'zz' })
    assert.ok(!unknown.ok && /unknown track/.test(unknown.error))
    const rel = await add({ path: 'plugins\\x.vst3' })
    assert.ok(!rel.ok && /bad plugin path/.test(rel.error))
    const sandboxedNoContainer = await add({ trusted: false })
    assert.ok(!sandboxedNoContainer.ok && /bad container/.test(sandboxedNoContainer.error))

    // add -> starting -> ready, latency 2 x 256 (+ the stub's own 0)
    const r = await add()
    assert.ok(r.ok && r.result['accepted'] === true, JSON.stringify(r))
    const ready = await waitFor('ready', (e) => e.state === 'ready')
    assert.equal(ready.track, 'a')
    assert.equal(ready.latency, 512)
    const status = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(status.ok)
    const slots = (status.ok ? status.result['slots'] : []) as PluginSlotEvent[]
    assert.equal(slots.length, 1)
    assert.equal(slots[0]!.state, 'ready')

    // crash injection -> crashed, restarted with forced bypass (the blamed plugin stays bypassed)
    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })).ok)
    const crashed = await waitFor('crashed', (e) => e.state === 'crashed')
    assert.equal(crashed.reason, 'crashed')
    const restarted = await waitFor('restarted', (e) => e.state === 'restarted')
    assert.equal(restarted.forcedBypass, true)
    assert.equal(restarted.crashes, 1)
    assert.equal(restarted.restarts, 1)
    assert.equal(restarted.epoch, ready.epoch, 'same slot epoch')

    // the user's Re-enable clears the forced bypass
    assert.ok((await svc.request({ type: 'pluginSlotSet', track: 'a', slot: 0, bypass: false })).ok)
    const after = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(after.ok)
    assert.equal(((after.ok ? after.result['slots'] : []) as PluginSlotEvent[])[0]!.forcedBypass, false)
    const nothing = await svc.request({ type: 'pluginSlotSet', track: 'b', slot: 0, mix: 0.5 })
    assert.ok(!nothing.ok && /no plugin in this slot/.test(nothing.error))

    // lock: remove-all refuses later adds until unlocked
    assert.ok((await svc.request({ type: 'pluginSlotRemove', all: true })).ok)
    await waitFor('removed (lock)', (e) => e.state === 'removed' && e.epoch === ready.epoch)
    const locked = await add()
    assert.ok(!locked.ok && /locked/.test(locked.error))
    assert.ok((await svc.request({ type: 'pluginSlotUnlock' })).ok)

    // a new add gets a new epoch; a graph without the track removes it
    assert.ok((await add()).ok)
    const ready2 = await waitFor('ready again', (e) => e.state === 'ready' && e.epoch > ready.epoch)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['b']) })).ok)
    await waitFor('removed with its track', (e) => e.state === 'removed' && e.epoch === ready2.epoch)
    const empty = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(empty.ok)
    assert.equal(((empty.ok ? empty.result['slots'] : []) as unknown[]).length, 0)
  } finally {
    await svc.stop()
  }
})

// DAW-E6 (protocol 17): the slot's latency reaches the engine's PDC. Track a hosts the stub (2 x 256 handoff + 0), so b
// is delayed by 512 and the graph's total is 512; a bypassed plugin keeps its latency (ME-3); removing it re-plans to 0.
test('DAW-E6: getPdc reports the hosted slot latency, bypass keeps it, remove clears it', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const st = fs.statSync(binary)
  const pdc = async (): Promise<PdcReport> => {
    const r = await svc.request({ type: 'getPdc' } as never)
    assert.ok(r.ok, JSON.stringify(r))
    assert.ok(validPdcReport(r.ok ? r.result : null), JSON.stringify(r))
    return (r.ok ? r.result : {}) as PdcReport
  }
  const until = async (what: string, pred: (p: PdcReport) => boolean): Promise<PdcReport> => {
    const end = Date.now() + 20000
    for (;;) {
      const p = await pdc()
      if (pred(p)) return p
      if (Date.now() > end) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(p)}`)
      await new Promise((r) => setTimeout(r, 50))
    }
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    const before = await pdc()
    assert.equal(before.totalSamples, 0)
    assert.deepEqual(before.tracks.map((t) => t.latencySamples), [0, 0])
    assert.ok((await svc.request({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)).ok)
    const on = await until('total 512', (p) => p.totalSamples === 512)
    assert.deepEqual(on.tracks, [{ track: 'a', latencySamples: 512 }, { track: 'b', latencySamples: 0 }])
    assert.equal(on.limited, false)
    assert.ok(on.replans >= 1)
    assert.ok((await svc.request({ type: 'pluginSlotSet', track: 'a', slot: 0, bypass: true })).ok)
    await new Promise((r) => setTimeout(r, 300))
    assert.equal((await pdc()).totalSamples, 512, 'bypassed plugin keeps its latency')
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: 0 })).ok)
    await until('total 0 after remove', (p) => p.totalSamples === 0)
  } finally {
    await svc.stop()
  }
})

// DAW-E6-2 cp2: a plugin that changes its latency while playing. Track a hosts MirageStubLatencySwitch (512, then 256 after
// one second of audio), track c MirageStubLatency (512), b is direct. Live slot latency = 2 x 256 handoff + the plugin's.
// The service re-plans when a's latency drops; the total stays 1024 (set by c), so b's compensation does not move; each
// re-plan is announced as a `pdcChanged` event, which carries duringRecording: true while a take is recorded.
const latStub = (name: string): string => path.join(build, `mm_host_stub_${name}_artefacts`, 'Release', 'VST3', `${name === 'latency' ? 'MirageStubLatency' : 'MirageStubLatencySwitch'}.vst3`)
const latBin = (name: string): string => path.join(latStub(name), 'Contents', 'x86_64-win', path.basename(latStub(name)))
const skipLat = skip || (!fs.existsSync(latBin('latency')) || !fs.existsSync(latBin('latency_switch')) ? 'latency stubs not built (npm run build:native)' : false)
test('DAW-E6-2: a plugin latency change while playing re-plans PDC, the total holds, pdcChanged (duringRecording while recording)', { skip: skipLat, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const changes: PdcChangedEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pdcChanged') return
    assert.ok(validPdcChangedEvent(e.data), `pdcChanged passes the validator: ${JSON.stringify(e.data)}`)
    changes.push(e.data as PdcChangedEvent)
  })
  const pdc = async (): Promise<PdcReport> => {
    const r = await svc.request({ type: 'getPdc' } as never)
    assert.ok(r.ok && validPdcReport(r.result), JSON.stringify(r))
    return (r.ok ? r.result : {}) as PdcReport
  }
  const lat = (p: { tracks: PdcReport['tracks'] }, id: string): number => p.tracks.find((t) => t.track === id)?.latencySamples ?? -1
  const until = async <T,>(what: string, get: () => Promise<T> | T, pred: (v: T) => boolean): Promise<T> => {
    const end = Date.now() + 20000
    for (;;) {
      const v = await get()
      if (pred(v)) return v
      if (Date.now() > end) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v)} events ${JSON.stringify(changes)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const add = (track: string, name: string) => {
    const st = fs.statSync(latBin(name))
    return svc.request({
      type: 'pluginSlotAdd', track, slot: 0, path: latStub(name), uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b', 'c']) })).ok)
    assert.ok((await add('c', 'latency')).ok)
    await until('c at 1024', pdc, (p) => lat(p, 'c') === 1024)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    assert.ok((await add('a', 'latency_switch')).ok)
    const both = await until('a and c at 1024', pdc, (p) => lat(p, 'a') === 1024 && lat(p, 'c') === 1024)
    assert.equal(both.totalSamples, 1024)
    assert.equal(lat(both, 'b'), 0)
    // the switch stub drops to 256 after one second of audio: a = 768, total still 1024 (c), b untouched
    const switched = await until('a at 768', pdc, (p) => lat(p, 'a') === 768)
    assert.equal(switched.totalSamples, 1024, 'the total is set by c and holds')
    assert.equal(lat(switched, 'b'), 0)
    assert.ok(switched.replans > both.replans, 're-planned on the latency change')
    const note = await until('pdcChanged for the switch', () => changes, (c) => c.some((e) => lat(e, 'a') === 768))
    const ev = note.find((e) => lat(e, 'a') === 768)!
    assert.equal(ev.totalSamples, 1024)
    assert.equal(ev.duringRecording, false)

    // while recording: removing c re-plans (total 768) and the notice says a take is being recorded
    assert.ok((await svc.request({ type: 'setNullInput', channels: 2 })).ok)
    assert.ok((await svc.request({ type: 'recConfigure', tracks: [[0]] })).ok)
    assert.ok((await svc.request({ type: 'recTrack', track: 0, armed: true })).ok)
    const rs = await svc.request({ type: 'recStart' })
    assert.ok(rs.ok && rs.result['recording'] === true, JSON.stringify(rs))
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'c', slot: 0 })).ok)
    const rec = await until('pdcChanged while recording', () => changes, (c) => c.some((e) => e.duringRecording && e.totalSamples === 768))
    assert.ok(rec.length >= 2)
    assert.ok((await svc.request({ type: 'recStop' })).ok)
  } finally {
    await svc.stop()
  }
})

// 3589aab cp2: a master-only chain change (setInsert on "@master") re-plans nothing (no track moves) but changes the whole
// mix's output latency: the service announces it with pdcChanged (masterSamples/outputSamples 72 for a 48 kHz limiter, then 0).
test('3589aab: adding and removing a master limiter sends pdcChanged with outputSamples 72 then 0', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const changes: PdcChangedEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pdcChanged') return
    assert.ok(validPdcChangedEvent(e.data), `pdcChanged passes the validator: ${JSON.stringify(e.data)}`)
    changes.push(e.data as PdcChangedEvent)
  })
  const until = async (what: string, pred: () => boolean): Promise<void> => {
    const end = Date.now() + 20000
    while (!pred()) {
      if (Date.now() > end) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(changes)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const limiter = { type: 'setInsert', track: '@master', pos: 0, kind: 5, bypass: false, mix: 1, params: [-3, 80, 0] }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a']) })).ok)
    await new Promise((r) => setTimeout(r, 300))
    const quiet = changes.length
    const r = await svc.request(limiter as never)
    assert.ok(r.ok, JSON.stringify(r))
    await until('outputSamples 72', () => changes.slice(quiet).some((e) => e.outputSamples === 72))
    const on = changes.slice(quiet).find((e) => e.outputSamples === 72)!
    assert.equal(on.masterSamples, 72, 'master limiter look-ahead')
    assert.equal(on.totalSamples, 0, 'track PDC total keeps its meaning')
    assert.equal(on.duringRecording, false)
    const get = await svc.request({ type: 'getPdc' } as never)
    assert.ok(get.ok && validPdcReport(get.result) && get.result['outputSamples'] === 72, JSON.stringify(get))
    const mark = changes.length
    assert.ok((await svc.request({ ...limiter, kind: 0, params: [] } as never)).ok)
    await until('outputSamples 0', () => changes.slice(mark).some((e) => e.outputSamples === 0))
    assert.equal(changes.slice(mark).find((e) => e.outputSamples === 0)!.masterSamples, 0)
    // a graph swap carrying the master chain is announced the same way
    const mark2 = changes.length
    assert.ok((await svc.request({ type: 'setGraph', graph: { ...graph(['a']), masterInserts: [{ kind: 5, bypass: false, mix: 1, params: [-3, 80, 0] }] } })).ok)
    await until('outputSamples 72 after a graph swap', () => changes.slice(mark2).some((e) => e.outputSamples === 72))
  } finally {
    await svc.stop()
  }
})

// 3589aab cp3: a hosted plugin on the master (MirageStubLatency: a pure 512-sample delay that reports 512) is output latency:
// live getPdc/pdcChanged report the slot's latency as masterSamples/outputSamples (track total stays 0), and the export drops
// the lockstep plugin's 512 samples so a click at timeline sample 1000 is the export's sample 1000.
test('3589aab: master plugin latency is reported as output latency and dropped by the export (impulse on the timeline sample)', { skip: skipLat, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const changes: PdcChangedEvent[] = []
  const slots: PluginSlotEvent[] = []
  svc.addEventListener((e) => {
    if (e.name === 'pdcChanged' && validPdcChangedEvent(e.data)) changes.push(e.data)
    if (e.name === 'pluginSlot') { const v = validatePluginSlotEvent(e.data); if (v.ok) slots.push(v.value) }
  })
  const AT = 1000, LEN = 8192
  const g: GraphDescription = { master: 1, tracks: [{ id: 'a', gain: 1, pan: 0, clips: [{ start: AT, length: 1, source: { kind: 'click', amp: 0.5 } }] }] }
  const render = async (): Promise<{ left: Float32Array; last: Record<string, unknown> }> => {
    const start = await svc.request({ type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: LEN, format: 'wav', bitDepth: 32, dither: 'none', seed: 1 } as never)
    assert.ok(start.ok, JSON.stringify(start))
    const chunks: Buffer[] = []
    let last: Record<string, unknown> = {}
    for (;;) {
      const r = await svc.request({ type: 'renderPull', frames: 4096 })
      assert.ok(r.ok, JSON.stringify(r))
      if (r.result['preparing'] === true) { await new Promise((res) => setTimeout(res, 20)); continue }
      chunks.push(Buffer.from(String(r.result['data']), 'base64'))
      if (r.result['done'] === true) { last = r.result; break }
    }
    const all = Buffer.concat(chunks)
    const left = new Float32Array(LEN)
    for (let i = 0; i < LEN; i++) left[i] = all.readFloatLE(i * 8)
    return { left, last }
  }
  const firstHit = (x: Float32Array): number => x.findIndex((v) => Math.abs(v) > 1e-6)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'setGraph', graph: g })).ok)
    const ref = await render()
    assert.equal(firstHit(ref.left), AT, 'reference: the click on its timeline sample')
    const st = fs.statSync(latBin('latency'))
    const add = await svc.request({
      type: 'pluginSlotAdd', track: '@master', slot: 0, path: latStub('latency'), uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
    assert.ok(add.ok, JSON.stringify(add))
    const wet = await render()
    assert.equal(wet.last['preRollSamples'], 512, 'the lockstep master plugin latency is part of the dropped pre-roll')
    assert.equal(firstHit(wet.left), AT, 'the export\'s first impulse is on the timeline sample')
    assert.ok(Math.abs(wet.left[AT]! - ref.left[AT]!) < 1e-6, `same impulse level (${wet.left[AT]} vs ${ref.left[AT]})`)

    // live: the slot starts with a clock; its latency (handoff + 512) is the master's output latency, PDC total stays 0
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    const end = Date.now() + 20000
    let ready: PluginSlotEvent | undefined
    let pdc: PdcReport | null = null
    while (Date.now() < end) {
      ready = slots.find((e) => e.track === '@master' && e.state === 'ready')
      if (ready) {
        const r = await svc.request({ type: 'getPdc' } as never)
        if (r.ok && validPdcReport(r.result) && r.result.outputSamples === ready.latency) { pdc = r.result; break }
      }
      await new Promise((r) => setTimeout(r, 50))
    }
    assert.ok(ready && pdc, `live master slot latency reported: ${JSON.stringify({ ready, slots, changes })}`)
    console.log(`master stub: slot latency ${ready!.latency}, getPdc ${JSON.stringify(pdc)}`)
    assert.ok(ready!.latency! >= 512, 'handoff + the plugin\'s 512')
    assert.equal(pdc!.masterSamples, ready!.latency)
    assert.equal(pdc!.totalSamples, 0, 'the master is not a track: no PDC re-plan')
    const endEv = Date.now() + 5000
    while (!changes.some((e) => e.outputSamples === ready!.latency) && Date.now() < endEv) await new Promise((r) => setTimeout(r, 25))
    assert.ok(changes.some((e) => e.outputSamples === ready!.latency && e.masterSamples === ready!.latency), `pdcChanged announced it: ${JSON.stringify(changes)}`)
  } finally {
    await svc.stop()
  }
})

// DAW-E6-2 cp3: per-plugin CPU. MirageStubBusy busy-waits 1000 us in every processBlock; at 256 frames / 48 kHz the block
// budget is 5333 us, so the expected figure is 0.1875 of the budget. Stated tolerance band: 0.15 .. 0.45 (lower bound = the
// busy-wait itself minus timer granularity; upper bound leaves room for scheduling on a loaded test machine). The figure rides
// on the 1/s counters event, and peakCpu >= cpu.
const busyStub = path.join(build, 'mm_host_stub_busy_artefacts', 'Release', 'VST3', 'MirageStubBusy.vst3')
const busyBin = path.join(busyStub, 'Contents', 'x86_64-win', 'MirageStubBusy.vst3')
const skipBusy = skip || (!fs.existsSync(busyBin) ? 'busy stub not built (npm run build:native)' : false)
test('DAW-E6-2: per-plugin CPU of a stub with a known cost per block is reported within the band', { skip: skipBusy, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: PluginSlotEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pluginSlot') return
    const v = validatePluginSlotEvent(e.data)
    assert.ok(v.ok, `event passes the strict schema: ${JSON.stringify(e.data)}`)
    if (v.ok) events.push(v.value)
  })
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    const st = fs.statSync(busyBin)
    const add = await svc.request({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: busyStub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
    assert.ok(add.ok && add.result['accepted'] === true, JSON.stringify(add))
    const end = Date.now() + 20000
    let hits: PluginSlotEvent[] = []
    while (Date.now() < end) {
      hits = events.filter((e) => e.state === 'ready' && (e.cpu ?? 0) > 0)
      if (hits.length >= 3) break
      await new Promise((r) => setTimeout(r, 50))
    }
    assert.ok(hits.length >= 3, `CPU reports arrived: ${JSON.stringify(events)}`)
    const last = hits[hits.length - 1]!
    console.log(`busy stub: cpu ${last.cpu} peak ${last.peakCpu} (expected 0.1875, band 0.15..0.45), reports ${hits.length}`)
    assert.ok(last.cpu! >= 0.15 && last.cpu! <= 0.45, `cpu ${last.cpu} within 0.15..0.45`)
    assert.ok(last.peakCpu! >= last.cpu!, 'peak >= average')
    // cp4: the live host's private bytes (> 0 while it runs) and device underruns since ready (the null clock has none)
    console.log(`busy stub: memoryMb ${last.memoryMb}, underruns ${last.underruns}, hostLate ${last.hostLate}`)
    assert.ok(Number.isInteger(last.memoryMb) && last.memoryMb! > 0 && last.memoryMb! < 2048, `memoryMb ${last.memoryMb}`)
    assert.equal(last.underruns, 0, 'no device underruns on the null clock')
    const status = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(status.ok)
    const slot = ((status.ok ? status.result['slots'] : []) as unknown[])[0]
    const sv = validatePluginSlotEvent(slot)
    assert.ok(sv.ok && (sv.value.memoryMb ?? 0) > 0 && sv.value.underruns === 0, `status carries the figures: ${JSON.stringify(slot)}`)
  } finally {
    await svc.stop()
  }
})

// DAW-E3a2 cp4: an offline render runs the slot through its own lockstep host (aligned, no latency); renderPull answers
// `preparing` while that host starts; a slot bypassed at render start renders dry and is listed in bypassedPlugins.
test('plugin slots in an offline render: lockstep wet, bypassed slot listed and dry', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const st = fs.statSync(binary)
  const LEN = 48000
  const render = async (): Promise<{ left: Float32Array; start: Record<string, unknown>; preparing: number }> => {
    const start = await svc.request({ type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: LEN, format: 'wav', bitDepth: 32, dither: 'none', seed: 1 } as never)
    assert.ok(start.ok, JSON.stringify(start))
    const chunks: Buffer[] = []
    let preparing = 0
    for (;;) {
      const r = await svc.request({ type: 'renderPull', frames: 4096 })
      assert.ok(r.ok, JSON.stringify(r))
      if (r.result['preparing'] === true) { assert.equal(r.result['frames'], 0); preparing++; await new Promise((res) => setTimeout(res, 20)); continue }
      chunks.push(Buffer.from(String(r.result['data']), 'base64'))
      if (r.result['done'] === true) break
    }
    const all = Buffer.concat(chunks)
    const left = new Float32Array(LEN)
    for (let i = 0; i < LEN; i++) left[i] = all.readFloatLE(i * 8)
    return { left, start: start.ok ? start.result : {}, preparing }
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a']) })).ok)
    const ref = await render()
    assert.deepEqual(ref.start['bypassedPlugins'], [])
    assert.equal(ref.start['plugins'], 0)

    // no device runs: the live slot stays pending, the render starts its own host
    const add = await svc.request({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
    assert.ok(add.ok, JSON.stringify(add))
    const wet = await render()
    assert.equal(wet.start['plugins'], 1)
    assert.ok(wet.preparing >= 1, 'renderPull answered preparing while the host started')
    let maxDiff = 0
    for (let i = 0; i < LEN; i++) maxDiff = Math.max(maxDiff, Math.abs(wet.left[i]! - 0.5 * ref.left[i]!))
    assert.ok(maxDiff < 1e-6, `left = 0.5 x reference, aligned (max diff ${maxDiff})`)

    assert.ok((await svc.request({ type: 'pluginSlotSet', track: 'a', slot: 0, bypass: true })).ok)
    const dry = await render()
    assert.deepEqual(dry.start['bypassedPlugins'], [{ track: 'a', slot: 0 }])
    assert.equal(dry.start['plugins'], 0)
    assert.deepEqual([...dry.left], [...ref.left], 'bypassed slot renders dry')
  } finally {
    await svc.stop()
  }
})

// DAW-E3b: the track's hosted INSTRUMENT (slot -1, protocol 14) through the real service with the test-only stub instrument
// (0.25 while a note is held). Live: ready with one block of latency, the track's instrumentPrepare source is the plugin,
// crash -> restarted + forced bypass. Offline: the render starts its own lockstep instrument host; MIDI from the render score
// sounds sample-exactly (note-on at 1000 -> 0.25 from sample 1000, note-off at 30000 -> 0 from 30000); bypassed -> silent +
// listed; killed render host -> the render fails naming the track.
const instStub = path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3')
const instBinary = path.join(instStub, 'Contents', 'x86_64-win', 'MirageStubInstrument.vst3')
const skipInst = skip || (!fs.existsSync(instBinary) ? 'stub instrument not built (npm run build:native)' : false)

test('plugin instrument slot in the real service: live ready + crash, offline render sample-exact from the MIDI score', { skip: skipInst, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: PluginSlotEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pluginSlot') return
    const v = validatePluginSlotEvent(e.data)
    assert.ok(v.ok, `event passes the strict schema: ${JSON.stringify(e.data)}`)
    if (v.ok) events.push(v.value)
  })
  const waitFor = async (what: string, pred: (e: PluginSlotEvent) => boolean, ms = 20000): Promise<PluginSlotEvent> => {
    const until = Date.now() + ms
    for (;;) {
      const hit = events.find(pred)
      if (hit) return hit
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}; events: ${JSON.stringify(events)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const st = fs.statSync(instBinary)
  const add = (over: Record<string, unknown> = {}) => svc.request({
    type: 'pluginSlotAdd', track: 'a', slot: -1, path: instStub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
    protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1, ...over,
  } as never)
  const LEN = 48000
  const note = (sample: number, on: boolean, eventId: number) => ({ sample, track: 1, eventId, kind: on ? 'noteOn' : 'noteOff', channel: 0, number: 60, value: on ? 100 : 0 })
  const render = async (): Promise<{ ok: boolean; error?: string; left?: Float32Array; right?: Float32Array; start?: Record<string, unknown> }> => {
    const start = await svc.request({
      type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: LEN, format: 'wav', bitDepth: 32, dither: 'none', seed: 1,
      instruments: { tracks: [{ id: 'a', track: 1, plugin: true }], score: [note(1000, true, 1), note(30000, false, 2)] },
    } as never)
    if (!start.ok) return { ok: false, error: start.error }
    const chunks: Buffer[] = []
    for (;;) {
      const r = await svc.request({ type: 'renderPull', frames: 4096 })
      if (!r.ok) return { ok: false, error: r.error }
      if (r.result['preparing'] === true) { await new Promise((res) => setTimeout(res, 20)); continue }
      chunks.push(Buffer.from(String(r.result['data']), 'base64'))
      if (r.result['done'] === true) break
    }
    const all = Buffer.concat(chunks)
    const left = new Float32Array(LEN), right = new Float32Array(LEN)
    for (let i = 0; i < LEN; i++) { left[i] = all.readFloatLE(i * 8); right[i] = all.readFloatLE(i * 8 + 4) }
    return { ok: true, left, right, start: start.result }
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'setGraph', graph: { master: 1, tracks: [{ id: 'a', gain: 1, pan: 0, clips: [] }] } })).ok)
    const master = await add({ track: '@master' })
    assert.ok(!master.ok && /master has no instrument/.test(master.error), JSON.stringify(master))

    // offline first (no device: the live slot stays pending, the render starts its own instrument host)
    assert.ok((await add()).ok)
    const wet = await render()
    assert.ok(wet.ok, wet.error ?? 'render failed')
    assert.equal(wet.start!['plugins'], 1)
    let bad = -1
    for (let i = 0; i < LEN && bad < 0; i++) {
      const want = i >= 1000 && i < 30000 ? 0.25 : 0
      if (wet.left![i] !== want || wet.right![i] !== want) bad = i
    }
    assert.equal(bad, -1, `render = 0.25 exactly from sample 1000 to 30000 on both channels (first difference at ${bad})`)

    assert.ok((await svc.request({ type: 'pluginSlotSet', track: 'a', slot: -1, bypass: true })).ok)
    const silent = await render()
    assert.ok(silent.ok, silent.error ?? 'render failed')
    assert.deepEqual(silent.start!['bypassedPlugins'], [{ track: 'a', slot: -1 }])
    assert.ok(silent.left!.every((x) => x === 0), 'bypassed instrument renders silent')
    assert.ok((await svc.request({ type: 'pluginSlotSet', track: 'a', slot: -1, bypass: false })).ok)

    // live: a clock opens -> ready with one block (256) of latency; the instrument host is the track's source
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    const ready = await waitFor('instrument ready', (e) => e.slot === -1 && e.state === 'ready')
    assert.equal(ready.latency, 256)
    const prep = await svc.request({ type: 'instrumentPrepare', tracks: [{ id: 'a', track: 1, plugin: true }] } as never)
    assert.ok(prep.ok, JSON.stringify(prep))
    assert.ok((await svc.request({ type: 'instrumentActivate' })).ok)
    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: -1 })).ok)
    await waitFor('instrument crashed', (e) => e.slot === -1 && e.state === 'crashed')
    const restarted = await waitFor('instrument restarted', (e) => e.slot === -1 && e.state === 'restarted')
    assert.equal(restarted.forcedBypass, true)
    assert.ok((await svc.request({ type: 'instrumentRetire' })).ok)
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: -1 })).ok)
    await waitFor('instrument removed', (e) => e.slot === -1 && e.state === 'removed')
  } finally {
    await svc.stop()
  }
})

// DAW-E3d: SANDBOXED slots (LPAC) through the real service. The stubs are first copied outside the build folder (like a
// plugin in Common Files), staged by main's real stager (host + plugin copy under <root>\<16 hex>), and the service grants
// the container read+execute on that stage only and hash-checks the staged host. Covers: unstaged path refused, tampered
// host copy -> refused launch-failed with detail host-hash, effect ready -> crash -> restarted + forced bypass, instrument
// slot -1 ready, remove -> stage folder deleted by the service.
test('DAW-E3d: sandboxed slots run from a staged copy (effect + instrument), hash check, crash, stage removed', { skip: skipInst, timeout: 120000 }, async () => {
  const { fileSlotStager } = await import('../../src/main/audioPluginSlots')
  const { newScanContainerName, rememberContainer, sweepContainers } = await import('../../src/main/pluginScanner')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-e3d-'))
  const root = path.join(tmp, 'plugin-slots')
  fs.mkdirSync(root)
  const plugins = path.join(tmp, 'Common Files', 'VST3')
  const gain = path.join(plugins, 'MirageStubGain.vst3')
  const inst = path.join(plugins, 'MirageStubInstrument.vst3')
  fs.cpSync(stub, gain, { recursive: true, preserveTimestamps: true })
  fs.cpSync(instStub, inst, { recursive: true, preserveTimestamps: true })
  const stager = fileSlotStager(root, path.join(build, 'Release', 'mm-plugin-host.exe'))
  const container = newScanContainerName() // the scanner's cleanup tool removes MontageMirage.Scan.* profiles only
  const scanRoot = path.join(tmp, 'plugin-scan')
  fs.mkdirSync(scanRoot)
  await rememberContainer(scanRoot, container)
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks', '--plugin-stage-root', root], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: PluginSlotEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pluginSlot') return
    const v = validatePluginSlotEvent(e.data)
    assert.ok(v.ok, `event passes the strict schema: ${JSON.stringify(e.data)}`)
    if (v.ok) events.push(v.value)
  })
  const waitFor = async (what: string, pred: (e: PluginSlotEvent) => boolean, ms = 20000): Promise<PluginSlotEvent> => {
    const until = Date.now() + ms
    for (;;) {
      const hit = events.find(pred)
      if (hit) return hit
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}; events: ${JSON.stringify(events)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const gone = async (dir: string, ms = 15000): Promise<boolean> => {
    const until = Date.now() + ms
    while (fs.existsSync(dir)) { if (Date.now() > until) return false; await new Promise((r) => setTimeout(r, 100)) }
    return true
  }
  const stamp = (bundle: string) => { const s = fs.statSync(path.join(bundle, 'Contents', 'x86_64-win', path.basename(bundle))); return { size: s.size, mtimeMs: Math.round(s.mtimeMs) } }
  const add = (slot: number, p: string, bundle: string) => svc.request({
    type: 'pluginSlotAdd', track: 'a', slot, path: p, uid: '-', trusted: false, container, memoryLimitMb: 1024,
    protectedProfile: false, ...stamp(bundle), bypass: false, mix: 1,
  } as never)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)

    // not staged: the plugin's own folder is never granted to a container
    const unstaged = await add(0, gain, gain)
    assert.ok(!unstaged.ok && /stage/.test(unstaged.error), JSON.stringify(unstaged))

    // tampered staged host: accepted, then refused at launch with a diagnosable fixed detail (no path)
    const bad = await stager.stage(gain)
    assert.ok(bad.ok)
    fs.appendFileSync(path.join(bad.dir, 'mm-plugin-host.exe'), Buffer.from([0]))
    const r0 = await add(0, bad.plugin, gain)
    assert.ok(r0.ok, JSON.stringify(r0))
    const refused = await waitFor('refused (hash)', (e) => e.state === 'refused')
    assert.equal(refused.reason, 'launch-failed')
    assert.equal(refused.detail, 'host-hash')
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: 0 })).ok)
    assert.ok(await gone(bad.dir), 'the service deletes a refused slot\'s stage too')

    // effect: staged -> ready inside the LPAC
    const s = await stager.stage(gain)
    assert.ok(s.ok)
    assert.ok(s.dir.startsWith(root) && /^[0-9a-f]{16}$/.test(path.basename(s.dir)))
    assert.ok(fs.existsSync(path.join(s.dir, 'mm-plugin-host.exe')))
    const r = await add(0, s.plugin, gain)
    assert.ok(r.ok, JSON.stringify(r))
    const ready = await waitFor('ready (sandboxed effect)', (e) => e.state === 'ready' && e.slot === 0 && e.epoch > refused.epoch)
    assert.equal(ready.latency, 512)
    // crash -> restarted from the same stage (host re-hashed) with forced bypass
    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })).ok)
    await waitFor('crashed', (e) => e.state === 'crashed' && e.epoch === ready.epoch)
    const restarted = await waitFor('restarted', (e) => e.state === 'restarted' && e.epoch === ready.epoch)
    assert.equal(restarted.forcedBypass, true)

    // instrument slot -1, sandboxed
    const si = await stager.stage(inst)
    assert.ok(si.ok)
    assert.ok((await add(-1, si.plugin, inst)).ok)
    await waitFor('ready (sandboxed instrument)', (e) => e.state === 'ready' && e.slot === -1)

    // remove -> the service deletes the stage folders once the hosts are gone
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: 0 })).ok)
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: -1 })).ok)
    assert.ok(await gone(s.dir), 'effect stage removed')
    assert.ok(await gone(si.dir), 'instrument stage removed')
    assert.ok(fs.existsSync(gain), 'the original plugin is untouched')
  } finally {
    await svc.stop()
    await sweepContainers({ launcher: { command: path.join(build, 'Release', 'mm-plugin-scanner.exe'), args: [] }, scannerExe: path.join(build, 'Release', 'mm-plugin-scanner.exe'), stagingRoot: scanRoot }).catch(() => undefined)
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
})

// DAW-E5a cp2: the editor relay through the real service (protocol 16): show -> bounds/shown, move, hide, strict request
// rules, host death -> closed/host-ended reported by the service. The lock order itself is proven in mm-plugin-host-test.
test('plugin editor in the real service: show, move, hide, refusals, host death -> closed/host-ended', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const slotEvents: PluginSlotEvent[] = []
  const editorEvents: PluginEditorEvent[] = []
  svc.addEventListener((e) => {
    if (e.name === 'pluginSlot') { const v = validatePluginSlotEvent(e.data); if (v.ok) slotEvents.push(v.value) }
    if (e.name === 'pluginEditor') {
      const v = validatePluginEditorEvent(e.data)
      assert.ok(v.ok, `editor event passes the strict schema: ${JSON.stringify(e.data)}`)
      if (v.ok) editorEvents.push(v.value)
    }
  })
  const waitFor = async <T,>(list: T[], what: string, pred: (e: T) => boolean, ms = 20000): Promise<T> => {
    const until = Date.now() + ms
    for (;;) {
      const hit = list.find(pred)
      if (hit) return hit
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}; events: ${JSON.stringify(list)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const st = fs.statSync(binary)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a']) })).ok)
    assert.ok((await svc.request({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)).ok)
    const ready = await waitFor(slotEvents, 'ready', (e) => e.state === 'ready')
    const ed = (over: Record<string, unknown>) => svc.request({ type: 'pluginEditor', track: 'a', slot: 0, epoch: ready.epoch, ...over } as never)

    // strict request rules (both sides)
    for (const [over, why] of [
      [{ op: 'show', title: 'x' }, /editor bounds required/],
      [{ op: 'hide', x: 1, y: 1, w: 0, h: 0 }, /no bounds for this editor op/],
      [{ op: 'show', x: 0, y: 0, w: 0, h: 0, title: 'x'.repeat(121) }, /title too long/],
      [{ op: 'move', x: 0, y: 0, w: 99999, h: 0 }, /bounds out of range/],
      [{ op: 'spin' }, /bad editor op/],
      [{ op: 'close', epoch: ready.epoch + 7 }, /stale slot/],
    ] as const) {
      const r = await ed(over)
      assert.ok(!r.ok && why.test(r.error), `${JSON.stringify(over)} -> ${JSON.stringify(r)}`)
    }

    assert.ok((await ed({ op: 'show', x: 150, y: 160, w: 0, h: 0, title: 'Mirage Stub Gain - a' })).ok)
    const shown = await waitFor(editorEvents, 'shown', (e) => e.kind === 'bounds' && e.state === 'shown')
    assert.equal(shown.x, 150)
    assert.equal(shown.y, 160)
    assert.equal(shown.resizable, true)
    assert.ok((await ed({ op: 'move', x: 310, y: 210, w: 480, h: 280 })).ok)
    const moved = await waitFor(editorEvents, 'moved', (e) => e.kind === 'bounds' && e.x === 310 && e.w === 480)
    assert.equal(moved.h, 280)
    assert.ok((await ed({ op: 'hide' })).ok)
    await waitFor(editorEvents, 'hidden', (e) => e.kind === 'bounds' && e.state === 'hidden')
    const n0 = editorEvents.length
    assert.ok((await ed({ op: 'show', x: 310, y: 210, w: 480, h: 280, title: 'Mirage Stub Gain - a' })).ok)
    await waitFor(editorEvents, 'shown again', (e) => editorEvents.indexOf(e) >= n0 && e.state === 'shown')

    // host death: the service (not the dead host) reports the editor closed; main parks it
    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })).ok)
    const gone = await waitFor(editorEvents, 'closed/host-ended', (e) => e.kind === 'closed')
    assert.equal(gone.reason, 'host-ended')
    await waitFor(slotEvents, 'restarted', (e) => e.state === 'restarted')
    assert.ok((await svc.request({ type: 'pluginSlotRemove', all: true })).ok)
  } finally {
    await svc.stop()
  }
})

test('plugin slots: kill is a test hook only', { skip, timeout: 30000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const r = await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })
    assert.ok(!r.ok && /test hooks are off/.test(r.error))
  } finally {
    await svc.stop()
  }
})
