import test from 'node:test'
import assert from 'node:assert/strict'
import { BRUSH_PRESETS, DEFAULT_BRUSH, cleanBrush, cleanBrushPresets, pressureOf, smoothPoints } from '../src/shared/imageBrush'
import { cleanLocalAdjustments, rasterizePaint, type PaintStroke } from '../src/shared/imageMasks'

const line = (extra: Partial<PaintStroke> = {}): PaintStroke => ({
  points: [{ x: 0.1, y: 0.5 }, { x: 0.9, y: 0.5 }], radius: 0.05, hardness: 0.5, ...extra
})
const peak = (d: Uint8Array): number => d.reduce((a, b) => Math.max(a, b), 0)
const sum = (d: Uint8Array): number => d.reduce((a, b) => a + b, 0)

test('cleanBrush clamps hostile values and falls back to defaults', () => {
  const b = cleanBrush({ radius: 99, hardness: -3, opacity: NaN, flow: 'x', spacing: 0, smoothing: 5, pressure: false })
  assert.equal(b.radius, 0.5); assert.equal(b.hardness, 0); assert.equal(b.opacity, DEFAULT_BRUSH.opacity)
  assert.equal(b.flow, DEFAULT_BRUSH.flow); assert.equal(b.spacing, 0.05); assert.equal(b.smoothing, 0.95); assert.equal(b.pressure, false)
  assert.deepEqual(cleanBrush(null), DEFAULT_BRUSH)
})

test('presets are valid; saved presets are bounded and cleaned', () => {
  for (const p of BRUSH_PRESETS) assert.deepEqual(cleanBrush(p.params), p.params)
  const saved = cleanBrushPresets([{ name: ' Mine ', params: { radius: 0.1 } }, { name: '' }, 7, ...Array(40).fill({ name: 'x' })])
  assert.equal(saved.length, 16); assert.equal(saved[0]!.name, 'Mine'); assert.equal(saved[0]!.params.radius, 0.1)
})

test('opacity caps the stroke; flow builds up softly; defaults keep the old look', () => {
  const full = rasterizePaint([line()], 400, 400)
  const half = rasterizePaint([line({ opacity: 0.5 })], 400, 400)
  assert.equal(peak(full.data), 255)
  assert.ok(Math.abs(peak(half.data) - 128) <= 1, `half peak ${peak(half.data)}`)
  const low = rasterizePaint([line({ flow: 0.2 })], 400, 400)
  assert.ok(peak(low.data) < 255 && sum(low.data) < sum(full.data))
  assert.deepEqual(rasterizePaint([line({ spacing: 0.25 })], 400, 400).data, full.data)
})

test('pressure scales stamp size; eraser removes layered paint', () => {
  const light = rasterizePaint([line({ points: [{ x: 0.1, y: 0.5, p: 0.3 }, { x: 0.9, y: 0.5, p: 0.3 }] })], 400, 400)
  const heavy = rasterizePaint([line()], 400, 400)
  assert.ok(sum(light.data) < sum(heavy.data) * 0.5)
  const erased = rasterizePaint([line(), line({ erase: true, opacity: 1, flow: 0.99 })], 400, 400)
  assert.ok(sum(erased.data) < sum(heavy.data) * 0.5)
})

test('pointer pressure: mouse ignored, pen floored, disabled ignored', () => {
  assert.equal(pressureOf('mouse', 0.5, true), undefined)
  assert.equal(pressureOf('pen', 0.7, true), 0.7)
  assert.equal(pressureOf('pen', 0, true), 0.05)
  assert.equal(pressureOf('pen', 0.7, false), undefined)
})

test('smoothing is deterministic, keeps the ends and the pressure', () => {
  const pts = [0, 1, 2, 3, 4].map((i) => ({ x: i / 4, y: i % 2 ? 0.6 : 0.4, p: 0.5 }))
  const a = smoothPoints(pts, 0.6)
  assert.deepEqual(a, smoothPoints(pts, 0.6))
  assert.deepEqual(a[0], pts[0]); assert.deepEqual(a[4], pts[4]); assert.equal(a[2]!.p, 0.5)
  assert.ok(Math.abs(a[2]!.y - 0.5) < Math.abs(pts[2]!.y - 0.5) + 0.2)
  assert.deepEqual(smoothPoints(pts, 0).map((p) => p.x), pts.map((p) => p.x))
})

test('stored strokes are additive: new fields survive clean, old strokes unchanged', () => {
  const adj = { exposure: 0.5 }
  const mk = (s: unknown) => cleanLocalAdjustments([{ id: 'l1', parts: [{ id: 'p1', combine: 'add', source: { kind: 'paint', strokes: [s] } }], adjust: adj }])![0]!.parts[0]!.source as { strokes: PaintStroke[] }
  const n = mk({ points: [{ x: 0.2, y: 0.2, p: 0.4 }], radius: 0.05, hardness: 0.5, opacity: 0.6, flow: 0.3, spacing: 0.5 }).strokes[0]!
  assert.deepEqual([n.opacity, n.flow, n.spacing, n.points[0]!.p], [0.6, 0.3, 0.5, 0.4])
  const o = mk({ points: [{ x: 0.2, y: 0.2 }], radius: 0.05, hardness: 0.5 }).strokes[0]!
  assert.deepEqual(Object.keys(o).sort(), ['hardness', 'points', 'radius'])
})

test('large picture stays inside the paint budget', () => {
  const strokes = Array.from({ length: 64 }, (_, i) => line({ flow: 0.5, opacity: 0.8, points: [{ x: 0.05, y: i / 64 }, { x: 0.95, y: i / 64 }] }))
  const t = Date.now()
  const r = rasterizePaint(strokes, 12000, 8000)
  assert.ok(Math.max(r.w, r.h) <= 1024)
  assert.ok(Date.now() - t < 5000, `took ${Date.now() - t}ms`)
})
