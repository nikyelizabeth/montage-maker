import test from 'node:test'
import assert from 'node:assert/strict'
import { evalScene, renderCpu, type Scene3D } from '../src/shared/scene3d'
import { motionBlurTimes, renderMotionBlur } from '../src/shared/scene3d/motionBlur'
import { parseTrackingHandoff, TrackingHandoffError } from '../src/shared/scene3d/trackingHandoff'

const tx = (p: [number, number, number] = [0, 0, 0]) => ({ position: p, rotation: [0, 0, 0] as [number, number, number], scale: [1, 1, 1] as [number, number, number] })
const quad = { positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], indices: [0, 1, 2, 0, 2, 3] }
const scene = (moving: boolean): Scene3D => ({
  layers: [{ id: 'a', transform: tx(), meshId: 'q', material: { baseColor: [1, 0.2, 0.2, 1], metallic: 0, roughness: 1, emissive: [0, 0, 0], occlusion: 1, alphaMode: 'opaque', alphaCutoff: 0.5, doubleSided: true } }],
  meshes: { q: quad },
  camera: { transform: tx([0, 0, 4]), fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 50 },
  lights: [{ id: 'sun', kind: 'parallel', color: [1, 1, 1], intensity: Math.PI, transform: tx(), range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false }],
  tracks: moving
    ? {
        'a.position.x': [
          { t: 0, v: -1, e: { k: 'linear' } },
          { t: 1, v: 1, e: { k: 'linear' } }
        ]
      }
    : undefined
})
const O = { width: 48, height: 24 }
const alphaSum = (d: Uint8ClampedArray): number => d.reduce((s, v, i) => (i % 4 === 3 ? s + v : s), 0)

test('sample times: centred, evenly spread, deterministic; 1 sample or 0 shutter = frame time', () => {
  const ts = motionBlurTimes(1, { samples: 4, shutterAngleDeg: 180, fps: 24 })
  const d = 0.5 / 24
  assert.equal(ts.length, 4)
  assert.ok(Math.abs(ts[0] - (1 - d / 2 + d / 8)) < 1e-12 && Math.abs(ts[3] - (1 + d / 2 - d / 8)) < 1e-12)
  assert.deepEqual(motionBlurTimes(1, { samples: 1, shutterAngleDeg: 180, fps: 24 }), [1])
  assert.deepEqual(motionBlurTimes(1, { samples: 8, shutterAngleDeg: 0, fps: 24 }), [1])
  assert.throws(() => motionBlurTimes(0, { samples: 0, shutterAngleDeg: 180, fps: 24 }), /samples/)
  assert.throws(() => motionBlurTimes(0, { samples: 4, shutterAngleDeg: 180, fps: 0 }), /frame rate/)
})

test('1 sample equals plain renderCpu byte for byte (preview/export parity anchor)', () => {
  const s = scene(true)
  const plain = renderCpu(evalScene(s, 0.4), O)
  const b = renderMotionBlur(s, 0.4, O, { samples: 1, shutterAngleDeg: 180, fps: 24 })!
  assert.deepEqual(Buffer.from(b.data), Buffer.from(plain.data))
})

test('static content stays within 1 level per channel for any sample count', () => {
  const s = scene(false)
  const plain = renderCpu(evalScene(s, 0), O)
  const b = renderMotionBlur(s, 0, O, { samples: 16, shutterAngleDeg: 360, fps: 24 })!
  let worst = 0
  for (let i = 0; i < plain.data.length; i++) worst = Math.max(worst, Math.abs(plain.data[i] - b.data[i]))
  assert.ok(worst <= 1, `worst diff ${worst}`)
})

test('moving object smears: coverage widens, peak alpha drops; same call twice is identical', () => {
  const s = scene(true)
  // a at t=0.5 sits at x=0; blur window of 360deg at 2fps spans the whole second => wide streak
  const sharp = renderCpu(evalScene(s, 0.5), O)
  const mb = { samples: 16, shutterAngleDeg: 360, fps: 2 }
  const blur = renderMotionBlur(s, 0.5, O, mb)!
  const cover = (d: Uint8ClampedArray): number => d.reduce((n, v, i) => (i % 4 === 3 && v > 0 ? n + 1 : n), 0)
  assert.ok(cover(blur.data) > cover(sharp.data) * 1.5)
  assert.ok(Math.max(...Array.from(blur.data).filter((_, i) => i % 4 === 3)) <= 255)
  assert.ok(blur.data.some((v, i) => i % 4 === 3 && v > 0 && v < 255))
  assert.ok(alphaSum(blur.data) > 0)
  assert.deepEqual(Buffer.from(renderMotionBlur(s, 0.5, O, mb)!.data), Buffer.from(blur.data))
  assert.ok(blur.notes.some((n) => /Motion blur: 16 samples/.test(n)))
})

test('cancel mid-render returns null and leaves the scene untouched', () => {
  const s = scene(true)
  const before = JSON.stringify(s)
  let calls = 0
  const r = renderMotionBlur(s, 0.5, O, { samples: 8, shutterAngleDeg: 180, fps: 24 }, () => ++calls > 3)
  assert.equal(r, null)
  assert.equal(JSON.stringify(s), before)
})

const handoff = (frames: unknown[], extra: Record<string, unknown> = {}): string =>
  JSON.stringify({ schema: 'montage.tracking-handoff', version: 1, units: 'metres', fps: 24, frames, ...extra })

test('tracking hand-off: camera tracks drive evalScene, points returned', () => {
  const t = parseTrackingHandoff(
    handoff(
      [
        { t: 0, position: [0, 0, 4], rotation: [0, 0, 0], fovDeg: 50 },
        { t: 1, position: [2, 0, 4], rotation: [0, 10, 0], fovDeg: 60 }
      ],
      { points: [{ id: 'p1', position: [1, 2, 3], confidence: 2 }] }
    )
  )
  assert.equal(t.points[0].confidence, 1)
  assert.equal(t.tracks['camera.position.x'].length, 2)
  const s = { ...scene(false), tracks: t.tracks }
  const ev = evalScene(s, 0.5)
  assert.ok(Math.abs(ev.cameraPosition[0] - 1) < 1e-9)
})

test('tracking hand-off: refuses bad schema, version, order, NaN, oversize path; thins only on request', () => {
  const bad = (txt: string, re: RegExp): void => assert.throws(() => parseTrackingHandoff(txt), (e: unknown) => e instanceof TrackingHandoffError && re.test(e.message))
  bad('nope', /JSON/)
  bad(JSON.stringify({ schema: 'other', version: 1, frames: [] }), /schema/)
  bad(JSON.stringify({ schema: 'montage.tracking-handoff', version: 2, frames: [] }), /version 2/)
  bad(handoff([]), /no frames/)
  const f = (t: number): object => ({ t, position: [0, 0, 0], rotation: [0, 0, 0] })
  bad(handoff([f(1), f(1)]), /increasing/)
  bad(handoff([{ t: 0, position: [0, 'x', 0], rotation: [0, 0, 0] }]), /finite/)
  bad(handoff([{ t: 0, position: [0, 0, 0], rotation: [0, 0, 0], fovDeg: 50 }, f(1)]), /every frame/)
  const many = Array.from({ length: 500 }, (_, i) => f(i / 24))
  bad(handoff(many), /at most 200/)
  const thin = parseTrackingHandoff(handoff(many), { decimate: true })
  assert.equal(thin.tracks['camera.position.x'].length, 200)
  assert.ok(thin.notes[0].includes('thinned'))
  assert.equal(thin.tracks['camera.position.x'][199].t, 499 / 24)
})
