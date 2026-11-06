import assert from 'node:assert/strict'
import test from 'node:test'
import { midiInputSample, parseMidiClockAnchor, type MidiClockAnchor } from '../src/shared/midiClock'
import { TempoMap } from '../src/shared/music/timebase'
test('MIDI timestamps map through monotonic block anchors at every supported rate', () => {
  for (const sampleRate of [44100, 48000, 88200, 96000]) {
    const a: MidiClockAnchor = { valid: true, sample: 100000, hostTimeNs: 2000000000, nowHostNs: 2100000000, sampleRate, outputLatencySamples: 128 }
    assert.equal(midiInputSample({ deviceTimeSeconds: 10, receivedDeviceTimeSeconds: 10.02, receivedHostNs: 2020000000 }, a), 100000)
    assert.equal(midiInputSample({ deviceTimeSeconds: 10.5, receivedDeviceTimeSeconds: 10.52, receivedHostNs: 2520000000 }, a), 100000 + sampleRate / 2)
    assert.equal(midiInputSample({ deviceTimeSeconds: 9.5, receivedDeviceTimeSeconds: 9.52, receivedHostNs: 1520000000 }, a), 100000 - sampleRate / 2)
  }
})
test('MIDI mapping refuses missing, stale, unsafe or incompatible clock domains', () => {
  const a: MidiClockAnchor = { valid: true, sample: 0, hostTimeNs: 1000000000, nowHostNs: 1000000000, sampleRate: 48000, outputLatencySamples: 0 }
  const p = { deviceTimeSeconds: 2, receivedDeviceTimeSeconds: 2, receivedHostNs: 1000000000 }
  assert.equal(midiInputSample(p, { ...a, valid: false }), null)
  assert.equal(midiInputSample(p, { ...a, nowHostNs: 12000000000 }), null)
  assert.equal(midiInputSample({ ...p, deviceTimeSeconds: NaN }, a), null)
  assert.equal(midiInputSample({ ...p, receivedDeviceTimeSeconds: 20 }, a), null)
  assert.equal(parseMidiClockAnchor({ ...a, sampleRate: 22050 }), null)
  assert.equal(parseMidiClockAnchor({ ...a, hostTimeNs: Number.MAX_SAFE_INTEGER + 1 }), null)
})
test('mapped native input samples feed the canonical tempo map without renderer-clock drift', () => {
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 480, bpm: 60 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  const anchor: MidiClockAnchor = { valid: true, sample: 0, hostTimeNs: 1000000000, nowHostNs: 1000000000, sampleRate: 48000, outputLatencySamples: 256 }
  const sample = midiInputSample({ deviceTimeSeconds: 11.5, receivedDeviceTimeSeconds: 11.525, receivedHostNs: 2525000000 }, anchor)!
  assert.equal(sample, 72000)
  assert.equal(tempo.samplesToTicks(sample), 960)
  assert.equal(tempo.ticksToSamples(960), sample)
})
