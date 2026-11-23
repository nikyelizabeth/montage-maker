/**
 * Pure edits for the 3D viewport and inspector (3D-UI). No React, no DOM: every function returns a NEW scene and never
 * mutates its input, so the caller stores the result in the layer's `threeD` through the normal undoable `setLayer`.
 * Conventions: metres, degrees, right-handed, +Y up, camera looks down its local -Z (see src/shared/scene3d/README.md).
 */
import { SCENE3D_LIMITS } from '../../../../shared/scene3d/limits'
import type { Camera3D, Light3D, LightKind, Material, Scene3D, Vec3 } from '../../../../shared/scene3d/types'

const RAD = Math.PI / 180
const DEG = 180 / Math.PI

export const ORIGIN: Vec3 = [0, 0, 0]
/** Pitch is held short of the poles so the Euler decomposition never flips. */
export const MAX_PITCH_DEG = 85

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)

/** The pose of a freshly imported scene (same as `stageModelAsScene`): 4 m in front of the origin. */
export function defaultCamera(): Camera3D {
  return { transform: { position: [0, 0, 4], rotation: [0, 0, 0], scale: [1, 1, 1] }, fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 100 }
}

/** Orbit state of the camera around `target`: yaw about +Y, pitch (elevation, up positive) and distance. */
export function orbitOf(cam: Camera3D, target: Vec3 = ORIGIN): { yaw: number; pitch: number; dist: number } {
  const [x, y, z] = [cam.transform.position[0] - target[0], cam.transform.position[1] - target[1], cam.transform.position[2] - target[2]]
  const dist = Math.hypot(x, y, z)
  if (dist < 1e-9) return { yaw: 0, pitch: 0, dist: 0 }
  return { yaw: Math.atan2(x, z) * DEG, pitch: Math.asin(clamp(y / dist, -1, 1)) * DEG, dist }
}

/** Camera pose looking at `target` from the given orbit (Euler XYZ = Rx*Ry*Rz, solved for a turntable rotation Ry(yaw)*Rx(-pitch)). */
export function cameraFromOrbit(cam: Camera3D, yawDeg: number, pitchDeg: number, dist: number, target: Vec3 = ORIGIN): Camera3D {
  const th = yawDeg * RAD
  const ph = clamp(pitchDeg, -MAX_PITCH_DEG, MAX_PITCH_DEG) * RAD
  const a = -ph
  const position: Vec3 = [target[0] + dist * Math.sin(th) * Math.cos(ph), target[1] + dist * Math.sin(ph), target[2] + dist * Math.cos(th) * Math.cos(ph)]
  const rotation: Vec3 = [
    Math.atan2(Math.sin(a), Math.cos(th) * Math.cos(a)) * DEG,
    Math.asin(clamp(Math.sin(th) * Math.cos(a), -1, 1)) * DEG,
    Math.atan2(-Math.sin(th) * Math.sin(a), Math.cos(th)) * DEG
  ]
  return { ...cam, transform: { ...cam.transform, position, rotation } }
}

/** Drag-orbit: dx/dy in degrees (right drag turns the camera round the subject, down drag raises it). */
export function orbitCamera(cam: Camera3D, dxDeg: number, dyDeg: number, target: Vec3 = ORIGIN): Camera3D {
  const o = orbitOf(cam, target)
  return cameraFromOrbit(cam, o.yaw - dxDeg, o.pitch + dyDeg, o.dist || 4, target)
}

/** Dolly toward (factor < 1) or away from (factor > 1) the target, kept inside the clip planes. */
export function dollyCamera(cam: Camera3D, factor: number, target: Vec3 = ORIGIN): Camera3D {
  const o = orbitOf(cam, target)
  const dist = clamp((o.dist || 4) * factor, Math.max(cam.near * 2, 0.05), Math.max(cam.far * 0.5, cam.near * 4))
  return cameraFromOrbit(cam, o.yaw, o.pitch, dist, target)
}

export function resetCamera(scene: Scene3D): Scene3D {
  return { ...scene, camera: { ...defaultCamera(), dof: scene.camera.dof, sensorHeightMm: scene.camera.sensorHeightMm } }
}

export function withCamera(scene: Scene3D, patch: Partial<Camera3D>): Scene3D {
  return { ...scene, camera: { ...scene.camera, ...patch } }
}

/** Field of view edits drop a focal length override so the control the user touched is the one that applies. */
export function setFov(scene: Scene3D, fovDeg: number): Scene3D {
  const { focalLengthMm: _drop, ...cam } = scene.camera
  return { ...scene, camera: { ...cam, fovDeg: clamp(fovDeg, 5, 170) } }
}

export function setDof(scene: Scene3D, dof: { focusDistance: number; fStop: number } | null): Scene3D {
  const { dof: _old, ...cam } = scene.camera
  return { ...scene, camera: dof ? { ...cam, dof: { focusDistance: clamp(dof.focusDistance, 0.01, 10000), fStop: clamp(dof.fStop, 0.5, 64) } } : cam }
}

export const LIGHT_KINDS: { value: LightKind; label: string }[] = [
  { value: 'parallel', label: 'Sun (parallel)' },
  { value: 'point', label: 'Point' },
  { value: 'spot', label: 'Spot' },
  { value: 'ambient', label: 'Ambient' }
]

const nextLightId = (lights: readonly Light3D[]): string => {
  const used = new Set(lights.map((l) => l.id))
  for (let i = lights.length + 1; ; i++) if (!used.has(`light${i}`)) return `light${i}`
}

/** Adds a light, or returns null at the scene limit (the caller says so; nothing is dropped silently). */
export function addLight(scene: Scene3D, kind: LightKind): Scene3D | null {
  if (scene.lights.length >= SCENE3D_LIMITS.maxLights) return null
  const light: Light3D = {
    id: nextLightId(scene.lights),
    kind,
    color: [1, 1, 1],
    intensity: kind === 'parallel' ? Math.PI : kind === 'ambient' ? 0.3 : 20,
    transform: { position: kind === 'point' || kind === 'spot' ? [2, 3, 3] : [0, 0, 0], rotation: kind === 'spot' ? [-35, 30, 0] : [0, 0, 0], scale: [1, 1, 1] },
    range: 0,
    spotAngleDeg: 45,
    spotBlend: 0.2,
    castShadow: false
  }
  return { ...scene, lights: [...scene.lights, light] }
}

export function removeLight(scene: Scene3D, id: string): Scene3D {
  return { ...scene, lights: scene.lights.filter((l) => l.id !== id) }
}

export function withLight(scene: Scene3D, id: string, patch: Partial<Light3D>): Scene3D {
  return { ...scene, lights: scene.lights.map((l) => (l.id === id ? { ...l, ...patch } : l)) }
}

export function withLightPosition(scene: Scene3D, id: string, axis: 0 | 1 | 2, v: number): Scene3D {
  return { ...scene, lights: scene.lights.map((l) => (l.id === id ? { ...l, transform: { ...l.transform, position: l.transform.position.map((p, i) => (i === axis ? v : p)) as Vec3 } } : l)) }
}

/** Layers of the scene that carry a material (what the Material section lists). */
export function materialLayers(scene: Scene3D): { id: string; name: string }[] {
  return scene.layers.filter((l) => l.meshId != null).map((l) => ({ id: l.id, name: l.name || l.id }))
}

export function withMaterial(scene: Scene3D, layerId: string, patch: Partial<Material>): Scene3D {
  return {
    ...scene,
    layers: scene.layers.map((l) => (l.id === layerId ? { ...l, material: { ...(l.material ?? DEFAULT_MATERIAL_COPY), ...patch } } : l))
  }
}

const DEFAULT_MATERIAL_COPY: Material = { baseColor: [0.8, 0.8, 0.8, 1], metallic: 0, roughness: 0.5, emissive: [0, 0, 0], occlusion: 1, alphaMode: 'opaque', alphaCutoff: 0.5, doubleSided: false }

/** `#rrggbb` (sRGB) for a linear 0..1 colour, and back. The inspector shows sRGB hex; the scene stores linear. */
const toSrgb = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
export function linearToHex(c: readonly number[]): string {
  return '#' + [0, 1, 2].map((i) => Math.round(clamp(toSrgb(clamp(c[i] ?? 0, 0, 1)), 0, 1) * 255).toString(16).padStart(2, '0')).join('')
}
export function hexToLinear(hex: string): Vec3 | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  return m ? [toLinear(parseInt(m[1], 16) / 255), toLinear(parseInt(m[2], 16) / 255), toLinear(parseInt(m[3], 16) / 255)] : null
}

/** Material features the importer saw but the renderer does not draw, for the honest note in the inspector. */
export function unsupportedNotes(scene: Scene3D): string[] {
  const out = new Set<string>()
  for (const l of scene.layers) for (const n of l.material?.unsupported ?? []) out.add(n)
  return [...out]
}
