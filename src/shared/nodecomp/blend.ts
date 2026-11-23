import type { BlendMode } from '../montage/blendOps'

/** Separable blend functions B(Cb, Cs) on 0..1 channels (W3C compositing-1 formulas; match the Canvas/FFmpeg registry). */
function hardLight(cb: number, cs: number): number {
  return cs <= 0.5 ? cb * 2 * cs : cb + (2 * cs - 1) - cb * (2 * cs - 1)
}

function softLight(cb: number, cs: number): number {
  if (cs <= 0.5) return cb - (1 - 2 * cs) * cb * (1 - cb)
  const d = cb <= 0.25 ? ((16 * cb - 12) * cb + 4) * cb : Math.sqrt(cb)
  return cb + (2 * cs - 1) * (d - cb)
}

export function blendChannel(mode: BlendMode, cb: number, cs: number): number {
  switch (mode) {
    case 'screen':
      return cb + cs - cb * cs
    case 'multiply':
      return cb * cs
    case 'add':
      return Math.min(1, cb + cs)
    case 'overlay':
      return hardLight(cs, cb)
    case 'darken':
      return Math.min(cb, cs)
    case 'lighten':
      return Math.max(cb, cs)
    case 'softLight':
      return softLight(cb, cs)
    case 'hardLight':
      return hardLight(cb, cs)
    case 'difference':
      return Math.abs(cb - cs)
    case 'exclusion':
      return cb + cs - 2 * cb * cs
    case 'colorDodge':
      return cb === 0 ? 0 : cs >= 1 ? 1 : Math.min(1, cb / (1 - cs))
    case 'colorBurn':
      return cb >= 1 ? 1 : cs <= 0 ? 0 : 1 - Math.min(1, (1 - cb) / cs)
    default:
      return cs
  }
}

/** Composites fg over bg (same size, straight alpha RGBA8) into a new array. */
export function mergeRgba(bg: Uint8ClampedArray, fg: Uint8ClampedArray, mode: BlendMode): Uint8ClampedArray {
  const out = new Uint8ClampedArray(bg.length)
  for (let i = 0; i < bg.length; i += 4) {
    const ab = bg[i + 3] / 255
    const as = fg[i + 3] / 255
    const ao = as + ab * (1 - as)
    if (ao <= 0) continue
    for (let c = 0; c < 3; c++) {
      const cb = bg[i + c] / 255
      const cs = fg[i + c] / 255
      const co = (as * (1 - ab) * cs + as * ab * blendChannel(mode, cb, cs) + (1 - as) * ab * cb) / ao
      out[i + c] = Math.round(co * 255)
    }
    out[i + 3] = Math.round(ao * 255)
  }
  return out
}
