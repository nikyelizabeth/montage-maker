import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMidiControlBinding, clearMidiControls, type MidiControlMap } from '../src/shared/midiControlMap'
import { loadMidiControlMap, saveMidiControlMap, MIDI_CONTROL_DROPPED_NOTICE, type MidiControlStorage } from '../src/shared/midiControlStore'

function memory(initial: unknown = null): MidiControlStorage & { value: unknown; writes: number } {
  const s = { value: initial, writes: 0, read: async () => s.value, write: async (v: MidiControlMap) => { s.value = JSON.parse(JSON.stringify(v)); s.writes++ } }
  return s
}

const bound = (): MidiControlMap => {
  const r = addMidiControlBinding(clearMidiControls(), { id: 'a', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'trackVolume', trackId: 't1' } })
  assert.equal(r.status, 'bound')
  return r.status === 'bound' ? r.map : clearMidiControls()
}

test('saved table round-trips through profile storage', async () => {
  const st = memory()
  assert.deepEqual(await saveMidiControlMap(st, bound()), { ok: true })
  const loaded = await loadMidiControlMap(st)
  assert.equal(loaded.notice, undefined)
  assert.equal(loaded.map.bindings.length, 1)
})

test('nothing stored yields an empty map without a notice', async () => {
  assert.deepEqual(await loadMidiControlMap(memory()), { map: { bindings: [] } })
})

test('a corrupt stored table yields an empty map and a notice, never a partial one', async () => {
  const good = bound().bindings[0]
  const bad = { bindings: [good, { id: 'b', source: { kind: 'cc', channel: 99, number: 1 }, target: { kind: 'transport', action: 'play' } }] }
  const loaded = await loadMidiControlMap(memory(bad))
  assert.deepEqual(loaded.map, { bindings: [] })
  assert.equal(loaded.notice, MIDI_CONTROL_DROPPED_NOTICE)
  assert.equal((await loadMidiControlMap(memory('nonsense'))).notice, MIDI_CONTROL_DROPPED_NOTICE)
})

test('an oversized stored table is dropped', async () => {
  const many = { bindings: Array.from({ length: 300 }, (_, i) => ({ id: `i${i}`, source: { kind: 'cc', channel: 0, number: i % 128 }, target: { kind: 'trackVolume', trackId: `t${i}` } })) }
  assert.equal((await loadMidiControlMap(memory(many))).notice, MIDI_CONTROL_DROPPED_NOTICE)
})

test('a failing read yields an empty map and a notice', async () => {
  const st: MidiControlStorage = { read: async () => { throw new Error('bad') }, write: async () => {} }
  const loaded = await loadMidiControlMap(st)
  assert.deepEqual(loaded.map, { bindings: [] })
  assert.equal(loaded.notice, MIDI_CONTROL_DROPPED_NOTICE)
})

test('an invalid table is refused and nothing is written', async () => {
  const st = memory()
  const res = await saveMidiControlMap(st, { bindings: [{ id: '', source: { kind: 'cc', channel: 0, number: 1 }, target: { kind: 'transport', action: 'play' } }] })
  assert.equal(res.ok, false)
  assert.equal(st.writes, 0)
})

test('the mapping never appears in a project file: the project format has no mapping field', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../src/shared/types.ts', import.meta.url), 'utf8')
  assert.equal(/midiControl/i.test(src), false)
})
