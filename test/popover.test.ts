import test from 'node:test'
import assert from 'node:assert/strict'
import { anchorInView, clipRect, placeFlyout, placePopover, toCssBox, zoomOf } from '../src/shared/popover'
import { placeMenuPanel } from '../src/renderer/src/components/Popup'

test('zoomOf: root style.zoom string; empty or invalid is 1', () => {
  assert.equal(zoomOf('1.5'), 1.5)
  assert.equal(zoomOf(''), 1)
  assert.equal(zoomOf(undefined), 1)
  assert.equal(zoomOf('0'), 1)
  assert.equal(zoomOf('abc'), 1)
})

test('placePopover prefer above: above when it fits, falls back below when not; default unchanged', () => {
  const vp = { width: 1366, height: 768 }
  const pop = { width: 240, height: 60 }
  // Above fits (anchor mid-window).
  const anchor = { left: 400, top: 400, width: 16, height: 16 }
  const up = placePopover(anchor, pop, vp, 'left', 'above')
  assert.equal(up.side, 'above')
  assert.equal(up.top, 400 - 60)
  assert.ok(up.top + 60 <= anchor.top, 'popover ends above the anchor')
  // Above does not fit (anchor near the top): falls back below, still inside the window.
  const nearTop = { left: 400, top: 20, width: 16, height: 16 }
  const down = placePopover(nearTop, pop, vp, 'left', 'above')
  assert.equal(down.side, 'below')
  assert.equal(down.top, 36)
  assert.ok(down.top + 60 <= vp.height)
  // Default (no preference) is unchanged: below, and identical to an explicit 'below'.
  const def = placePopover(anchor, pop, vp)
  assert.equal(def.side, 'below')
  assert.equal(def.top, 416)
  assert.deepEqual(def, placePopover(anchor, pop, vp, 'left', 'below'))
})

test('UI scale 150 %: window-px anchor converted to CSS px lands next to its control, inside the window', () => {
  // Measured in UI-builtin-fx-editors-cp3: compressor knob at window x 424 / bottom 619 in a 1440x900 window at 150 %.
  const z = zoomOf('1.5')
  const knob = toCssBox({ left: 424, top: 589, width: 60, height: 30 }, z)
  const pop = { width: 220 / z, height: 180 / z }
  const vp = { width: 1440 / z, height: 900 / z }
  const at = placePopover(knob, pop, vp)
  // Written as CSS px and zoomed back by the root: within 40 window px of the knob and inside the window.
  const winLeft = at.left * z
  const winTop = at.top * z
  assert.ok(Math.abs(winLeft - 424) <= 40, `left ${winLeft}`)
  assert.ok(Math.abs(winTop - 619) <= 40, `top ${winTop}`)
  assert.ok(winLeft + 220 <= 1440 && winTop + Math.min(180, at.maxHeight * z) <= 900)
  // Unscaled is the identity.
  assert.deepEqual(toCssBox({ left: 1, top: 2, width: 3, height: 4 }, 1), { left: 1, top: 2, width: 3, height: 4 })
})

test('legacy menu panel at 150 %: Edit > Mixer flyout and a right-click menu land beside their anchor, inside the window', () => {
  // Window-px inputs measured with legacy-popup-zoom.mjs in a 1366x768 window at 150 % (before the fix the flyout was at x 1501).
  const z = 1.5
  const vp = { width: 1366, height: 768 }
  const fly = placeMenuPanel(1, { left: 715, top: 329, width: 286, height: 42 }, { width: 300, height: 238 }, vp, z)
  assert.ok(Math.abs(fly.left * z - 1001) <= 1, `flyout left ${fly.left * z}`)
  assert.ok(Math.abs(fly.top * z - 329) <= 40, `flyout top ${fly.top * z}`)
  assert.ok(fly.left * z + 300 <= 1366 && fly.top * z + 238 <= 768)
  const ctx = placeMenuPanel(0, { left: 132, top: 518, width: 0, height: 0 }, { width: 300, height: 56 }, vp, z)
  assert.ok(Math.abs(ctx.left * z - 132) <= 1 && Math.abs(ctx.top * z - 518) <= 1, `ctx ${ctx.left * z},${ctx.top * z}`)
  // 100 %: unchanged from placing in window px.
  assert.deepEqual(placeMenuPanel(0, { left: 277, top: 3, width: 38, height: 22 }, { width: 200, height: 420 }, vp, 1), (({ left, top, maxHeight }) => ({ left, top, maxHeight }))(placePopover({ left: 277, top: 3, width: 38, height: 22 }, { width: 200, height: 420 }, vp)))
})

test('clipRect: window cut by scroll areas; disjoint gives an empty box', () => {
  const win = { left: 0, top: 0, width: 1366, height: 768 }
  assert.deepEqual(clipRect(win, [{ left: 0, top: 440, width: 1366, height: 400 }]), { left: 0, top: 440, width: 1366, height: 328 })
  assert.deepEqual(clipRect(win, [{ left: 0, top: 0, width: 100, height: 100 }, { left: 200, top: 0, width: 50, height: 50 }]).width, 0)
})

test('anchorInView: N8 anchor scrolled above its panel is out of view; point anchors count', () => {
  const panel = { left: 0, top: 470, width: 1366, height: 298 }
  assert.equal(anchorInView({ left: 900, top: 480, width: 60, height: 26 }, panel), true)
  assert.equal(anchorInView({ left: 900, top: 420, width: 60, height: 26 }, panel), false)
  assert.equal(anchorInView({ left: 300, top: 600, width: 0, height: 0 }, panel), true)
})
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

test('placePopover: right alignment ends at the anchor right edge and stays inside', () => {
  const p = placePopover({ left: 800, top: 10, width: 60, height: 20 }, pop, vp, 'right')
  assert.equal(p.left, 860 - 200)
  assert.equal(placePopover({ left: 20, top: 10, width: 60, height: 20 }, pop, vp, 'right').left, 4)
})

test('placeFlyout: right of the row, flips left at the edge, clamps vertically', () => {
  const row = { left: 100, top: 200, width: 200, height: 24 }
  const r = placeFlyout(row, pop, vp)
  assert.equal(r.side, 'right')
  assert.equal(r.left, 300)
  assert.equal(r.top, 196)
  const edge = placeFlyout({ left: 780, top: 200, width: 200, height: 24 }, pop, vp)
  assert.equal(edge.side, 'left')
  assert.equal(edge.left, 580)
  const low = placeFlyout({ left: 100, top: 590, width: 200, height: 24 }, pop, vp)
  assert.ok(low.top + 120 <= vp.height - 4)
  const tall = placeFlyout(row, { width: 200, height: 900 }, vp)
  assert.equal(tall.maxHeight, 592)
  assert.equal(tall.top, 4)
})

test('placeFlyout: narrow window stays inside and finite', () => {
  const p = placeFlyout({ left: 10, top: 10, width: 90, height: 20 }, pop, { width: 150, height: 60 })
  for (const v of [p.left, p.top, p.maxHeight]) assert.ok(Number.isFinite(v) && v >= 0)
})

test('clipJumpTime: clip start on the frame grid, clamped to the playable range', () => {
  assert.equal(clipJumpTime(2, 10, 30), 2)
  assert.equal(clipJumpTime(2.01, 10, 30), Math.round(2.01 * 30) / 30)
  assert.equal(clipJumpTime(-1, 10, 30), 0)
  assert.equal(clipJumpTime(99, 10, 30), 10 - 1 / 30)
  assert.equal(clipJumpTime(1, 0, 30), 0)
  assert.equal(clipJumpTime(NaN, 10, 30), 0)
})
