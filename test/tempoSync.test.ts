import test from 'node:test'
import assert from 'node:assert/strict'
import { SimulatedPeerSession, clampTempo, isLocalSubnetAddress } from '../src/shared/music/tempoSync'

test('sync is off by default and shows no peers until enabled', () => {
  const s = new SimulatedPeerSession()
  const a = s.join('a'); const b = s.join('b')
  assert.equal(a.peerCount(), 0)
  a.setEnabled(true)
  assert.equal(a.peerCount(), 0)
  b.setEnabled(true)
  assert.equal(a.peerCount(), 1)
  assert.equal(b.peerCount(), 1)
})

test('tempo change converges on all peers with continuous, identical phase', () => {
  const s = new SimulatedPeerSession(4)
  const peers = ['a', 'b', 'c'].map((id) => { const p = s.join(id); p.setEnabled(true); return p })
  const before = peers[0].beatAt(10)
  peers[1].requestTempo(90, 10)
  assert.ok(Math.abs(peers[0].beatAt(10) - before) < 1e-9)
  for (const p of peers) assert.equal(p.tempo(), 90)
  for (const t of [10, 11.3, 25.7]) {
    const phases = peers.map((p) => p.phaseAt(t))
    assert.ok(phases.every((x) => Math.abs(x - phases[0]) < 1e-9))
  }
  assert.ok(Math.abs(peers[2].beatAt(12) - (before + 3)) < 1e-9)
})

test('latest change wins; a disabled peer cannot change the session', () => {
  const s = new SimulatedPeerSession()
  const a = s.join('a'); const b = s.join('b')
  a.setEnabled(true)
  b.requestTempo(200, 5)
  assert.equal(a.tempo(), 120)
  b.setEnabled(true)
  a.requestTempo(100, 6)
  b.requestTempo(140, 5.5)
  assert.equal(a.tempo(), 100)
})

test('tempo clamped and only local-subnet addresses accepted', () => {
  assert.equal(clampTempo(5), 20)
  assert.equal(clampTempo(5000), 999)
  assert.equal(clampTempo(NaN), 120)
  for (const ip of ['192.168.1.5', '10.0.0.2', '172.16.9.1', '127.0.0.1', '169.254.1.1']) assert.ok(isLocalSubnetAddress(ip), ip)
  for (const ip of ['8.8.8.8', '172.32.0.1', '300.1.1.1', 'example.com', '192.169.0.1']) assert.ok(!isLocalSubnetAddress(ip), ip)
})
