// AUDIO-low-latency-buffers-and-recording-preset: buffer sizes 16..16384, device filtering, fallback, Recording preset rules.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BUFFER_SIZES,
  bufferNote,
  normalizeRecordingPreset,
  planRecordingBuffer,
  recordingPresetBuffers,
  resolveChoice,
  selectableBuffers,
  validateChoice,
  xrunsSince,
  type BackendInfo,
  type DeviceChoice,
  type DeviceList
} from '../src/shared/audioDevices'
import { validateRequest } from '../src/shared/audioProtocol'

const good: DeviceChoice = { backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 512 }
const backends: BackendInfo[] = [{ id: 'wasapi-shared', label: 'WASAPI (shared)', available: true }]
const dev = (bufferSizes: number[]) => ({ id: 'Speakers', name: 'Speakers', isDefault: true, channels: 2, sampleRates: [48000], bufferSizes })
const listOf = (bufferSizes: number[]): DeviceList => ({ backend: 'wasapi-shared', outputs: [dev(bufferSizes)], inputs: [] })

test('fixed list is 16..4096 and 16, 32, 4096 validate', () => {
  assert.deepEqual([...BUFFER_SIZES], [16, 32, 64, 128, 256, 512, 1024, 2048, 4096])
  for (const b of [16, 32, 4096]) assert.ok(validateChoice({ ...good, bufferFrames: b }).ok, String(b))
})

test('8192 and 16384 and other sizes are accepted only when the device reports them, within 16..16384', () => {
  for (const b of [8192, 16384, 192]) {
    assert.equal(validateChoice({ ...good, bufferFrames: b }).ok, false, `${b} unreported`)
    assert.ok(validateChoice({ ...good, bufferFrames: b }, [b, 512]).ok, `${b} reported`)
  }
  assert.equal(validateChoice({ ...good, bufferFrames: 8192 }, [4096]).ok, false)
  // reported but out of range, or not whole, is still rejected
  for (const b of [8, 32768, 100.5, 0, -64]) assert.equal(validateChoice({ ...good, bufferFrames: b }, [b]).ok, false, String(b))
  // the request layer defers to main for non-listed sizes but still rejects out of range
  assert.ok(validateRequest({ type: 'openDevice', id: 1, ...good, bufferFrames: 8192 }).ok)
  assert.equal(validateRequest({ type: 'openDevice', id: 1, ...good, bufferFrames: 32768 }).ok, false)
})

test('the list shows only reported sizes; none reported keeps the fixed list', () => {
  assert.deepEqual(selectableBuffers([512, 64, 8192, 100000, 64]), [64, 512, 8192])
  assert.deepEqual(selectableBuffers([]), [...BUFFER_SIZES])
  assert.deepEqual(selectableBuffers(undefined), [...BUFFER_SIZES])
})

test('notes: 16/32 low latency, 4096 and above high latency with ms at the sample rate', () => {
  assert.match(bufferNote(16, 48000)!, /Very low latency.*dropouts.*out of process add one buffer/)
  assert.match(bufferNote(32, 48000)!, /Very low latency/)
  assert.match(bufferNote(4096, 48000)!, /about 85 ms at 48000 Hz.*not for recording/)
  assert.match(bufferNote(16384, 48000)!, /about 341 ms/)
  assert.equal(bufferNote(512, 48000), null)
})

test('fallback: a saved 16/32 buffer the device lacks uses the nearest supported size with a notice and keeps the saved choice', () => {
  const r = resolveChoice({ ...good, bufferFrames: 16 }, backends, listOf([64, 128, 256, 512]))
  assert.equal(r.choice?.bufferFrames, 64)
  assert.equal(r.usedFallback, true)
  assert.ok(r.notices.some((n) => /16-frame buffer; using 64/.test(n)))
  const ok = resolveChoice({ ...good, bufferFrames: 32 }, backends, listOf([16, 32, 64]))
  assert.equal(ok.choice?.bufferFrames, 32)
  assert.deepEqual(ok.notices, [])
  // a device that reports nothing is not second-guessed
  assert.equal(resolveChoice({ ...good, bufferFrames: 16 }, backends, listOf([])).choice?.bufferFrames, 16)
})

test('Recording preset never offers or uses a size above 2048', () => {
  assert.deepEqual(recordingPresetBuffers([16, 2048, 4096, 8192]), [16, 2048])
  assert.ok(!recordingPresetBuffers(undefined).some((b) => b > 2048))
  assert.equal(normalizeRecordingPreset({ enabled: true, frames: 4096 }).frames, 128)
  assert.equal(normalizeRecordingPreset({ enabled: true, frames: 16 }).frames, 16)
  assert.deepEqual(normalizeRecordingPreset('junk'), { enabled: false, frames: 128 })
  const p = planRecordingBuffer({ preset: { enabled: true, frames: 4096 }, armedOrMonitoring: true, takeActive: false, normal: 1024, current: 1024 })
  assert.ok((p.frames ?? 0) <= 2048)
})

test('Recording preset: switch on arm, restore on stop, never mid-take', () => {
  const preset = { enabled: true, frames: 32 }
  const base = { preset, normal: 512, reported: [16, 32, 64, 512] }
  assert.deepEqual(planRecordingBuffer({ ...base, armedOrMonitoring: true, takeActive: false, current: 512 }), { frames: 32 })
  assert.deepEqual(planRecordingBuffer({ ...base, armedOrMonitoring: true, takeActive: false, current: 32 }), { frames: null })
  // mid-take: nothing changes either way
  assert.deepEqual(planRecordingBuffer({ ...base, armedOrMonitoring: true, takeActive: true, current: 512 }), { frames: null })
  assert.deepEqual(planRecordingBuffer({ ...base, armedOrMonitoring: false, takeActive: true, current: 32 }), { frames: null })
  // take stopped, nothing armed: back to the normal size
  assert.deepEqual(planRecordingBuffer({ ...base, armedOrMonitoring: false, takeActive: false, current: 32 }), { frames: 512 })
  assert.deepEqual(planRecordingBuffer({ ...base, armedOrMonitoring: false, takeActive: false, current: 512 }), { frames: null })
  // preset off: never switches
  assert.deepEqual(planRecordingBuffer({ ...base, preset: { enabled: false, frames: 32 }, armedOrMonitoring: true, takeActive: false, current: 512 }), { frames: null })
  // unsupported preset size falls back to the nearest with a notice
  const fb = planRecordingBuffer({ ...base, preset: { enabled: true, frames: 128 }, armedOrMonitoring: true, takeActive: false, current: 512, reported: [64, 256, 512] })
  assert.equal(fb.frames, 64)
  assert.match(fb.notice ?? '', /128-frame buffer.*64 frames/)
})

test('xrun counter is reported per take', () => {
  assert.equal(xrunsSince(5, 9), 4)
  assert.equal(xrunsSince(9, 3), 0) // the device was reopened and its counter restarted
})
