/** Validation: every refusal carries a reason a user can read. Nothing is clamped or truncated silently. */
import { SCENE3D_LIMITS as L } from './limits'
import type { RenderOptions, Scene3D, Transform3D } from './types'

export interface ValidationResult {
  ok: boolean
  errors: string[]
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const vecOk = (v: unknown, n: number): boolean => Array.isArray(v) && v.length === n && v.every(finite)
const transformOk = (t: Transform3D | undefined): boolean => !!t && vecOk(t.position, 3) && vecOk(t.rotation, 3) && vecOk(t.scale, 3)

type Err = (m: string) => void

function checkMeshes(scene: Scene3D, meshNames: string[], err: Err): void {
  let verts = 0
  let tris = 0
  for (const name of meshNames) {
    const m = scene.meshes[name]
    if (!Array.isArray(m.positions) || m.positions.length % 3 !== 0 || !m.positions.every(finite)) {
      err(`mesh ${name}: positions must be finite xyz triples`)
      continue
    }
    const nv = m.positions.length / 3
    verts += nv
    if (m.normals && (m.normals.length !== m.positions.length || !m.normals.every(finite))) err(`mesh ${name}: normals must match positions`)
    if (m.uvs && (m.uvs.length !== nv * 2 || !m.uvs.every(finite))) err(`mesh ${name}: uvs must be two per vertex`)
    if (m.indices) {
      if (m.indices.length % 3 !== 0) err(`mesh ${name}: indices must be triangle triples`)
      else if (!m.indices.every((i) => Number.isInteger(i) && i >= 0 && i < nv)) err(`mesh ${name}: index out of range`)
      tris += Math.floor(m.indices.length / 3)
    } else {
      if (nv % 3 !== 0) err(`mesh ${name}: without indices the vertex count must be a multiple of 3`)
      tris += Math.floor(nv / 3)
    }
  }
  if (verts > L.maxVerticesTotal) err(`too many vertices (${verts} > ${L.maxVerticesTotal})`)
  if (tris > L.maxTrianglesTotal) err(`too many triangles (${tris} > ${L.maxTrianglesTotal})`)
}

function checkLayerMaterial(l: Scene3D['layers'][number], err: Err): void {
  const m = l.material
  if (!m) return
  if (!vecOk(m.baseColor, 4) || !vecOk(m.emissive, 3) || !finite(m.metallic) || !finite(m.roughness) || !finite(m.occlusion)) err(`layer ${l.id}: material values must be finite`)
  for (const t of [m.baseColorTexture, m.normalTexture]) {
    if (!t) continue
    if (!(t.width > 0 && t.height > 0) || t.width > L.maxTextureDim || t.height > L.maxTextureDim || t.data.length !== t.width * t.height * 4) err(`layer ${l.id}: bad texture size`)
  }
}

function checkLayers(scene: Scene3D, err: Err): void {
  const ids = new Set<string>()
  for (const l of scene.layers) {
    if (typeof l.id !== 'string' || !l.id) err('layer without id')
    else if (ids.has(l.id)) err(`duplicate layer id ${l.id}`)
    ids.add(l.id)
    if (!transformOk(l.transform)) err(`layer ${l.id}: transform must be finite`)
    if (l.meshId !== undefined && !scene.meshes?.[l.meshId]) err(`layer ${l.id}: unknown mesh ${l.meshId}`)
    checkLayerMaterial(l, err)
  }
  for (const l of scene.layers) {
    if (l.parent !== undefined && !ids.has(l.parent)) err(`layer ${l.id}: unknown parent ${l.parent}`)
  }
  // parent cycles
  const byId = new Map(scene.layers.map((l) => [l.id, l]))
  for (const l of scene.layers) {
    const seen = new Set<string>()
    let cur: string | undefined = l.id
    while (cur !== undefined) {
      if (seen.has(cur)) {
        err(`parent cycle at layer ${l.id}`)
        break
      }
      seen.add(cur)
      cur = byId.get(cur)?.parent
    }
  }
}

function checkCamera(c: Scene3D['camera'], err: Err): void {
  if (!c || !transformOk(c.transform)) {
    err('camera transform must be finite')
    return
  }
  if (!(finite(c.fovDeg) && c.fovDeg > 0 && c.fovDeg < 180)) err('camera fovDeg must be between 0 and 180')
  if (c.focalLengthMm !== undefined && !(finite(c.focalLengthMm) && c.focalLengthMm > 0)) err('camera focalLengthMm must be positive')
  if (!(finite(c.sensorHeightMm) && c.sensorHeightMm > 0)) err('camera sensorHeightMm must be positive')
  if (!(finite(c.near) && c.near > 0 && finite(c.far) && c.far > c.near)) err('camera needs 0 < near < far')
  if (c.dof && !(finite(c.dof.focusDistance) && c.dof.focusDistance > 0 && finite(c.dof.fStop) && c.dof.fStop > 0)) err('camera dof needs positive focusDistance and fStop')
}

function checkLights(lights: NonNullable<Scene3D['lights']>, err: Err): void {
  const lightIds = new Set<string>()
  for (const li of lights) {
    if (lightIds.has(li.id)) err(`duplicate light id ${li.id}`)
    lightIds.add(li.id)
    if (!['point', 'spot', 'ambient', 'parallel'].includes(li.kind)) err(`light ${li.id}: unknown kind ${String(li.kind)}`)
    if (!vecOk(li.color, 3) || !finite(li.intensity) || li.intensity < 0 || !transformOk(li.transform)) err(`light ${li.id}: values must be finite, intensity >= 0`)
    if (li.kind === 'spot' && !(li.spotAngleDeg > 0 && li.spotAngleDeg <= 180)) err(`light ${li.id}: spot angle must be in (0, 180]`)
  }
}

export function validateScene(scene: Scene3D): ValidationResult {
  const errors: string[] = []
  const err: Err = (m) => {
    if (errors.length < 50) errors.push(m)
  }
  if (!Array.isArray(scene.layers)) return { ok: false, errors: ['layers must be an array'] }
  if (scene.layers.length > L.maxLayers) err(`too many 3D layers (${scene.layers.length} > ${L.maxLayers})`)
  const lights = Array.isArray(scene.lights) ? scene.lights : []
  if (lights.length > L.maxLights) err(`too many lights (${lights.length} > ${L.maxLights})`)
  const meshNames = Object.keys(scene.meshes ?? {})
  if (meshNames.length > L.maxMeshes) err(`too many meshes (${meshNames.length} > ${L.maxMeshes})`)
  checkMeshes(scene, meshNames, err)
  checkLayers(scene, err)
  checkCamera(scene.camera, err)
  checkLights(lights, err)
  for (const [path, keys] of Object.entries(scene.tracks ?? {})) {
    if (!Array.isArray(keys) || keys.length > L.maxTrackKeys || !keys.every((k) => finite(k.t) && finite(k.v))) err(`track ${path}: invalid or more than ${L.maxTrackKeys} keys`)
  }
  return { ok: errors.length === 0, errors }
}

export function validateRenderOptions(o: RenderOptions): ValidationResult {
  const errors: string[] = []
  const okDim = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= L.maxRenderDim
  if (!okDim(o.width) || !okDim(o.height)) errors.push(`render size must be whole numbers from 1 to ${L.maxRenderDim}`)
  else if (o.width * o.height > L.maxRenderPixels) errors.push(`render size exceeds ${L.maxRenderPixels} pixels`)
  return { ok: errors.length === 0, errors }
}

/** Shadow budget: total triangles of shadow-casting layers (all layers cast; receivers are every lit surface). */
export function shadowTriangleCount(scene: Scene3D): number {
  let n = 0
  for (const l of scene.layers) {
    if (l.visible === false || !l.meshId) continue
    const m = scene.meshes[l.meshId]
    n += m.indices ? Math.floor(m.indices.length / 3) : Math.floor(m.positions.length / 9)
  }
  return n
}
