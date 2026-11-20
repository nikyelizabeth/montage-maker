/**
 * CPU lens warp matching FFmpeg filters emitted by `ffLens` (preview/export parity).
 *
 * - Radial undistort: FFmpeg `lenscorrection` (same k1/k2 for all channels)
 * - TCA: horizontal `rgbashift` (rh / bh) — same pixel formula as artistic chromaticShift scale
 * - Vignette correction: inverse cos^4 (FFmpeg `vignette=mode=backward`)
 */

import {
  effectiveLensCoeffs,
  isIdentityLens,
  type LensCoeffs,
  type LensSpec
} from './lensProfile'

export type Rgba8 = Uint8ClampedArray | Uint8Array

/** Pixel shift for TCA (matches filters.chromaticShift scale: s * 0.004 * width). */
export function caPixelShift(ca: number, width: number): number {
  if (ca === 0 || width <= 0) return 0
  return Math.round(ca * 0.004 * width * 100) / 100 // keep subpixel for CPU; FFmpeg rounds
}

function sampleBilinear(src: Rgba8, w: number, h: number, x: number, y: number, ch: number): number {
  if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) {
    const xi = Math.min(w - 1, Math.max(0, Math.round(x)))
    const yi = Math.min(h - 1, Math.max(0, Math.round(y)))
    return src[(yi * w + xi) * 4 + ch]!
  }
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const i00 = (y0 * w + x0) * 4 + ch
  const i10 = i00 + 4
  const i01 = i00 + w * 4
  const i11 = i01 + 4
  return (
    src[i00]! * (1 - fx) * (1 - fy) +
    src[i10]! * fx * (1 - fy) +
    src[i01]! * (1 - fx) * fy +
    src[i11]! * fx * fy
  )
}

/** Map output pixel → source coords (FFmpeg lenscorrection model). */
export function undistortMap(
  ox: number,
  oy: number,
  w: number,
  h: number,
  c: LensCoeffs
): { sx: number; sy: number } {
  const cx = c.cx * (w - 1)
  const cy = c.cy * (h - 1)
  const dx = ox - cx
  const dy = oy - cy
  const invMax = 1 / Math.hypot(Math.max(cx, w - 1 - cx), Math.max(cy, h - 1 - cy) || 1)
  const nx = dx * invMax
  const ny = dy * invMax
  const r2 = nx * nx + ny * ny
  const scale = 1 + c.k1 * r2 + c.k2 * r2 * r2
  return { sx: cx + dx * scale, sy: cy + dy * scale }
}

export function vignetteGain(rNorm: number, amount: number): number {
  if (amount <= 0) return 1
  const angle = amount * (Math.PI / 4)
  const d = Math.min(1, Math.max(0, rNorm))
  const forward = Math.pow(Math.cos(angle * d), 4)
  if (forward <= 1e-6) return 1 / 1e-6
  return 1 / forward
}

/**
 * Apply lens correction in-place on RGBA8. Identity → no-op.
 * Order matches export: radial undistort → TCA shift → vignette gain.
 */
export function applyLensRgba8(rgba: Rgba8, width: number, height: number, spec: LensSpec | null | undefined): void {
  if (!spec || isIdentityLens(spec) || width < 2 || height < 2) return
  const c = effectiveLensCoeffs(spec)
  const hasWarp = c.k1 !== 0 || c.k2 !== 0
  const rh = caPixelShift(c.caRed, width)
  const bh = caPixelShift(c.caBlue, width)
  const hasCa = rh !== 0 || bh !== 0
  if (!hasWarp && !hasCa && c.vignette <= 0) return

  const src = new Uint8ClampedArray(rgba)
  const cx = c.cx * (width - 1)
  const cy = c.cy * (height - 1)
  const invMax = 1 / Math.hypot(Math.max(cx, width - 1 - cx), Math.max(cy, height - 1 - cy) || 1)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      const map = hasWarp ? undistortMap(x, y, width, height, c) : { sx: x, sy: y }
      // rgbashift: rh>0 shifts red right in output ≈ sample red from left (FFmpeg rh = source offset).
      let r = sampleBilinear(src, width, height, map.sx - rh, map.sy, 0)
      let g = sampleBilinear(src, width, height, map.sx, map.sy, 1)
      let b = sampleBilinear(src, width, height, map.sx - bh, map.sy, 2)
      if (c.vignette > 0) {
        const rNorm = Math.hypot(x - cx, y - cy) * invMax
        const gain = vignetteGain(rNorm, c.vignette)
        r = Math.min(255, r * gain)
        g = Math.min(255, g * gain)
        b = Math.min(255, b * gain)
      }
      rgba[o] = r
      rgba[o + 1] = g
      rgba[o + 2] = b
      rgba[o + 3] = src[o + 3]!
    }
  }
}

export function mapPixel(ox: number, oy: number, w: number, h: number, coeffs: LensCoeffs): { sx: number; sy: number } {
  return undistortMap(ox, oy, w, h, coeffs)
}
