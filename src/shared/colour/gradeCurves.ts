/**
 * Tone curves for GradeSpec (COLOUR-C1).
 * Editable points in 0..1; piecewise-linear sample. Identity = empty or (0,0)–(1,1).
 * Hue-vs-saturation is deferred (see HUE_VS_SAT_DEFERRED).
 */

export type CurvePoint = { x: number; y: number }

export type ToneCurve = { points: CurvePoint[] }

export type GradeCurves = {
  rgb: ToneCurve
  r: ToneCurve
  g: ToneCurve
  b: ToneCurve
}

/** Honest label: optional hue-vs-saturation curve is not shipped in C1. */
export const HUE_VS_SAT_DEFERRED = 'Hue vs saturation (coming later)' as const

export const IDENTITY_CURVE: Readonly<ToneCurve> = Object.freeze({
  points: Object.freeze([
    Object.freeze({ x: 0, y: 0 }),
    Object.freeze({ x: 1, y: 1 })
  ]) as CurvePoint[]
})

export const IDENTITY_CURVES: Readonly<GradeCurves> = Object.freeze({
  rgb: IDENTITY_CURVE,
  r: IDENTITY_CURVE,
  g: IDENTITY_CURVE,
  b: IDENTITY_CURVE
})

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

function cleanPoint(raw: unknown): CurvePoint | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const x = typeof o.x === 'number' && Number.isFinite(o.x) ? clamp01(o.x) : NaN
  const y = typeof o.y === 'number' && Number.isFinite(o.y) ? clamp01(o.y) : NaN
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}

/** Sort by x, ensure endpoints, drop duplicates on x (keep last). */
export function cleanToneCurve(raw: unknown): ToneCurve {
  const ptsIn =
    raw && typeof raw === 'object' && Array.isArray((raw as ToneCurve).points)
      ? (raw as ToneCurve).points
      : Array.isArray(raw)
        ? raw
        : null
  if (!ptsIn || ptsIn.length === 0) return { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }
  const cleaned: CurvePoint[] = []
  for (const p of ptsIn) {
    const c = cleanPoint(p)
    if (c) cleaned.push(c)
  }
  if (cleaned.length === 0) return { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }
  cleaned.sort((a, b) => a.x - b.x)
  const dedup: CurvePoint[] = []
  for (const p of cleaned) {
    const last = dedup[dedup.length - 1]
    if (last && Math.abs(last.x - p.x) < 1e-6) dedup[dedup.length - 1] = p
    else dedup.push(p)
  }
  if (dedup[0]!.x > 0) dedup.unshift({ x: 0, y: dedup[0]!.y })
  else dedup[0] = { x: 0, y: dedup[0]!.y }
  const end = dedup[dedup.length - 1]!
  if (end.x < 1) dedup.push({ x: 1, y: end.y })
  else dedup[dedup.length - 1] = { x: 1, y: end.y }
  return { points: dedup }
}

export function cleanGradeCurves(raw: unknown): GradeCurves {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    rgb: cleanToneCurve(o.rgb),
    r: cleanToneCurve(o.r),
    g: cleanToneCurve(o.g),
    b: cleanToneCurve(o.b)
  }
}

export function identityCurves(): GradeCurves {
  return {
    rgb: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
    r: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
    g: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
    b: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }
  }
}

export function isIdentityToneCurve(c: ToneCurve): boolean {
  const pts = c.points
  if (pts.length === 2 && pts[0]!.x === 0 && pts[0]!.y === 0 && pts[1]!.x === 1 && pts[1]!.y === 1) return true
  // Any other shape that samples as identity within epsilon
  for (let i = 0; i <= 8; i++) {
    const x = i / 8
    if (Math.abs(evalToneCurve(c, x) - x) > 1e-5) return false
  }
  return true
}

export function isIdentityCurves(c: GradeCurves): boolean {
  return (
    isIdentityToneCurve(c.rgb) &&
    isIdentityToneCurve(c.r) &&
    isIdentityToneCurve(c.g) &&
    isIdentityToneCurve(c.b)
  )
}

/** Piecewise-linear evaluation. */
export function evalToneCurve(curve: ToneCurve, x: number): number {
  const pts = curve.points
  const t = clamp01(x)
  if (pts.length < 2) return t
  if (t <= pts[0]!.x) return pts[0]!.y
  const last = pts[pts.length - 1]!
  if (t >= last.x) return last.y
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!
    const b = pts[i + 1]!
    if (t >= a.x && t <= b.x) {
      const u = (t - a.x) / Math.max(1e-9, b.x - a.x)
      return a.y + (b.y - a.y) * u
    }
  }
  return t
}

/** Blend curve toward identity by intensity 0..1. */
export function scaleToneCurve(curve: ToneCurve, intensity: number): ToneCurve {
  const t = clamp01(intensity)
  if (t >= 1) return { points: curve.points.map((p) => ({ ...p })) }
  if (t <= 0) return { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }
  return {
    points: curve.points.map((p) => ({ x: p.x, y: p.x + (p.y - p.x) * t }))
  }
}

export function scaleGradeCurves(c: GradeCurves, intensity: number): GradeCurves {
  return {
    rgb: scaleToneCurve(c.rgb, intensity),
    r: scaleToneCurve(c.r, intensity),
    g: scaleToneCurve(c.g, intensity),
    b: scaleToneCurve(c.b, intensity)
  }
}

/** Apply master RGB curve then per-channel curves. */
export function applyToneCurvesRgb01(r: number, g: number, b: number, curves: GradeCurves): [number, number, number] {
  let R = evalToneCurve(curves.rgb, clamp01(r))
  let G = evalToneCurve(curves.rgb, clamp01(g))
  let B = evalToneCurve(curves.rgb, clamp01(b))
  R = evalToneCurve(curves.r, R)
  G = evalToneCurve(curves.g, G)
  B = evalToneCurve(curves.b, B)
  return [clamp01(R), clamp01(G), clamp01(B)]
}
