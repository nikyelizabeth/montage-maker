import assert from 'node:assert/strict'
import test from 'node:test'
import { discreteLayout, getStandardLayout } from '../src/shared/music/channelLayout'
import {
  canArm, checkInputAssignment, clampInputGain, defaultAssignment, latencyIndicator, newMeter, parseMonitorMode, recordsInTake,
  resetMeterClip, resolveMonitor, updateMeter, type MonitorInput
} from '../src/shared/music/recording'
import { findMeasured, normalizeRoundTrips } from '../src/shared/audioRoundTrip'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { recordingCommands } from '../src/shared/music/recordedTakes'
import { measuredFromReply } from '../src/renderer/src/store/audioDriverSettings'

const mono = getStandardLayout('mono')!
const stereo = getStandardLayout('2.0')!

test('input gain is clamped and never NaN', () => {
  assert.equal(clampInputGain(1), 1)
  assert.equal(clampInputGain(-2), 0)
  assert.equal(clampInputGain(50), 4)
  assert.equal(clampInputGain(NaN), 1)
  assert.equal(clampInputGain(Infinity), 1)
  assert.equal(clampInputGain('3'), 1)
  assert.equal(clampInputGain(0.5), 0.5)
})

test('input assignment: mono, stereo and multichannel against the layout and device', () => {
  assert.equal(checkInputAssignment({ channels: [0] }, mono, 2), null)
  assert.equal(checkInputAssignment({ channels: [0, 1] }, stereo, 2), null)
  assert.match(checkInputAssignment({ channels: [0] }, stereo, 2) ?? '', /needs 2/)
  assert.match(checkInputAssignment({ channels: [0, 0] }, stereo, 2) ?? '', /twice/)
  assert.match(checkInputAssignment({ channels: [0, 2] }, stereo, 2) ?? '', /not available/)
  assert.match(checkInputAssignment({ channels: [0] }, mono, 0) ?? '', /No input device/)
  assert.equal(checkInputAssignment({ channels: [0, 1, 2, 3] }, discreteLayout('d4', 'Four', 4), 8), null)
  assert.match(checkInputAssignment({ channels: [0, 1, 2, 3, 4, 5, 6, 7, 8] }, discreteLayout('d9', 'Nine', 9), 16) ?? '', /at most 8/)
})

test('default assignment takes the first free inputs', () => {
  assert.deepEqual(defaultAssignment(stereo, 4), { channels: [0, 1] })
  assert.deepEqual(defaultAssignment(mono, 4, new Set([0, 1])), { channels: [2] })
  assert.equal(defaultAssignment(stereo, 4, new Set([0, 1, 2])), null)
})

const base: MonitorInput = { mode: 'auto', armed: true, transportPlaying: false, recording: false, hardwareAvailable: false, muted: false, silencedBySolo: false }

test('monitor state machine', () => {
  assert.equal(resolveMonitor({ ...base, mode: 'off' }).source, 'none')
  assert.equal(resolveMonitor({ ...base, armed: false, mode: 'software' }).source, 'none')
  // auto: input while stopped or recording, tape while only playing
  assert.equal(resolveMonitor(base).source, 'software')
  assert.equal(resolveMonitor({ ...base, transportPlaying: true }).source, 'none')
  assert.equal(resolveMonitor({ ...base, transportPlaying: true, recording: true }).source, 'software')
  // software: always while armed
  assert.equal(resolveMonitor({ ...base, mode: 'software', transportPlaying: true }).source, 'software')
  // mute and solo silence the software monitor only
  assert.equal(resolveMonitor({ ...base, mode: 'software', muted: true }).source, 'none')
  assert.equal(resolveMonitor({ ...base, mode: 'software', silencedBySolo: true }).source, 'none')
  // hardware: labelled when unavailable, never silently swapped for software
  const hw = resolveMonitor({ ...base, mode: 'hardware' })
  assert.equal(hw.source, 'none')
  assert.equal(hw.unavailable, true)
  assert.match(hw.label, /unavailable/)
  const hwOk = resolveMonitor({ ...base, mode: 'hardware', hardwareAvailable: true, muted: true })
  assert.equal(hwOk.source, 'hardware')
  assert.equal(hwOk.unavailable, false)
})

test('every state has a label and parseMonitorMode defaults to auto', () => {
  for (const mode of ['off', 'auto', 'software', 'hardware'] as const)
    for (const armed of [true, false]) assert.ok(resolveMonitor({ ...base, mode, armed }).label.length > 0)
  assert.equal(parseMonitorMode('bogus'), 'auto')
  assert.equal(parseMonitorMode('hardware'), 'hardware')
})

test('record-arm: needs a device and an input; mute, solo and monitor never stop a take', () => {
  assert.deepEqual(canArm({ hasInput: true, deviceOpen: true }), { ok: true, reason: null })
  assert.equal(canArm({ hasInput: true, deviceOpen: false }).reason, 'no device')
  assert.equal(canArm({ hasInput: false, deviceOpen: true }).reason, 'no input assigned')
  assert.equal(recordsInTake({ armed: true, hasInput: true }), true)
  assert.equal(recordsInTake({ armed: false, hasInput: true }), false)
})

test('peak hold: holds, then falls; clip latch stays until reset', () => {
  let m = newMeter(0)
  m = updateMeter(m, 0.5, 0, false)
  const held = m.holdDb
  assert.ok(Math.abs(held - -6.02) < 0.05)
  m = updateMeter(m, 0.01, 1000, false)
  assert.equal(m.holdDb, held, 'still held inside the hold time')
  m = updateMeter(m, 0.01, 2500, false)
  assert.ok(m.holdDb < held && m.holdDb >= -40, 'falls after the hold time')
  m = updateMeter(m, 0.01, 60000, false)
  assert.ok(Math.abs(m.holdDb - -40) < 0.1, 'settles on the live level')
  assert.equal(m.clipped, false)
  m = updateMeter(m, 1.2, 61000, false)
  assert.equal(m.clipped, true)
  m = updateMeter(m, 0.001, 70000, false)
  assert.equal(m.clipped, true, 'the clip indicator does not clear itself')
  assert.equal(resetMeterClip(m).clipped, false)
  assert.equal(updateMeter(newMeter(0), 0, 10, true).clipped, true, 'the native latch is honoured')
  assert.equal(updateMeter(newMeter(0), NaN, 10, false).holdDb, -90)
})

test('DAW-ASIO2c §5 compensation source: Measured (same setup) wins over Reported; Reported without one; none without a report', () => {
  const r = { inputLatencySamples: 1063, outputLatencySamples: 1063, sampleRate: 44100, clockSource: 'device' as const }
  const reported = latencyIndicator(r)
  assert.equal(reported.source, 'Reported')
  assert.equal(reported.compensationSamples, 2126)
  assert.equal(reported.label, 'Reported latency in 24.1 ms + out 24.1 ms = 48.2 ms')
  const measured = { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 512, sampleRate: 44100, samples: 2310, measuredAt: '2026-11-11T10:00:00.000Z' }
  const m = latencyIndicator(r, measured)
  assert.equal(m.source, 'Measured')
  assert.equal(m.compensationSamples, 2310, 'the measured round trip is what the take is shifted by')
  assert.equal(m.roundTripMs, 52.4)
  assert.equal(m.label, 'Measured round trip 52.4 ms')
  assert.equal(latencyIndicator(r, { ...measured, sampleRate: 48000 }).source, 'Reported', 'a measurement at another rate is not used')
  for (const none of [null, { ...r, clockSource: 'null' as const }]) {
    const x = latencyIndicator(none, measured)
    assert.equal(x.source, null)
    assert.equal(x.compensationSamples, null, 'no device report: no compensation, even with a stored measurement')
  }
})

test('DAW-ASIO2d Record panel: the stored row for the open setup gives "Measured round trip" and shifts the take by it; another buffer/rate stays Reported', () => {
  const r = { inputLatencySamples: 1063, outputLatencySamples: 1063, sampleRate: 44100, clockSource: 'device' as const }
  const at = '2026-11-11T10:00:00.000Z'
  const stored = normalizeRoundTrips([
    { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 512, sampleRate: 44100, samples: 2310, measuredAt: at },
    { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 256, sampleRate: 44100, samples: 1800, measuredAt: at },
    { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 512, sampleRate: 48000, samples: 2500, measuredAt: at }
  ])
  // Main (audio:measuredRoundTrip) looks the row up for the OPEN key; the panel parses the reply (measuredFromReply).
  const reply = (key: { backend: string; driver: string; bufferFrames: number; sampleRate: number } | null): unknown =>
    ({ ok: true, value: key ? (findMeasured(stored, key) ?? null) : null })
  const open = { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 512, sampleRate: 44100 }
  const m = latencyIndicator(r, measuredFromReply(reply(open)))
  assert.equal(m.label, 'Measured round trip 52.4 ms')
  assert.equal(m.compensationSamples, 2310)
  for (const other of [{ ...open, bufferFrames: 128 }, { ...open, driver: 'Other ASIO' }, { ...open, backend: 'wasapi-exclusive' }, null]) {
    const x = latencyIndicator(r, measuredFromReply(reply(other)))
    assert.equal(x.source, 'Reported', JSON.stringify(other))
    assert.equal(x.compensationSamples, 2126)
  }
  // A row for the same key at another rate never applies to a 44.1 kHz report (latencyIndicator checks the rate too).
  assert.equal(latencyIndicator(r, measuredFromReply(reply({ ...open, sampleRate: 48000 }))).source, 'Reported')
  for (const bad of [null, { ok: false, error: 'x' }, { ok: true, value: { samples: -1 } }, 'nope']) assert.equal(measuredFromReply(bad), undefined)
  // Stop recording hands latency.compensationSamples to the take: the clip lands measured samples earlier.
  const take = { file: 'C:\\rec\\a.wav', timelinePos: 44100, frames: 88200, channels: 2, sampleRate: 44100, cycle: 0 }
  let n = 0
  const plan = recordingCommands(emptyMusicSection(), 44100, [{ track: 0, takes: [take] }], () => `id${++n}`, m.compensationSamples)
  const done = applyMusicCommand(emptyMusicSection(), { op: 'batch', label: 'Record', commands: plan.commands })
  assert.ok(done.ok)
  assert.equal(done.section.tracks[0]!.clips![0]!.start, 44100 - 2310, 'measured, not the reported 2126')
})

test('latency indicator comes from the report, never a constant', () => {
  const r = { inputLatencySamples: 480, outputLatencySamples: 960, sampleRate: 48000, clockSource: 'device' as const }
  const l = latencyIndicator(r)
  assert.equal(l.state, 'measured')
  assert.equal(l.inputMs, 10)
  assert.equal(l.outputMs, 20)
  assert.equal(l.roundTripMs, 30)
  assert.equal(l.compensationSamples, 1440)
  const l2 = latencyIndicator({ ...r, inputLatencySamples: 96, outputLatencySamples: 96, sampleRate: 96000 })
  assert.equal(l2.roundTripMs, 2, 'a different report gives a different value')
  for (const none of [null, undefined, { ...r, sampleRate: 0 }, { ...r, inputLatencySamples: NaN }]) {
    const x = latencyIndicator(none)
    assert.equal(x.state, 'no-report')
    assert.equal(x.compensationSamples, null, 'no compensation without a report')
  }
  const nul = latencyIndicator({ ...r, clockSource: 'null' })
  assert.equal(nul.state, 'no-device')
  assert.equal(nul.compensationSamples, null)
})
