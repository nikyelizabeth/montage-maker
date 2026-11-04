import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parsePlayerBounds, restoreBounds, serializePlayerBounds, type SavedPlayerBounds } from '../src/shared/playerBounds'
import type { DisplayInfo } from '../src/shared/windowState'

const d1: DisplayInfo = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, size: { w: 1920, h: 1080 }, scale: 1, primary: true }
const d2: DisplayInfo = { id: 2, workArea: { x: 1920, y: 0, width: 2560, height: 1400 }, size: { w: 2560, h: 1440 }, scale: 1 }
const saved = (over: Partial<SavedPlayerBounds> = {}): SavedPlayerBounds => ({
  bounds: { x: 2100, y: 100, width: 800, height: 500 },
  maximized: false,
  fullscreen: false,
  displayId: 2,
  display: { w: 2560, h: 1440, scale: 1 },
  ...over
})
const inside = (b: { x: number; y: number; width: number; height: number }, wa: { x: number; y: number; width: number; height: number }): boolean =>
  b.x >= wa.x && b.y >= wa.y && b.x + b.width <= wa.x + wa.width && b.y + b.height <= wa.y + wa.height

test('nothing saved: the old default beside the editor', () => {
  const p = restoreBounds(null, [d1], d1.workArea)
  assert.deepEqual(p.bounds, { x: 120, y: 100, width: 900, height: 600 })
  assert.equal(p.maximize, false)
})

test('saved bounds on a live display are restored as they were', () => {
  const p = restoreBounds(saved(), [d1, d2], d1.workArea)
  assert.deepEqual(p.bounds, { x: 2100, y: 100, width: 800, height: 500 })
})

test('monitor removed: opens on the editor display, never off-screen', () => {
  const p = restoreBounds(saved(), [d1], d1.workArea)
  assert.ok(inside(p.bounds, d1.workArea))
  assert.equal(p.bounds.width, 800)
})

test('monitor kept but its id changed: found by size and scale', () => {
  const p = restoreBounds(saved(), [d1, { ...d2, id: 9 }], d1.workArea)
  assert.deepEqual(p.bounds, { x: 2100, y: 100, width: 800, height: 500 })
})

test('monitor moved: window is pulled onto the display', () => {
  const moved = { ...d2, workArea: { x: 0, y: 1040, width: 2560, height: 1400 } }
  const p = restoreBounds(saved(), [d1, moved], d1.workArea)
  assert.ok(inside(p.bounds, moved.workArea))
})

test('different scale: size follows the scale factor and still fits', () => {
  const hi = { ...d2, scale: 2 }
  const p = restoreBounds(saved({ display: { w: 2560, h: 1440, scale: 1 } }), [d1, { ...hi, size: { w: 2560, h: 1440 } }], d1.workArea)
  assert.ok(inside(p.bounds, hi.workArea))
  assert.equal(p.bounds.width, 420) // 800 px at scale 1 = 400 DIP at scale 2, raised to the player minimum
  const lo = restoreBounds(saved({ display: { w: 2560, h: 1440, scale: 2 } }), [d1, d2], d1.workArea)
  assert.equal(lo.bounds.width, 1600) // saved at scale 2, now scale 1: twice the DIP size
})

test('tiny and huge saved values are brought into range', () => {
  const tiny = restoreBounds(saved({ bounds: { x: 2100, y: 100, width: 10, height: 10 } }), [d1, d2], d1.workArea)
  assert.ok(tiny.bounds.width >= 420 && tiny.bounds.height >= 300)
  const huge = restoreBounds(saved({ bounds: { x: -5000, y: -5000, width: 15000, height: 15000 } }), [d1, d2], d1.workArea)
  assert.ok(inside(huge.bounds, d2.workArea))
})

test('maximised flag is kept', () => {
  assert.equal(restoreBounds(saved({ maximized: true }), [d1, d2], d1.workArea).maximize, true)
})

test('corrupted JSON and bad numbers give null', () => {
  assert.equal(parsePlayerBounds('{nope'), null)
  assert.equal(parsePlayerBounds(''), null)
  assert.equal(parsePlayerBounds('null'), null)
  assert.equal(parsePlayerBounds(JSON.stringify({ bounds: { x: 'a', y: 0, width: 5, height: 5 } })), null)
  assert.equal(parsePlayerBounds(JSON.stringify({ bounds: { x: 0, y: 0, width: 1e9, height: 5 } })), null)
})

test('round trip stores only numbers and flags', () => {
  const text = serializePlayerBounds(saved({ maximized: true }))
  assert.deepEqual(parsePlayerBounds(text), saved({ maximized: true }))
  assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['bounds', 'display', 'displayId', 'fullscreen', 'maximized', 'version'])
})

test('no displays at all does not throw', () => {
  const p = restoreBounds(saved(), [], { x: 0, y: 0, width: 1280, height: 720 })
  assert.ok(p.bounds.width > 0)
})
