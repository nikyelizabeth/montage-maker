import test from 'node:test'
import assert from 'node:assert/strict'
import { placePopover } from '../src/shared/popover'
import { clipJumpTime } from '../src/shared/timelineLayout'

const vp = { width: 1000, height: 600 }
const pop = { width: 200, height: 120 }
const inside = (p: ReturnType<typeof placePopover>, size = pop): void => {
  assert.ok(p.left >= 0 && p.left + size.width <= vp.width, 'inside horizontally')
  assert.ok(p.top >= 0 && p.top + Math.min(size.height, p.maxHeight) <= vp.height, 'inside vertically')
}

test('placePopover: below by default', () => {
  const p = placePopover({ left: 100, top: 40, width: 80, height: 24 }, pop, vp)
  assert.equal(p.side, 'below')
  assert.equal(p.top, 64)
  assert.equal(p.left, 100)
  inside(p)
})

test('placePopover: flips up only when it does not fit below', () => {
  const p = placePopover({ left: 100, top: 560, width: 80, height: 24 }, pop, vp)
  assert.equal(p.side, 'above')
  assert.equal(p.top, 560 - 120)
  inside(p)
  const fits = placePopover({ left: 100, top: 400, width: 80, height: 24 }, pop, vp)
  assert.equal(fits.side, 'below')
})

test('placePopover: clamps to the right and left edges', () => {
  assert.equal(placePopover({ left: 950, top: 10, width: 40, height: 20 }, pop, vp).left, 1000 - 200 - 4)
  assert.equal(placePopover({ left: -30, top: 10, width: 40, height: 20 }, pop, vp).left, 4)
})

test('placePopover: tall popover takes the larger side and scrolls', () => {
  const tall = { width: 220, height: 900 }
  const p = placePopover({ left: 10, top: 100, width: 60, height: 24 }, tall, vp)
  assert.equal(p.side, 'below')
  assert.ok(p.maxHeight < 900 && p.maxHeight >= 400)
  assert.ok(p.top + p.maxHeight <= vp.height)
  const low = placePopover({ left: 10, top: 500, width: 60, height: 24 }, tall, vp)
  assert.equal(low.side, 'above')
  assert.ok(low.top >= 0)
})

test('placePopover: tiny window never gives negative or NaN', () => {
  const p = placePopover({ left: 5, top: 5, width: 10, height: 10 }, pop, { width: 100, height: 60 })
  for (const v of [p.left, p.top, p.maxHeight]) assert.ok(Number.isFinite(v) && v >= 0)
})

test('placePopover: context-menu point anchor', () => {
  const p = placePopover({ left: 990, top: 590, width: 0, height: 0 }, pop, vp)
  inside(p)
})

test('clipJumpTime: clip start on the frame grid, clamped to the playable range', () => {
  assert.equal(clipJumpTime(2, 10, 30), 2)
  assert.equal(clipJumpTime(2.01, 10, 30), Math.round(2.01 * 30) / 30)
  assert.equal(clipJumpTime(-1, 10, 30), 0)
  assert.equal(clipJumpTime(99, 10, 30), 10 - 1 / 30)
  assert.equal(clipJumpTime(1, 0, 30), 0)
  assert.equal(clipJumpTime(NaN, 10, 30), 0)
})
