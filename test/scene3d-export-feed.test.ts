import test from 'node:test'
import assert from 'node:assert/strict'
import { evalScene, renderCpu, type Scene3D } from '../src/shared/scene3d'
import { renderMotionBlur } from '../src/shared/scene3d/motionBlur'
import { feedFrames, renderFeedFrame, type FeedOptions } from '../src/shared/scene3d/frameFeed'

const tx = (p: [number, number, number] = [0, 0, 0]) => ({ position: p, rotation: [0, 0, 0] as [number, number, number], scale: [1, 1, 1] as [number, number, number] })
const scene: Scene3D = {
  layers: [{ id: 'a', transform: tx(), meshId: 'q', material: { baseColor: [1, 0.2, 0.2, 1], metallic: 0, roughness: 1, emissive: [0, 0, 0], occlusion: 1, alphaMode: 'opaque', alphaCutoff: 0.5, doubleSided: true } }],
  meshes: { q: { positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], indices: [0, 1, 2, 0, 2, 3] } },
  camera: { transform: tx([0, 0, 4]), fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 50 },
  lights: [{ id: 'sun', kind: 'parallel', color: [1, 1, 1], intensity: Math.PI, transform: tx(), range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false }],
  tracks: {
    'a.position.x': [
      { t: 0, v: -1, e: { k: 'linear' } },
      { t: 1, v: 1, e: { k: 'linear' } }
    ]
  }
}
const base: FeedOptions = { width: 48, height: 24, fps: 24 }
const blur: FeedOptions = { ...base, motionBlur: { samples: 4, shutterAngleDeg: 180 } }

test('preview frame == export frame bytes (motion blur on)', () => {
  const preview = renderFeedFrame(scene, 6, blur)!
  const [exported] = [...feedFrames(scene, 6, 1, blur)]
  assert.deepEqual(Buffer.from(exported), Buffer.from(preview.data))
  // And it is the shared renderer, not a copy of it.
  const direct = renderMotionBlur(scene, 6 / 24, { width: 48, height: 24 }, { samples: 4, shutterAngleDeg: 180, fps: 24 })!
  assert.deepEqual(Buffer.from(exported), Buffer.from(direct.data))
})

test('blur off renders the plain CPU frame byte for byte', () => {
  const f = renderFeedFrame(scene, 6, base)!
  assert.deepEqual(Buffer.from(f.data), Buffer.from(renderCpu(evalScene(scene, 6 / 24), { width: 48, height: 24 }).data))
  const one = renderFeedFrame(scene, 6, { ...base, motionBlur: { samples: 1, shutterAngleDeg: 180 } })!
  assert.deepEqual(Buffer.from(one.data), Buffer.from(f.data))
})

test('blur differs from the sharp frame on moving content', () => {
  const sharpF = renderFeedFrame(scene, 6, base)!
  const blurred = renderFeedFrame(scene, 6, blur)!
  assert.notDeepEqual(Buffer.from(blurred.data), Buffer.from(sharpF.data))
})

test('cancel mid-render returns null; cancel between frames ends the feed without a partial frame; scene untouched', () => {
  const snapshot = JSON.stringify(scene)
  let polls = 0
  assert.equal(renderFeedFrame(scene, 6, blur, () => ++polls > 2), null)
  const got: Uint8ClampedArray[] = []
  let frames = 0
  for (const f of feedFrames(scene, 0, 10, base, () => frames >= 3)) {
    got.push(f)
    frames++
  }
  assert.equal(got.length, 3)
  assert.ok(got.every((f) => f.length === 48 * 24 * 4))
  assert.equal(JSON.stringify(scene), snapshot)
})
