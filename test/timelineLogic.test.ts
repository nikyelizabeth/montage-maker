import test from 'node:test'
import assert from 'node:assert/strict'
import { bubbleText, loopAround, nudgeTime, rulerSeek, snapTime } from '../src/renderer/src/ui/timelineLogic'

test('snapTime snaps within tolerance, prefers markers, Alt disables', () => {
  const o = { beats: [1, 2], markers: [2.02], edges: [] as number[] }
  assert.deepEqual(snapTime(2.01, 100, o), { time: 2.02, snapped: true, kind: 'marker' })
  assert.equal(snapTime(1.5, 100, o).snapped, false)
  assert.equal(snapTime(2.01, 100, { ...o, alt: true }).snapped, false)
})

test('rulerSeek clamps to [0, duration]', () => {
  assert.equal(rulerSeek(200, 100, 10), 2)
  assert.equal(rulerSeek(-5, 100, 10), 0)
  assert.equal(rulerSeek(5000, 100, 10), 10)
})

test('loopAround uses the section, else the bar', () => {
  assert.deepEqual(loopAround(5, [{ start: 4, end: 8 }], 2), { start: 4, end: 8 })
  assert.deepEqual(loopAround(5, [], 2), { start: 4, end: 6 })
})

test('nudgeTime: arrows, shift = bar, Home/End, clamp, other keys null', () => {
  assert.equal(nudgeTime('ArrowRight', false, 1, 0.5, 2, 10), 1.5)
  assert.equal(nudgeTime('ArrowRight', true, 1, 0.5, 2, 10), 3)
  assert.equal(nudgeTime('ArrowLeft', false, 0.2, 0.5, 2, 10), 0)
  assert.equal(nudgeTime('Home', false, 4, 0.5, 2, 10), 0)
  assert.equal(nudgeTime('End', false, 4, 0.5, 2, 10), 10)
  assert.equal(nudgeTime('a', false, 4, 0.5, 2, 10), null)
})

test('bubbleText formats bar | beat | tick · time', () => {
  assert.equal(bubbleText(0, 120), '001 | 1 | 000 · 00:00.000')
  assert.equal(bubbleText(2.25, 120), '002 | 1 | 240 · 00:02.250')
})
