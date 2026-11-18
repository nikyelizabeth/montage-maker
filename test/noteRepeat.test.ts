import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TICKS_PER_QUARTER } from '../src/shared/music/timebase'
import {
  DEFAULT_NOTE_REPEAT,
  liveInstrumentWireTrack,
  mapPadThroughLevels,
  noteRepeatEmitPath,
  noteRepeatProblem,
  noteRepeatSetPayload,
  noteRepeatStepMs,
  noteRepeatStepTicks,
  planNoteRepeatHits,
  sanitizeNoteRepeat,
  sixteenLevelsPads
} from '../src/shared/music/noteRepeat'

test('sanitize and validate note repeat settings', () => {
  assert.deepEqual(sanitizeNoteRepeat(null).rate, DEFAULT_NOTE_REPEAT.rate)
  assert.equal(sanitizeNoteRepeat({ enabled: true, rate: '1/8', swing: 50, gate: 80, velocityFollow: false, fixedVelocity: 90, levels: 'pitch' }).enabled, true)
  assert.equal(noteRepeatProblem({ enabled: true, rate: '1/16', swing: 0, gate: 50, velocityFollow: true, fixedVelocity: 100, levels: 'off' }), null)
  assert.match(noteRepeatProblem({ enabled: true, rate: '1/3', swing: 0, gate: 50, velocityFollow: true, fixedVelocity: 100, levels: 'off' }) ?? '', /rate/)
})

test('step ticks and ms match musical divisions', () => {
  assert.equal(noteRepeatStepTicks('1/4'), TICKS_PER_QUARTER)
  assert.equal(noteRepeatStepTicks('1/16'), TICKS_PER_QUARTER / 4)
  assert.equal(noteRepeatStepMs('1/4', 120), 500)
  assert.equal(noteRepeatStepMs('1/16', 120), 125)
})

test('planNoteRepeatHits applies gate, swing and velocity follow', () => {
  const hits = planNoteRepeatHits(
    { ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/16', gate: 50, swing: 50, velocityFollow: true },
    { pitch: 60, velocity: 80, bpm: 120, holdMs: 500 }
  )
  assert.ok(hits.length >= 3)
  assert.equal(hits[0]!.atMs, 0)
  assert.equal(hits[0]!.velocity, 80)
  assert.equal(hits[0]!.durMs, 62)
  // Odd hit delayed by 50% of 125 ms step
  assert.equal(hits[1]!.atMs, 125 + 62.5)
})

test('planNoteRepeatHits empty when disabled or zero hold', () => {
  assert.deepEqual(
    planNoteRepeatHits({ ...DEFAULT_NOTE_REPEAT, enabled: false }, { pitch: 60, velocity: 100, bpm: 120, holdMs: 1000 }),
    []
  )
  assert.deepEqual(
    planNoteRepeatHits({ ...DEFAULT_NOTE_REPEAT, enabled: true }, { pitch: 60, velocity: 100, bpm: 120, holdMs: 0 }),
    []
  )
})

test('sixteen levels: velocity / pitch / filter banks', () => {
  const vel = sixteenLevelsPads(36, 'velocity')
  assert.equal(vel.length, 16)
  assert.equal(vel[0]!.velocity, 8)
  assert.equal(vel[15]!.velocity, 127)
  assert.equal(vel[0]!.pitch, 36)

  const pitch = sixteenLevelsPads(36, 'pitch', 100)
  assert.equal(pitch[0]!.pitch, 36)
  assert.equal(pitch[15]!.pitch, 51)

  const filt = sixteenLevelsPads(40, 'filter')
  assert.equal(filt[0]!.filter, 0)
  assert.equal(filt[15]!.filter, 1)
})

test('mapPadThroughLevels respects mode', () => {
  const v = mapPadThroughLevels(15, 36, { ...DEFAULT_NOTE_REPEAT, levels: 'velocity' })
  assert.equal(v.velocity, 127)
  const p = mapPadThroughLevels(2, 36, { ...DEFAULT_NOTE_REPEAT, levels: 'pitch' })
  assert.equal(p.pitch, 38)
})

test('R14xbb: one emit path at a time (engine vs host-timer)', () => {
  const on = { ...DEFAULT_NOTE_REPEAT, enabled: true }
  const off = { ...DEFAULT_NOTE_REPEAT, enabled: false }
  assert.equal(noteRepeatEmitPath(off, false), 'passthrough')
  assert.equal(noteRepeatEmitPath(off, true), 'passthrough')
  assert.equal(noteRepeatEmitPath(on, false), 'host-timer')
  assert.equal(noteRepeatEmitPath(on, true), 'engine')
  // engine and host-timer never both active for the same settings snapshot
  assert.notEqual(noteRepeatEmitPath(on, true), noteRepeatEmitPath(on, false))
})

test('R14xbb: noteRepeatSetPayload forces off without Labs or track', () => {
  const s = { ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/8' as const, swing: 10 }
  assert.equal(noteRepeatSetPayload(s, { labsOn: false, track: 1, bpm: 120 }).enabled, false)
  assert.equal(noteRepeatSetPayload(s, { labsOn: true, track: 0, bpm: 120 }).enabled, false)
  assert.deepEqual(noteRepeatSetPayload(s, { labsOn: true, track: 2, bpm: 90 }), {
    enabled: true, track: 2, rate: '1/8', swing: 10, gate: 50, velocityFollow: true, fixedVelocity: 100, bpm: 90
  })
  assert.equal(liveInstrumentWireTrack([{ id: 'a', type: 'audio' }, { id: 'b', type: 'instrument' }], 'b'), 1)
  assert.equal(liveInstrumentWireTrack([{ id: 'a', type: 'midi' }, { id: 'b', type: 'drum' }], 'b'), 2)
  assert.equal(liveInstrumentWireTrack([{ id: 'a', type: 'midi' }], null), 0)
})
