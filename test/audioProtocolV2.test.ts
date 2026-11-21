// Protocol v2 (ARCH-1): validation of the new requests/events, version negotiation, bad-frame fuzzing, supervisor compatibility
// with a v1 service (the Node stub answers version 1). The native service repeats these rules (test/native/audioServiceV2.test.ts).
import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import {
  FrameReader, MAX_OFFLINE_EVENTS, PROTOCOL_VERSION, audiblePositionAt, encodeFrame, encodeJson, negotiateVersion, parseJsonPayload,
  requiredVersion, serviceNowNs, validPdcChangedEvent, validPdcReport, validateIncoming, validateRequest, validateTransportState, type TransportState
} from '../src/shared/audioProtocol'
import { AudioService } from '../src/main/audioService'

const ok = (m: unknown) => assert.equal(validateRequest(m).ok, true, JSON.stringify(m))
const no = (m: unknown, re?: RegExp) => {
  const r = validateRequest(m)
  assert.equal(r.ok, false, JSON.stringify(m))
  if (re && !r.ok) assert.match(r.error, re)
}

const spec = { sampleRate: 48000, startSample: 0, lengthSamples: 48000, format: 'wav', bitDepth: 24, dither: 'tpdf', seed: 12345 }

test('version negotiation: lower of the two, v0 refused', () => {
  assert.ok(PROTOCOL_VERSION >= 35) // not pinned to the latest: a native bump must not break this. 35: multiband compressor kind 16; 34: follower insert / master targets (`prop` 2 / 3, `masterFollow`); 33: graph track `follow` (audio follower); 32: de-esser kind 15; 31: compressor/gate sidechain `key` field; 30: strip stereo mode; 29: measureSweep; 28: convolution reverb user IR `ir` field; 27: convolution reverb kind 14; 26: midiOutputSystem (MTC send); 25: saturation/utility kinds 10/11; 24: graph tempo map + chorus/flanger; 23: 3589c parametricEq / 32 insert params; 22: MX-2b monitoring; 21: DAW-G2 multi-output instruments; 20: DAW-E7c setAutomation; 19: DAW-E6b hostGroup; 18: DAW-E6c getPerf; 17: DAW-E6 getPdc; 13: DAW-E3a2 pluginSlot*; 14: DAW-E3b instrument slot + instrument track `plugin`; 15: DAW-E4a pluginState*; 16: DAW-E5a pluginEditor
  assert.equal(negotiateVersion(1), 1)
  assert.equal(negotiateVersion(2), 2)
  assert.equal(negotiateVersion(3), 3)
  assert.equal(negotiateVersion(4), 4)
  assert.equal(negotiateVersion(6), 6)
  assert.equal(negotiateVersion(7), 7)
  assert.equal(negotiateVersion(8), 8)
  assert.equal(negotiateVersion(9), 9)
  assert.equal(negotiateVersion(10), 10)
  assert.equal(negotiateVersion(11), 11)
  assert.equal(negotiateVersion(12), 12)
  assert.equal(negotiateVersion(13), 13)
  assert.equal(negotiateVersion(14), 14)
  assert.equal(negotiateVersion(15), 15)
  assert.equal(negotiateVersion(16), 16)
  assert.equal(negotiateVersion(17), 17)
  assert.equal(negotiateVersion(18), 18)
  assert.equal(negotiateVersion(19), 19)
  assert.equal(negotiateVersion(20), 20)
  assert.equal(negotiateVersion(21), 21)
  assert.equal(negotiateVersion(22), 22)
  assert.equal(negotiateVersion(23), 23)
  assert.equal(negotiateVersion(24), 24)
  assert.equal(negotiateVersion(25), 25)
  assert.equal(negotiateVersion(26), 26)
  assert.equal(negotiateVersion(27), 27)
  assert.equal(negotiateVersion(28), 28)
  assert.equal(negotiateVersion(29), 29)
  assert.equal(negotiateVersion(30), 30)
  assert.equal(negotiateVersion(31), 31)
  assert.equal(negotiateVersion(32), 32)
  assert.equal(negotiateVersion(33), 33)
  assert.equal(negotiateVersion(34), 34)
  assert.equal(negotiateVersion(35), 35)
  assert.equal(negotiateVersion(PROTOCOL_VERSION + 1), PROTOCOL_VERSION)
  // 35: multiband compressor insert kind 16 (field-level)
  assert.equal(requiredVersion('setInsert', { kind: 16, params: new Array(32).fill(0) }), 35)
  // 32: de-esser insert kind 15 (field-level)
  assert.equal(requiredVersion('setInsert', { kind: 15, params: [6000, -30, 6, 60, 0, 0] }), 32)
  assert.equal(requiredVersion('setInsert', { kind: 10, params: [0, 6, 0, 0, 1, 2] }), 25)
  // 26: midiOutputSystem (MTC send), MTC bytes only
  assert.equal(requiredVersion('midiOutputSystem'), 26)
  const sys = (packets: unknown, cancel: unknown = false) => validateRequest({ type: 'midiOutputSystem', id: 1, deviceId: 'out', cancel, packets }).ok
  assert.equal(sys([{ bytes: [0xf1, 0x25], dueNs: 1 }]), true)
  assert.equal(sys([{ bytes: [0xf0, 0x7f, 0x7f, 1, 1, 0x21, 2, 3, 4, 0xf7], dueNs: 0 }], true), true)
  assert.equal(sys([{ bytes: [0x90, 60, 100], dueNs: 1 }]), false)
  // ST6a: MIDI clock realtime + song position pointer; nothing else of those lengths
  for (const b of [0xf8, 0xfa, 0xfb, 0xfc]) assert.equal(sys([{ bytes: [b], dueNs: 1 }]), true)
  assert.equal(sys([{ bytes: [0xf2, 0x10, 0x01], dueNs: 1 }]), true)
  assert.equal(sys([{ bytes: [0xf9], dueNs: 1 }]), false)
  assert.equal(sys([{ bytes: [0xf2, 0x80, 0x01], dueNs: 1 }]), false)
  assert.equal(sys([{ bytes: [0x90], dueNs: 1 }]), false)
  assert.equal(sys([{ bytes: [0xf1, 0x80], dueNs: 1 }]), false)
  assert.equal(sys([{ bytes: [0xf1, 1], dueNs: -1 }]), false)
  assert.equal(sys([{ bytes: [0xf1, 1], dueNs: 1, extra: 1 }]), false)
  assert.equal(sys(Array.from({ length: 65 }, () => ({ bytes: [0xf1, 1], dueNs: 1 }))), false)
  assert.equal(sys([], 'yes'), false)
  // DAW-E6c (v18): getPerf, no fields
  assert.equal(requiredVersion('getPerf'), 18)
  ok({ type: 'getPerf', id: 1 })
  no({ type: 'getPerf', id: 1, track: 'a' })
  // DAW-E6 (v17): getPdc, no fields; the reply carries ids and numbers only
  assert.equal(requiredVersion('getPdc'), 17)
  ok({ type: 'getPdc', id: 1 })
  no({ type: 'getPdc', id: 1, track: 'a' })
  assert.equal(validPdcReport({ totalSamples: 1024, limited: false, replans: 2, tracks: [{ track: 't1', latencySamples: 1024 }, { track: 't2', latencySamples: 0 }] }), true)
  assert.equal(validPdcReport({ totalSamples: -1, limited: false, replans: 0, tracks: [] }), false)
  assert.equal(validPdcReport({ totalSamples: 0, limited: false, replans: 0, tracks: [{ track: 't1' }] }), false)
  // DAW-E6-2: pdcChanged event = the report + duringRecording; an accepted event name
  const changed = { totalSamples: 1024, limited: false, replans: 3, tracks: [{ track: 'a', latencySamples: 768 }], duringRecording: true }
  assert.equal(validPdcChangedEvent(changed), true)
  assert.equal(validPdcChangedEvent({ ...changed, duringRecording: 'yes' }), false)
  assert.equal(validPdcChangedEvent({ totalSamples: 1024, limited: false, replans: 3, tracks: [] }), false, 'duringRecording is required')
  assert.equal(validPdcChangedEvent({ ...changed, totalSamples: 1.5 }), false)
  assert.equal(validateIncoming({ type: 'event', name: 'pdcChanged', data: changed }).ok, true)
  // DAW-MC2 (v12): setEngineWorkers {workers: 0..15}
  assert.equal(requiredVersion('setEngineWorkers'), 12)
  assert.equal(validateRequest({ type: 'setEngineWorkers', id: 1, workers: 0 }).ok, true)
  assert.equal(validateRequest({ type: 'setEngineWorkers', id: 1, workers: 15 }).ok, true)
  for (const w of [-1, 16, 2.5, '3', null]) assert.equal(validateRequest({ type: 'setEngineWorkers', id: 1, workers: w }).ok, false)
  assert.equal(validateRequest({ type: 'setEngineWorkers', id: 1 }).ok, false)
  assert.equal(validateRequest({ type: 'setEngineWorkers', id: 1, workers: 2, auto: true }).ok, false)
  // DAW-ASIO2c (v10): measureRoundTrip (optional read offset) and the null device's simulated loopback cable.
  assert.equal(requiredVersion('measureRoundTrip'), 10)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1 }).ok, true)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, offset: 8000 }).ok, true)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, offset: -1 }).ok, false)
  assert.equal(validateRequest({ type: 'measureRoundTrip', id: 1, frames: 5 }).ok, false)
  assert.equal(validateRequest({ type: 'openNullDevice', id: 1, sampleRate: 48000, bufferFrames: 256, manual: true, loopbackDelayFrames: 37 }).ok, true)
  assert.equal(validateRequest({ type: 'openNullDevice', id: 1, sampleRate: 48000, bufferFrames: 256, loopbackDelayFrames: 5000 }).ok, false)
  assert.equal(validateRequest({ type: 'openDevice', id: 1, backend: 'asio', outputId: 'X', sampleRate: 48000, bufferFrames: 256, outputChannelStart: 2 }).ok, true)
  assert.equal(validateRequest({ type: 'openDevice', id: 1, backend: 'asio', outputId: 'X', sampleRate: 48000, bufferFrames: 256, outputChannelStart: 3 }).ok, false)
  assert.equal(validateRequest({ type: 'openDevice', id: 1, backend: 'wasapi-shared', outputId: 'X', sampleRate: 48000, bufferFrames: 256, outputChannelStart: 2 }).ok, false)
  for (const t of ['recConfigure', 'recTrack', 'recStart', 'recStop', 'recStatus', 'setNullInput', 'recSinkRead']) assert.equal(requiredVersion(t), 5)
  assert.equal(negotiateVersion(7, 2), 2) // a v2 service
  for (const t of ['renderPull', 'renderCancel', 'captureStart', 'captureRead']) assert.equal(requiredVersion(t), 4)
  assert.equal(negotiateVersion(0), null)
  assert.equal(negotiateVersion(1.5), null)
  assert.equal(requiredVersion('ping'), 1)
  assert.equal(requiredVersion('transport'), 1)
  for (const t of ['getLatency', 'setClockMaster', 'openNullDevice', 'renderOffline', 'getSecurity']) assert.equal(requiredVersion(t), 2)
})

test('v2 requests: valid shapes', () => {
  ok({ type: 'getLatency', id: 1 })
  ok({ type: 'getTransportState', id: 1 })
  ok({ type: 'getSecurity', id: 1 })
  ok({ type: 'setClockMaster', id: 2, master: 'audio' })
  ok({ type: 'setClockMaster', id: 2, master: 'video' })
  ok({ type: 'setTransportReports', id: 3, hz: 0 })
  ok({ type: 'setTransportReports', id: 3, hz: 30 })
  ok({ type: 'openNullDevice', id: 4, sampleRate: 48000, bufferFrames: 256 })
  ok({ type: 'openNullDevice', id: 4, sampleRate: 44100, bufferFrames: 64, manual: true })
  ok({ type: 'advanceNull', id: 5, frames: 480 })
  ok({ type: 'renderOffline', id: 6, ...spec })
  ok({ type: 'renderOffline', id: 6, ...spec, bitDepth: 32, dither: 'none' })
  ok({ type: 'renderOffline', id: 6, ...spec, events: [{ channel: 'music', source: 'src-1', atSample: 0, inSample: 0, lengthSamples: 48000, gain: 1, fades: [{ type: 'in', startSample: 0, lengthSamples: 480 }], rate: 1 }] })
})

test('v2 requests: bad values are rejected', () => {
  no({ type: 'setClockMaster', id: 1, master: 'both' }, /clock master/)
  no({ type: 'setClockMaster', id: 1 })
  no({ type: 'setTransportReports', id: 1, hz: 10 }, /report rate/)
  no({ type: 'setTransportReports', id: 1, hz: 61 })
  no({ type: 'setTransportReports', id: 1, hz: 30.5 })
  no({ type: 'setTransportReports', id: 1, hz: NaN })
  no({ type: 'openNullDevice', id: 1, sampleRate: 22050, bufferFrames: 256 }, /sample rate/)
  no({ type: 'openNullDevice', id: 1, sampleRate: 48000, bufferFrames: 100 }, /buffer/)
  no({ type: 'openNullDevice', id: 1, sampleRate: 48000, bufferFrames: 256, manual: 'yes' })
  no({ type: 'advanceNull', id: 1, frames: 0 })
  no({ type: 'advanceNull', id: 1, frames: 1.5 })
  no({ type: 'advanceNull', id: 1, frames: 1e9 })
  no({ type: 'getLatency', id: 1, extra: 1 }, /unexpected field/)
  no({ type: 'renderOffline', id: 1, ...spec, sampleRate: 11025 }, /sample rate/)
  no({ type: 'renderOffline', id: 1, ...spec, lengthSamples: 0 }, /range/)
  no({ type: 'renderOffline', id: 1, ...spec, startSample: -1 }, /range/)
  no({ type: 'renderOffline', id: 1, ...spec, format: 'mp3' }, /format/)
  no({ type: 'renderOffline', id: 1, ...spec, bitDepth: 20 }, /bit depth/)
  no({ type: 'renderOffline', id: 1, ...spec, dither: 'noise' }, /dither/)
  no({ type: 'renderOffline', id: 1, ...spec, bitDepth: 32, dither: 'tpdf' }, /32-bit/)
  no({ type: 'renderOffline', id: 1, ...spec, seed: -1 }, /seed/)
  no({ type: 'renderOffline', id: 1, ...spec, seed: 2 ** 32 }, /seed/)
  no({ type: 'renderOffline', id: 1, ...spec, seed: undefined }, /seed/)
  no({ type: 'renderOffline', id: 1, ...spec, path: 'C:/x.wav' }, /unexpected field/)
  const ev = { channel: 'music', source: 's', atSample: 0, inSample: 0, lengthSamples: 10, gain: 1 }
  no({ type: 'renderOffline', id: 1, ...spec, events: Array.from({ length: MAX_OFFLINE_EVENTS + 1 }, () => ev) }, /too many/)
  no({ type: 'renderOffline', id: 1, ...spec, events: [{ ...ev, gain: 99 }] }, /gain/)
  no({ type: 'renderOffline', id: 1, ...spec, events: [{ ...ev, rate: 0 }] }, /rate/)
  no({ type: 'renderOffline', id: 1, ...spec, events: [{ ...ev, path: 'C:/secret.mp4' }] }, /bad event/)
  no({ type: 'renderOffline', id: 1, ...spec, events: [{ ...ev, lengthSamples: 0 }] }, /position/)
  no({ type: 'renderOffline', id: 1, ...spec, events: [{ ...ev, fades: [{ type: 'sideways', startSample: 0, lengthSamples: 1 }] }] }, /fade/)
  no({ type: 'renderOffline', id: 1, ...spec, events: 'none' })
})

const state: TransportState = {
  samplePosition: 48000, hostTimeNs: 1_000_000_000, outputLatencySamples: 480, inputLatencySamples: 0, sampleRate: 48000, playing: true,
  xruns: 0, seq: 7, clockSource: 'device', master: 'audio', syncState: 'locked'
}

test('transportState payload validation', () => {
  assert.equal(validateTransportState(state).ok, true)
  assert.equal(validateTransportState({ ...state, futureField: 1 }).ok, true, 'newer service fields are tolerated')
  assert.equal(validateTransportState({ ...state, samplePosition: -48000 }).ok, true, 'a count-in runs before timeline 0 (MU-7b)')
  for (const bad of [
    { ...state, samplePosition: -(2 ** 27) - 1 }, { ...state, samplePosition: NaN }, { ...state, hostTimeNs: 1.5 }, { ...state, sampleRate: 12345 },
    { ...state, playing: 1 }, { ...state, clockSource: 'asio' }, { ...state, master: 'x' }, { ...state, syncState: 'maybe' }, { ...state, seq: -1 },
    { ...state, outputLatencySamples: -1 }, null, [], 'x'
  ]) assert.equal(validateTransportState(bad).ok, false, JSON.stringify(bad))
})

test('service time for a follower: report time plus local elapsed time', () => {
  const s = { ...state, reportTimeNs: 1_010_000_000 }
  assert.equal(serviceNowNs(s, 0), 1_010_000_000)
  assert.equal(serviceNowNs(s, 20), 1_030_000_000)
  assert.equal(serviceNowNs(state, 5), state.hostTimeNs + 5_000_000, 'older builds: from the sample time')
  assert.equal(validateTransportState({ ...state, reportTimeNs: -1 }).ok, false)
  // 10 ms old report + 20 ms local wait = 30 ms of extrapolation
  assert.equal(audiblePositionAt(s, serviceNowNs(s, 20)), 48000 + Math.round(0.03 * 48000) - 480)
})

test('events: the new names are accepted incoming, unknown names are not', () => {
  for (const name of ['transportState', 'deviceLost', 'deviceRestored']) assert.equal(validateIncoming({ type: 'event', name, data: {} }).ok, true)
  assert.equal(validateIncoming({ type: 'event', name: 'nope', data: {} }).ok, false)
})

test('audible position: extrapolates while playing, subtracts output latency, never negative', () => {
  assert.equal(audiblePositionAt(state, 1_000_000_000), 48000 - 480)
  assert.equal(audiblePositionAt(state, 1_500_000_000), 48000 + 24000 - 480)
  assert.equal(audiblePositionAt({ ...state, playing: false }, 9e9), 48000 - 480)
  assert.equal(audiblePositionAt({ ...state, samplePosition: 100 }, 1_000_000_000), 0)
  assert.equal(audiblePositionAt(state, 0), 48000 - 480, 'a clock that went backwards does not rewind')
})

test('fuzz: random and truncated frames never throw and never validate as a request', () => {
  let seed = 1234567
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  for (let i = 0; i < 400; i++) {
    const n = Math.floor(rnd() * 80)
    const buf = new Uint8Array(n)
    for (let j = 0; j < n; j++) buf[j] = Math.floor(rnd() * 256)
    const r = new FrameReader()
    assert.doesNotThrow(() => {
      for (const f of r.push(buf)) {
        const p = parseJsonPayload(f.payload)
        if (p.ok) validateRequest(p.value)
      }
    })
  }
  // truncated valid frame: nothing is produced, nothing breaks
  const good = encodeJson({ type: 'ping', id: 1 })
  const r = new FrameReader()
  assert.deepEqual(r.push(good.slice(0, good.length - 3)), [])
  assert.equal(r.push(good.slice(good.length - 3)).length, 1)
  // zero-length and oversize frames stop the reader
  const z = new FrameReader()
  z.push(new Uint8Array([0, 0, 0, 0]))
  assert.equal(z.error, 'empty frame')
  const big = new FrameReader()
  big.push(new Uint8Array([0xff, 0xff, 0xff, 0x7f]))
  assert.equal(big.error, 'frame too large')
  // unknown frame type
  const u = new FrameReader()
  u.push(encodeFrame(9, new Uint8Array([1])))
  assert.equal(u.error, 'unknown frame type')
  // hostile JSON values
  for (const t of ['{"type":"getLatency","id":1e999}', '{"type":"advanceNull","id":1,"frames":"9"}', '[1,2]', 'null', '{"type":"setClockMaster","id":-1,"master":"audio"}', '{"__proto__":1}']) {
    const p = parseJsonPayload(new TextEncoder().encode(t))
    if (p.ok) assert.equal(validateRequest(p.value).ok, false, t)
  }
})

test('supervisor: a v1 service (the stub) still works and v2 requests are refused locally', async () => {
  const svc = new AudioService({
    command: process.execPath, args: [path.join(process.cwd(), 'test', 'fixtures', 'audio-service-stub.mjs')], envExtra: { MM_STUB_MODE: 'normal' },
    startTimeoutMs: 3000, requestTimeoutMs: 800, pingIntervalMs: 5000
  })
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(svc.protocolVersion, 1)
    const r = await svc.request({ type: 'getLatency' })
    assert.equal(r.ok, false)
    if (!r.ok) assert.equal(r.error, 'needs protocol 2')
    assert.equal((await svc.request({ type: 'ping' })).ok, true)
  } finally {
    await svc.stop()
  }
})

test('R14xbb noteRepeatSet: accept + refuse, requiredVersion 42', () => {
  assert.equal(requiredVersion('noteRepeatSet'), 42)
  const good = {
    type: 'noteRepeatSet', id: 1, enabled: true, track: 1, rate: '1/16', swing: 25, gate: 50,
    velocityFollow: true, fixedVelocity: 100, bpm: 120
  }
  ok(good)
  ok({ ...good, enabled: false, track: 0 })
  no({ ...good, rate: '1/3' })
  no({ ...good, swing: -1 })
  no({ ...good, swing: 101 })
  no({ ...good, gate: 0 })
  no({ ...good, gate: 101 })
  no({ ...good, fixedVelocity: 0 })
  no({ ...good, fixedVelocity: 128 })
  no({ ...good, bpm: 0 })
  no({ ...good, bpm: 1000 })
  no({ ...good, track: -1 })
  no({ ...good, enabled: true, track: 0 }, /instrument track/)
  no({ ...good, extra: 1 })
  no({ type: 'noteRepeatSet', id: 1 })
})
