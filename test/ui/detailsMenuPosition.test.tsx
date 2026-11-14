/**
 * FIX-mixer-menus-clipped: placeDetailsMenuPanel keeps the panel inside the window (8 px margin).
 * DetailsMenu portals the open panel to document.body with position:fixed so overflow:hidden
 * ancestors (mixer strips) cannot clip it — covered by the harness check, not jsdom layout.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeDetailsMenuPanel } from '../../src/renderer/src/ui/DetailsMenu'
import { toCssBox, zoomOf } from '../../src/shared/popover'

const inside = (
  p: ReturnType<typeof placeDetailsMenuPanel>,
  panel: { width: number; height: number },
  vp = { width: 1000, height: 600 }
): void => {
  assert.ok(p.left >= 8, `left ${p.left}`)
  assert.ok(p.left + panel.width <= vp.width - 8 + 0.01, `right ${p.left + panel.width}`)
  assert.ok(p.top >= 8, `top ${p.top}`)
  assert.ok(p.top + Math.min(panel.height, p.maxHeight) <= vp.height - 8 + 0.01, `bottom`)
}

test('placeDetailsMenuPanel: below by default; 8 px margin', () => {
  const panel = { width: 180, height: 120 }
  const p = placeDetailsMenuPanel({ left: 100, top: 40, width: 40, height: 20 }, panel, { width: 1000, height: 600 })
  assert.equal(p.side, 'below')
  assert.equal(p.top, 60)
  assert.equal(p.left, 100)
  inside(p, panel)
})

test('placeDetailsMenuPanel: near right edge shifts left into the window', () => {
  const panel = { width: 200, height: 100 }
  // Summary near the right edge of an overflow:hidden strip (anchor x=920).
  const p = placeDetailsMenuPanel({ left: 920, top: 50, width: 40, height: 20 }, panel, { width: 1000, height: 600 })
  assert.equal(p.left, 1000 - 200 - 8)
  inside(p, panel)
})

test('placeDetailsMenuPanel: near bottom edge flips above', () => {
  const panel = { width: 180, height: 120 }
  const p = placeDetailsMenuPanel({ left: 100, top: 520, width: 40, height: 20 }, panel, { width: 1000, height: 600 })
  assert.equal(p.side, 'above')
  assert.equal(p.top, 520 - 120)
  inside(p, panel)
})

test('placeDetailsMenuPanel: UI scale 150 % uses CSS px (same as shared popovers)', () => {
  const z = zoomOf('1.5')
  const anchor = toCssBox({ left: 900, top: 100, width: 60, height: 24 }, z)
  const panel = { width: 180 / z, height: 100 / z }
  const vp = { width: 1000 / z, height: 600 / z }
  const p = placeDetailsMenuPanel(anchor, panel, vp)
  assert.ok(p.left * z + 180 <= 1000 - 8 + 1)
  assert.ok(p.top * z >= 8)
})

test('placeDetailsMenuPanel: anchor inside a clipped strip still yields an in-window panel', () => {
  // Strip is 80 px wide with overflow:hidden; summary sits in it near the window's right edge.
  // Placement ignores the clip (the panel is portaled); result must still fit the viewport.
  const panel = { width: 180, height: 100 }
  const p = placeDetailsMenuPanel({ left: 910, top: 80, width: 40, height: 20 }, panel, { width: 1000, height: 600 })
  assert.equal(p.left, 1000 - 180 - 8)
  assert.equal(p.side, 'below')
  inside(p, panel)
})
