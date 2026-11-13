import assert from 'node:assert/strict'
import test from 'node:test'
import { mpeConfigFromEvents, mpeExpressionLanes } from '../src/shared/music/mpe'
import { buildMidiTake } from '../src/shared/music/midiRecording'
import { TempoMap } from '../src/shared/music/timebase'
import type { MidiControl } from '../src/shared/music/midi'

const tempo = () => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
const packet = (sample: number, bytes: number[]) => ({ sample, bytes, inputId: 'keyboard' })
const win = { clipId: 'take', trackId: 'keys', startSample: 0, endSample: 48000, endReason: 'stop' as const }
const cc = (id: string, tick: number, channel: number, number: number, value: number): MidiControl => ({ id, tick, channel, type: 'cc', number, value })
const rpn6 = (channel: number, members: number, tick = 0, p = 'a') => [cc(`${p}1`, tick, channel, 101, 0), cc(`${p}2`, tick, channel, 100, 6), cc(`${p}3`, tick, channel, 6, members)]

test('RPN 6 on a master channel sets the zone; other RPNs and non-master channels do not', () => {
  assert.deepEqual(mpeConfigFromEvents(rpn6(0, 7)), { lower: { members: 7 } })
  assert.deepEqual(mpeConfigFromEvents([...rpn6(0, 8), ...rpn6(15, 7, 5, 'b')]), { lower: { members: 8 }, upper: { members: 7 } })
  assert.deepEqual(mpeConfigFromEvents(rpn6(3, 7)), {})
  // pitch-bend-sensitivity RPN (0,0) with CC6 must not be read as a zone message
  assert.deepEqual(mpeConfigFromEvents([cc('a', 0, 0, 101, 0), cc('b', 0, 0, 100, 0), cc('c', 0, 0, 6, 12)]), {})
  assert.deepEqual(mpeConfigFromEvents([...rpn6(0, 7), cc('x1', 9, 0, 101, 0), cc('x2', 9, 0, 100, 0), cc('x3', 9, 0, 6, 2)], {}), { lower: { members: 7 } })
  assert.deepEqual(mpeConfigFromEvents(rpn6(0, 0), { lower: { members: 7 } }), {})
  assert.deepEqual(mpeConfigFromEvents([], { lower: { members: 3 } }), { lower: { members: 3 } })
})

test('a recorded MPE take yields per-note lanes from its own config message; no config leaves lanes empty', () => {
  const packets = [
    packet(0, [0xb0, 101, 0]), packet(0, [0xb0, 100, 6]), packet(0, [0xb0, 6, 7]),
    packet(1000, [0xe1, 0, 64]), packet(1000, [0xd1, 50]), packet(1500, [0x91, 60, 100]),
    packet(12000, [0xe1, 0, 96]), packet(24000, [0x81, 60, 0]),
    packet(25000, [0x92, 64, 90]), packet(36000, [0xb2, 74, 127]), packet(40000, [0x82, 64, 0]),
  ]
  const r = buildMidiTake(packets, win, tempo())
  assert.ok(r.ok, r.ok ? '' : r.error)
  if (!r.ok) return
  const cfg = mpeConfigFromEvents(r.clip.events)
  assert.deepEqual(cfg, { lower: { members: 7 } })
  const lanes = mpeExpressionLanes(r.clip, cfg)
  assert.equal(lanes.length, 2)
  assert.equal(lanes[0].pitchBend[0].tick, 0)
  assert.ok(Math.abs(lanes[0].pitchBend[0].value) < 1e-3)
  assert.ok(lanes[0].pitchBend.at(-1)!.value > 0.4)
  assert.ok(Math.abs(lanes[0].pressure[0].value - 50 / 127) < 1e-9)
  assert.equal(lanes[1].slide.at(-1)!.value, 1)
  assert.equal(lanes[0].slide.length, 0)
  // same take without the config message: nothing is reinterpreted
  const plain = buildMidiTake(packets.slice(3), win, tempo())
  assert.ok(plain.ok)
  if (plain.ok) {
    assert.deepEqual(mpeConfigFromEvents(plain.clip.events), {})
    assert.deepEqual(mpeExpressionLanes(plain.clip, mpeConfigFromEvents(plain.clip.events)), [])
  }
})
