import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectiveScale, stageSize, stepZoom, stepZoomSnap, STAGE_MAX_PX, ZOOM_MAX, ZOOM_MIN } from '../src/renderer/src/preview/fit'

const ratio = (s: { w: number; h: number }): number => s.w / s.h

test('fit: the largest picture of the right shape inside the width and the height', () => {
  // Wide container, 16:9: height limits.
  assert.deepEqual(stageSize({ w: 2000, h: 500 }, 1920, 1080, null), { w: 888, h: 500 })
  // Tall container, 16:9: width limits.
  assert.deepEqual(stageSize({ w: 800, h: 2000 }, 1920, 1080, null), { w: 800, h: 450 })
  // Vertical project in a wide area.
  const v = stageSize({ w: 1800, h: 700 }, 1080, 1920, null)
  assert.ok(v.h <= 700 && v.w <= 1800 && v.h >= 699)
  // Square.
  assert.deepEqual(stageSize({ w: 900, h: 600 }, 1000, 1000, null), { w: 600, h: 600 })
})

test('fit: extreme shapes and tiny containers never overflow or reach zero', () => {
  const ultra = stageSize({ w: 1700, h: 900 }, 5120, 1440, null)
  assert.ok(ultra.w <= 1700 && ultra.h <= 900 && Math.abs(ratio(ultra) - 5120 / 1440) < 0.05)
  const tiny = stageSize({ w: 0, h: 0 }, 1920, 1080, null)
  assert.deepEqual(tiny, { w: 1, h: 1 })
  const thin = stageSize({ w: 3, h: 3 }, 5120, 1440, null)
  assert.ok(thin.w >= 1 && thin.h >= 1 && thin.w <= 3 && thin.h <= 3)
  assert.deepEqual(stageSize({ w: 100, h: 100 }, 0, 0, null), { w: 1, h: 1 })
  assert.deepEqual(stageSize({ w: -5, h: 100 }, 1920, 1080, null), { w: 1, h: 1 })
})

test('zoom: scale is relative to the output size, clamped, and ignores the container', () => {
  assert.deepEqual(stageSize({ w: 100, h: 100 }, 1920, 1080, 1), { w: 1920, h: 1080 })
  assert.deepEqual(stageSize({ w: 100, h: 100 }, 1920, 1080, 0.5), { w: 960, h: 540 })
  assert.deepEqual(stageSize({ w: 100, h: 100 }, 1920, 1080, 50), stageSize({ w: 1, h: 1 }, 1920, 1080, ZOOM_MAX))
  assert.equal(stageSize({ w: 100, h: 100 }, 1920, 1080, 0.0001).w, Math.round(1920 * ZOOM_MIN))
  // A huge project at the top zoom stays within the canvas cap.
  const big = stageSize({ w: 100, h: 100 }, 7680, 4320, ZOOM_MAX)
  assert.ok(big.w <= STAGE_MAX_PX && Math.abs(ratio(big) - 16 / 9) < 0.01)
})

test('zoom steps move by a quarter and stay in range; the readout is stage over output width', () => {
  assert.equal(stepZoom(1, 1), 1.25)
  assert.equal(stepZoom(1, -1), 0.8)
  assert.equal(stepZoom(ZOOM_MAX, 1), ZOOM_MAX)
  assert.equal(stepZoom(ZOOM_MIN, -1), ZOOM_MIN)
  assert.equal(effectiveScale({ w: 960, h: 540 }, 1920), 0.5)
  assert.equal(effectiveScale({ w: 5, h: 5 }, 0), 1)
})

test('zoom-out snaps to Fit when it lands near or below Fit; zoom-in from below Fit snaps up to it', () => {
  // fit 0.4: 0.5 / 1.25 = 0.4 -> Fit
  assert.equal(stepZoomSnap(0.5, -1, 0.4), null)
  // lands just above fit (0.41 within 6%) -> Fit
  assert.equal(stepZoomSnap(0.5125, -1, 0.4), null)
  // lands well above fit -> ordinary step
  assert.equal(stepZoomSnap(1, -1, 0.4), 0.8)
  // already at Fit: zooming out goes below Fit normally
  assert.equal(stepZoomSnap(0.4, -1, 0.4), 0.32)
  // below Fit, zoom in that reaches Fit snaps to Fit; a smaller step stays
  assert.equal(stepZoomSnap(0.32, 1, 0.4), null)
  assert.equal(stepZoomSnap(0.2, 1, 0.4), 0.25)
  // above Fit, zoom in is ordinary
  assert.equal(stepZoomSnap(0.4, 1, 0.4), 0.5)
})
