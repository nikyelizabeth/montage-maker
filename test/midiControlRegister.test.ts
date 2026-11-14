import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMidiControlBinding, clearMidiControls, type MidiControlMap } from '../src/shared/midiControlMap'
import { registerMidiControlIpc } from '../src/main/midiControlIpc'

function boundMap(): MidiControlMap {
  const r = addMidiControlBinding(clearMidiControls(), { id: 'v', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'trackVolume', trackId: 't1' } })
  assert.equal(r.status, 'bound')
  return r.status === 'bound' ? r.map : clearMidiControls()
}

function rig(opts: { unlocked?: boolean; stored?: unknown } = {}) {
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
  const requests: Record<string, unknown>[] = []
  const state = { unlocked: opts.unlocked ?? true, stored: opts.stored ?? null as unknown }
  const stop = registerMidiControlIpc((c, fn) => { handlers.set(c, fn) }, {
    enabled: () => true,
    unlocked: () => state.unlocked,
    storage: { read: async () => state.stored, write: async v => { state.stored = v } },
    request: async m => { requests.push(m); return { ok: false } },
    inputs: () => ['in1'],
    recordingActive: () => false,
    dispatch: () => undefined,
    learned: () => undefined,
    intervalMs: 5
  })
  const call = (c: string, ...a: unknown[]) => handlers.get(c)!(null, ...a) as Promise<any> // eslint-disable-line @typescript-eslint/no-explicit-any
  return { call, requests, state, stop }
}

test('set stores a normalised table and get returns it; a hostile table is refused', async () => {
  const r = rig()
  try {
    assert.deepEqual((await r.call('midiControl:get')).map.bindings, [])
    assert.equal((await r.call('midiControl:set', boundMap())).ok, true)
    assert.equal((await r.call('midiControl:get')).map.bindings.length, 1)
    assert.equal((r.state.stored as MidiControlMap).bindings.length, 1)
    const bad = await r.call('midiControl:set', { bindings: 'x' })
    assert.equal(bad.ok, false)
    assert.equal((await r.call('midiControl:get')).map.bindings.length, 1)
  } finally { r.stop() }
})

test('a corrupt stored table loads empty with a notice', async () => {
  const r = rig({ stored: { bindings: [{ nope: 1 }] } })
  try {
    const got = await r.call('midiControl:get')
    assert.deepEqual(got.map.bindings, [])
    assert.match(String(got.notice), /cleared/)
  } finally { r.stop() }
})

test('locked: nothing is exposed, nothing is saved, the audio service is not touched', async () => {
  const r = rig({ unlocked: false, stored: boundMap() })
  try {
    assert.deepEqual((await r.call('midiControl:get')).map.bindings, [])
    assert.equal((await r.call('midiControl:set', boundMap())).ok, false)
    await new Promise(res => setTimeout(res, 40))
    assert.equal(r.requests.length, 0)
  } finally { r.stop() }
})

test('unlocked with a mapping the timer starts capture on the selected input', async () => {
  const r = rig({ stored: boundMap() })
  try {
    await new Promise(res => setTimeout(res, 80))
    assert.ok(r.requests.some(m => m.type === 'midiInputCapture' && m.deviceId === 'in1' && m.on === true))
  } finally { r.stop() }
})
