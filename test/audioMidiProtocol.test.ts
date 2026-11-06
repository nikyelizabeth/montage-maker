import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_MIDI_BATCH, validMidiBatch } from '../src/shared/audioMidi'
import { requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { parseMidiInputLease } from '../src/shared/midiInputCapture'
const event = () => ({ sample: 0, track: 1, eventId: 1, kind: 'noteOn', channel: 0, number: 60, value: 100 })
test('protocol6 MIDI batches are bounded short messages and every scalar/field is validated', () => {
  assert.equal(requiredVersion('midiBatch'), 6)
  for (const type of ['midiStatus', 'midiTestRead', 'midiDevices', 'midiCancel']) { assert.equal(requiredVersion(type), 6); assert.ok(validateRequest({ type, id: 1 }).ok) }
  const good = { type: 'midiBatch', id: 1, events: [event()] }
  assert.ok(validateRequest(good).ok)
  for (const changed of [{ sample: -1 }, { sample: 0.5 }, { sample: 2 ** 40 + 1 }, { track: 0 }, { track: 0x100000000 }, { eventId: -1 }, { channel: 16 }, { number: 128 }, { value: 128 }, { kind: 'sysex' }, { kind: 'UMP' }, { unexpected: 1 }]) {
    assert.equal(validateRequest({ ...good, events: [{ ...event(), ...changed }] }).ok, false)
  }
  for (const events of [[], new Array(2), new Array(MAX_MIDI_BATCH + 1).fill(event()), [{ ...event(), sample: 1 }, event()]]) assert.equal(validMidiBatch(events), false)
  assert.ok(validMidiBatch([{ ...event(), kind: 'pitchBend', value: 16383 }]))
  assert.equal(validMidiBatch([{ ...event(), kind: 'pitchBend', value: 16384 }]), false)
})

test('protocol7 leases require explicit bounded acknowledgement and validated native timestamps', () => {
  for (const type of ['midiInputLease', 'midiInputAck']) assert.equal(requiredVersion(type), 7)
  assert.ok(validateRequest({ type: 'midiInputLease', id: 1, deviceId: 'port' }).ok)
  assert.ok(validateRequest({ type: 'midiInputAck', id: 1, deviceId: 'port', leaseId: 1 }).ok)
  for (const leaseId of [0, -1, 1.1, 2 ** 40 + 1, NaN]) assert.equal(validateRequest({ type: 'midiInputAck', id: 1, deviceId: 'port', leaseId }).ok, false)
  const packet = { data: [0x90, 60, 100], deviceTimeSeconds: 1, receivedDeviceTimeSeconds: 1.001, receivedHostNs: 1000 }
  const good = { leaseId: 1, packets: [packet], capturing: true, pending: true, interrupted: false, accepted: 1, unsupported: 0, refused: 0, timing: 0, future: 'kept' }
  assert.equal(parseMidiInputLease(good), good)
  for (const change of [{ leaseId: 0 }, { leaseId: 2 ** 40 + 1 }, { pending: 1 }, { accepted: -1 }, { packets: new Array(1) }, { packets: [{ ...packet, receivedHostNs: -1 }] }, { packets: [{ ...packet, data: [0xf8] }] }]) assert.equal(parseMidiInputLease({ ...good, ...change }), null)
  assert.ok(parseMidiInputLease({ ...good, leaseId: 0, packets: [] }))
})
