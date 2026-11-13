import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMpeConfigurationMessage, mpeActive, mpeBendSemitones, mpeBendValue, mpeChannelRole, mpeExpressionLanes, mpeLaneY, mpeSevenBit } from '../src/shared/music/mpe'
import type { MidiControl, MidiNote } from '../src/shared/music/midi'

const note = (id: string, tick: number, duration: number, channel: number, pitch = 60): MidiNote => ({ id, tick, duration, channel, pitch, velocity: 90 })
const ev = (id: string, tick: number, channel: number, type: MidiControl['type'], value: number, number?: number): MidiControl => ({ id, tick, channel, type, value, ...(number === undefined ? {} : { number }) })

test('lane drawing maps bend centred and pressure/slide from the bottom, clamped', () => {
  assert.equal(mpeLaneY('pitchBend', 0, 64), 32)
  assert.equal(mpeLaneY('pitchBend', 1, 64), 0)
  assert.equal(mpeLaneY('pitchBend', -5, 64), 64)
  assert.equal(mpeLaneY('pressure', 0, 64), 64)
  assert.equal(mpeLaneY('slide', 2, 64), 0)
})

test('configuration messages set, switch off and shrink zones without overlap', () => {
  let cfg = applyMpeConfigurationMessage({}, 0, 15)
  assert.deepEqual(cfg, { lower: { members: 15 } })
  cfg = applyMpeConfigurationMessage(cfg, 15, 5)
  assert.deepEqual(cfg, { lower: { members: 10 }, upper: { members: 5 } })
  cfg = applyMpeConfigurationMessage(cfg, 0, 0)
  assert.deepEqual(cfg, { upper: { members: 5 } })
  const same = applyMpeConfigurationMessage(cfg, 7, 3)
  assert.equal(same, cfg)
  assert.equal(applyMpeConfigurationMessage(cfg, 0, 16), cfg)
  assert.equal(mpeActive({}), false)
})

test('channel roles for lower and upper zones', () => {
  const cfg = { lower: { members: 3 }, upper: { members: 2 } }
  assert.equal(mpeChannelRole(cfg, 0), 'lowerMaster')
  assert.equal(mpeChannelRole(cfg, 3), 'lowerMember')
  assert.equal(mpeChannelRole(cfg, 4), 'none')
  assert.equal(mpeChannelRole(cfg, 15), 'upperMaster')
  assert.equal(mpeChannelRole(cfg, 13), 'upperMember')
  assert.equal(mpeChannelRole(cfg, 12), 'none')
  assert.equal(mpeChannelRole({}, 1), 'none')
})

test('per-note expression: pre-note values collapse to tick 0, in-note points stay, later and other-channel events excluded', () => {
  const cfg = { lower: { members: 4 } }
  const notes = [note('b', 480, 480, 2, 64), note('a', 0, 960, 1)]
  const events = [
    ev('e1', 470, 2, 'pitchBend', 8192 + 4096), ev('e2', 600, 2, 'pitchBend', 16383), ev('e3', 960, 2, 'pitchBend', 0),
    ev('e4', 0, 1, 'channelPressure', 127), ev('e5', 100, 1, 'cc', 127, 74), ev('e6', 100, 1, 'cc', 1, 1),
    ev('e7', 10, 5, 'pitchBend', 0), ev('e8', 50, 0, 'pitchBend', 0),
  ]
  const lanes = mpeExpressionLanes({ notes, events }, cfg)
  assert.deepEqual(lanes.map((l) => l.noteId), ['a', 'b'])
  assert.deepEqual(lanes[0].pressure, [{ tick: 0, value: 1 }])
  assert.deepEqual(lanes[0].slide, [{ tick: 100, value: 1 }])
  assert.deepEqual(lanes[0].pitchBend, [])
  assert.deepEqual(lanes[1].pitchBend, [{ tick: 0, value: 0.5 }, { tick: 120, value: 8191 / 8192 }])
})

test('no zone configured: non-MPE data produces no lanes; master-channel notes are not member notes', () => {
  const clip = { notes: [note('a', 0, 100, 1)], events: [ev('e', 10, 1, 'pitchBend', 100)] }
  assert.deepEqual(mpeExpressionLanes(clip, undefined), [])
  assert.deepEqual(mpeExpressionLanes(clip, {}), [])
  assert.deepEqual(mpeExpressionLanes({ notes: [note('m', 0, 100, 0)], events: [] }, { lower: { members: 2 } }), [])
})

test('value encoders round trip and clamp', () => {
  assert.equal(mpeBendValue(0), 8192)
  assert.equal(mpeBendValue(-1), 0)
  assert.equal(mpeBendValue(5), 16383)
  assert.equal(mpeSevenBit(1), 127)
  assert.equal(mpeSevenBit(-3), 0)
  assert.equal(mpeBendSemitones(0.5), 24)
  assert.equal(mpeBendSemitones(1, 2), 2)
})
