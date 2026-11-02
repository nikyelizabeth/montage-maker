import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canPan, clampView, MIN_VIEW, nudgeShare, panView, shownRect, viewCrop, visibleRegion, widestView, zoomOf, zoomView } from '../src/shared/montage/framing'
import { defaultLayerBox } from '../src/shared/montage/layers'
import { croppedSize, fitRect, resolveFit } from '../src/shared/montage/resolve'
import { keepInside, limitSize } from '../src/shared/montage/textSnap'

const near = (a: number, b: number, tol = 1e-9, msg = ''): void => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`)
const inside = (v: { x: number; y: number; w: number; h: number }): void => {
  assert.ok(v.x >= -1e-12 && v.y >= -1e-12 && v.x + v.w <= 1 + 1e-12 && v.y + v.h <= 1 + 1e-12, JSON.stringify(v))
}

// A 1920×1080 video in a square 540×540 cell.
const SW = 1920
const SH = 1080
const CW = 540
const CH = 540

test('the starting view is what the panel shows: Fill cuts to the panel shape around the focus, Fit shows the crop', () => {
  const fill = visibleRegion(SW, SH, undefined, CW, CH, 'cover')
  near(fill.h, 1, 1e-9)
  near((fill.w * SW) / (fill.h * SH), 1, 0.01, 'panel shape')
  near(fill.x + fill.w / 2, 0.5, 0.002, 'centred')
  const left = visibleRegion(SW, SH, undefined, CW, CH, 'cover', 0, 0.5)
  near(left.x, 0)
  assert.deepEqual(visibleRegion(SW, SH, undefined, CW, CH, 'contain'), { x: 0, y: 0, w: 1, h: 1 })
  const crop = { x: 0.1, y: 0.2, w: 0.5, h: 0.5 }
  assert.deepEqual(visibleRegion(SW, SH, crop, CW, CH, 'contain'), crop)
  // Adaptive decides like the preview and export do (16:9 in a square cuts too much: Fit).
  assert.deepEqual(visibleRegion(SW, SH, undefined, CW, CH, 'adaptive'), { x: 0, y: 0, w: 1, h: 1 })
})

test('panning is clamped at the picture edges and follows a mirrored picture', () => {
  const v = visibleRegion(SW, SH, undefined, CW, CH, 'cover')
  // Moving the picture right shows more of its left side.
  const r = panView(v, 0.1, 0)
  near(r.x, v.x - 0.1 * v.w)
  // Far past the edge: stops at the edge, nothing vertical to pan under Fill of a wide picture.
  assert.equal(panView(v, 10, 0).x, 0)
  near(panView(v, -10, 0).x, 1 - v.w)
  near(panView(v, 0, 5).y, 0)
  near(panView(v, 0, 5).h, v.h)
  // Mirrored horizontally: the source view moves the other way, so the picture follows the pointer.
  near(panView(v, 0.1, 0, 'h').x, v.x + 0.1 * v.w)
  near(panView(v, 0.1, 0, 'v').x, v.x - 0.1 * v.w)
  // Fit at zoom 1: nothing to pan.
  const full = { x: 0, y: 0, w: 1, h: 1 }
  assert.equal(canPan(full), false)
  assert.deepEqual(panView(full, 0.3, 0.3), full)
  assert.equal(canPan(v), true)
})

test('zooming keeps the point under the pointer and the view shape, between the source and the minimum', () => {
  const v = visibleRegion(SW, SH, undefined, CW, CH, 'cover')
  const z = zoomView(v, 2, 0.25, 0.75)
  near(z.w, v.w / 2)
  near(z.h, v.h / 2)
  // The source point under (0.25, 0.75) of the panel stays there.
  near(z.x + 0.25 * z.w, v.x + 0.25 * v.w)
  near(z.y + 0.75 * z.h, v.y + 0.75 * v.h)
  near(z.w / z.h, v.w / v.h, 1e-9, 'shape')
  near(zoomOf(z, widestView(v)), 2, 1e-9)
  // Zooming out stops at the widest view of that shape; zooming in stops at the minimum.
  const out = zoomView(z, 0.01)
  near(out.h, 1)
  near(out.w, v.w)
  inside(out)
  const deep = zoomView(v, 1000)
  near(Math.min(deep.w, deep.h), MIN_VIEW, 1e-9)
  inside(deep)
  // Mirrored: the anchor is mirrored too.
  const m = zoomView(v, 2, 0.25, 0.5, 'h')
  near(m.x + 0.75 * m.w, v.x + 0.75 * v.w)
  // Under Fit, zooming keeps the picture's shape, so the bars stay the same.
  const fit = zoomView({ x: 0, y: 0, w: 1, h: 1 }, 1.5, 0.5, 0.5)
  near(fit.w, fit.h)
  inside(fit)
})

test('nudging moves the picture by output pixels of the cell', () => {
  const v = visibleRegion(SW, SH, undefined, CW, CH, 'cover')
  const n = nudgeShare(10, 0, CW, CH)
  near(n.dx, 10 / CW)
  const moved = panView(v, n.dx, n.dy)
  // 10 output pixels of a 540-pixel cell showing v.w of 1920 source pixels.
  near((v.x - moved.x) * SW, (10 * v.w * SW) / CW, 1e-6)
  assert.deepEqual(nudgeShare(1, 1, 0, 0), { dx: 0, dy: 0 })
  // Under Fill the picture covers the cell; under Fit a wide picture is drawn with bars above and below.
  const fillShown = shownRect(v, SW, SH, CW, CH)
  near(fillShown.w, CW, 1)
  near(fillShown.h, CH, 1)
  const fitShown = shownRect({ x: 0, y: 0, w: 1, h: 1 }, SW, SH, CW, CH)
  assert.deepEqual(fitShown, { x: 0, y: (CH - CW * (SH / SW)) / 2, w: CW, h: CW * (SH / SW) })
  // So a 10-pixel nudge down under Fit moves the source view by 10 drawn pixels' worth.
  const n2 = nudgeShare(0, 10, fitShown.w, fitShown.h)
  const zoomedFit = zoomView({ x: 0, y: 0, w: 1, h: 1 }, 2)
  near((zoomedFit.y - panView(zoomedFit, 0, n2.dy).y) * SH, (10 * zoomedFit.h * SH) / fitShown.h, 1e-6)
})

test('a framed view becomes the clip crop, and the preview and the export show that part of the source', () => {
  const v0 = visibleRegion(SW, SH, undefined, CW, CH, 'cover')
  const v = panView(zoomView(v0, 1.7, 0.3, 0.6), -0.2, 0.1)
  const crop = viewCrop(v)!
  assert.ok(crop)
  for (const fit of ['cover', 'contain', 'adaptive'] as const) {
    // Same functions as the preview (compositor.ts) and the export (render.ts) use.
    const size = croppedSize(SW, SH, crop)
    assert.equal(resolveFit(fit, size.w, size.h, CW, CH), fit === 'contain' ? 'contain' : 'cover', fit)
    // Preview: the crop in frame pixels, then fitRect in the cell.
    const f = fitRect(size.w, size.h, CW, CH, fit)
    const shown = { x: crop.x * SW + f.sx, y: crop.y * SH + f.sy, w: f.sw, h: f.sh }
    // The panel is filled (the view has its shape) whichever mode the panel uses.
    near(f.dw, CW, 2, `${fit} width`)
    near(f.dh, CH, 2, `${fit} height`)
    near(shown.x, v.x * SW, 2, `${fit} x`)
    near(shown.y, v.y * SH, 2, `${fit} y`)
    near(shown.w, v.w * SW, 2, `${fit} w`)
    near(shown.h, v.h * SH, 2, `${fit} h`)
    // Export: FFmpeg's crop of the clip (even sizes, floored offsets), then the same fit.
    const ex = { w: Math.max(2, Math.floor((SW * crop.w) / 2) * 2), h: Math.max(2, Math.floor((SH * crop.h) / 2) * 2), x: Math.floor(SW * crop.x), y: Math.floor(SH * crop.y) }
    const fe = fitRect(ex.w, ex.h, CW, CH, fit)
    near(ex.x + fe.sx, shown.x, 3, `${fit} export x`)
    near(ex.y + fe.sy, shown.y, 3, `${fit} export y`)
    near(fe.sw, shown.w, 3, `${fit} export w`)
    near(fe.sh, shown.h, 3, `${fit} export h`)
  }
  // Opening framing again on that crop starts from the same view.
  const again = visibleRegion(SW, SH, crop, CW, CH, 'cover')
  near(again.x, v.x, 2 / SW)
  near(again.w, v.w, 2 / SW)
  // The whole picture is no crop at all.
  assert.equal(viewCrop({ x: 0, y: 0, w: 1, h: 1 }), null)
  assert.deepEqual(clampView({ x: -1, y: 2, w: 0.5, h: 0.01 }), { x: 0, y: 1 - MIN_VIEW, w: 0.5, h: MIN_VIEW })
})

test('overlay boxes stay inside their panel or the frame', () => {
  assert.deepEqual(keepInside({ x: -0.2, y: 0.9, w: 0.3, h: 0.3 }), { x: 0, y: 0.7, w: 0.3, h: 0.3 })
  assert.deepEqual(keepInside({ x: 0.2, y: 0.1, w: 0.3, h: 0.3 }), { x: 0.2, y: 0.1, w: 0.3, h: 0.3 })
  // Larger than its target: it may only move while it still covers the target.
  assert.deepEqual(keepInside({ x: 0.1, y: -0.5, w: 1.2, h: 1 }), { x: 0, y: 0, w: 1.2, h: 1 })
  near(keepInside({ x: -0.5, y: 0, w: 1.2, h: 1 }).x, -0.2, 1e-12)
  // Resizing from the corner stops at the right and bottom edges; proportional boxes keep their shape.
  const free = limitSize({ x: 0.6, y: 0.5, w: 0.6, h: 0.3 }, false)
  near(free.w, 0.4)
  near(free.h, 0.3)
  const prop = limitSize({ x: 0.6, y: 0.5, w: 0.6, h: 0.3 }, true)
  near(prop.w, 0.4)
  near(prop.h, 0.2)
  assert.ok(limitSize({ x: 0.999, y: 0, w: 0.5, h: 0.5 }, true).w >= 0.01)
})

test('Reset position puts an overlay where its kind is placed when added', () => {
  assert.deepEqual(defaultLayerBox({ preset: { kind: 'snow' } as never }, 1, 16 / 9), { x: 0, y: 0, w: 1, h: 1 })
  assert.deepEqual(defaultLayerBox({ shape: { type: 'rect', fill: '#fff', stroke: null, strokeWidth: 6, radius: 0 } }, 1, 1), { x: 0.35, y: 0.35, w: 0.3, h: 0.3 })
  assert.deepEqual(defaultLayerBox({ shape: { type: 'arrow', fill: null, stroke: '#fff', strokeWidth: 8, radius: 0 } }, 1, 1), { x: 0.3, y: 0.46, w: 0.4, h: 0.08 })
  const file = defaultLayerBox({ sourceId: 'a' }, 2, 16 / 9)
  near(file.w, 0.4)
  near(file.x + file.w / 2, 0.5)
  near(file.y + file.h / 2, 0.5)
})
