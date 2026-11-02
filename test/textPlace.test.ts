import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boxAtPoint, boxFromDrag, CLICK_BOX, MIN_BOX, newTextTiming, sizeForTarget, type Frac } from '../src/shared/montage/textPlace'

const FRAME = { x: 0, y: 0, w: 1, h: 1 }
// Panel 2 of a 2×2 grid (top right).
const P2 = { x: 0.5, y: 0, w: 0.5, h: 0.5 }

const close = (a: Frac, b: Frac): void => {
  for (const k of ['x', 'y', 'w', 'h'] as const) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k}: ${a[k]} vs ${b[k]}`)
}

test('a click centres the default box on the point', () => {
  close(boxAtPoint(0.5, 0.5, FRAME, CLICK_BOX.frame), { x: 0.25, y: 0.4, w: 0.5, h: 0.2 })
  // Inside a panel: the point in panel terms (0.75, 0.25 of the frame is the panel's centre).
  close(boxAtPoint(0.75, 0.25, P2, CLICK_BOX.panel), { x: 0.1, y: 0.35, w: 0.8, h: 0.3 })
})

test('a click near an edge moves the box inside its target without shrinking it', () => {
  close(boxAtPoint(0.01, 0.99, FRAME, CLICK_BOX.frame), { x: 0, y: 0.8, w: 0.5, h: 0.2 })
  close(boxAtPoint(0.99, 0.01, P2, CLICK_BOX.panel), { x: 0.2, y: 0, w: 0.8, h: 0.3 })
  // A point outside the target (on a gutter) still gives a box inside it.
  const b = boxAtPoint(0.49, 0.6, P2, CLICK_BOX.panel)
  assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9)
  // Oversized: at most the whole target.
  close(boxAtPoint(0.5, 0.5, FRAME, { w: 3, h: 2 }), { x: 0, y: 0, w: 1, h: 1 })
})

test('a drag gives its rectangle in target terms, in either direction, cut to the target', () => {
  close(boxFromDrag(0.1, 0.2, 0.6, 0.5, FRAME), { x: 0.1, y: 0.2, w: 0.5, h: 0.3 })
  close(boxFromDrag(0.6, 0.5, 0.1, 0.2, FRAME), { x: 0.1, y: 0.2, w: 0.5, h: 0.3 })
  close(boxFromDrag(0.6, 0.1, 0.9, 0.4, P2), { x: 0.2, y: 0.2, w: 0.6, h: 0.6 })
  // Past the panel's edges: cut there.
  close(boxFromDrag(0.4, -0.1, 1.2, 0.3, P2), { x: 0, y: 0, w: 1, h: 0.6 })
})

test('a thin drag grows to the minimum size, staying inside', () => {
  const b = boxFromDrag(0.3, 0.3, 0.3005, 0.6, FRAME)
  assert.ok(Math.abs(b.w - MIN_BOX) < 1e-9)
  assert.ok(Math.abs(b.x + b.w / 2 - 0.30025) < 1e-9, 'centred on the drag')
  const e = boxFromDrag(1, 1, 1, 1, FRAME)
  close(e, { x: 1 - MIN_BOX, y: 1 - MIN_BOX, w: MIN_BOX, h: MIN_BOX })
})

test('a new text starts at the playhead for 4 s, earlier near the end so it covers the playhead', () => {
  assert.deepEqual(newTextTiming(30, 30, 0, 44), { start: 1, span: 4 })
  // 43 s into a 44 s montage: 40–44 s.
  assert.deepEqual(newTextTiming(43 * 30, 30, 0, 44), { start: 40, span: 4 })
  // Inside a scene from 10 s, 3 s long: the whole scene.
  assert.deepEqual(newTextTiming(11 * 30, 30, 10, 3), { start: 0, span: 3 })
  // Scene from 10 s, 8 s long, playhead at 12.5 s: 2.5 s into the scene.
  assert.deepEqual(newTextTiming(375, 30, 10, 8), { start: 2.5, span: 4 })
  // Whole frames only.
  const t = newTextTiming(37, 30, 0, 44)
  assert.equal(Math.round(t.start * 30 * 1e6) / 1e6, 37)
})

test('title size shrinks inside small panels', () => {
  assert.equal(sizeForTarget(110, FRAME), 110)
  assert.equal(sizeForTarget(110, P2), 110)
  assert.equal(sizeForTarget(110, { x: 0, y: 0, w: 0.25, h: 0.25 }), 55)
  assert.equal(sizeForTarget(110, { x: 0, y: 0, w: 0.125, h: 0.125 }), 28)
  assert.equal(sizeForTarget(110, { x: 0, y: 0, w: 0.01, h: 0.01 }), 8)
})
