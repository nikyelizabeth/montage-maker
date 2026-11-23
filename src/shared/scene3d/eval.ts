/** Evaluate a scene at time t: sample existing keyframe tracks, resolve parenting, build the view. Pure. */
import { sampleKeys } from '../montage/keyframes'
import { focalFromFov, fovFromFocal, fromTRS, invert, mul, normalize, transformDir, transformPoint, DEG } from './math'
import type { EvaluatedLayer, EvaluatedScene, Scene3D, Transform3D, Vec3 } from './types'
import { validateScene } from './validate'

export class Scene3DError extends Error {
  readonly reasons: string[]
  constructor(reasons: string[]) {
    super(`Invalid 3D scene: ${reasons[0] ?? 'unknown'}`)
    this.name = 'Scene3DError'
    this.reasons = reasons
  }
}

const AXES = ['x', 'y', 'z'] as const

function sampleTransform(scene: Scene3D, prefix: string, t: Transform3D, time: number): Transform3D {
  const ch = (name: string, i: number, base: number): number => sampleKeys(scene.tracks?.[`${prefix}.${name}.${AXES[i]}`], time, base)
  return {
    position: [ch('position', 0, t.position[0]), ch('position', 1, t.position[1]), ch('position', 2, t.position[2])],
    rotation: [ch('rotation', 0, t.rotation[0]), ch('rotation', 1, t.rotation[1]), ch('rotation', 2, t.rotation[2])],
    scale: [ch('scale', 0, t.scale[0]), ch('scale', 1, t.scale[1]), ch('scale', 2, t.scale[2])]
  }
}

export function evalScene(scene: Scene3D, time: number): EvaluatedScene {
  const v = validateScene(scene)
  if (!v.ok) throw new Scene3DError(v.errors)

  const byId = new Map(scene.layers.map((l) => [l.id, l]))
  const worldCache = new Map<string, Float64Array>()
  const worldOf = (id: string): Float64Array => {
    const hit = worldCache.get(id)
    if (hit) return hit
    const l = byId.get(id)!
    const local = fromTRS(sampleTransform(scene, id, l.transform, time))
    const w = l.parent !== undefined ? mul(worldOf(l.parent), local) : local
    worldCache.set(id, w)
    return w
  }
  const layers: EvaluatedLayer[] = scene.layers.map((layer) => ({
    layer,
    world: worldOf(layer.id),
    visible: layer.visible !== false && sampleKeys(scene.tracks?.[`${layer.id}.opacity`], time, 1) > 0
  }))

  const c = scene.camera
  const camT = sampleTransform(scene, 'camera', { ...c.transform, scale: [1, 1, 1] }, time)
  camT.scale = [1, 1, 1]
  const camWorld = fromTRS(camT)
  const view = invert(camWorld)
  if (!view) throw new Scene3DError(['camera transform is singular'])
  const fovDeg = sampleKeys(scene.tracks?.['camera.fovDeg'], time, c.fovDeg)
  const focalMm = c.focalLengthMm !== undefined ? sampleKeys(scene.tracks?.['camera.focalLengthMm'], time, c.focalLengthMm) : undefined
  const fovYRad = focalMm !== undefined ? fovFromFocal(focalMm, c.sensorHeightMm) : fovDeg * DEG
  const dof = c.dof
    ? {
        focusDistance: sampleKeys(scene.tracks?.['camera.focusDistance'], time, c.dof.focusDistance),
        fStop: sampleKeys(scene.tracks?.['camera.fStop'], time, c.dof.fStop)
      }
    : undefined

  const lights = scene.lights.map((light) => {
    const lt = sampleTransform(scene, `light:${light.id}`, light.transform, time)
    const m = fromTRS({ ...lt, scale: [1, 1, 1] })
    const dir = normalize(transformDir(m, [0, 0, -1])) as Vec3
    return {
      light,
      intensity: sampleKeys(scene.tracks?.[`light:${light.id}.intensity`], time, light.intensity),
      position: transformPoint(m, [0, 0, 0]),
      direction: dir
    }
  })

  return {
    time,
    layers,
    view,
    cameraPosition: transformPoint(camWorld, [0, 0, 0]),
    fovYRad,
    near: c.near,
    far: c.far,
    sensorHeightMm: c.sensorHeightMm,
    focalLengthMm: focalFromFov(fovYRad, c.sensorHeightMm),
    dof,
    lights,
    meshes: scene.meshes
  }
}
