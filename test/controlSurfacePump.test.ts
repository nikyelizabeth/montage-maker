import test from 'node:test'
import assert from 'node:assert/strict'
import { ControlSurfacePump } from '../src/main/controlSurfaceIpc'
import type { SurfaceAction, SurfaceTrack } from '../src/shared/controlSurface/mapping'
import type { SurfaceDeviceConfig } from '../src/shared/controlSurface/devices'

const tracks: SurfaceTrack[] = Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, gainDb: 0, pan: 0, mute: false, solo: false }))
const packet = (data: number[]) => ({ data, deviceTimeSeconds: 0, receivedDeviceTimeSeconds: 0, receivedHostNs: 0 })

function rig(config: SurfaceDeviceConfig, packetsByInput: Record<string, number[][]>, recording = false) {
  const requests: Record<string, unknown>[] = []
  const actions: SurfaceAction[] = []
  const sent: { out: string; messages: number[][] }[] = []
  const pending = { ...packetsByInput }
  const pump = new ControlSurfacePump({
    request: async m => {
      requests.push(m)
      if (m.type === 'midiInputCapture') return { ok: true }
      if (m.type === 'midiInputLease') {
        const p = (pending[m.deviceId as string] ?? []).splice(0)
        return { leaseId: p.length ? 1 : 0, packets: p.map(packet), interrupted: false, pending: p.length > 0, capturing: true, accepted: p.length, unsupported: 0, refused: 0, timing: 0 }
      }
      return { ok: true }
    },
    config: () => config, tracks: () => tracks, selectedId: () => null, recordingActive: () => recording,
    dispatch: a => actions.push(a), send: (out, messages) => sent.push({ out, messages })
  })
  return { pump, requests, actions, sent }
}

const dev = (id: string, i: number, extender: boolean, protocol: 'mcu' | 'hui' = 'mcu') => ({ id, name: id, protocol, inputId: `in${i}`, outputId: `out${i}`, extender })

test('MCU mute button on the main device mutes strip 0 track and sends feedback to its output', async () => {
  const r = rig({ devices: [dev('a', 1, false)] }, { in1: [[0x90, 0x10, 0x7f]] })
  await r.pump.tick()
  assert.deepEqual(r.actions, [{ kind: 'setTrack', trackId: 't0', mute: true }])
  assert.equal(r.sent.length, 1)
  assert.equal(r.sent[0].out, 'out1')
  assert.ok(r.requests.some(m => m.type === 'midiInputAck'))
})

test('an extender continues after the main device strips (offset 8)', async () => {
  const r = rig({ devices: [dev('a', 1, false), dev('b', 2, true)] }, { in2: [[0x90, 0x10, 0x7f]] })
  await r.pump.tick()
  assert.deepEqual(r.actions, [{ kind: 'setTrack', trackId: 't8', mute: true }])
})

test('HUI ping is answered and a HUI zone+port pair maps to a track action', async () => {
  const r = rig({ devices: [dev('h', 1, false, 'hui')] }, { in1: [[0x90, 0x00, 0x00], [0xb0, 0x0f, 0x02], [0xb0, 0x2f, 0x42]] })
  await r.pump.tick()
  assert.deepEqual(r.sent[0].messages, [[0x90, 0x00, 0x7f]])
  assert.deepEqual(r.actions, [{ kind: 'setTrack', trackId: 't2', mute: true }]) // zone 2 = strip 2, port 2 = mute, 0x40 = down
})

test('no devices or an active recording take: nothing is captured', async () => {
  const none = rig({ devices: [] }, {})
  await none.pump.tick()
  assert.equal(none.requests.length, 0)
  const rec = rig({ devices: [dev('a', 1, false)] }, { in1: [[0x90, 0x10, 0x7f]] }, true)
  await rec.pump.tick()
  assert.equal(rec.actions.length, 0)
  assert.ok(!rec.requests.some(m => m.type === 'midiInputCapture' && m.on === true))
})
