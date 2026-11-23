// R12b-hardware-inserts cp1: hardware insert (native type 17) and its ping.
// - pure: the insert table, protocol 38 (field-level), realtime bounce compensation from the measured round trip;
// - controller: the ping plays on the insert's send pair, records its return input, never stores a device round trip;
// - native (skipped when not built): the rt fixture (simulated cable, PDC, no allocation) and the real service on the null
//   device (ping on outputs 3-4 measures the simulated cable; getPdc reports the insert's round trip).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { DEFAULT_MIX, HW_INSERT_CHANNELS, HW_INSERT_MAX_LATENCY, INSERT_TYPES, INSERT_TYPE_ID, OFFERED_INSERT_TYPES, defaultParams } from '../src/shared/audioInserts'
import { HARDWARE_INSERT_PROTOCOL, MAX_ROUND_TRIP_OUTPUT, requiredVersion, validateRequest, validPdcReport, type PdcReport } from '../src/shared/audioProtocol'
import { MAX_INSERT_KIND } from '../src/shared/audioGraph'
import { bounceLatency, chooseBounceMode } from '../src/shared/music/realtimeBounce'
import { DeviceController, readRoundTripChunks } from '../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../src/main/audioService'
import { UNSTABLE_PING_ADVICE, findRoundTrip, makeImpulse, pingConsensus } from '../src/shared/audioRoundTrip'
import type { DeviceChoice } from '../src/shared/audioDevices'
import type { MusicInsert } from '../src/shared/audioInserts'

test('hardware insert type: id 17, defaults (send 3-4, return 1-2, not measured), offered in the + Insert menu', () => {
  assert.ok(INSERT_TYPES.includes('hardware'))
  assert.equal(INSERT_TYPE_ID.hardware, 17)
  assert.equal(MAX_INSERT_KIND, 24)
  assert.deepEqual(defaultParams('hardware'), [3, 1, 0, 0, 0, 0, 0])
  assert.equal(DEFAULT_MIX.hardware, 1)
  assert.equal(HW_INSERT_CHANNELS, 32)
  assert.equal(HW_INSERT_MAX_LATENCY, 131072)
  assert.equal(OFFERED_INSERT_TYPES.includes('hardware'), true)
  // the native constants the TS side mirrors
  const dsp = fs.readFileSync('native/audio-service/src/Dsp.h', 'utf8')
  assert.match(dsp, new RegExp(`constexpr int kHwCh = ${HW_INSERT_CHANNELS};`))
  assert.match(dsp, new RegExp(`constexpr int kMaxHwLat = ${HW_INSERT_MAX_LATENCY};`))
  assert.equal(MAX_ROUND_TRIP_OUTPUT, HW_INSERT_CHANNELS)
})

test('protocol 38 is field-level: kind 17 chains and a ping on another pair need it, everything else does not', () => {
  assert.ok(HARDWARE_INSERT_PROTOCOL >= 38)
  assert.equal(requiredVersion('setInsert', { kind: 17, params: [3, 1, 300, 0, 0, 0] }), HARDWARE_INSERT_PROTOCOL)
  assert.ok(requiredVersion('setInsert', { kind: 16, params: new Array(32).fill(0) }) < HARDWARE_INSERT_PROTOCOL)
  assert.equal(requiredVersion('measureRoundTrip', { outputChannel: 3 }), HARDWARE_INSERT_PROTOCOL)
  assert.equal(requiredVersion('measureRoundTrip', { outputChannel: 1 }), 10)
  assert.equal(requiredVersion('measureRoundTrip', {}), 10)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, outputChannel: 3, inputChannel: 1 }).ok, true)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, outputChannel: 0 }).ok, false)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, outputChannel: 33 }).ok, false)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, outputChannel: 2.5 }).ok, false)
})

test('real-time bounce: a hardware insert forces real time and compensates its measured round trip; 0 = unmeasured', () => {
  const hw = (latency: number, bypass = false): MusicInsert => ({ id: 'h', type: 'hardware', bypass, mix: 1, params: [3, 1, latency, 0, 0, 0] }) as MusicInsert
  assert.deepEqual(chooseBounceMode({ inserts: [hw(300)] }, 'offline'), { mode: 'realtime', forced: true, because: ['hardware'] })
  assert.deepEqual(bounceLatency({ inserts: [hw(300)] }), { samples: 300, unmeasured: [] })
  assert.deepEqual(bounceLatency({ inserts: [hw(0)] }), { samples: 0, unmeasured: ['hardware'] })
  assert.deepEqual(chooseBounceMode({ inserts: [hw(300, true)] }, 'offline'), { mode: 'offline', forced: false, because: [] })
})

type Req = Record<string, unknown> & { type: string }
test('ping: impulse on the send pair, recorded on the return input; result returned, never stored as the device round trip', async () => {
  const total = 48064
  const rec = new Float32Array(total)
  makeImpulse(64).forEach((v, i) => (rec[812 + i] = v * 0.4))
  const sent: Req[] = []
  const svc = {
    status: 'ready' as const,
    ensureStarted: async () => true,
    request: async (r: unknown) => {
      const q = r as Req
      sent.push(q)
      if (q.type === 'openDevice') return { ok: true, result: { state: 'open', backend: q['backend'], outputId: q['outputId'], inputId: q['inputId'], sampleRate: q['sampleRate'], bufferFrames: q['bufferFrames'], xruns: 0 } }
      if (q.type !== 'measureRoundTrip') return { ok: false, error: 'unexpected' }
      const off = (q['offset'] as number | undefined) ?? 0
      const n = Math.min(8000, total - off)
      return { ok: true, result: { frames: total, sampleRate: 48000, offset: off, count: n, data: Buffer.from(rec.buffer, off * 4, n * 4).toString('base64') } }
    }
  }
  const ctl = new DeviceController(svc as never, 'fake')
  let writes = 0
  ctl.roundTripStore = { read: async () => null, write: async () => { writes++ } }
  assert.ok(!(await ctl.pingHardwareInsert(3, 1)).ok, 'no device open: refused')
  const choice: DeviceChoice = { backend: 'asio', outputId: 'Focusrite USB ASIO', inputId: 'Focusrite USB ASIO', sampleRate: 48000, bufferFrames: 256 }
  assert.equal((await ctl.open(choice)).ok, true)
  assert.ok(!(await ctl.pingHardwareInsert(0, 1)).ok, 'send output 0 refused')
  assert.ok(!(await ctl.pingHardwareInsert(3, 0)).ok, 'return input 0 refused')
  assert.equal(sent.filter((x) => x.type === 'measureRoundTrip').length, 0, 'bad channels never reach the service')
  const r = await ctl.pingHardwareInsert(3, 1)
  assert.equal(r.ok, true, JSON.stringify(r))
  if (r.ok) { assert.equal(r.value.samples, 812); assert.equal(r.value.sampleRate, 48000) }
  const first = sent.find((x) => x.type === 'measureRoundTrip')!
  assert.equal(first['outputChannel'], 3)
  assert.equal(first['inputChannel'], 1)
  assert.equal(writes, 0, 'the device round trip store is untouched')
  ctl.allowMeasure = () => false
  const during = await ctl.pingHardwareInsert(3, 1)
  assert.ok(!during.ok && /Stop recording/.test(during.error))
})

// 3715c1a: a fake service whose n-th ping returns the impulse at lags[n] (null = silent recording).
function pingService(lags: (number | null)[]) {
  const total = 48064
  const recs = lags.map((lag) => {
    const rec = new Float32Array(total)
    if (lag !== null) makeImpulse(64).forEach((v, i) => (rec[lag + i] = v * 0.4))
    return rec
  })
  let ping = -1
  const svc = {
    status: 'ready' as const,
    pings: () => ping + 1,
    ensureStarted: async () => true,
    request: async (r: unknown) => {
      const q = r as Req
      if (q.type === 'openDevice') return { ok: true, result: { state: 'open', backend: q['backend'], outputId: q['outputId'], inputId: q['inputId'], sampleRate: q['sampleRate'], bufferFrames: q['bufferFrames'], xruns: 0 } }
      if (q.type !== 'measureRoundTrip') return { ok: false, error: 'unexpected' }
      const off = (q['offset'] as number | undefined) ?? 0
      if (q['offset'] === undefined) ping++
      const rec = recs[Math.min(ping, recs.length - 1)]!
      const n = Math.min(8000, total - off)
      return { ok: true, result: { frames: total, sampleRate: 48000, offset: off, count: n, data: Buffer.from(rec.buffer, off * 4, n * 4).toString('base64') } }
    }
  }
  return svc
}
async function pingWith(lags: (number | null)[]) {
  const svc = pingService(lags)
  const ctl = new DeviceController(svc as never, 'fake')
  let writes = 0
  ctl.roundTripStore = { read: async () => null, write: async () => { writes++ } }
  assert.equal((await ctl.open({ backend: 'asio', outputId: 'Focusrite USB ASIO', inputId: 'Focusrite USB ASIO', sampleRate: 48000, bufferFrames: 256 })).ok, true)
  const r = await ctl.pingHardwareInsert(3, 1)
  return { r, pings: svc.pings(), writes }
}

test('pingConsensus: 3 agreeing pings within 1 sample win (median); otherwise wait until 5, then name the spread', () => {
  assert.deepEqual(pingConsensus([812, 812, 812]), { ok: true, samples: 812, attempts: 3, silent: 0 })
  assert.equal(pingConsensus([812, 812]), null, 'keep pinging')
  assert.equal(pingConsensus([812, 900, 812, 1253]), null, 'keep pinging')
  assert.deepEqual(pingConsensus([812, 900, 812, 1253, 812]), { ok: true, samples: 812, attempts: 5, silent: 0 })
  assert.deepEqual(pingConsensus([813, 812, 812]), { ok: true, samples: 812, attempts: 3, silent: 0 }, 'within 1 sample agrees')
  assert.deepEqual(pingConsensus([null, 812, null, 812, 812]), { ok: true, samples: 812, attempts: 5, silent: 2 })
  const bad = pingConsensus([812, 900, 1253, null, null])
  assert.ok(bad && !bad.ok)
  if (bad && !bad.ok) {
    assert.equal(bad.reason, 'unstable')
    assert.equal(bad.silent, 2)
    assert.equal(bad.error, `The round trip changed between measurements (812..1253 samples). 2 of 5 pings came back silent. ${UNSTABLE_PING_ADVICE}`)
  }
  const none = pingConsensus([null, null, null, null, null])
  assert.ok(none && !none.ok && none.reason === 'silent' && none.silent === 5)
  const one = pingConsensus([null, 812, null, null, null])
  assert.ok(one && !one.ok && /Only 1 of 5 pings came back/.test(one.error))
  // the 3715c1 shared-mode evidence (9641/9994/9997/10085 + silent) is refused
  const shared = pingConsensus([9641, null, 9994, 9997, 10085])
  assert.ok(shared && !shared.ok && /9641\.\.10085/.test(shared.error))
  // the exclusive-mode evidence (10127 x N) passes after 3
  assert.deepEqual(pingConsensus([10127, 10127, 10127]), { ok: true, samples: 10127, attempts: 3, silent: 0 })
})

test('ping through the controller: stops after 3 identical, refuses disagreeing pings, never stores a device round trip', async () => {
  const same = await pingWith([812, 812, 812, 812, 812])
  assert.equal(same.r.ok, true, JSON.stringify(same.r))
  if (same.r.ok) assert.equal(same.r.value.samples, 812)
  assert.equal(same.pings, 3, 'stops early after 3 identical')
  const mixed = await pingWith([812, 900, 812, 1253, 812])
  assert.equal(mixed.r.ok, true, JSON.stringify(mixed.r))
  if (mixed.r.ok) assert.equal(mixed.r.value.samples, 812)
  assert.equal(mixed.pings, 5)
  const unstable = await pingWith([812, 900, 1253, null, null])
  assert.ok(!unstable.r.ok)
  if (!unstable.r.ok) assert.match(unstable.r.error, /changed between measurements \(812\.\.1253 samples\)\. 2 of 5 pings came back silent\. Use an exclusive-mode or ASIO device/)
  assert.equal(unstable.pings, 5)
  const silent = await pingWith([null, null, null, null, null])
  assert.ok(!silent.r.ok && /No signal came back\. Check that outputs 3-4/.test(silent.r.error))
  for (const x of [same, mixed, unstable, silent]) assert.equal(x.writes, 0, 'the device round trip store is untouched')
})

const rtExe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-rt-test.exe' : 'mm-rt-test')
test('native rt fixture: cable send 3-4 -> return 1-2 lines up via PDC bit for bit, offline = delayed dry, no allocation', { skip: fs.existsSync(rtExe) ? false : 'native rt test not built (npm run build:native)', timeout: 60000 }, (t) => {
  const r = spawnSync(rtExe, ['hwinsert'], { encoding: 'utf8', timeout: 55000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  for (const line of out.split(/\r?\n/)) if (line.trim()) t.diagnostic(line.trim())
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
})

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
test('native service: ping on outputs 3-4 measures the simulated cable; getPdc reports the hardware insert round trip', { skip: opts ? false : 'native binary not built (npm run build:native)', timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const req = async (q: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const reply = await svc.request(q as never)
    assert.ok(reply.ok, reply.ok ? '' : `${String(q['type'])}: ${reply.error}`)
    return reply.ok ? reply.result : {}
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true, loopbackDelayFrames: 777 })
    const bad = await svc.request({ type: 'measureRoundTrip', outputChannel: 33 } as never)
    assert.equal(bad.ok, false, 'output 33 refused')
    const first = await req({ type: 'measureRoundTrip', outputChannel: 3, inputChannel: 1 })
    const rec = readRoundTripChunks(first)
    assert.ok(rec)
    while (rec!.next !== null) assert.ok(rec!.add(await req({ type: 'measureRoundTrip', offset: rec!.next })))
    const found = findRoundTrip(makeImpulse(64), rec!.samples)
    assert.deepEqual(found.ok ? found.samples : found, 777)
    // The measured value goes into the insert (param 2); PDC aligns the other track by exactly that much.
    const graph = {
      master: 1,
      tracks: [
        { id: 'hw', gain: 1, pan: 0, clips: [{ start: 0, length: 48000, source: { kind: 'sine', freq: 220, amp: 0.2 } }], inserts: [{ kind: 17, bypass: false, mix: 1, params: [3, 1, 777, 0, 0, 0] }] },
        { id: 'dry', gain: 1, pan: 0, clips: [{ start: 0, length: 48000, source: { kind: 'sine', freq: 330, amp: 0.2 } }] }
      ]
    }
    await req({ type: 'setGraph', graph })
    const pdc = await req({ type: 'getPdc' })
    assert.ok(validPdcReport(pdc), JSON.stringify(pdc))
    assert.equal((pdc as unknown as PdcReport).totalSamples, 777, JSON.stringify(pdc))
  } finally {
    await svc.stop()
  }
})
