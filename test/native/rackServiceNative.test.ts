// MX-racksd cp1/cp2: an instrument RACK (two hosted stub instruments on one track, plugin slots -1 and -2) through the REAL audio
// service. The test-only Mirage Stub Instrument sounds 0.25 while a note is held; the rack fans notes by key zone and layer gain
// (RackInstrumentSource, RackRoute.h). Live (manual null clock, captured output) and offline (renderOffline, lockstep hosts) play
// the same fixture and produce the same floatHash; macro values 0 / 0.5 / 1 (compileRackSnapshot -> rackSet) arrive as layer gain.
// Skipped (with the reason) off Windows or when `npm run build:native` has not built the programs.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { compileRackSnapshot, type Rack } from '../../src/shared/music/rack'
import type { WireRackSnapshot } from '../../src/shared/audioProtocol'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const instStub = path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3')
const instBinary = path.join(instStub, 'Contents', 'x86_64-win', 'MirageStubInstrument.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(instBinary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or stub instrument not built (npm run build:native)' : false

const req = async (svc: AudioService, r: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const x = await svc.request(r as never)
  assert.ok(x.ok, `${String(r['type'])}: ${x.ok ? '' : x.error}`)
  return (x.ok ? x.result : {}) as Record<string, unknown>
}
const note = (sample: number, on: boolean, eventId: number, key: number) => ({ sample, track: 1, eventId, kind: on ? 'noteOn' : 'noteOff', channel: 0, number: key, value: on ? 100 : 0 })

const layer = (slot: number, keyLo: number, keyHi: number, gain: number) => ({ slot, keyLo, keyHi, keyFade: 0, velLo: 1, velHi: 127, velFade: 0, gain, passThrough: false })
/** Key split with an overlap at 60: key 48 -> slot 0 (0.25), key 72 -> slot 1 at half gain (0.125), key 60 -> both (0.375). */
const SPLIT: WireRackSnapshot = { voiceCap: 16, policy: 'dropOldest', layers: [layer(0, 0, 60, 1), layer(1, 60, 127, 0.5)] }

// capture-relative note times (the app's 20 ms lead = 960): on/off per key; a note sounds one block (256) later
const NOTES = [{ key: 48, on: 960, off: 3000, level: 0.25 }, { key: 72, on: 4000, off: 6000, level: 0.125 }, { key: 60, on: 7000, off: 9000, level: 0.375 }]
const LEN = 12800
const expected = (i: number): number => {
  for (const n of NOTES) if (i >= n.on + 256 && i < n.off + 256) return n.level
  return 0
}

// Same FNV-1a over the float bits (L, R per frame) as the service's captureRead.
function floatHash(frames: number, value: (i: number) => number): string {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer)
  let h = 1469598103934665603n
  const mask = (1n << 64n) - 1n
  for (let i = 0; i < frames; i++) {
    f[0] = value(i)
    for (let c = 0; c < 2; c++) h = ((h ^ BigInt(u[0]!)) * 1099511628211n) & mask
  }
  return h.toString(16)
}

interface Session { svc: AudioService; events: Record<string, unknown>[] }
async function start(): Promise<Session> {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: Record<string, unknown>[] = []
  svc.addEventListener((e) => { if (e.name === 'pluginSlot') events.push(e.data as Record<string, unknown>) })
  assert.equal(await svc.ensureStarted(), true)
  await req(svc, { type: 'setGraph', graph: { master: 1, tracks: [{ id: 'a', gain: 1, pan: 0, clips: [] }] } })
  return { svc, events }
}
async function addSlots(s: Session): Promise<void> {
  const st = fs.statSync(instBinary)
  for (const slot of [-1, -2])
    await req(s.svc, { type: 'pluginSlotAdd', track: 'a', slot, path: instStub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1 })
}
async function whenReady(s: Session, manual: boolean): Promise<void> {
  const ready = (slot: number) => s.events.some((e) => e['slot'] === slot && e['state'] === 'ready')
  for (let i = 0; i < 400 && !(ready(-1) && ready(-2)); i++) {
    if (manual) await req(s.svc, { type: 'advanceNull', frames: 256 })
    await new Promise((r) => setTimeout(r, 25))
  }
  assert.ok(ready(-1) && ready(-2), `both rack slots ready: ${JSON.stringify(s.events)}`)
}

/** One live run on the manual null clock: prepare the rack, optionally publish `then` (rackSet), play `notes`, capture. */
async function liveRun(svc: AudioService, snap: WireRackSnapshot, notes: typeof NOTES, then?: WireRackSnapshot): Promise<{ peak: number; hash: string; status: Record<string, unknown> }> {
  await req(svc, { type: 'instrumentPrepare', tracks: [{ id: 'a', track: 1, rack: { slots: 2, snapshot: snap } }] })
  await req(svc, { type: 'instrumentActivate' })
  if (then) await req(svc, { type: 'rackSet', track: 'a', snapshot: then })
  const clock = Number((await req(svc, { type: 'midiStatus' }))['clock'])
  const events: Record<string, unknown>[] = []
  let id = 1
  for (const n of notes) events.push(note(clock + n.on, true, id++, n.key), note(clock + n.off, false, id++, n.key))
  await req(svc, { type: 'midiBatch', events })
  await req(svc, { type: 'transport', action: 'play', atSample: clock + 960 })
  await req(svc, { type: 'captureStart', frames: LEN })
  for (let i = 0; i < LEN / 256 + 2; i++) await req(svc, { type: 'advanceNull', frames: 256 })
  const cap = await req(svc, { type: 'captureRead' })
  const status = await req(svc, { type: 'instrumentStatus' })
  await req(svc, { type: 'transport', action: 'stop' })
  await req(svc, { type: 'instrumentRetire' })
  return { peak: Number(cap['peak']), hash: String(cap['floatHash']), status }
}

test('MX-racksd cp1: rack key split through the real service, live capture = offline render (same floatHash)', { skip, timeout: 120000 }, async () => {
  const s = await start()
  try {
    await req(s.svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await addSlots(s)
    await whenReady(s, true)

    const live = await liveRun(s.svc, SPLIT, NOTES)
    assert.equal(live.status['sourceFailure'], 'none')
    assert.equal(live.peak, 0.375, 'both layers at the overlap key: 0.25 + 0.125')
    const want = floatHash(LEN, expected)
    assert.equal(live.hash, want, 'live capture = 0.25 / 0.125 / 0.375 exactly on the key split (+1 block)')

    // offline: the render's own lockstep hosts (no block of latency): the same notes one block later land on the same samples
    const score = NOTES.flatMap((n, k) => [note(n.on + 256, true, 2 * k + 1, n.key), note(n.off + 256, false, 2 * k + 2, n.key)])
    const start = await s.svc.request({
      type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: LEN, format: 'wav', bitDepth: 32, dither: 'none', seed: 1,
      instruments: { tracks: [{ id: 'a', track: 1, rack: { slots: 2, snapshot: SPLIT } }], score },
    } as never)
    assert.ok(start.ok, start.ok ? '' : start.error)
    assert.equal(start.ok ? start.result['plugins'] : -1, 2, 'one lockstep host per rack slot')
    const chunks: Buffer[] = []
    for (;;) {
      const r = await s.svc.request({ type: 'renderPull', frames: 4096 })
      assert.ok(r.ok, r.ok ? '' : r.error)
      if (!r.ok) break
      if (r.result['preparing'] === true) { await new Promise((res) => setTimeout(res, 20)); continue }
      chunks.push(Buffer.from(String(r.result['data']), 'base64'))
      if (r.result['done'] === true) break
    }
    const all = Buffer.concat(chunks)
    const left = new Float32Array(LEN)
    for (let i = 0; i < LEN; i++) { left[i] = all.readFloatLE(i * 8); assert.equal(all.readFloatLE(i * 8 + 4), left[i]) }
    assert.equal(floatHash(LEN, (i) => left[i]!), want, 'offline render hashes the same as the live capture')
  } finally {
    await s.svc.stop()
  }
})

test('MX-racksd cp2: macro 0 / 0.5 / 1 folded by compileRackSnapshot arrive through rackSet as layer gain', { skip, timeout: 120000 }, async () => {
  const rack: Rack = {
    layers: [{ id: 'l0', deviceRef: 's0', keyRange: [0, 59] }, { id: 'l1', deviceRef: 's1', keyRange: [60, 127] }],
    macros: [{ id: 'm', name: 'Upper', value: 0, targets: [{ prop: 'layerGainDb', layer: 'l1', from: -12, to: 0 }] }],
  }
  const s = await start()
  try {
    await req(s.svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await addSlots(s)
    await whenReady(s, true)
    const upper = [{ key: 72, on: 960, off: 3000, level: 0 }]
    const seen: number[] = []
    for (const value of [0, 0.5, 1]) {
      const snap = compileRackSnapshot({ ...rack, macros: [{ ...rack.macros![0]!, value }] }, ['s0', 's1']).snapshot as WireRackSnapshot
      // prepared with the macro at 1, then the control plane publishes the folded value for this run
      const first = compileRackSnapshot({ ...rack, macros: [{ ...rack.macros![0]!, value: 1 }] }, ['s0', 's1']).snapshot as WireRackSnapshot
      const run = await liveRun(s.svc, first, upper, snap)
      const want = 0.25 * 10 ** ((-12 + 12 * value) / 20)
      assert.ok(Math.abs(run.peak - want) < 1e-5, `macro ${value}: peak ${run.peak} ~ ${want}`)
      seen.push(run.peak)
    }
    assert.ok(seen[0]! < seen[1]! && seen[1]! < seen[2]!, `louder as the macro rises: ${seen.join(' < ')}`)
    // a layer naming a slot the rack does not host is refused (control plane bug, never a crash)
    const bad = await s.svc.request({ type: 'instrumentPrepare', tracks: [{ id: 'a', track: 1, rack: { slots: 1, snapshot: SPLIT } }] } as never)
    assert.equal(bad.ok, false)
    assert.equal((await s.svc.request({ type: 'rackSet', track: 'a', snapshot: SPLIT } as never)).ok, false, 'no live rack on the track')
  } finally {
    await s.svc.stop()
  }
})
