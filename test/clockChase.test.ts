import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MidiClockChase } from '../src/shared/music/clockChase'
import { TempoMap } from '../src/shared/music/timebase'

const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
// 120 bpm: 1 beat = 0.5 s
const view = (running: boolean, beat: number, enabled = true) => ({ enabled, running, beatAt: () => beat })

test('running clock starts a stopped transport at the mapped position', () => {
  const c = new MidiClockChase()
  const s = c.update(10, view(true, 4), { playing: false, positionSec: 0 }, tempo)
  assert.equal(s.command.kind, 'locate')
  if (s.command.kind === 'locate') { assert.equal(s.command.play, true); assert.ok(Math.abs(s.command.sec - 2) < 1e-6) }
})

test('small error leaves the transport alone; large error re-locates after settle', () => {
  const c = new MidiClockChase()
  c.update(10, view(true, 4), { playing: false, positionSec: 0 }, tempo)
  assert.equal(c.update(10.1, view(true, 4.2), { playing: true, positionSec: 2.01 }, tempo).command.kind, 'none')
  assert.equal(c.update(10.2, view(true, 40), { playing: true, positionSec: 2.1 }, tempo).command.kind, 'none') // settling
  assert.equal(c.update(10.5, view(true, 40), { playing: true, positionSec: 2.4 }, tempo).command.kind, 'locate')
})

test('Stop stops a driven transport once; a never-driven or stopped transport is untouched', () => {
  const c = new MidiClockChase()
  assert.equal(c.update(1, view(false, 0), { playing: true, positionSec: 5 }, tempo).command.kind, 'none')
  c.update(2, view(true, 1), { playing: true, positionSec: 0.5 }, tempo)
  assert.equal(c.update(3, view(false, 2), { playing: true, positionSec: 1 }, tempo).command.kind, 'stop')
  assert.equal(c.update(3.1, view(false, 2), { playing: true, positionSec: 1 }, tempo).command.kind, 'none')
})

test('disabled follower or missing tempo map does nothing', () => {
  const c = new MidiClockChase()
  assert.equal(c.update(1, view(true, 1, false), { playing: false, positionSec: 0 }, tempo).command.kind, 'none')
  assert.equal(c.update(1, view(true, 1), { playing: false, positionSec: 0 }, null).command.kind, 'none')
})
