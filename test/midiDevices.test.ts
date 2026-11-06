import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MIDI_DEVICE_CAPS, parseMidiInputState, parseMidiOutputState, resolveMidiSelection, validateMidiDevices, validMidiInputIds } from '../src/shared/midiDevices'
test('MIDI discovery identities are bounded, direction-scoped and never silently deduplicated', () => {
  const raw = { inputs: [{ id: 'same-os-id', name: 'Keyboard' }], outputs: [{ id: 'same-os-id', name: 'Synth' }] }
  assert.equal(validateMidiDevices(raw), raw)
  for (const inputs of [[...raw.inputs, ...raw.inputs], [{ id: '', name: 'Empty' }], [{ id: 'port', name: '\nSecret' }], new Array(MIDI_DEVICE_CAPS.listed + 1)]) assert.equal(validateMidiDevices({ ...raw, inputs }), null)
})
test('output state validates opaque handles and independent panic acknowledgement', () => {
  const stream = { id: 'out', name: 'Synth', handle: 1, open: true, selected: true, failed: false, delivered: 0, refused: 0, panicGeneration: 1, maxLatenessNs: 0 }
  assert.ok(parseMidiOutputState({ streams: [stream], generation: 2 }))
  for (const change of [{ handle: 0 }, { handle: 4096 }, { panicGeneration: -1 }, { delivered: NaN }, { failed: 1 }]) assert.equal(parseMidiOutputState({ streams: [{ ...stream, ...change }], generation: 2 }), null)
  assert.equal(parseMidiOutputState({ streams: [stream, stream], generation: 2 }), null)
})
test('native MIDI stream state cannot inject invalid names, counters or flags into the editor', () => {
  const stream = { id: 'port', name: 'Keyboard', selected: true, open: true, capturing: false, interrupted: false, pending: false, accepted: 0, unsupported: 0, refused: 0 }
  assert.ok(parseMidiInputState({ streams: [stream] }))
  for (const change of [{ accepted: -1 }, { accepted: NaN }, { refused: 1.2 }, { open: 1 }, { name: '\nprivate' }, { id: '' }]) assert.equal(parseMidiInputState({ streams: [{ ...stream, ...change }] }), null)
  assert.equal(parseMidiInputState({ streams: [stream, stream] }), null)
})
test('missing MIDI ports stay selected and require explicit reconnection; no fallback or auto-record', () => {
  const raw = { inputs: ['keyboard-a', 'missing'], outputs: ['synth-a'], future: { keep: 1 } }
  const devices = { inputs: [{ id: 'keyboard-a', name: 'A' }, { id: 'new-port', name: 'B' }], outputs: [] }
  const result = resolveMidiSelection(raw, devices)!
  assert.deepEqual(result.selection, raw)
  assert.deepEqual(result.missingInputs, ['missing']); assert.deepEqual(result.missingOutputs, ['synth-a'])
  result.selection.inputs.push('copy-only')
  assert.deepEqual(raw.inputs, ['keyboard-a', 'missing'])
  assert.equal(resolveMidiSelection({ inputs: ['a', 'a'], outputs: [] }, devices), null)
  assert.equal(resolveMidiSelection({ inputs: [], outputs: [null] }, devices), null)
  assert.equal(resolveMidiSelection({ inputs: [], outputs: [] }, devices)?.selection.inputs.length, 0)
  assert.equal(validMidiInputIds(new Array(1)), false)
})
