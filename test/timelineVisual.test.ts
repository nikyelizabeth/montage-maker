import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lodFor, planRow, ThumbQueue, tileWidth, MAX_TILES_PER_FRAME, VISUAL_SIZES } from '../src/shared/timelineVisual'

test('level of detail follows the drawn width and the row height', () => {
  const tw = tileWidth(VISUAL_SIZES.medium)
  assert.equal(lodFor(5, 52), 'none')
  assert.equal(lodFor(tw, 52), 'single')
  assert.equal(lodFor(tw * 3, 52), 'strip')
  assert.equal(lodFor(1000, 24), 'none')
})

function rows(clipsPerRow: number, nRows: number, len = 2): { x0: number; x1: number }[][] {
  return Array.from({ length: nRows }, () => Array.from({ length: clipsPerRow }, (_, i) => ({ x0: i * len, x1: (i + 1) * len })))
}

test('only clips in view are planned, within the per-frame budget', () => {
  const r = rows(1000, 1)[0]
  const budget = { left: MAX_TILES_PER_FRAME }
  const ops = planRow(r, 100, 120, 40, 52, budget)
  assert.ok(ops.length > 0 && ops.length <= 12)
  assert.ok(ops.every((o) => r[o.index].x1 > 100 && r[o.index].x0 < 120))
  // A strip clip far wider than the view only gets tiles near the view.
  const wide = planRow([{ x0: 0, x1: 10000 }], 5000, 5010, 100, 52, { left: MAX_TILES_PER_FRAME })
  assert.ok(wide[0].xs.length < 40)
  assert.ok(wide[0].xs.every((x) => x > 5000 * 100 - 200 && x < 5010 * 100))
})

test('40,000 clip instances: planning every row at every zoom stays fast and bounded', () => {
  const all = rows(2500, 16) // 40,000 clips
  const t = performance.now()
  let worst = 0
  for (const pps of [0.5, 5, 40, 200, 1500]) {
    for (let s = 0; s < 50; s++) {
      const budget = { left: MAX_TILES_PER_FRAME }
      const v0 = (s / 50) * 5000
      for (const r of all) planRow(r, v0, v0 + 1600 / pps, pps, 52, budget)
      worst = Math.max(worst, MAX_TILES_PER_FRAME - budget.left)
    }
  }
  const ms = performance.now() - t
  assert.ok(worst <= MAX_TILES_PER_FRAME)
  assert.ok(ms < 1500, `250 frames took ${ms.toFixed(0)} ms`)
})

test('the thumbnail queue asks for a few at a time and forgets what is out of view', () => {
  const q = new ThumbQueue(2, 5)
  q.beginFrame()
  for (const k of 'abcdefg'.split('')) q.want(k)
  assert.deepEqual(q.take(), ['a', 'b'])
  assert.deepEqual(q.take(), [])
  q.done('a')
  q.beginFrame()
  q.want('b')
  q.want('z')
  assert.deepEqual(q.take(), ['z'])
  assert.equal(q.active, 2)
})

import { stripFrame, stripTimes, STRIP_FRAMES } from '../src/shared/timelineVisual'
test('stripTimes and stripFrame sample by time and loop short sources', () => {
  const t = stripTimes(12)
  assert.equal(t.length, STRIP_FRAMES)
  assert.ok(Math.abs(t[0] - 0.5) < 1e-9 && Math.abs(t[11] - 11.5) < 1e-9)
  // 100 px per second, a clip starting at 0: the tile at 0..100 plays about 0.5 s into the source.
  assert.equal(stripFrame(0, 100, 0, 100, 0, 12), 0)
  assert.equal(stripFrame(500, 100, 0, 100, 0, 12), 5)
  // The in point shifts the sampled time; a source shorter than the clip loops.
  assert.equal(stripFrame(0, 100, 0, 100, 6, 12), 6)
  assert.equal(stripFrame(1300, 100, 0, 100, 0, 12), 1)
  assert.equal(stripFrame(0, 100, 0, 100, 0, 0), 0)
})
