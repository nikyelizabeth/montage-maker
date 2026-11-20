import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyMidiControlAction, volumeToDb, type MidiControlDeps } from '../src/renderer/src/store/midiControl'

function fake(playing = false): { deps: MidiControlDeps; calls: unknown[] } {
  const calls: unknown[] = []
  const deps: MidiControlDeps = {
    command: (cmd, opts) => { calls.push(['command', cmd, opts]) },
    playStop: async () => { calls.push(['playStop']) },
    stop: async () => { calls.push(['stop']) },
    loopToggle: async () => { calls.push(['loop']) },
    playing: () => playing
  }
  return { deps, calls }
}

test('volume maps to the same setTrack gainDb command the fader commits', () => {
  const { deps, calls } = fake()
  assert.equal(applyMidiControlAction({ kind: 'setTrack', trackId: 't1', parameter: 'volume', value: 0.75 }, deps), true)
  assert.deepEqual(calls[0], ['command', { op: 'setTrack', id: 't1', gainDb: 0 }, { coalesce: 'midi:t1:volume' }])
})

test('pan maps to the same setTrack pan command the pan control commits, clamped', () => {
  const { deps, calls } = fake()
  applyMidiControlAction({ kind: 'setTrack', trackId: 't1', parameter: 'pan', value: 2 }, deps)
  assert.deepEqual(calls[0], ['command', { op: 'setTrack', id: 't1', pan: 1 }, { coalesce: 'midi:t1:pan' }])
})

test('volume taper: minimum, unity at 0.75, maximum; never NaN', () => {
  assert.equal(volumeToDb(0), -96)
  assert.equal(volumeToDb(0.75), 0)
  assert.equal(volumeToDb(1), 24)
  assert.equal(volumeToDb(Number.NaN), -96)
  assert.equal(volumeToDb(5), 24)
})

test('transport: play starts only when stopped, stop and loop call the transport commands, record is not dispatched yet', () => {
  const a = fake(false)
  assert.equal(applyMidiControlAction({ kind: 'transport', action: 'play' }, a.deps), true)
  assert.deepEqual(a.calls, [['playStop']])
  const b = fake(true)
  applyMidiControlAction({ kind: 'transport', action: 'play' }, b.deps)
  assert.deepEqual(b.calls, [])
  const c = fake()
  applyMidiControlAction({ kind: 'transport', action: 'stop' }, c.deps)
  applyMidiControlAction({ kind: 'transport', action: 'loop' }, c.deps)
  assert.deepEqual(c.calls, [['stop'], ['loop']])
  assert.equal(applyMidiControlAction({ kind: 'transport', action: 'record' }, c.deps), false)
})

test('MidiLearnDialog view does not call window.api (IPC lives in store/midiControl)', () => {
  const src = readFileSync(new URL('../src/renderer/src/components/music/MidiLearnDialog.tsx', import.meta.url), 'utf8')
  assert.equal(/window\.api/.test(src), false)
})

test('FIX-REVIEW cp6: saving reports ok only when main said ok (absent bridge or empty reply is a failure)', async () => {
  const g = globalThis as unknown as { window?: unknown }
  const before = g.window
  try {
    g.window = { api: {} }
    const { saveMidiControlMap, saveProfileMidiControlMap } = await import('../src/renderer/src/store/midiControl')
    assert.equal((await saveMidiControlMap({ bindings: [] })).ok, false)
    assert.equal((await saveProfileMidiControlMap({ bindings: [] })).ok, false)
    g.window = { api: { audio: { midiControl: { set: async () => ({}) } } } }
    assert.equal((await saveMidiControlMap({ bindings: [] })).ok, false)
    g.window = { api: { audio: { midiControl: { set: async () => ({ ok: true }) } } } }
    assert.equal((await saveMidiControlMap({ bindings: [] })).ok, true)
  } finally { g.window = before }
})

test('FIX-REVIEW cp1: the learn dialog offers no Record row', () => {
  const src = readFileSync(new URL('../src/renderer/src/components/music/MidiLearnDialog.tsx', import.meta.url), 'utf8')
  assert.match(src, /MIDI_LEARNABLE_TRANSPORT_ACTIONS\.map/)
  assert.equal(/MIDI_TRANSPORT_ACTIONS\.map/.test(src), false)
  assert.equal(/Learn Record/.test(src), false, 'no Learn Record button label in the dialog source')
})

test('FIX-REVIEW cp5: orphan bindings render under a separate group with Unbind', () => {
  const src = readFileSync(new URL('../src/renderer/src/components/music/MidiLearnDialog.tsx', import.meta.url), 'utf8')
  assert.match(src, /midiControlExtraBindings/)
  assert.match(src, /Tracks not in this project/)
  assert.match(src, /midi-learn-unbind-extra/)
  assert.match(src, /Unbind/)
})
