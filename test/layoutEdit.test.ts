import assert from 'node:assert/strict'
import { test } from 'node:test'
import { baseOf, dragPanel, editedLayout, MIN_PANEL, rawRects, sameOrigin, withRect } from '../src/shared/montage/layoutEdit'
import { gutterPx, layoutLabel, panelRects, toDesign, validateDesign, type PxRect } from '../src/shared/montage/layouts'
import type { LayoutRef } from '../src/shared/montage/model'

const W = 1920
const H = 1080
const g22: LayoutRef = { kind: 'grid', cols: 2, rows: 2 }
const on = { W, H, snap: true, tol: 12 }
const off = { W, H, snap: false, tol: 12 }

const overlap = (a: PxRect, b: PxRect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const even = (r: PxRect): boolean => [r.x, r.y, r.w, r.h].every((v) => v % 2 === 0)

test('a built-in grid becomes a custom layout with the same pixels that remembers it', () => {
  for (const ref of [g22, { kind: 'auto-grid', count: 8 } as LayoutRef, { kind: 'grid', cols: 8, rows: 8 } as LayoutRef, { kind: 'grid', cols: 7, rows: 3 } as LayoutRef]) {
    const rects = rawRects(ref, W, H)
    const custom = editedLayout(ref, rects, W, H)
    assert.equal(custom.kind, 'custom')
    assert.deepEqual(baseOf(custom), ref)
    assert.deepEqual(panelRects(custom, W, H), rects, 'converting alone moves nothing')
    // The gap applies as before.
    const gap = gutterPx({ gutter: 2 }, W, H)
    assert.deepEqual(panelRects(custom, W, H, gap), panelRects(ref, W, H, gap))
    assert.match(layoutLabel(custom, W, H), /^Custom/)
    // Editing again keeps the first origin.
    assert.deepEqual(baseOf(editedLayout(custom, rects, W, H)), ref)
    assert.ok(sameOrigin(custom, ref))
  }
  assert.equal(baseOf(g22), null)
  assert.ok(!sameOrigin(g22, { kind: 'grid', cols: 3, rows: 2 }))
})

test('an edited layout still opens in the designer', () => {
  const rects = rawRects(g22, W, H)
  rects[0] = { ...rects[0], w: 640 }
  const d = toDesign(editedLayout(g22, rects, W, H), W, H)
  assert.equal(validateDesign(d), null)
  assert.equal(d.cells.length, 4)
})

test('a panel in a full grid can shrink but not grow into its neighbours', () => {
  const rects = rawRects(g22, W, H)
  const grow = dragPanel(rects, 0, { r: true }, 300, 0, off).rect
  assert.deepEqual(grow, rects[0], 'blocked by panel 2')
  const shrink = dragPanel(rects, 0, { r: true, b: true }, -301, -201, off).rect
  assert.deepEqual(shrink, { x: 0, y: 0, w: 660, h: 340 })
  assert.ok(even(shrink))
  // Moving a panel that fills its cell is blocked in every direction.
  assert.deepEqual(dragPanel(rects, 3, {}, -500, -500, off).rect, rects[3])
})

test('moves stop against other panels and the frame, and never overlap', () => {
  let rects = rawRects(g22, W, H)
  rects = withRect(rects, 0, dragPanel(rects, 0, { r: true, b: true }, -480, -270, off).rect)!
  assert.deepEqual(rects[0], { x: 0, y: 0, w: 480, h: 270 })
  // Right: stops at panel 2 (x 960).
  assert.deepEqual(dragPanel(rects, 0, {}, 2000, 0, off).rect, { x: 480, y: 0, w: 480, h: 270 })
  // Left and up: stays inside the frame.
  assert.deepEqual(dragPanel(rects, 0, {}, -100, -100, off).rect, { x: 0, y: 0, w: 480, h: 270 })
  // Diagonal: slides across, then stops against panel 3 below.
  const r = dragPanel(rects, 0, {}, 100, 900, off).rect
  assert.deepEqual(r, { x: 100, y: 270, w: 480, h: 270 })
  for (const [dx, dy] of [[37, 13], [-900, 700], [3000, 3000], [251, -77]]) {
    const m = dragPanel(rects, 0, {}, dx, dy, on).rect
    assert.ok(even(m))
    assert.ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= W && m.y + m.h <= H)
    for (let j = 1; j < 4; j++) assert.ok(!overlap(m, rects[j]), `overlaps panel ${j + 1} after ${dx},${dy}`)
  }
})

test('resizing keeps a minimum size and stays inside the frame', () => {
  const rects = rawRects(g22, W, H)
  const tiny = dragPanel(rects, 0, { r: true, b: true }, -5000, -5000, off).rect
  assert.deepEqual(tiny, { x: 0, y: 0, w: MIN_PANEL, h: MIN_PANEL })
  const left = dragPanel(rects, 1, { l: true }, 5000, 0, off).rect
  assert.equal(left.w, MIN_PANEL)
  assert.equal(left.x + left.w, W)
  const out = dragPanel(rects, 3, { r: true, b: true }, 500, 500, off).rect
  assert.deepEqual(out, rects[3])
})

test('snapping lines up with the frame centre, the even grid and other panels, unless off', () => {
  let rects = rawRects(g22, W, H)
  rects = withRect(rects, 0, { x: 0, y: 0, w: 400, h: 300 })!
  // Its right edge 7 px from the twelfth at 480: snaps there.
  const a = dragPanel(rects, 0, { r: true }, 73, 0, on)
  assert.equal(a.rect.x + a.rect.w, 480)
  assert.ok(a.guides.x.includes(480))
  const b = dragPanel(rects, 0, { r: true }, 73, 0, off)
  assert.equal(b.rect.x + b.rect.w, 474)
  assert.deepEqual(b.guides, { x: [], y: [] })
  // A move whose centre lands near the frame's centre line snaps to it... but panel 2 starts at 960, so it stops there.
  const c = dragPanel(rects, 0, {}, 755, 0, on)
  assert.ok(c.rect.x + c.rect.w <= 960)
  // Bottom edge near panel 3's top (540).
  const d = dragPanel(rects, 0, { b: true }, 0, 233, on)
  assert.equal(d.rect.y + d.rect.h, 540)
})

test('spare rectangles past the panel count are ignored', () => {
  const rects = rawRects({ kind: 'grid', cols: 2, rows: 1 }, W, H)
  // One panel shown in a two-cell layout: it can grow over the spare cell.
  const r = dragPanel(rects, 0, { r: true }, 960, 0, off, 1).rect
  assert.equal(r.w, W)
})

test('a damaged stored base is ignored and never nested', () => {
  const rects = rawRects(g22, W, H)
  for (const bad of [{ kind: 'custom', rects: [] }, { kind: 'grid', cols: 0, rows: 2 }, { kind: 'grid', cols: 9, rows: 9 }, { kind: 'auto-grid', count: 6 }, { kind: 'nope' }, null, { kind: 'custom', rects: [{ x: 0, y: 0, w: 1, h: 1 }], base: g22 }]) {
    const ref = { ...editedLayout(g22, rects, W, H), base: bad } as LayoutRef
    assert.equal(baseOf(ref), null, JSON.stringify(bad))
    const again = editedLayout(ref, rects, W, H) as Extract<LayoutRef, { kind: 'custom' }>
    assert.equal(baseOf(again)?.kind, 'custom')
    assert.equal((baseOf(again) as Extract<LayoutRef, { kind: 'custom' }>).base, undefined)
  }
  assert.deepEqual(baseOf({ ...editedLayout(g22, rects, W, H) }), g22)
})

test('withRect reports no change', () => {
  const rects = rawRects(g22, W, H)
  assert.equal(withRect(rects, 1, { ...rects[1] }), null)
  assert.notEqual(withRect(rects, 1, { ...rects[1], w: rects[1].w - 2 }), null)
})

test('64 panels: a panel shrinks and moves inside its room', () => {
  const ref: LayoutRef = { kind: 'grid', cols: 8, rows: 8 }
  let rects = rawRects(ref, W, H)
  assert.equal(rects.length, 64)
  const i = 27
  rects = withRect(rects, i, dragPanel(rects, i, { r: true, b: true }, -100, -60, off).rect)!
  const m = dragPanel(rects, i, {}, 500, 500, on).rect
  for (let j = 0; j < 64; j++) if (j !== i) assert.ok(!overlap(m, rects[j]))
  assert.deepEqual(panelRects(editedLayout(ref, rects, W, H), W, H), rects)
})
