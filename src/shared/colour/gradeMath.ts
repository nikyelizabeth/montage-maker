/**
 * Pure display-referred grade maths (no LUT I/O). Used by bake.ts and gradeSpec apply.
 * Does not import gradeSpec (avoids cycles).
 */

/** Structural match of GradeAdjustments — kept local so this file stays a leaf. */
export type GradeAdj = {
  exposure: number
  contrast: number
  highlights: number
  shadows: number
  whites: number
  blacks: number
  temperature: number
  tint: number
  saturation: number
  vibrance: number
}

const ZERO: GradeAdj = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0
}

const KEYS = Object.keys(ZERO) as (keyof GradeAdj)[]

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

export const luma709 = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b

const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / Math.max(1e-9, e1 - e0))
  return t * t * (3 - 2 * t)
}

/** Scale adjustments by intensity 0..1 (before/after and split-view). */
export function scaleAdjustments(a: GradeAdj, intensity: number): GradeAdj {
  const t = clamp01(intensity)
  if (t >= 1) return { ...a }
  if (t <= 0) return { ...ZERO }
  const out = { ...ZERO }
  for (const k of KEYS) out[k] = a[k] * t
  return out
}

/**
 * Apply grade adjustments to one display-referred RGB sample (0..1).
 * Deterministic; identity adjustments leave the sample unchanged.
 */
export function applyGradeRgb01(r: number, g: number, b: number, adjustments: GradeAdj): [number, number, number] {
  let R = r
  let G = g
  let B = b
  const a = adjustments

  if (a.exposure !== 0) {
    const m = Math.pow(2, a.exposure)
    R *= m
    G *= m
    B *= m
  }

  if (a.contrast !== 0) {
    const c = 1 + a.contrast
    R = (R - 0.5) * c + 0.5
    G = (G - 0.5) * c + 0.5
    B = (B - 0.5) * c + 0.5
  }

  const y0 = luma709(R, G, B)
  if (a.highlights !== 0) {
    const m = smoothstep(0.45, 0.95, y0)
    const k = a.highlights * m
    R += k * (k > 0 ? 1 - R : R) * 0.55
    G += k * (k > 0 ? 1 - G : G) * 0.55
    B += k * (k > 0 ? 1 - B : B) * 0.55
  }
  if (a.shadows !== 0) {
    const m = 1 - smoothstep(0.05, 0.55, y0)
    const k = a.shadows * m
    R += k * (k > 0 ? 1 - R : R) * 0.55
    G += k * (k > 0 ? 1 - G : G) * 0.55
    B += k * (k > 0 ? 1 - B : B) * 0.55
  }
  if (a.whites !== 0) {
    const m = smoothstep(0.7, 1, y0)
    const k = a.whites * m
    R += k * (k > 0 ? 1 - R : R) * 0.7
    G += k * (k > 0 ? 1 - G : G) * 0.7
    B += k * (k > 0 ? 1 - B : B) * 0.7
  }
  if (a.blacks !== 0) {
    const m = 1 - smoothstep(0, 0.3, y0)
    const k = a.blacks * m
    R += k * (k > 0 ? 1 - R : R) * 0.7
    G += k * (k > 0 ? 1 - G : G) * 0.7
    B += k * (k > 0 ? 1 - B : B) * 0.7
  }

  if (a.temperature !== 0) {
    R += a.temperature * 0.1
    B -= a.temperature * 0.1
  }
  if (a.tint !== 0) {
    G += a.tint * 0.08
    R -= a.tint * 0.04
    B -= a.tint * 0.04
  }

  if (a.saturation !== 0) {
    const y = luma709(R, G, B)
    const s = 1 + a.saturation
    R = y + (R - y) * s
    G = y + (G - y) * s
    B = y + (B - y) * s
  }

  if (a.vibrance !== 0) {
    const y = luma709(R, G, B)
    const mx = Math.max(R, G, B)
    const mn = Math.min(R, G, B)
    const sat = mx - mn
    const v = a.vibrance * (1 - clamp01(sat * 1.25))
    R = y + (R - y) * (1 + v)
    G = y + (G - y) * (1 + v)
    B = y + (B - y) * (1 + v)
  }

  return [clamp01(R), clamp01(G), clamp01(B)]
}
