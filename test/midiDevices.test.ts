import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MIDI_DEVICE_CAPS, resolveMidiSelection, validateMidiDevices } from '../src/shared/midiDevices'
test('MIDI discovery identities are bounded, direction-scoped and never silently deduplicated', () => {
  const raw = { inputs: [{ id: 'same-os-id', name: 'Keyboard' }], outputs: [{ id: 'same-os-id', name: 'Synth' }] }
  assert.equal(validateMidiDevices(raw), raw)
  for (const inputs of [[...raw.inputs, ...raw.inputs], [{ id: '', name: 'Empty' }], [{ id: 'port', name: '\nSecret' }], new Array(MIDI_DEVICE_CAPS.listed + 1)]) assert.equal(validateMidiDevices({ ...raw, inputs }), null)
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
})
