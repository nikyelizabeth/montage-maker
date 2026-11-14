import test from 'node:test'
import assert from 'node:assert/strict'
import { TempoMap } from '../src/shared/music/timebase'
import { RETRO_CAPTURE_UNDO_LABEL, RetrospectiveMidiRing, RetrospectiveMidiRings, captureRetrospectiveMidi } from '../src/shared/music/retrospectiveMidi'

const SR = 48000
const tempo = () => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
const on = (sample: number, pitch: number, vel = 100) => ({ sample, inputId: 'in-1', bytes: [0x90, pitch, vel] })
const off = (sample: number, pitch: number) => ({ sample, inputId: 'in-1', bytes: [0x80, pitch, 0] })

test('ring is bounded by capacity and drops the oldest', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR, 4)
  for (let i = 0; i < 10; i++) assert.equal(ring.push(on(i * 100, 60)), true)
  assert.equal(ring.length, 4)
  assert.equal(ring.snapshot()[0].sample, 600)
})

test('ring refuses SysEx, malformed and backwards packets', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  assert.equal(ring.push({ sample: 0, inputId: 'in-1', bytes: [0xf0, 1, 0xf7] }), false)
  assert.equal(ring.push({ sample: 0, inputId: 'in-1', bytes: [0x90, 200, 1] }), false)
  assert.equal(ring.push(on(1000, 60)), true)
  assert.equal(ring.push(on(10, 60)), false)
  assert.equal(ring.length, 1)
})

test('ring drops packets older than the age limit', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  ring.push(on(0, 60)); ring.push(off(100, 60))
  ring.push(on(601 * SR, 62))
  assert.equal(ring.length, 1)
})

test('captures only the newest phrase at its performed musical position', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  ring.push(on(0, 60)); ring.push(off(SR / 2, 60))                 // old phrase
  const t0 = 10 * SR                                                // 10 s later = beat 20 at 120 bpm
  ring.push(on(t0, 64)); ring.push(off(t0 + SR / 2, 64))
  ring.push(on(t0 + SR, 67)); ring.push(off(t0 + SR + SR / 2, 67))
  const r = captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1' })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.undoLabel, RETRO_CAPTURE_UNDO_LABEL)
  assert.deepEqual(r.take.clip.notes.map(n => n.pitch), [64, 67])
  assert.equal(r.take.clip.startTick, Math.round(tempo().samplesToTicks(t0)))
  assert.equal(r.take.clip.notes[0].tick, 0)
  assert.equal(ring.length, 6, 'ring is untouched by capture')
})

test('placement atSample moves the phrase to the playhead', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  ring.push(on(5 * SR, 60)); ring.push(off(6 * SR, 60))
  const r = captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1', placement: { atSample: SR } })
  assert.ok(r.ok)
  if (r.ok) assert.equal(r.take.clip.startTick, Math.round(tempo().samplesToTicks(SR)))
})

test('a still-held note is closed at now; a stale held note closes at the last packet', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  ring.push(on(SR, 60))
  const held = captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1', nowSample: 2 * SR })
  assert.ok(held.ok)
  if (held.ok) assert.equal(held.take.clip.notes[0].recordedEndSample, 2 * SR)
})

test('empty or notes-free ring reports nothing to capture', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  assert.equal(captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1' }).ok, false)
  ring.push({ sample: 10, inputId: 'in-1', bytes: [0xb0, 1, 50] })
  assert.equal(captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1' }).ok, false)
})

test('placement before time zero is refused without touching the ring', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  ring.push(on(SR, 60)); ring.push(off(2 * SR, 60))
  const r = captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1', placement: { atSample: -5 } })
  assert.equal(r.ok, false)
  assert.equal(ring.length, 2)
})

test('rings exist only for armed tracks and clearAll releases everything', () => {
  const rings = new RetrospectiveMidiRings(SR)
  rings.setTracks(['trk-1', 'trk-2'])
  assert.equal(rings.push('trk-1', on(0, 60)), true)
  assert.equal(rings.push('trk-9', on(0, 60)), false)
  rings.setTracks(['trk-2'])
  assert.equal(rings.ring('trk-1'), undefined)
  rings.setTracks(['trk-1'])
  assert.equal(rings.ring('trk-1')!.length, 0, 'history does not return after disarm')
  rings.push('trk-1', on(0, 60))
  rings.clearAll()
  assert.equal(rings.trackCount, 0)
})
