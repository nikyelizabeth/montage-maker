// CLIP input tensor constants and the pure normalisation step (AI plan E1). No imports, so the index worker can use
// them without pulling in sharp.
export const CLIP_SIZE = 224
export const CLIP_MEAN = [0.48145466, 0.4578275, 0.40821073] as const
export const CLIP_STD = [0.26862954, 0.26130258, 0.27577711] as const

/** Interleaved RGB bytes (size x size x 3) -> normalised planar Float32 (3 x size x size). Pure. */
export function normaliseRgb(rgb: Uint8Array, size: number = CLIP_SIZE): Float32Array {
  const plane = size * size
  if (rgb.length !== plane * 3) throw new RangeError('Unexpected pixel buffer size')
  const out = new Float32Array(plane * 3)
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) out[c * plane + i] = (rgb[i * 3 + c] / 255 - CLIP_MEAN[c]) / CLIP_STD[c]
  }
  return out
}
