/** Hard bounds for 3D scenes. Oversized input is refused with a reason, never truncated silently. */
export const SCENE3D_LIMITS = {
  maxLayers: 256,
  maxLights: 16,
  maxMeshes: 256,
  maxVerticesTotal: 2_000_000,
  maxTrianglesTotal: 1_000_000,
  maxRenderDim: 8192,
  maxRenderPixels: 16_000_000,
  /** Shadow rays are tested against every shadow-casting triangle; above this we refuse shadows. */
  maxShadowTriangles: 200_000,
  maxTrackKeys: 200,
  maxTextureDim: 8192,
  /** Largest depth-of-field blur radius in pixels. */
  maxCocRadiusPx: 32
} as const
