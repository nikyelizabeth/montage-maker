import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MidiClockLeader, MidiClockFollower } from '../src/shared/music/midiSync'

// Deterministic jitter (+-1.5 ms) standing in for USB/driver timing noise.
let seed = 12345
const jitter = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return ((seed / 0x100000000) - 0.5) * 0.003 }

function loop(hours: number, bpm: number): { leader: MidiClockLeader; follower: MidiClockFollower; end: number } {
  const leader = new MidiClockLeader(); leader.setTempo(bpm)
  const follower = new MidiClockFollower(); follower.setEnabled(true)
  const end = hours * 3600
  for (const m of leader.start(0)) follower.onMessage(m.bytes, m.t)
  for (let t = 1; t <= end; t += 1) for (const m of leader.advance(t)) follower.onMessage(m.bytes, m.t + jitter())
  return { leader, follower, end }
}

test('loopback: a follower tracks the leader for a simulated hour with no tick loss or drift', () => {
  const { leader, follower, end } = loop(1, 120)
  // Every clock tick arrived: position equals the leader's, to the tick.
  assert.equal(follower.positionTicks, leader.positionTicks)
  assert.ok(Math.abs(follower.tempo() - 120) < 1, `tempo ${follower.tempo()}`)
  // Beat position at the end of the hour matches wall time (120 bpm = 2 beats/s) within a tick.
  assert.ok(Math.abs(follower.beatAt(end) - end * 2) < 1 / 24 + 0.01, `beat ${follower.beatAt(end)}`)
})

test('loopback: a tempo step mid-run is followed and position stays exact', () => {
  const leader = new MidiClockLeader(); leader.setTempo(100)
  const follower = new MidiClockFollower(); follower.setEnabled(true)
  for (const m of leader.start(0)) follower.onMessage(m.bytes, m.t)
  for (let t = 1; t <= 600; t++) {
    if (t === 300) leader.setTempo(140)
    for (const m of leader.advance(t)) follower.onMessage(m.bytes, m.t + jitter())
  }
  assert.equal(follower.positionTicks, leader.positionTicks)
  assert.ok(Math.abs(follower.tempo() - 140) < 1)
})

test('loopback: Stop then Continue with SPP resumes at the same position', () => {
  const leader = new MidiClockLeader(); leader.setTempo(120)
  const follower = new MidiClockFollower(); follower.setEnabled(true)
  for (const m of leader.start(0)) follower.onMessage(m.bytes, m.t)
  for (const m of leader.advance(10)) follower.onMessage(m.bytes, m.t)
  for (const m of leader.stop(10)) follower.onMessage(m.bytes, m.t)
  assert.equal(follower.isRunning, false)
  for (const m of leader.resume(12)) follower.onMessage(m.bytes, m.t)
  assert.equal(follower.isRunning, true)
  // SPP has 6-tick resolution; the follower lands within one SPP step of the leader.
  assert.ok(Math.abs(follower.positionTicks - leader.positionTicks) < 6)
})
