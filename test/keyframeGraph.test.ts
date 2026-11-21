import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapTimeDelta } from '../src/renderer/src/components/keyframeGraphMath'
import { easingFromHandles, segmentHandles, type Keyframe } from '../src/shared/montage/keyframes'

test('snapTimeDelta snaps moving keys to playhead/ends within px threshold', () => {
  const pps = 100 // 100 px per second
  // raw +0.05 s; target at +0.08 from start of mover → within 8px (0.08s)
  const snapped = snapTimeDelta(0.05, [1], [0, 2, 1.08], pps, 8, -1, 5)
  assert.ok(Math.abs(snapped - 0.08) < 1e-9, `got ${snapped}`)
})

test('snapTimeDelta clamps to lo/hi so keys stay in item', () => {
  const out = snapTimeDelta(10, [1], [50], 100, 8, -0.5, 0.25)
  assert.equal(out, 0.25)
})

test('graph handle round-trip: segmentHandles → easingFromHandles preserves bezier', () => {
  const a: Keyframe = { t: 0, v: 0, e: { k: 'bezier', b: [0.25, 0.1, 0.25, 1] } }
  const b: Keyframe = { t: 1, v: 1, e: { k: 'linear' } }
  const { out, inn } = segmentHandles(a, b)
  const e = easingFromHandles(a, b, out, inn)
  assert.equal(e.k, 'bezier')
  assert.ok(e.b)
  assert.ok(Math.abs(e.b![0] - 0.25) < 1e-6)
  assert.ok(Math.abs(e.b![2] - 0.25) < 1e-6)
})
