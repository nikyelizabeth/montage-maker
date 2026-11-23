/**
 * Scene description for the optional 3D pass (flag `compositing3d`). Pure data: no Electron, React or DOM.
 * One schema, two back ends (CPU reference in ./cpu, WebGL2 in the renderer). See README.md for conventions.
 */
import type { Keyframe } from '../montage/keyframes'

export type Vec3 = [number, number, number]
export type Vec4 = [number, number, number, number]

/** Position in metres, rotation in DEGREES (XYZ Euler, see math.ts), scale unitless. */
export interface Transform3D {
  position: Vec3
  rotation: Vec3
  scale: Vec3
}

export type AlphaMode = 'opaque' | 'mask' | 'blend'

export interface Texture {
  width: number
  height: number
  /** RGBA8, row 0 = top (v = 0), length width*height*4. sRGB for colour textures. */
  data: Uint8Array
}

/** PBR metallic-roughness (glTF 2.0 meaning). Linear colours 0..1. */
export interface Material {
  baseColor: Vec4
  metallic: number
  roughness: number
  emissive: Vec3
  /** Ambient occlusion strength 0..1 (multiplies the ambient term). */
  occlusion: number
  alphaMode: AlphaMode
  /** Used by alphaMode 'mask'. */
  alphaCutoff: number
  doubleSided: boolean
  baseColorTexture?: Texture
  /** Tangent-space normal map (linear RGB, +Y up in the image, glTF convention); tangents come from the UVs per triangle. */
  normalTexture?: Texture
  /** Scales the map's x/y (glTF `scale`); default 1. */
  normalScale?: number
  /** Ambient occlusion map: red channel, linear; multiplies the ambient term together with `occlusion`. */
  occlusionTexture?: Texture
  /** sRGB colour texture multiplied with `emissive` (glTF emissiveFactor x emissiveTexture). */
  emissiveTexture?: Texture
  /** Extensions / features the importer saw but this renderer does not implement. Shown to the user, never dropped. */
  unsupported?: string[]
}

export interface Mesh {
  /** xyz per vertex. */
  positions: number[]
  /** xyz per vertex; omitted = flat shading from face normals. */
  normals?: number[]
  /** uv per vertex (v down, glTF convention). */
  uvs?: number[]
  /** 3 indices per triangle; omitted = sequential triples. */
  indices?: number[]
}

export interface Layer3D {
  id: string
  name?: string
  /** Parent layer id; world = parent.world * local. */
  parent?: string
  transform: Transform3D
  meshId?: string
  material?: Material
  visible?: boolean
}

export interface Camera3D {
  /** Scale is ignored. The camera looks down its local -Z, +Y up. */
  transform: Transform3D
  fovDeg: number
  /** If set, wins over fovDeg: fov = 2*atan(sensorHeightMm / (2*focalLengthMm)). */
  focalLengthMm?: number
  sensorHeightMm: number
  near: number
  far: number
  /** Thin-lens depth of field; omitted = everything sharp. */
  dof?: { focusDistance: number; fStop: number }
}

export type LightKind = 'point' | 'spot' | 'ambient' | 'parallel'

export interface Light3D {
  id: string
  kind: LightKind
  color: Vec3
  intensity: number
  /** Position (point/spot) and orientation (spot/parallel point along local -Z). */
  transform: Transform3D
  /** Point/spot: 0 = unlimited. */
  range: number
  /** Spot outer cone, degrees (full angle from axis). */
  spotAngleDeg: number
  /** Spot edge softness 0..1. */
  spotBlend: number
  castShadow: boolean
}

export interface Scene3D {
  layers: Layer3D[]
  meshes: Record<string, Mesh>
  camera: Camera3D
  lights: Light3D[]
  /**
   * Existing keyframe lists (same {t,v,e} as the 2D keyframes, same sampling) keyed by channel path, e.g.
   * `layer1.position.x`, `layer1.rotation.y`, `camera.fovDeg`, `camera.position.z`, `light:key.intensity`.
   * t = seconds from the start of the 3D item.
   */
  tracks?: Record<string, Keyframe[]>
}

export interface RenderOptions {
  width: number
  height: number
  /** Linear RGB background; alpha 0 = transparent (default). */
  background?: Vec4
}

export interface EvaluatedLayer {
  layer: Layer3D
  /** Column-major 4x4. */
  world: Float64Array
  /** Evaluated static opacity is carried in material alpha; this is the animated visibility result. */
  visible: boolean
}

export interface EvaluatedLight {
  light: Light3D
  intensity: number
  position: Vec3
  /** Unit vector the light travels along (world). */
  direction: Vec3
}

export interface EvaluatedScene {
  time: number
  layers: EvaluatedLayer[]
  view: Float64Array
  cameraPosition: Vec3
  fovYRad: number
  near: number
  far: number
  sensorHeightMm: number
  focalLengthMm: number
  dof?: { focusDistance: number; fStop: number }
  lights: EvaluatedLight[]
  meshes: Record<string, Mesh>
}

export const DEFAULT_MATERIAL: Material = {
  baseColor: [0.8, 0.8, 0.8, 1],
  metallic: 0,
  roughness: 0.5,
  emissive: [0, 0, 0],
  occlusion: 1,
  alphaMode: 'opaque',
  alphaCutoff: 0.5,
  doubleSided: false
}

export const IDENTITY_TRANSFORM = (): Transform3D => ({ position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] })
