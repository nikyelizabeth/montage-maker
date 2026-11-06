// Protocol v5 (DAW-C2b): recording requests and the recStatus event. The native service repeats these rules
// (test/native/audioRecordingNative.test.ts runs the real binary).
import assert from 'node:assert/strict'
import test from 'node:test'
import { nullInputSample, validateIncoming, validateRecStatus, validateRequest } from '../src/shared/audioProtocol'

const ok = (m: unknown) => assert.equal(validateRequest(m).ok, true, JSON.stringify(m))
const no = (m: unknown, re?: RegExp) => {
  const r = validateRequest(m)
  assert.equal(r.ok, false, JSON.stringify(m))
  if (re && !r.ok) assert.match(r.error, re)
}

test('v5 requests: valid shapes', () => {
  ok({ type: 'recConfigure', id: 1, tracks: [] })
  ok({ type: 'recConfigure', id: 1, tracks: [[0, 1], [2], [63]] })
  ok({ type: 'recConfigure', id: 1, tracks: [[0, 1, 2, 3, 4, 5, 6, 7]] })
  ok({ type: 'recTrack', id: 2, track: 0, armed: true })
  ok({ type: 'recTrack', id: 2, track: 31, gain: 0.5, monitor: 'software' })
  ok({ type: 'recTrack', id: 2, track: 3, gain: 9 }) // clamped by the service to 0..4
  for (const type of ['recStart', 'recStop', 'recStatus']) ok({ type, id: 3 })
  ok({ type: 'setNullInput', id: 4, channels: 0 })
  ok({ type: 'setNullInput', id: 4, channels: 8 })
  ok({ type: 'recSinkRead', id: 5, track: 2 })
})

test('v5 requests: bad values are rejected', () => {
  no({ type: 'recConfigure', id: 1 }, /recording tracks/)
  no({ type: 'recConfigure', id: 1, tracks: Array.from({ length: 33 }, () => [0]) }, /too many/)
  no({ type: 'recConfigure', id: 1, tracks: [[]] }, /channel count/)
  no({ type: 'recConfigure', id: 1, tracks: [[0, 1, 2, 3, 4, 5, 6, 7, 8]] }, /channel count/)
  no({ type: 'recConfigure', id: 1, tracks: [[64]] }, /input channel/)
  no({ type: 'recConfigure', id: 1, tracks: [[-1]] }, /input channel/)
  no({ type: 'recConfigure', id: 1, tracks: [[1.5]] }, /input channel/)
  no({ type: 'recConfigure', id: 1, tracks: [['0']] }, /input channel/)
  no({ type: 'recConfigure', id: 1, tracks: [0] }, /channel count/)
  no({ type: 'recConfigure', id: 1, tracks: [[0]], extra: 1 }, /unexpected field/)
  no({ type: 'recTrack', id: 2, track: 32, armed: true }, /recording track/)
  no({ type: 'recTrack', id: 2, track: -1, armed: true }, /recording track/)
  no({ type: 'recTrack', id: 2, track: 0 }, /nothing to change/)
  no({ type: 'recTrack', id: 2, track: 0, armed: 1 }, /arm flag/)
  no({ type: 'recTrack', id: 2, track: 0, gain: -0.1 }, /gain/)
  no({ type: 'recTrack', id: 2, track: 0, gain: Number.NaN }, /non-finite/)
  no({ type: 'recTrack', id: 2, track: 0, monitor: 'hardware' }, /monitor/)
  no({ type: 'recStart', id: 3, track: 0 }, /unexpected field/)
  no({ type: 'setNullInput', id: 4, channels: 9 }, /channel count/)
  no({ type: 'setNullInput', id: 4 }, /channel count/)
  no({ type: 'recSinkRead', id: 5, track: 40 }, /recording track/)
})

const status = (over: Record<string, unknown> = {}) => ({
  recording: true, deviceInputs: 2, samplePosition: 100, startPosition: 0, sinkDroppedFrames: 0,
  tracks: [{ armed: true, gain: 1, monitor: 'off', peak: 0.25, clipped: false, clippedSamples: 0, recordedFrames: 10, lostFrames: 0 }],
  ...over
})

test('recStatus event: accepted by name, payload validated', () => {
  assert.equal(validateIncoming({ type: 'event', name: 'recStatus', data: status() }).ok, true)
  assert.equal(validateRecStatus(status()).ok, true)
  assert.equal(validateRecStatus(status({ tracks: [] })).ok, true)
  assert.equal(validateRecStatus(status({ recording: 'yes' })).ok, false)
  assert.equal(validateRecStatus(status({ tracks: [{ armed: true }] })).ok, false)
  assert.equal(validateRecStatus(status({ deviceInputs: 65 })).ok, false)
  assert.equal(validateRecStatus(status({ tracks: Array.from({ length: 33 }, () => status().tracks[0]) })).ok, false)
  assert.equal(validateRecStatus(null).ok, false)
})

test('test input signal is exact in float32 and varies per channel', () => {
  for (let n = 0; n < 5000; n += 37) for (const ch of [0, 1, 2]) {
    const v = nullInputSample(n, ch)
    assert.equal(Math.fround(v), v)
    assert.ok(Math.abs(v) <= 0.5)
  }
  assert.notEqual(nullInputSample(3, 0), nullInputSample(3, 1))
})
