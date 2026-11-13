import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addMidiControlBinding, clearMidiControls, learnMidiControl, midiControlAction, parseMidiControlMessage, removeMidiControlBinding, validateMidiControlMap, type MidiControlMap } from '../src/shared/midiControlMap'

const vol = { kind: 'trackVolume' as const, trackId: 'track-1' }
const play = { kind: 'transport' as const, action: 'play' as const }

test('learn binds the next usable CC message to the chosen target; other messages are ignored', () => {
  const start = clearMidiControls()
  assert.equal(learnMidiControl(start, vol, [0x90, 60, 100], 'b1').status, 'ignored') // note-on cannot drive a fader
  assert.equal(learnMidiControl(start, vol, [0xe0, 0, 64], 'b1').status, 'ignored') // pitch bend
  assert.equal(learnMidiControl(start, vol, [0xb0, 7], 'b1').status, 'ignored') // truncated
  const bound = learnMidiControl(start, vol, [0xb2, 7, 90], 'b1')
  assert.equal(bound.status, 'bound')
  if (bound.status !== 'bound') return
  assert.deepEqual(bound.binding.source, { kind: 'cc', channel: 2, number: 7 })
  assert.equal(bound.map.bindings.length, 1)
  assert.equal(start.bindings.length, 0, 'the input table is never mutated')
})

test('transport accepts a CC or a note-on; a note-off never binds', () => {
  assert.equal(learnMidiControl(clearMidiControls(), play, [0x90, 36, 1], 't1').status, 'bound')
  assert.equal(learnMidiControl(clearMidiControls(), play, [0xb0, 20, 127], 't1').status, 'bound')
  assert.equal(learnMidiControl(clearMidiControls(), play, [0x80, 36, 0], 't1').status, 'ignored')
  assert.equal(learnMidiControl(clearMidiControls(), play, [0x90, 36, 0], 't1').status, 'ignored') // note-on velocity 0 = note-off
})

test('out-of-range or non-status bytes never parse', () => {
  for (const bytes of [[0xb0, 128, 1], [0xb0, 7, 128], [0x40, 7, 1], [0xb0, -1, 1], [0xb0, 7.5, 1], [0xb0, 7, 1, 0]]) assert.equal(parseMidiControlMessage(bytes), null)
})

test('duplicate source and duplicate target are refused with a message', () => {
  const first = learnMidiControl(clearMidiControls(), vol, [0xb0, 7, 1], 'b1')
  assert.equal(first.status, 'bound')
  if (first.status !== 'bound') return
  const sameSource = learnMidiControl(first.map, { kind: 'trackVolume', trackId: 'track-2' }, [0xb0, 7, 9], 'b2')
  assert.equal(sameSource.status, 'refused')
  const sameTarget = learnMidiControl(first.map, vol, [0xb0, 8, 9], 'b3')
  assert.equal(sameTarget.status, 'refused')
  if (sameTarget.status === 'refused') assert.match(sameTarget.reason, /already has a controller/)
  assert.equal(learnMidiControl(first.map, { kind: 'trackPan', trackId: 'track-1' }, [0xb0, 7, 9], 'b4').status, 'refused') // same input, different target
  assert.equal(addMidiControlBinding(first.map, { id: 'b1', source: { kind: 'cc', channel: 0, number: 9 }, target: play as never }).status, 'refused') // duplicate id
})

test('unbind removes one binding and clear-all empties the table', () => {
  const a = learnMidiControl(clearMidiControls(), vol, [0xb0, 7, 1], 'b1')
  if (a.status !== 'bound') throw new Error('setup')
  const b = learnMidiControl(a.map, play, [0x90, 36, 1], 't1')
  if (b.status !== 'bound') throw new Error('setup')
  const unbound = removeMidiControlBinding(b.map, 'b1')
  assert.deepEqual(unbound.bindings.map(x => x.id), ['t1'])
  assert.deepEqual(removeMidiControlBinding(unbound, 'missing'), unbound)
  assert.deepEqual(clearMidiControls(), { bindings: [] })
})

test('a mapped message dispatches the same action descriptor for volume, pan and transport', () => {
  const map: MidiControlMap = { bindings: [
    { id: 'v', source: { kind: 'cc', channel: 0, number: 7 }, target: vol },
    { id: 'p', source: { kind: 'cc', channel: 0, number: 10 }, target: { kind: 'trackPan', trackId: 'track-1' } },
    { id: 't', source: { kind: 'note', channel: 0, number: 36 }, target: play },
  ] }
  assert.deepEqual(midiControlAction(map, [0xb0, 7, 127]), { kind: 'setTrack', trackId: 'track-1', parameter: 'volume', value: 1 })
  assert.deepEqual(midiControlAction(map, [0xb0, 10, 0]), { kind: 'setTrack', trackId: 'track-1', parameter: 'pan', value: -1 })
  assert.deepEqual(midiControlAction(map, [0x90, 36, 100]), { kind: 'transport', action: 'play' })
  assert.equal(midiControlAction(map, [0xb1, 7, 127]), null, 'other channel is not mapped')
  assert.equal(midiControlAction(map, [0xb0, 20, 127]), null, 'unbound control does nothing')
})

test('stored mapping tables are validated and normalised; hostile entries refuse the whole table', () => {
  const good = { bindings: [{ id: 'v', source: { kind: 'cc', channel: 0, number: 7 }, target: vol, extra: 'drop me' }] }
  const checked = validateMidiControlMap(good)
  assert.deepEqual(checked, { bindings: [{ id: 'v', source: { kind: 'cc', channel: 0, number: 7 }, target: vol }] })
  const badTrack = { bindings: [{ id: 'v', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'trackVolume', trackId: 'a\nb' } }] }
  const noteVolume = { bindings: [{ id: 'v', source: { kind: 'note', channel: 0, number: 7 }, target: vol }] }
  const badChannel = { bindings: [{ id: 'v', source: { kind: 'cc', channel: 16, number: 7 }, target: vol }] }
  const dupe = { bindings: [good.bindings[0], { ...good.bindings[0], id: 'w' }] }
  const unknownAction = { bindings: [{ id: 'x', source: { kind: 'cc', channel: 0, number: 1 }, target: { kind: 'transport', action: 'eject' } }] }
  for (const raw of [badTrack, noteVolume, badChannel, dupe, unknownAction, null, { bindings: 'no' }]) assert.equal(validateMidiControlMap(raw), null)
  assert.equal(validateMidiControlMap({ bindings: new Array(257).fill(good.bindings[0]) }), null)
})
