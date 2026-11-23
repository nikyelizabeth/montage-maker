import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromTRS, transformDir, normalize, sub } from '../src/shared/scene3d/math'
import { SCENE3D_LIMITS } from '../src/shared/scene3d/limits'
import type { Scene3D } from '../src/shared/scene3d/types'
import { addLight, cameraFromOrbit, defaultCamera, dollyCamera, hexToLinear, linearToHex, orbitCamera, orbitOf, removeLight, resetCamera, setDof, setFov, withMaterial } from '../src/renderer/src/components/scene3d/sceneEdit'

const scene = (): Scene3D => ({
  layers: [{ id: 'a', meshId: 'm', transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] } }],
  meshes: { m: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0] } },
  camera: defaultCamera(),
  lights: []
})

/** Unit vector from the camera to the target, and the camera's own forward (-Z) in world space. */
function aim(cam: ReturnType<typeof defaultCamera>): { want: number[]; got: number[] } {
  const f = transformDir(fromTRS({ ...cam.transform, scale: [1, 1, 1] }), [0, 0, -1])
  const want = normalize(sub([0, 0, 0], cam.transform.position))
  return { want, got: [f[0], f[1], f[2]] }
}

test('orbit keeps the camera looking at the target for every yaw/pitch', () => {
  for (const yaw of [-170, -90, -30, 0, 45, 90, 135, 180]) {
    for (const pitch of [-80, -30, 0, 20, 60, 85]) {
      const cam = cameraFromOrbit(defaultCamera(), yaw, pitch, 5)
      const { want, got } = aim(cam)
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(want[i] - got[i]) < 1e-9, `yaw ${yaw} pitch ${pitch} axis ${i}: ${want[i]} vs ${got[i]}`)
      assert.ok(Math.abs(Math.hypot(...cam.transform.position) - 5) < 1e-9)
    }
  }
})

test('orbitOf inverts cameraFromOrbit and drag keeps the distance', () => {
  const c = cameraFromOrbit(defaultCamera(), 40, 25, 6)
  const o = orbitOf(c)
  assert.ok(Math.abs(o.yaw - 40) < 1e-9 && Math.abs(o.pitch - 25) < 1e-9 && Math.abs(o.dist - 6) < 1e-9)
  const d = orbitCamera(c, 10, 5)
  assert.ok(Math.abs(orbitOf(d).dist - 6) < 1e-9)
  assert.ok(Math.abs(orbitOf(d).pitch - 30) < 1e-9)
})

test('pitch is clamped short of the poles; dolly stays inside the clip planes', () => {
  const up = orbitCamera(defaultCamera(), 0, 1000)
  assert.ok(orbitOf(up).pitch <= 85 + 1e-9)
  let c = defaultCamera()
  for (let i = 0; i < 200; i++) c = dollyCamera(c, 0.5)
  assert.ok(orbitOf(c).dist >= c.near * 2 - 1e-9)
  for (let i = 0; i < 200; i++) c = dollyCamera(c, 2)
  assert.ok(orbitOf(c).dist <= c.far * 0.5 + 1e-9)
})

test('edits return new scenes and never mutate the input', () => {
  const s = scene()
  const frozen = JSON.stringify(s)
  const t1 = resetCamera(orbitCamera(s.camera, 30, 10) && { ...s, camera: orbitCamera(s.camera, 30, 10) })
  const t2 = setFov({ ...s, camera: { ...s.camera, focalLengthMm: 35 } }, 60)
  assert.equal(t2.camera.focalLengthMm, undefined)
  assert.equal(t2.camera.fovDeg, 60)
  assert.deepEqual(t1.camera.transform.position, [0, 0, 4])
  const d = setDof(s, { focusDistance: 3, fStop: 2.8 })
  assert.equal(d.camera.dof?.fStop, 2.8)
  assert.equal(setDof(d, null).camera.dof, undefined)
  const m = withMaterial(s, 'a', { metallic: 1 })
  assert.equal(m.layers[0].material?.metallic, 1)
  assert.equal(s.layers[0].material, undefined)
  assert.equal(JSON.stringify(s), frozen)
})

test('lights: unique ids, limit is refused (null), removal', () => {
  let s: Scene3D | null = scene()
  for (let i = 0; i < SCENE3D_LIMITS.maxLights; i++) s = addLight(s!, 'point')
  assert.ok(s)
  assert.equal(new Set(s!.lights.map((l) => l.id)).size, SCENE3D_LIMITS.maxLights)
  assert.equal(addLight(s!, 'spot'), null)
  assert.equal(removeLight(s!, 'light1').lights.length, SCENE3D_LIMITS.maxLights - 1)
})

test('colour round trip linear <-> sRGB hex', () => {
  assert.equal(linearToHex([1, 1, 1]), '#ffffff')
  assert.equal(linearToHex([0, 0, 0]), '#000000')
  const lin = hexToLinear('#336699')!
  assert.equal(linearToHex(lin), '#336699')
  assert.equal(hexToLinear('nope'), null)
})
