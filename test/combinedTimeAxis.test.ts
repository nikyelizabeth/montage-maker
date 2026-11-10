import test from 'node:test'
import assert from 'node:assert/strict'
import { combinedAxisStore, combinedTimeAxis, getCombinedAxis, patchCombinedAxis } from '../src/renderer/src/store/combinedAxis'

const reset = (): void => patchCombinedAxis({ active: false, pps: null, zoom: null, scrollX: 0 })

test('B2 TimeAxis adapter: toPx/fromPx are the pre-B2 playhead formula on the same store', () => {
  reset()
  patchCombinedAxis({ active: true, pps: 42.5, scrollX: 317 })
  const a = combinedTimeAxis()
  assert.equal(a.unit, 'seconds')
  for (const t of [0, 0.04, 1, 7.3, 123.456]) {
    assert.equal(a.toPx(t), t * 42.5 - 317)
    assert.ok(Math.abs(a.fromPx(a.toPx(t)) - t) < 1e-9)
  }
  // No pps published yet: pps 0 (the playhead hides itself), fromPx never divides by zero.
  reset()
  const empty = combinedTimeAxis()
  assert.equal(empty.pps, 0)
  assert.equal(empty.fromPx(100), 0)
})

test('B2 AxisStore: get() stable while unchanged, subscribe fires on patch, patch(pps) writes the zoom request', () => {
  reset()
  patchCombinedAxis({ active: true, pps: 10, scrollX: 0 })
  const first = combinedAxisStore.get()
  assert.equal(combinedAxisStore.get(), first)
  let calls = 0
  const off = combinedAxisStore.subscribe(() => calls++)
  combinedAxisStore.patch({ pps: 20, scrollX: 50 })
  assert.equal(calls, 1)
  assert.equal(getCombinedAxis().zoom, 20)
  assert.equal(getCombinedAxis().pps, 10) // the video timeline still owns the effective pps
  assert.equal(getCombinedAxis().scrollX, 50)
  assert.notEqual(combinedAxisStore.get(), first)
  combinedAxisStore.patch({})
  assert.equal(calls, 1)
  off()
  reset()
})

test('B2 zoomAround keeps the anchored time under the anchor; fit asks for duration across the width', () => {
  reset()
  patchCombinedAxis({ active: true, pps: 10, scrollX: 100 })
  const a = combinedTimeAxis()
  const tAtAnchor = a.fromPx(200)
  a.zoomAround(200, 2)
  const s = getCombinedAxis()
  assert.equal(s.zoom, 20)
  assert.equal(tAtAnchor * 20 - s.scrollX, 200)
  combinedTimeAxis().fit(60, 1200)
  assert.equal(getCombinedAxis().zoom, 20)
  assert.equal(getCombinedAxis().scrollX, 0)
  reset()
})
