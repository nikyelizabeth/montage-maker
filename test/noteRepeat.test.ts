import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TICKS_PER_QUARTER } from '../src/shared/music/timebase'
import type { MusicSection } from '../src/shared/music/model'
import { buildInstrumentScore } from '../src/shared/music/instrumentScore'
import { validateRequest } from '../src/shared/audioProtocol'
import { LiveInstruments, liveInstrumentWire } from '../src/main/instrumentLive'
import {
  DEFAULT_NOTE_REPEAT,
  mapPadThroughLevels,
  noteRepeatEmitPath,
  noteRepeatProblem,
  noteRepeatSetPayload,
  noteRepeatWireFields,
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
  assert.equal(noteRepeatSetPayload(s, { labsOn: false, trackId: 'b', bpm: 120 }).enabled, false)
  assert.equal(noteRepeatSetPayload(s, { labsOn: true, trackId: '', bpm: 120 }).enabled, false)
  assert.equal(noteRepeatSetPayload(s, { labsOn: true, trackId: null, bpm: 120 }).enabled, false)
  assert.deepEqual(noteRepeatSetPayload(s, { labsOn: true, trackId: 'b', bpm: 90 }), {
    enabled: true, trackId: 'b', rate: '1/8', swing: 10, gate: 50, velocityFollow: true, fixedVelocity: 100, bpm: 90
  })
})

/** First instrument track has no clips (the host skips it); the selected drum track is the host's track 1. */
function clipLessFirst(): MusicSection {
  const tr = (id: string, type: 'instrument' | 'drum' | 'audio') => ({ id, type, name: id, gainDb: 0, pan: 0, mute: false, solo: false })
  return {
    version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    tracks: [tr('a', 'audio'), tr('i1', 'instrument'), tr('d1', 'drum')], master: { gainDb: 0 }, markers: [],
    midi: { formatVersion: 1, clips: [{ id: 'c1', trackId: 'd1', startTick: 0, lengthTicks: 960, notes: [{ id: 'n', tick: 0, duration: 240, channel: 9, pitch: 36, velocity: 100 }], events: [] }] }
  }
}

test('M1: main maps the track id through the host own numbering (clip-less first instrument track)', () => {
  const built = buildInstrumentScore(clipLessFirst(), 0, 48000)
  assert.equal(built.ok, true)
  if (!built.ok) return
  const wire = new Map(built.value.tracks.map((t) => [t.id, t.track]))
  const lookup = (id: string): number => wire.get(id) ?? 0
  const s = { ...DEFAULT_NOTE_REPEAT, enabled: true }
  const body = noteRepeatSetPayload(s, { labsOn: true, trackId: 'd1', bpm: 120 })
  const on = noteRepeatWireFields({ ...body }, lookup)
  assert.ok(on.ok)
  if (!on.ok) return
  assert.equal(on.fields['track'], 1) // all-tracks numbering would have said 2
  assert.equal(on.fields['enabled'], true)
  assert.equal('trackId' in on.fields, false)
  const req = validateRequest({ ...on.fields, type: 'noteRepeatSet', id: 1 })
  assert.equal(req.ok, true)
  // A track the host does not play (no clips yet) turns repeat off so the renderer keeps its own timer.
  const off = noteRepeatWireFields({ ...noteRepeatSetPayload(s, { labsOn: true, trackId: 'i1', bpm: 120 }) }, lookup)
  assert.ok(off.ok && off.fields['enabled'] === false && off.fields['track'] === 0)
  // L1: a body cannot choose the request type or id; bad bodies are refused.
  const sneaky = noteRepeatWireFields({ ...body, type: 'setGraph', id: 99 }, lookup)
  assert.ok(sneaky.ok && !('type' in sneaky.fields) && !('id' in sneaky.fields))
  assert.equal(noteRepeatWireFields({ ...body, trackId: 5 }, lookup).ok, false)
})

test('M1: the live host publishes its wire map while running and clears it on stop', async () => {
  const service = {
    request: async (r: Record<string, unknown>) => (r['type'] === 'midiStatus' ? { ok: true, result: { clock: 0 } } : { ok: true })
  }
  const live = new LiveInstruments(service)
  assert.equal(liveInstrumentWire('d1'), 0)
  const started = await live.start(clipLessFirst(), 0, false)
  assert.equal(started.ok, true)
  assert.equal(liveInstrumentWire('d1'), 1)
  assert.equal(liveInstrumentWire('i1'), 0)
  await live.stop()
  assert.equal(liveInstrumentWire('d1'), 0)
})

test('L3: the __mmNoteRepeat harness global installs only when main reports test hooks on', async () => {
  const { installNoteRepeatTestGlobal } = await import('../src/renderer/src/store/noteRepeat')
  for (const off of [false, undefined]) {
    const target: Record<string, unknown> = {}
    assert.equal(installNoteRepeatTestGlobal(off, target), false)
    assert.equal('__mmNoteRepeat' in target, false)
  }
  const on: Record<string, unknown> = {}
  assert.equal(installNoteRepeatTestGlobal(true, on), true)
  const g = on['__mmNoteRepeat'] as { get: () => unknown; set: unknown }
  assert.equal(typeof g.set, 'function')
  assert.ok(g.get())
})
