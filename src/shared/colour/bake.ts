/**
 * CPU grade bake: shared maths for Preview and export (`lut3d` / .cube).
 * Working space: display-referred Rec.709/sRGB (GradeSpec.workingSpace display-srgb).
 *
 * Pipeline order (document vs HDR): see `./hdrGradeOrder.ts` (COLOUR-HDR).
 * Quote: source-hdr → tonemap-hdr-to-sdr → display-referred-grade → creative-looks → user-lut → …
 */

import { applyGradeRgb01, scaleAdjustments } from './gradeMath'
import { applyFullGradeRgb01, cleanGradeSpec, identityGrade, isIdentityGrade, type GradeSpec } from './gradeSpec'
import { applyToneCurvesRgb01, identityCurves, isIdentityCurves, scaleGradeCurves } from './gradeCurves'
import { applyWheelsRgb01, identityWheels, isIdentityWheels, scaleGradeWheels } from './gradeWheels'

export { applyGradeRgb01, scaleAdjustments } from './gradeMath'
export { applyFullGradeRgb01 } from './gradeSpec'

/** Default 3D LUT resolution for export/preview bake (Adobe/Resolve-style odd size). */
export const GRADE_LUT_SIZE = 33 as const

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Apply grade to RGBA8 pixels in place (or into `out`). Alpha unchanged. */
export function applyGradeRgba8(
  rgba: Uint8ClampedArray | Uint8Array,
  grade: GradeSpec,
  intensity = 1,
  out?: Uint8ClampedArray | Uint8Array
): Uint8ClampedArray | Uint8Array {
  const g = cleanGradeSpec(grade)
  const dest = out ?? rgba
  if (isIdentityGrade(g) || intensity <= 0) {
    if (dest !== rgba) dest.set(rgba)
    return dest
  }
  // Hoisted per-call setup: identical maths to applyFullGradeRgb01, minus the per-pixel
  // clean/identity/scale work (exact-parity speedup; pinned by test/image-large-budget).
  const adj = scaleAdjustments(g.adjustments, intensity)
  const wheels = scaleGradeWheels(g.wheels ?? identityWheels(), intensity)
  const curves = scaleGradeCurves(g.curves ?? identityCurves(), intensity)
  const n = (rgba.length / 4) | 0
  for (let i = 0; i < n; i++) {
    const o = i * 4
    let [r, gg, b] = applyGradeRgb01(rgba[o]! / 255, rgba[o + 1]! / 255, rgba[o + 2]! / 255, adj)
    ;[r, gg, b] = applyWheelsRgb01(r, gg, b, wheels)
    ;[r, gg, b] = applyToneCurvesRgb01(r, gg, b, curves)
    dest[o] = Math.round(r * 255)
    dest[o + 1] = Math.round(gg * 255)
    dest[o + 2] = Math.round(b * 255)
    dest[o + 3] = rgba[o + 3]!
  }
  return dest
}

/** Sample a baked RGB LUT (size³ × 3 floats, blue-major Iridas order) with trilinear filtering. */
export function sampleLut3d(lut: Float32Array, size: number, r: number, g: number, b: number): [number, number, number] {
  const s = Math.max(2, size | 0)
  const max = s - 1
  const rf = clamp01(r) * max
  const gf = clamp01(g) * max
  const bf = clamp01(b) * max
  const r0 = Math.floor(rf)
  const g0 = Math.floor(gf)
  const b0 = Math.floor(bf)
  const r1 = Math.min(max, r0 + 1)
  const g1 = Math.min(max, g0 + 1)
  const b1 = Math.min(max, b0 + 1)
  const tr = rf - r0
  const tg = gf - g0
  const tb = bf - b0
  const idx = (rr: number, gg: number, bb: number): number => ((bb * s + gg) * s + rr) * 3
  const c000 = idx(r0, g0, b0)
  const c100 = idx(r1, g0, b0)
  const c010 = idx(r0, g1, b0)
  const c110 = idx(r1, g1, b0)
  const c001 = idx(r0, g0, b1)
  const c101 = idx(r1, g0, b1)
  const c011 = idx(r0, g1, b1)
  const c111 = idx(r1, g1, b1)
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
  const out: [number, number, number] = [0, 0, 0]
  for (let c = 0; c < 3; c++) {
    const x00 = lerp(lut[c000 + c]!, lut[c100 + c]!, tr)
    const x10 = lerp(lut[c010 + c]!, lut[c110 + c]!, tr)
    const x01 = lerp(lut[c001 + c]!, lut[c101 + c]!, tr)
    const x11 = lerp(lut[c011 + c]!, lut[c111 + c]!, tr)
    const y0 = lerp(x00, x10, tg)
    const y1 = lerp(x01, x11, tg)
    out[c] = lerp(y0, y1, tb)
  }
  return out
}

/** Bake GradeSpec into a flat RGB float LUT (Iridas blue-major order). */
export function bakeGradeLut(grade: GradeSpec, size: number = GRADE_LUT_SIZE, intensity = 1): Float32Array {
  const g = cleanGradeSpec(grade)
  const s = Math.max(2, Math.min(65, size | 0))
  const lut = new Float32Array(s * s * s * 3)
  const max = s - 1
  let p = 0
  for (let bi = 0; bi < s; bi++) {
    const b = bi / max
    for (let gi = 0; gi < s; gi++) {
      const gv = gi / max
      for (let ri = 0; ri < s; ri++) {
        const r = ri / max
        const [ro, go, bo] =
          isIdentityGrade(g) || intensity <= 0 ? [r, gv, b] : applyFullGradeRgb01(r, gv, b, g, intensity)
        lut[p++] = ro
        lut[p++] = go
        lut[p++] = bo
      }
    }
  }
  return lut
}

/** Iridas/Adobe `.cube` text for FFmpeg `lut3d`. */
export function bakeGradeCube(grade: GradeSpec, size: number = GRADE_LUT_SIZE, intensity = 1): string {
  const s = Math.max(2, Math.min(65, size | 0))
  const lut = bakeGradeLut(grade, s, intensity)
  const lines: string[] = [`TITLE "Montage Mirage grade"`, `LUT_3D_SIZE ${s}`]
  for (let i = 0; i < lut.length; i += 3) {
    lines.push(`${lut[i]!.toFixed(6)} ${lut[i + 1]!.toFixed(6)} ${lut[i + 2]!.toFixed(6)}`)
  }
  return lines.join('\n') + '\n'
}

/** Stable cache key fragment for a non-identity grade (segment cache). */
export function gradeCacheKey(grade: GradeSpec | null | undefined, intensity = 1): string {
  if (grade == null) return ''
  const g = cleanGradeSpec(grade)
  if (isIdentityGrade(g) || intensity <= 0) return ''
  const a = scaleAdjustments(g.adjustments, intensity)
  const adjPart = [
    a.exposure,
    a.contrast,
    a.highlights,
    a.shadows,
    a.whites,
    a.blacks,
    a.temperature,
    a.tint,
    a.saturation,
    a.vibrance
  ]
    .map((v) => v.toFixed(4))
    .join(',')
  let extra = ''
  if (g.wheels && !isIdentityWheels(g.wheels)) {
    const w = g.wheels
    extra += `:w:${[
      w.lift.r,
      w.lift.g,
      w.lift.b,
      w.lift.master,
      w.gamma.r,
      w.gamma.g,
      w.gamma.b,
      w.gamma.master,
      w.gain.r,
      w.gain.g,
      w.gain.b,
      w.gain.master
    ]
      .map((v) => (v * intensity).toFixed(4))
      .join(',')}`
  }
  if (g.curves && !isIdentityCurves(g.curves)) {
    const ser = (c: { points: { x: number; y: number }[] }): string =>
      c.points.map((p) => `${p.x.toFixed(3)},${(p.x + (p.y - p.x) * intensity).toFixed(3)}`).join(';')
    extra += `:c:${ser(g.curves.rgb)}|${ser(g.curves.r)}|${ser(g.curves.g)}|${ser(g.curves.b)}`
  }
  return `g1:${g.workingSpace}:${adjPart}${extra}`
}

/** Identity cube fixture text (size 2) for tests — every lattice point maps to itself. */
export function identityCubeFixture(size = 2): string {
  return bakeGradeCube(identityGrade(), size, 1)
}
