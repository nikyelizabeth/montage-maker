import test from 'node:test'
import assert from 'node:assert/strict'
import { evalScene, renderCpu, validateScene, type Scene3D } from '../src/shared/scene3d'
import { extrudeContours, rectContour, ellipseContour, flattenPath, EXTRUDE_LIMITS, type Pt } from '../src/shared/scene3d/extrude'

const volume = (m: { positions: number[]; indices?: number[] }): number => {
  // Signed volume via divergence theorem: positive for a closed mesh with outward CCW faces.
  let v = 0
  const p = m.positions
  const ix = m.indices!
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3
    const b = ix[i + 1] * 3
    const c = ix[i + 2] * 3
    v += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6
  }
  return v
}

test('rectangle extrusion: closed, outward, exact volume, deterministic', () => {
  const m = extrudeContours([rectContour(2, 1)], 0.5)
  assert.ok(Math.abs(volume(m) - 1) < 1e-12) // 2*1*0.5
  assert.deepEqual(extrudeContours([rectContour(2, 1)], 0.5), m)
  assert.equal(m.indices!.length / 3, 2 + 2 + 8) // caps + 4 side quads
})

test('winding of the input does not matter', () => {
  const r = rectContour(1, 1)
  assert.ok(Math.abs(volume(extrudeContours([[...r].reverse()], 1)) - 1) < 1e-12)
})

test('a hole (glyph "O") subtracts its volume, in either winding', () => {
  const outer = rectContour(4, 4)
  const hole = rectContour(2, 2)
  for (const h of [hole, [...hole].reverse()]) {
    const m = extrudeContours([outer, h], 1)
    assert.ok(Math.abs(volume(m) - 12) < 1e-9, String(volume(m))) // 16 - 4
  }
})

test('nested island inside a hole is solid again; two holes work', () => {
  const m = extrudeContours([rectContour(10, 10), rectContour(6, 6), rectContour(2, 2)], 1)
  assert.ok(Math.abs(volume(m) - (100 - 36 + 4)) < 1e-9)
  const two = extrudeContours(
    [rectContour(10, 4), rectContour(2, 2).map((p): Pt => [p[0] - 2.5, p[1]]), rectContour(2, 2).map((p): Pt => [p[0] + 2.5, p[1]])],
    1
  )
  assert.ok(Math.abs(volume(two) - (40 - 8)) < 1e-9)
})

test('curved outlines: ellipse area, path flattening of quad/cubic/close', () => {
  const e = extrudeContours([ellipseContour(1, 1, 64)], 1)
  assert.ok(Math.abs(volume(e) - 0.5 * 64 * Math.sin((2 * Math.PI) / 64)) < 1e-9)
  const c = flattenPath([
    { c: 'M', p: [0, 0] },
    { c: 'Q', p1: [1, 2], p: [2, 0] },
    { c: 'C', p1: [2, -1], p2: [0, -1], p: [0, 0] },
    { c: 'Z' }
  ])
  assert.equal(c.length, 1)
  assert.equal(c[0].length, 1 + 2 * EXTRUDE_LIMITS.curveSegments)
  assert.ok(volume(extrudeContours(c, 1)) > 0)
})

test('bad input is refused with a reason', () => {
  assert.throws(() => extrudeContours([rectContour(1, 1)], 0), /depth/)
  assert.throws(() => extrudeContours([], 1), /contours/)
  assert.throws(() => extrudeContours([[[0, 0], [1, 1]]], 1), /3 points/)
  assert.throws(() => extrudeContours([[[0, 0], [NaN, 1], [1, 0]]], 1), /NaN/)
  const big = ellipseContour(1, 1, EXTRUDE_LIMITS.maxPoints + 1)
  assert.throws(() => extrudeContours([big], 1), /outline points/)
  // bow-tie (self-intersecting) must not hang or return garbage silently
  try {
    extrudeContours([[[0, 0], [2, 2], [2, 0], [0, 2]]], 1)
  } catch (e) {
    assert.match((e as Error).message, /triangulated/)
  }
})

test('extruded mesh validates and renders as a lit solid through the existing CPU path', () => {
  const mesh = extrudeContours([rectContour(2, 2), rectContour(1, 1)], 0.5)
  const scene: Scene3D = {
    layers: [{ id: 'a', transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }, meshId: 'x' }],
    meshes: { x: mesh },
    camera: { transform: { position: [0, 0, 5], rotation: [0, 0, 0], scale: [1, 1, 1] }, fovDeg: 40, sensorHeightMm: 24, near: 0.1, far: 50 },
    lights: [{ id: 'sun', kind: 'parallel', color: [1, 1, 1], intensity: Math.PI, transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }, range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false }]
  }
  assert.equal(validateScene(scene).ok, true)
  const r = renderCpu(evalScene(scene, 0), { width: 32, height: 32 })
  const at = (x: number, y: number): number => r.data[(y * 32 + x) * 4 + 3]
  assert.equal(at(16, 16), 0) // the hole shows the (transparent) background
  assert.equal(at(16, 9), 255) // the frame ring is solid
})
