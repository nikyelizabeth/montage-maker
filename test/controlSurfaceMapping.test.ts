import test from 'node:test'
import assert from 'node:assert/strict'
import { SurfaceMapper, dbToPosition, positionToDb } from '../src/shared/controlSurface/mapping'
import type { SurfaceTrack } from '../src/shared/controlSurface/mapping'
import { decodeMcu } from '../src/shared/controlSurface/protocol'

const mk = (n: number): SurfaceTrack[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, gainDb: 0, pan: 0, mute: false, solo: false }))
const setup = (n = 12, selected: string | null = null) => {
  const tracks = mk(n)
  const m = new SurfaceMapper({ tracks: () => tracks, selectedId: () => selected })
  return { tracks, m }
}

test('fader curve round-trips and unity sits at 0.75', () => {
  assert.equal(positionToDb(0.75), 0)
  for (const db of [-40, -10, 0, 3]) assert.ok(Math.abs(positionToDb(dbToPosition(db)) - db) < 1e-9)
  assert.ok(Number.isFinite(positionToDb(NaN)) && Number.isFinite(dbToPosition(NaN)))
})

test('virtual device: fader, mute, solo, select, arm and V-pot drive the model', () => {
  const { m } = setup()
  const fader = m.handle(decodeMcu([0xe2, 0x00, 0x60])!) // strip 2, ~0.75
  assert.equal(fader.length, 1)
  assert.deepEqual(fader[0].kind, 'setTrack')
  assert.equal((fader[0] as { trackId: string }).trackId, 't2')
  assert.ok(Math.abs((fader[0] as { gainDb: number }).gainDb) < 0.2)
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x10 + 1, 127])!), [{ kind: 'setTrack', trackId: 't1', mute: true }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x08 + 3, 127])!), [{ kind: 'setTrack', trackId: 't3', solo: true }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x18, 127])!), [{ kind: 'select', trackId: 't0' }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x00, 127])!), [{ kind: 'arm', trackId: 't0', armed: true }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x10, 0])!), []) // release does nothing
  assert.deepEqual(m.handle(decodeMcu([0xb0, 0x10, 0x04])!), [{ kind: 'setTrack', trackId: 't0', pan: 4 / 32 }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x20, 127])!), [{ kind: 'setTrack', trackId: 't0', pan: 0 }])
})

test('transport and cycle map to the shared transport actions (press only)', () => {
  const { m } = setup()
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x5e, 127])!), [{ kind: 'transport', action: 'play' }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x5d, 127])!), [{ kind: 'transport', action: 'stop' }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x56, 127])!), [{ kind: 'transport', action: 'loop' }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x5e, 0])!), [])
})

test('bank and channel shift follow track order and clamp; strips follow the new bank', () => {
  const { m } = setup(12)
  m.handle(decodeMcu([0x90, 0x2f, 127])!) // bank right
  assert.equal(m.bankOffset, 8)
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x10, 127])!), [{ kind: 'setTrack', trackId: 't8', mute: true }])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x10 + 5, 127])!), []) // strip 5 = track 13: none
  m.handle(decodeMcu([0x90, 0x2f, 127])!)
  m.handle(decodeMcu([0x90, 0x2f, 127])!)
  assert.equal(m.bankOffset, 11) // clamped at the last track
  m.handle(decodeMcu([0x90, 0x30, 127])!) // channel left
  assert.equal(m.bankOffset, 10)
  for (let i = 0; i < 5; i++) m.handle(decodeMcu([0x90, 0x2e, 127])!)
  assert.equal(m.bankOffset, 0)
})

test('feedback mirrors the model: motor fader, LEDs, selection; touched strip fader is left alone; extra strips zeroed', () => {
  const tracks = mk(2)
  tracks[0].mute = true
  tracks[1].gainDb = 0
  const m = new SurfaceMapper({ tracks: () => tracks, selectedId: () => 't1' })
  const fb = m.feedback('mcu')
  const has = (msg: number[]) => fb.some(x => x.length === msg.length && x.every((b, i) => b === msg[i]))
  assert.ok(has([0x90, 0x10, 127])) // strip 0 mute on
  assert.ok(has([0x90, 0x11, 0])) // strip 1 mute off
  assert.ok(has([0x90, 0x19, 127])) // strip 1 selected
  assert.ok(has([0x90, 0x18, 0]))
  assert.ok(has([0xe1, 0x7f, 0x5f])) // unity: round(0.75 * 16383) = 12287 = 0x2fff
})

test('touch suppresses fader feedback for that strip, release restores it; HUI feedback is emitted', () => {
  const { m } = setup(3)
  m.handle(decodeMcu([0x90, 0x68 + 1, 127])!) // touch strip 1
  const faders = (fb: number[][]) => fb.filter(x => (x[0] & 0xf0) === 0xe0).map(x => x[0] & 0x0f)
  assert.ok(!faders(m.feedback('mcu')).includes(1))
  assert.ok(faders(m.feedback('mcu')).includes(0))
  m.handle(decodeMcu([0x90, 0x68 + 1, 0])!)
  assert.ok(faders(m.feedback('mcu')).includes(1))
  assert.ok(m.feedback('hui').length > 0)
})

test('empty project: every event is a no-op and feedback does not throw', () => {
  const { m } = setup(0)
  assert.deepEqual(m.handle(decodeMcu([0xe0, 0, 64])!), [])
  assert.deepEqual(m.handle(decodeMcu([0x90, 0x2f, 127])!), [])
  assert.ok(m.feedback('mcu').length > 0)
})
