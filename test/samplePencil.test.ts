import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_PPS } from '../src/shared/music/arrangementView'
import {
  MAX_PENCIL_SAMPLES,
  appendStroke,
  applySamplePencil,
  buildSamplePencilOp,
  samplePencilOpProblem,
  samplePencilStrokeProblem,
  samplePencilZoomReady,
  strokeFromDraw
} from '../src/shared/music/samplePencil'
import { appendStep, applyOfflineOp, renderHistory, type OfflineStep } from '../src/shared/music/offlineProcess'

test('zoom gate: only max arrangement pps opens the pencil', () => {
  assert.equal(samplePencilZoomReady(MAX_PPS), true)
  assert.equal(samplePencilZoomReady(MAX_PPS - 1), false)
  assert.equal(samplePencilZoomReady(Number.NaN), false)
})

test('stroke validation refuses out-of-range samples and empty values', () => {
  assert.equal(samplePencilStrokeProblem({ at: 0, channel: 0, values: [0] }), null)
  assert.match(samplePencilStrokeProblem({ at: -1, channel: 0, values: [0] }) ?? '', /start/)
  assert.match(samplePencilStrokeProblem({ at: 0, channel: 9, values: [0] }) ?? '', /channel/)
  assert.match(samplePencilStrokeProblem({ at: 0, channel: 0, values: [2] }) ?? '', /between/)
  assert.match(samplePencilStrokeProblem({ at: 0, channel: 0, values: [] }) ?? '', /at least/)
})

test('applySamplePencil rewrites one channel and leaves the original untouched', () => {
  const L = Float32Array.from([0.1, 0.2, 0.3, 0.4])
  const R = Float32Array.from([-0.1, -0.2, -0.3, -0.4])
  const [l, r] = applySamplePencil([L, R], [{ at: 1, channel: 0, values: [0, 0] }])
  assert.deepEqual(Array.from(l!), Array.from(Float32Array.from([0.1, 0, 0, 0.4])))
  assert.deepEqual(Array.from(r!), Array.from(R))
  assert.deepEqual(Array.from(L), Array.from(Float32Array.from([0.1, 0.2, 0.3, 0.4])))
})

test('channel -1 writes every channel the same (linked repair)', () => {
  const L = Float32Array.from([1, 1, 1])
  const R = Float32Array.from([1, 1, 1])
  const [l, r] = applySamplePencil([L, R], [{ at: 1, channel: -1, values: [0] }])
  assert.equal(l![1], 0)
  assert.equal(r![1], 0)
})

test('later strokes overwrite earlier ones where they overlap', () => {
  const x = Float32Array.from([0, 0, 0, 0])
  const [o] = applySamplePencil([x], [
    { at: 0, channel: 0, values: [0.5, 0.5, 0.5] },
    { at: 1, channel: 0, values: [-0.25] }
  ])
  assert.deepEqual(Array.from(o!), [0.5, -0.25, 0.5, 0])
})

test('strokeFromDraw holds across gaps and builds one contiguous stroke', () => {
  const s = strokeFromDraw(
    [
      { sample: 2, value: 0.5 },
      { sample: 0, value: -0.5 },
      { sample: 4, value: 0.25 }
    ],
    0
  )
  assert.ok(s)
  assert.equal(s!.at, 0)
  assert.deepEqual(s!.values, [-0.5, -0.5, 0.5, 0.5, 0.25])
})

test('appendStroke caps and validates', () => {
  const ok = appendStroke([], { at: 0, channel: 0, values: [0.1] })
  assert.equal(ok.ok, true)
  const bad = appendStroke([], { at: 0, channel: 0, values: [2] })
  assert.equal(bad.ok, false)
})

test('offline process hook: samplePencil is deterministic and leaves originals alone', () => {
  const x = Float32Array.from([0.2, -0.2, 0.4, -0.4])
  const op = buildSamplePencilOp([{ at: 1, channel: 0, values: [0, 0] }])
  assert.equal(samplePencilOpProblem(op), null)
  const [a] = applyOfflineOp([x], 48000, op)
  const [b] = applyOfflineOp([x], 48000, op)
  assert.deepEqual(Array.from(a!), Array.from(b!))
  assert.deepEqual(Array.from(a!), Array.from(Float32Array.from([0.2, 0, 0, -0.4])))
  assert.deepEqual(Array.from(x), Array.from(Float32Array.from([0.2, -0.2, 0.4, -0.4])))
})

test('offline history parity: renderHistory equals step-by-step apply', () => {
  const x = Float32Array.from([0.5, -0.5, 0.25, -0.25, 0.1])
  const h: OfflineStep[] = [
    { id: 'g', enabled: true, op: { type: 'gain', db: -6 } },
    {
      id: 'p',
      enabled: true,
      op: buildSamplePencilOp([{ at: 2, channel: 0, values: [0, 0] }])
    }
  ]
  const r = renderHistory([x], 48000, h)[0]!
  let cur: Float32Array[] = [x]
  for (const s of h) cur = applyOfflineOp(cur, 48000, s.op)
  assert.deepEqual(Array.from(cur[0]!), Array.from(r))
})

test('appendStep accepts a sample pencil op', () => {
  const op = buildSamplePencilOp([{ at: 0, channel: -1, values: [0] }])
  const r = appendStep([], 'sp1', op)
  assert.equal(r.ok, true)
  if (r.ok) assert.equal(r.history[0]!.op.type, 'samplePencil')
})

test('oversized stroke is refused', () => {
  const values = Array.from({ length: MAX_PENCIL_SAMPLES + 1 }, () => 0)
  assert.match(samplePencilStrokeProblem({ at: 0, channel: 0, values }) ?? '', /at most/)
})
