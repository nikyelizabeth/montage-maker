import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMidiControlBinding, clearMidiControls, type MidiControlAction, type MidiControlMap } from '../src/shared/midiControlMap'
import { MidiControlPump } from '../src/main/midiControlIpc'

const pkt = (data: number[]) => ({ data, deviceTimeSeconds: 0, receivedDeviceTimeSeconds: 0, receivedHostNs: 0 })
function mapOf(): MidiControlMap {
  let m = clearMidiControls()
  for (const b of [
    { id: 'v', source: { kind: 'cc' as const, channel: 0, number: 7 }, target: { kind: 'trackVolume' as const, trackId: 't1' } },
    { id: 'p', source: { kind: 'note' as const, channel: 0, number: 60 }, target: { kind: 'transport' as const, action: 'play' as const } }
  ]) { const r = addMidiControlBinding(m, b); assert.equal(r.status, 'bound'); if (r.status === 'bound') m = r.map }
  return m
}

function rig(opts: { map?: MidiControlMap; recording?: boolean; batches?: number[][][] } = {}) {
  const calls: Record<string, unknown>[] = []
  const actions: MidiControlAction[] = []
  const state = { recording: opts.recording ?? false, map: opts.map ?? mapOf(), batches: [...(opts.batches ?? [])], leaseId: 0 }
  const pump = new MidiControlPump({
    request: async (m) => {
      calls.push(m)
      if (m.type === 'midiInputLease') {
        const next = state.batches.shift()
        if (!next) return { leaseId: 0, packets: [], interrupted: false, pending: false, capturing: true, accepted: 0, unsupported: 0, refused: 0, timing: 0 }
        return { leaseId: ++state.leaseId, packets: next.map(pkt), interrupted: false, pending: true, capturing: true, accepted: next.length, unsupported: 0, refused: 0, timing: 0 }
      }
      return { ok: true }
    },
    map: () => state.map, inputs: () => ['in1'], recordingActive: () => state.recording, dispatch: a => { actions.push(a) }
  })
  return { pump, calls, actions, state }
}
const types = (calls: Record<string, unknown>[]) => calls.map(c => c.type + (c.on === undefined ? '' : `:${c.on}`))

test('mapped packets dispatch, unmapped ones are ignored, the lease is acknowledged', async () => {
  const r = rig({ batches: [[[0xb0, 7, 127], [0xb0, 9, 5], [0x90, 60, 100]]] })
  await r.pump.tick()
  assert.deepEqual(r.actions, [{ kind: 'setTrack', trackId: 't1', parameter: 'volume', value: 1 }, { kind: 'transport', action: 'play' }])
  assert.deepEqual(types(r.calls), ['midiInputCapture:true', 'midiInputLease', 'midiInputAck'])
  assert.equal(r.calls[2]?.leaseId, 1)
})

test('capture starts once; later ticks only read', async () => {
  const r = rig()
  await r.pump.tick(); await r.pump.tick()
  assert.deepEqual(types(r.calls), ['midiInputCapture:true', 'midiInputLease', 'midiInputLease'])
})

test('an empty map never touches the audio service', async () => {
  const r = rig({ map: clearMidiControls() })
  await r.pump.tick()
  assert.deepEqual(r.calls, [])
})

test('an active recording take stops the pump from reading and releases its capture', async () => {
  const r = rig()
  await r.pump.tick()
  r.state.recording = true
  await r.pump.tick()
  assert.deepEqual(types(r.calls), ['midiInputCapture:true', 'midiInputLease', 'midiInputCapture:false'])
  r.calls.length = 0
  await r.pump.tick()
  assert.deepEqual(r.calls, [])
})

test('clearing the map releases the capture; a throwing dispatch still acknowledges', async () => {
  const calls: Record<string, unknown>[] = []
  const map = mapOf()
  let cleared = false
  const pump = new MidiControlPump({
    request: async (m) => { calls.push(m); return m.type === 'midiInputLease' ? { leaseId: 1, packets: [pkt([0xb0, 7, 64])], interrupted: false, pending: true, capturing: true, accepted: 1, unsupported: 0, refused: 0, timing: 0 } : { ok: true } },
    map: () => cleared ? clearMidiControls() : map, inputs: () => ['in1'], recordingActive: () => false, dispatch: () => { throw new Error('boom') }
  })
  await pump.tick()
  assert.equal(types(calls).at(-1), 'midiInputAck')
  cleared = true
  await pump.tick()
  assert.equal(types(calls).at(-1), 'midiInputCapture:false')
})

test('a refused capture start is retried and reads nothing; a throwing service never throws out of tick', async () => {
  const calls: Record<string, unknown>[] = []
  const pump = new MidiControlPump({ request: async (m) => { calls.push(m); throw new Error('down') }, map: mapOf, inputs: () => ['in1'], recordingActive: () => false, dispatch: () => {} })
  await pump.tick(); await pump.tick()
  assert.deepEqual(types(calls), ['midiInputCapture:true', 'midiInputCapture:true'])
})

test('learn mode runs with an empty map, reports the first usable packet and dispatches nothing', async () => {
  const learned: number[][] = []
  const calls: Record<string, unknown>[] = []
  let learning = true
  const pump = new MidiControlPump({
    request: async (m) => {
      calls.push(m)
      if (m.type === 'midiInputLease') return { leaseId: 1, packets: [pkt([0x80, 60, 0]), pkt([0xb0, 21, 64])], interrupted: false, pending: true, capturing: true, accepted: 2, unsupported: 0, refused: 0, timing: 0 }
      return { ok: true }
    },
    map: () => clearMidiControls(), inputs: () => ['in1'], recordingActive: () => false, dispatch: () => { throw new Error('must not dispatch') },
    learning: () => learning, learned: b => { learning = false; learned.push([...b]) }
  })
  await pump.tick()
  assert.deepEqual(learned, [[0xb0, 21, 64]])
  assert.equal(types(calls)[0], 'midiInputCapture:true')
  await pump.tick() // learn finished and the map is empty again: capture released
  assert.ok(types(calls).includes('midiInputCapture:false'))
})

test('FIX-REVIEW cp2: a CC drives transport only on a rising edge across 64', async () => {
  let m = clearMidiControls()
  const r0 = addMidiControlBinding(m, { id: 'l', source: { kind: 'cc', channel: 0, number: 20 }, target: { kind: 'transport', action: 'loop' } })
  if (r0.status === 'bound') m = r0.map
  const sweep = Array.from({ length: 64 }, (_, i) => [0xb0, 20, 64 + i])
  const r = rig({ map: m, batches: [sweep] })
  await r.pump.tick()
  assert.equal(r.actions.length, 1, 'a 64..127 sweep fires once')
  const r2 = rig({ map: m, batches: [[[0xb0, 20, 127], [0xb0, 20, 0], [0xb0, 20, 127]]] })
  await r2.pump.tick()
  assert.equal(r2.actions.length, 2, '127,0,127 fires twice')
})
