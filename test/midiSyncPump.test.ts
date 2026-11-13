import test from 'node:test'
import assert from 'node:assert/strict'
import { MidiSyncPump, type MidiSyncFollowerConfig } from '../src/main/midiSyncPump'
import { parseMidiSyncPull } from '../src/shared/midiSyncPull'

const pull = (packets: Array<{ data: number[]; receivedHostNs: number }>, over: Record<string, unknown> = {}) => ({ packets, enabled: true, accepted: packets.length, dropped: 0, nowHostNs: 9e9, ...over })

test('parseMidiSyncPull accepts the native shape and rejects malformed replies', () => {
  assert.ok(parseMidiSyncPull(pull([{ data: [0xf8], receivedHostNs: 5 }])))
  for (const bad of [null, [], {}, pull([{ data: [], receivedHostNs: 1 }]), pull([{ data: [256], receivedHostNs: 1 }]), pull([{ data: [0xf8], receivedHostNs: -1 }]), pull([], { enabled: 'yes' }), pull([], { nowHostNs: 1.5 })]) {
    assert.equal(parseMidiSyncPull(bad), null)
  }
})

function harness(cfg: MidiSyncFollowerConfig, queue: Array<{ data: number[]; receivedHostNs: number }>[]) {
  const sent: Array<Record<string, unknown>> = []
  const state = { cfg }
  const pump = new MidiSyncPump({
    config: () => state.cfg,
    request: async m => { sent.push(m); return m['type'] === 'midiSyncSet' ? pull([], { enabled: m['on'] === true }) : pull(queue.shift() ?? []) }
  })
  return { pump, sent, state }
}

test('Off does nothing; follower enables the native queue and feeds clock followers in seconds', async () => {
  const q = [[{ data: [0xfa], receivedHostNs: 1e9 }, ...Array.from({ length: 30 }, (_, i) => ({ data: [0xf8], receivedHostNs: 1e9 + (i + 1) * 20833333 }))]]
  const h = harness({ mode: 'off', inputId: 'in1', mtc: false, clock: true }, q)
  await h.pump.tick()
  assert.deepEqual(h.sent, [])
  h.state.cfg = { mode: 'follower', inputId: 'in1', mtc: true, clock: true }
  await h.pump.tick()
  assert.deepEqual(h.sent.map(m => m['type']), ['midiSyncSet', 'midiSyncPull'])
  assert.ok(h.pump.clock.isRunning)
  assert.equal(h.pump.clock.positionTicks, 30)
  assert.ok(Math.abs(h.pump.clock.tempo() - 120) < 0.5)
  assert.equal(h.pump.status().active, true)
})

test('MTC quarter frames feed the MTC follower; switching to Off stops the native queue', async () => {
  const qf = Array.from({ length: 8 }, (_, i) => ({ data: [0xf1, (i << 4) | 0], receivedHostNs: 1e9 + i * 8333333 }))
  const h = harness({ mode: 'follower', inputId: 'in1', mtc: true, clock: false }, [qf])
  await h.pump.tick()
  assert.equal(h.pump.clock.peerCount(), 0)
  h.state.cfg = { mode: 'off', inputId: 'in1', mtc: true, clock: false }
  await h.pump.tick()
  const last = h.sent[h.sent.length - 1]!
  assert.deepEqual([last['type'], last['on']], ['midiSyncSet', false])
  assert.equal(h.pump.status().active, false)
  assert.equal(h.pump.mtc.enabled, false)
})

test('a refused enable or failing request never throws and leaves the pump inactive', async () => {
  const p = new MidiSyncPump({ config: () => ({ mode: 'follower', inputId: 'x', mtc: true, clock: true }), request: async () => { throw new Error('gone') } })
  await p.tick()
  assert.equal(p.status().active, false)
})
