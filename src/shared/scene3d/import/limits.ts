import { SCENE3D_LIMITS } from '../limits'

/** Hard bounds for model import. Over-limit input is refused with a reason, never truncated. */
export const IMPORT_LIMITS = {
  maxFileBytes: 64 * 1024 * 1024,
  maxJsonBytes: 16 * 1024 * 1024,
  maxTextBytes: 64 * 1024 * 1024,
  maxBuffers: 16,
  maxAccessors: 20_000,
  maxNodes: SCENE3D_LIMITS.maxLayers,
  maxMeshes: SCENE3D_LIMITS.maxMeshes,
  maxVertices: SCENE3D_LIMITS.maxVerticesTotal,
  maxTriangles: SCENE3D_LIMITS.maxTrianglesTotal,
  maxImages: 64,
  maxImageBytes: 32 * 1024 * 1024,
  maxMaterials: 512,
  maxNodeDepth: 64,
  maxObjLines: 5_000_000
} as const
