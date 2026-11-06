import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_MIDI_BATCH, validMidiBatch } from '../src/shared/audioMidi'
import { requiredVersion, validateRequest } from '../src/shared/audioProtocol'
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
