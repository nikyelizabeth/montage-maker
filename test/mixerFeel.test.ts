import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dbToFader, faderToDb, FADER_MAX_DB, FADER_MIN_DB } from '../src/shared/musicUi'
import { dragBegin, dragMove, groupGains, grabThresholdPx, nudgeFrac, type PointerSample } from '../src/shared/mixerFeel'

const MIN = -96
const MAX = 24
const sample = (over: Partial<PointerSample> & { x: number; y: number }): PointerSample => ({
  id: 1, kind: 'mouse', frac: 0.5, fine: false, vertical: true, lenPx: 200, ...over
})

test('fader taper: unity at 0.75, +6 dB at the top, -inf at the bottom, and the fader minimum', () => {
  assert.equal(faderToDb(dbToFader(0)), 0)
  assert.equal(faderToDb(1), FADER_MAX_DB)
  assert.equal(faderToDb(0), -Infinity)
  assert.equal(dbToFader(-Infinity), 0)
  assert.equal(dbToFader(FADER_MIN_DB - 10), 0)
})

test('grab threshold: mouse engages at once, pen after 3 px, touch after 8 px', () => {
  assert.equal(grabThresholdPx('mouse'), 0)
  assert.equal(grabThresholdPx('pen'), 3)
  assert.equal(grabThresholdPx('touch'), 8)
})

test('touch: a small move (a scroll start or a tap) changes nothing; past the threshold it engages', () => {
  const start = sample({ id: 7, kind: 'touch', x: 100, y: 100, frac: 0.4 })
  let s = dragBegin(start, 0.4)
  let r = dragMove(s, sample({ id: 7, kind: 'touch', x: 100, y: 96, frac: 0.42 }))
  assert.equal(r.frac, null)
  r = dragMove(r.state, sample({ id: 7, kind: 'touch', x: 100, y: 88, frac: 0.6 }))
  assert.equal(r.frac, 0.6)
  s = r.state
  assert.equal(dragMove(s, sample({ id: 7, kind: 'touch', x: 100, y: 80, frac: 0.8 })).frac, 0.8)
})

test('pen: engages after 3 px and then follows the pointer', () => {
  const s = dragBegin(sample({ id: 2, kind: 'pen', x: 10, y: 10, frac: 0.5, vertical: false }), 0.5)
  assert.equal(dragMove(s, sample({ id: 2, kind: 'pen', x: 11, y: 10, frac: 0.52, vertical: false })).frac, null)
  assert.equal(dragMove(s, sample({ id: 2, kind: 'pen', x: 14, y: 10, frac: 0.7, vertical: false })).frac, 0.7)
})

test('two pointers: each drag only follows its own pointer id', () => {
  const a = dragBegin(sample({ id: 1, kind: 'touch', x: 0, y: 0, frac: 0.2 }), 0.2)
  const b = dragBegin(sample({ id: 2, kind: 'touch', x: 50, y: 0, frac: 0.6 }), 0.6)
  const moveA = dragMove(a, sample({ id: 1, kind: 'touch', x: 0, y: -40, frac: 0.3 }))
  assert.equal(moveA.frac, 0.3)
  assert.equal(dragMove(b, sample({ id: 1, kind: 'touch', x: 0, y: -40, frac: 0.3 })).frac, null)
  assert.equal(dragMove(moveA.state, sample({ id: 2, kind: 'touch', x: 50, y: -90, frac: 0.9 })).frac, null)
  assert.equal(dragMove(b, sample({ id: 2, kind: 'touch', x: 50, y: -90, frac: 0.9 })).frac, 0.9)
})

test('fine drag (Ctrl/Cmd) moves a tenth of the pointer travel from the anchor, and switching re-anchors without a jump', () => {
  const s = dragBegin(sample({ id: 3, x: 0, y: 100, frac: 0.5, fine: true }), 0.5)
  // 100 px up on a 200 px fader: absolute would jump to 1.0; fine moves 10% of the travel
  const fine = dragMove(s, sample({ id: 3, x: 0, y: 0, frac: 1, fine: true }))
  assert.ok(Math.abs((fine.frac ?? 0) - 0.55) < 1e-9, String(fine.frac))
  // releasing Ctrl re-anchors at 0.55: the next move is absolute and does not jump by the earlier travel
  const abs = dragMove(fine.state, sample({ id: 3, x: 0, y: 50, frac: 0.75 }))
  assert.equal(abs.frac, 0.75)
})

test('nudges: one step is 0.01 of the fader, fine 0.001, clamped to 0..1', () => {
  assert.ok(Math.abs(nudgeFrac(0.5, 1, false) - 0.51) < 1e-12)
  assert.ok(Math.abs(nudgeFrac(0.5, -1, true) - 0.499) < 1e-12)
  assert.equal(nudgeFrac(0.999, 5, false), 1)
  assert.equal(nudgeFrac(0.001, -5, false), 0)
})

test('multi-strip move keeps the offsets between the selected strips', () => {
  const starts = { a: -6, b: -10, c: 0 }
  const out = groupGains(starts, 'a', -20, false, MIN, MAX)
  assert.deepEqual(out, { a: -20, b: -24, c: -14 })
  assert.equal(out.b - out.a, starts.b - starts.a)
  assert.equal(out.c - out.a, starts.c - starts.a)
})

test('multi-strip move clamps each strip at the limits and keeps the others moving', () => {
  const starts = { a: 10, b: 0, c: -90 }
  const up = groupGains(starts, 'a', 20, false, MIN, MAX)
  assert.deepEqual(up, { a: 20, b: 10, c: -80 })
  const down = groupGains(starts, 'a', -Infinity, false, MIN, MAX)
  assert.equal(down.a, MIN)
  assert.equal(down.b, MIN)
  assert.equal(down.c, MIN)
  const top = groupGains({ a: 20, b: 23 }, 'a', 24, false, MIN, MAX)
  assert.deepEqual(top, { a: 24, b: 24 })
})

test('Alt move sets every selected strip to the same value', () => {
  assert.deepEqual(groupGains({ a: -6, b: -10, c: 0 }, 'a', -3, true, MIN, MAX), { a: -3, b: -3, c: -3 })
})
