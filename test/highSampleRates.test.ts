import assert from 'node:assert/strict'
import test from 'node:test'
import { SAMPLE_RATES as DEVICE_RATES } from '../src/shared/audioDevices'
import { SAMPLE_RATES, MAX_SUPPORTED_SAMPLE_RATE, TempoMap } from '../src/shared/music/timebase'
import { parseMidiClockAnchor } from '../src/shared/midiClock'

test('one shared list up to 192 kHz', () => {
  assert.deepEqual([...SAMPLE_RATES], [44100, 48000, 88200, 96000, 176400, 192000])
  assert.deepEqual([...DEVICE_RATES], [...SAMPLE_RATES])
  assert.equal(MAX_SUPPORTED_SAMPLE_RATE, 192000)
})

test('timebase is sample-accurate at 176.4 and 192 kHz over 10 hours', () => {
  for (const sr of [176400, 192000]) {
    const m = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, sr)
    const tenHours = sr * 36000
    assert.ok(Number.isSafeInteger(tenHours))
    const ticks = m.samplesToTicks(sr) // 1 s at 120 bpm = 2 quarters = 960 ticks
    assert.equal(Math.round(ticks), 960)
    assert.equal(m.ticksToSamples(960), sr)
    assert.equal(m.ticksToSamples(Math.round(m.samplesToTicks(tenHours))), tenHours)
  }
})

test('midi clock anchor accepts 192 kHz and rejects 384 kHz', () => {
  const a = { valid: true, sample: 0, hostTimeNs: 1, sampleRate: 192000, outputLatencySamples: 0, nowHostNs: 2 }
  assert.ok(parseMidiClockAnchor(a))
  assert.equal(parseMidiClockAnchor({ ...a, sampleRate: 384000 }), null)
})
