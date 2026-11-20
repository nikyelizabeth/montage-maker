/**
 * Auto colour match (COLOUR-C3): Lab mean/std stats → editable GradeSpec adjustments.
 * Classical Reinhard-style transfer mapped onto K5 knobs (not a baked opaque look).
 * Preview/export keep using the shared GradeSpec bake path.
 */

import { scaleAdjustments } from './gradeMath'
import {
  applyFullGradeRgb01,
  cleanGradeSpec,
  identityGrade,
  IDENTITY_ADJUSTMENTS,
  type GradeAdjustments,
  type GradeSpec
} from './gradeSpec'

/** Per-channel Lab statistics over a display-referred sample set. */
export type LabChannelStats = {
  /** CIE L* mean (0..100). */
  L: number
  /** CIE a* mean (~−128..128). */
  a: number
  /** CIE b* mean (~−128..128). */
  b: number
  /** L* standard deviation (≥0). */
  Lstd: number
  aStd: number
  bStd: number
  /** Pixel count used (0 = empty / invalid). */
  n: number
}

export type MatchFrame = {
  width: number
  height: number
  /** RGBA8 length width*height*4 */
  data: Uint8ClampedArray | Uint8Array
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

/** sRGB channel 0..1 → linear light. */
function srgbToLinear(c: number): number {
  const x = clamp(c, 0, 1)
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
}

/** Linear sRGB → CIE XYZ (D65). */
function linearRgbToXyz(r: number, g: number, b: number): [number, number, number] {
  const X = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b
  const Z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b
  return [X, Y, Z]
}

const XN = 0.95047
const YN = 1
const ZN = 1.08883

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787037 * t + 16 / 116
}

/** Display-referred sRGB 0..1 → CIE L*a*b*. */
export function rgb01ToLab(r: number, g: number, b: number): [number, number, number] {
  const [X, Y, Z] = linearRgbToXyz(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b))
  const fx = labF(X / XN)
  const fy = labF(Y / YN)
  const fz = labF(Z / ZN)
  const L = 116 * fy - 16
  const a = 500 * (fx - fy)
  const bb = 200 * (fy - fz)
  return [L, a, bb]
}

const emptyStats = (): LabChannelStats => ({ L: 50, a: 0, b: 0, Lstd: 0, aStd: 0, bStd: 0, n: 0 })

/**
 * Sample Lab mean/std from an RGBA8 frame. Stride >1 skips pixels for speed (still unbiased enough for match).
 */
export function labStatsFromRgba8(frame: MatchFrame, stride = 2): LabChannelStats {
  const { width: w, height: h, data } = frame
  if (w < 1 || h < 1 || data.length < w * h * 4) return emptyStats()
  const step = Math.max(1, stride | 0)
  let n = 0
  let sumL = 0
  let sumA = 0
  let sumB = 0
  let sumL2 = 0
  let sumA2 = 0
  let sumB2 = 0
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4
      const a = data[i + 3] ?? 255
      if (a < 8) continue
      const [L, aa, bb] = rgb01ToLab((data[i] ?? 0) / 255, (data[i + 1] ?? 0) / 255, (data[i + 2] ?? 0) / 255)
      sumL += L
      sumA += aa
      sumB += bb
      sumL2 += L * L
      sumA2 += aa * aa
      sumB2 += bb * bb
      n++
    }
  }
  if (n < 1) return emptyStats()
  const L = sumL / n
  const a = sumA / n
  const b = sumB / n
  const varOf = (sum2: number, mean: number): number => Math.max(0, sum2 / n - mean * mean)
  return {
    L,
    a,
    b,
    Lstd: Math.sqrt(varOf(sumL2, L)),
    aStd: Math.sqrt(varOf(sumA2, a)),
    bStd: Math.sqrt(varOf(sumB2, b)),
    n
  }
}

/** Hostile reader for Lab stats (oplayer args / JSON). */
export function cleanLabStats(raw: unknown): LabChannelStats | null {
  if (raw == null || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const num = (k: string, lo: number, hi: number): number | null => {
    const v = o[k]
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
    if (!Number.isFinite(n)) return null
    return clamp(n, lo, hi)
  }
  const L = num('L', 0, 100)
  const a = num('a', -128, 128)
  const b = num('b', -128, 128)
  const Lstd = num('Lstd', 0, 100)
  const aStd = num('aStd', 0, 128)
  const bStd = num('bStd', 0, 128)
  if (L == null || a == null || b == null || Lstd == null || aStd == null || bStd == null) return null
  const nRaw = o.n
  const n =
    typeof nRaw === 'number' && Number.isFinite(nRaw) ? Math.max(0, Math.floor(nRaw)) : Lstd >= 0 ? 1 : 0
  return { L, a, b, Lstd, aStd, bStd, n }
}

/** Serialize stats for oplayer (omit n when absent). */
export function labStatsArgs(s: LabChannelStats): Record<string, number> {
  return { L: s.L, a: s.a, b: s.b, Lstd: s.Lstd, aStd: s.aStd, bStd: s.bStd, n: s.n }
}

/**
 * Mean Lab distance (Euclidean in L*a*b*) between two frames after applying a grade to the source pixels.
 * Used by tests to prove match reduces colour error.
 */
export function meanLabDistance(
  source: MatchFrame,
  reference: MatchFrame,
  grade: GradeSpec | null,
  stride = 4
): number {
  const { width: w, height: h, data: src } = source
  const ref = reference.data
  if (w !== reference.width || h !== reference.height) return Infinity
  const g = grade ? cleanGradeSpec(grade) : identityGrade()
  const step = Math.max(1, stride | 0)
  let n = 0
  let sum = 0
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4
      if ((src[i + 3] ?? 255) < 8 || (ref[i + 3] ?? 255) < 8) continue
      let r = (src[i] ?? 0) / 255
      let gv = (src[i + 1] ?? 0) / 255
      let b = (src[i + 2] ?? 0) / 255
      ;[r, gv, b] = applyFullGradeRgb01(r, gv, b, g)
      const [Ls, as, bs] = rgb01ToLab(r, gv, b)
      const [Lr, ar, br] = rgb01ToLab((ref[i] ?? 0) / 255, (ref[i + 1] ?? 0) / 255, (ref[i + 2] ?? 0) / 255)
      const dL = Ls - Lr
      const da = as - ar
      const db = bs - br
      sum += Math.sqrt(dL * dL + da * da + db * db)
      n++
    }
  }
  return n < 1 ? Infinity : sum / n
}

/**
 * Map Lab mean/std differences onto GradeAdjustments (editable K5).
 * strengthPct 0..100; 0 → identity adjustments (caller should treat as no-op before writing).
 */
export function matchAdjustmentsFromLab(
  source: LabChannelStats,
  reference: LabChannelStats,
  strengthPct: number
): GradeAdjustments {
  const t = clamp(strengthPct, 0, 100) / 100
  if (t <= 0 || source.n < 1 || reference.n < 1) return { ...IDENTITY_ADJUSTMENTS }

  const eps = 1e-3
  // L* 0..100 → rough stops: doubling luminance ≈ +1 stop; L* is not linear but good enough for editable knobs.
  const Lsrc = Math.max(eps, source.L)
  const Lref = Math.max(eps, reference.L)
  const exposure = clamp(Math.log2((Lref + 5) / (Lsrc + 5)) * 1.2, -5, 5)

  const contrast = clamp(reference.Lstd / Math.max(eps, source.Lstd) - 1, -1, 1)

  // Lab a ≈ green↔magenta (~tint); Lab b ≈ blue↔yellow (~temperature)
  const tint = clamp((reference.a - source.a) / 40, -1, 1)
  const temperature = clamp((reference.b - source.b) / 40, -1, 1)

  const chroma = (s: LabChannelStats): number => Math.sqrt(s.a * s.a + s.b * s.b) + Math.sqrt(s.aStd * s.aStd + s.bStd * s.bStd)
  const saturation = clamp(chroma(reference) / Math.max(eps, chroma(source)) - 1, -1, 1)

  const full: GradeAdjustments = {
    ...IDENTITY_ADJUSTMENTS,
    exposure,
    contrast,
    temperature,
    tint,
    saturation
  }
  return scaleAdjustments(full, t)
}

/**
 * Build a GradeSpec from Lab stats. Preserves curves/wheels from `base` when provided.
 * Strength 0 → identity adjustments (curves/wheels still preserved from base).
 */
export function matchGradeFromLab(
  source: LabChannelStats,
  reference: LabChannelStats,
  strengthPct: number,
  base?: GradeSpec | null
): GradeSpec {
  const adj = matchAdjustmentsFromLab(source, reference, strengthPct)
  const root = base ? cleanGradeSpec(base) : identityGrade()
  return cleanGradeSpec({
    ...root,
    adjustments: adj
  })
}

/** Convenience: stats from frames then match. */
export function matchGradeFromFrames(
  source: MatchFrame,
  reference: MatchFrame,
  strengthPct: number,
  base?: GradeSpec | null,
  stride = 2
): GradeSpec {
  return matchGradeFromLab(labStatsFromRgba8(source, stride), labStatsFromRgba8(reference, stride), strengthPct, base)
}
