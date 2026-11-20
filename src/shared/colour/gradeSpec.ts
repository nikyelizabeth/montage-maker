/**
 * Versioned nondestructive colour grade (1.6.19 shared colour model + COLOUR-C1 curves/wheels).
 * Spec: docs/spec/2026-11-20-grade-spec.md. CPU bake: ./bake.ts (COLOUR-K5 / C1).
 *
 * Working edit space for 1.6.19: display-referred Rec.709/sRGB (`workingSpace: 'display-srgb'`).
 * Linear-light remains the SA3 compositing target and is not adopted for grades here.
 * Additive fields only: old projects without curves/wheels open as identity extras.
 */

import {
  applyToneCurvesRgb01,
  cleanGradeCurves,
  identityCurves,
  isIdentityCurves,
  scaleGradeCurves,
  type GradeCurves
} from './gradeCurves'
import { applyGradeRgb01, scaleAdjustments } from './gradeMath'
import {
  applyWheelsRgb01,
  cleanGradeWheels,
  identityWheels,
  isIdentityWheels,
  scaleGradeWheels,
  type GradeWheels
} from './gradeWheels'
import type { WorkingSpace } from './policy'

export type { GradeCurves, ToneCurve, CurvePoint } from './gradeCurves'
export type { GradeWheels, WheelChannels } from './gradeWheels'
export { HUE_VS_SAT_DEFERRED } from './gradeCurves'

/** Bump when GradeSpec field maths or defaults change in a breaking way. */
export const GRADE_SPEC_VERSION = 1 as const

/**
 * Relative adjustments (identity = all zeros). Ranges are inclusive; cleaners clamp.
 * Temperature/tint are relative (-1..1), not Kelvin — K5 bake maps them to the LUT.
 */
export interface GradeAdjustments {
  /** Exposure in stops (−5..5). */
  exposure: number
  /** Contrast (−1..1). */
  contrast: number
  /** Highlights (−1..1). */
  highlights: number
  /** Shadows (−1..1). */
  shadows: number
  /** Whites (−1..1). */
  whites: number
  /** Blacks (−1..1). */
  blacks: number
  /** Colour temperature, relative cool↔warm (−1..1). */
  temperature: number
  /** Green↔magenta tint (−1..1). */
  tint: number
  /** Saturation (−1..1). */
  saturation: number
  /** Vibrance (−1..1). */
  vibrance: number
}

export interface GradeSpec {
  version: typeof GRADE_SPEC_VERSION
  /**
   * Space the adjustments are authored in. 1.6.19 SDR grades use `display-srgb`
   * (display-referred Rec.709/sRGB). Image Studio may later use the same type with
   * a different workingSpace without blocking this contract.
   */
  workingSpace: WorkingSpace
  adjustments: GradeAdjustments
  /** COLOUR-C1: RGB + per-channel tone curves (omit when identity). Readers default to identity. */
  curves?: GradeCurves
  /** COLOUR-C1: lift / gamma / gain wheels + masters (omit when identity). */
  wheels?: GradeWheels
}

export const IDENTITY_ADJUSTMENTS: Readonly<GradeAdjustments> = Object.freeze({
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
})

/** Default working space for 1.6.19 SDR grades (manager decision). */
export const GRADE_WORKING_SPACE_1_6_19: WorkingSpace = 'display-srgb'

const ADJ_KEYS = Object.keys(IDENTITY_ADJUSTMENTS) as (keyof GradeAdjustments)[]

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))

const ADJ_RANGE: Record<keyof GradeAdjustments, { min: number; max: number }> = {
  exposure: { min: -5, max: 5 },
  contrast: { min: -1, max: 1 },
  highlights: { min: -1, max: 1 },
  shadows: { min: -1, max: 1 },
  whites: { min: -1, max: 1 },
  blacks: { min: -1, max: 1 },
  temperature: { min: -1, max: 1 },
  tint: { min: -1, max: 1 },
  saturation: { min: -1, max: 1 },
  vibrance: { min: -1, max: 1 }
}

const WORKING_SPACES: ReadonlySet<WorkingSpace> = new Set(['linear-light', 'display-srgb', 'display-rgb8'])

export function identityGrade(): GradeSpec {
  return {
    version: GRADE_SPEC_VERSION,
    workingSpace: GRADE_WORKING_SPACE_1_6_19,
    adjustments: { ...IDENTITY_ADJUSTMENTS },
    curves: identityCurves(),
    wheels: identityWheels()
  }
}

export function isIdentityAdjustments(a: GradeAdjustments): boolean {
  return ADJ_KEYS.every((k) => a[k] === 0)
}

export function isIdentityGrade(g: GradeSpec): boolean {
  const curves = g.curves ? cleanGradeCurves(g.curves) : identityCurves()
  const wheels = g.wheels ? cleanGradeWheels(g.wheels) : identityWheels()
  return (
    g.version === GRADE_SPEC_VERSION &&
    isIdentityAdjustments(g.adjustments) &&
    isIdentityCurves(curves) &&
    isIdentityWheels(wheels)
  )
}

function cleanNumber(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  if (!Number.isFinite(n)) return fallback
  return clamp(n, min, max)
}

function cleanAdjustments(raw: unknown): GradeAdjustments {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const out = { ...IDENTITY_ADJUSTMENTS }
  for (const k of ADJ_KEYS) {
    const { min, max } = ADJ_RANGE[k]
    out[k] = cleanNumber(o[k], min, max, 0)
  }
  return out
}

function cleanWorkingSpace(raw: unknown): WorkingSpace {
  return typeof raw === 'string' && WORKING_SPACES.has(raw as WorkingSpace) ? (raw as WorkingSpace) : GRADE_WORKING_SPACE_1_6_19
}

/**
 * Hostile-input reader: missing, null or wrong shape → identity.
 * Known v1 fields are clamped; unknown keys ignored. Never invents a non-identity grade from garbage
 * (old projects without `grade` stay unchanged when callers use gradeFromProjectFields).
 */
export function cleanGradeSpec(raw: unknown): GradeSpec {
  if (raw == null || typeof raw !== 'object') return identityGrade()
  const o = raw as Record<string, unknown>
  return {
    version: GRADE_SPEC_VERSION,
    workingSpace: cleanWorkingSpace(o.workingSpace),
    adjustments: cleanAdjustments(o.adjustments ?? o),
    curves: cleanGradeCurves(o.curves),
    wheels: cleanGradeWheels(o.wheels)
  }
}

/**
 * Persistable grade for clip JSON. Omits identity so old projects stay field-free until graded.
 * Curves/wheels keys are omitted when identity (additive fields). Lives in colour/ so C1
 * fields persist without editing montage/gradeSerialize (outside Owns).
 */
export function gradeForClipSave(grade: GradeSpec | null | undefined): GradeSpec | undefined {
  if (grade == null) return undefined
  const g = cleanGradeSpec(grade)
  if (isIdentityGrade(g)) return undefined
  const out: GradeSpec = {
    version: GRADE_SPEC_VERSION,
    workingSpace: g.workingSpace,
    adjustments: { ...g.adjustments }
  }
  if (g.curves && !isIdentityCurves(g.curves)) out.curves = g.curves
  if (g.wheels && !isIdentityWheels(g.wheels)) out.wheels = g.wheels
  return out
}

/**
 * Full grade sample path: K5 adjustments → LGG wheels → tone curves.
 * Shared by CPU apply and LUT bake (preview/export parity).
 */
export function applyFullGradeRgb01(
  r: number,
  g: number,
  b: number,
  grade: GradeSpec,
  intensity = 1
): [number, number, number] {
  const spec = cleanGradeSpec(grade)
  if (isIdentityGrade(spec) || intensity <= 0) return [r, g, b]
  const adj = scaleAdjustments(spec.adjustments, intensity)
  const wheels = scaleGradeWheels(spec.wheels ?? identityWheels(), intensity)
  const curves = scaleGradeCurves(spec.curves ?? identityCurves(), intensity)
  let [R, G, B] = applyGradeRgb01(r, g, b, adj)
  ;[R, G, B] = applyWheelsRgb01(R, G, B, wheels)
  ;[R, G, B] = applyToneCurvesRgb01(R, G, B, curves)
  return [R, G, B]
}

/**
 * CPU apply (COLOUR-K5 / C1). Identity is a proven no-op; non-identity uses shared bake maths.
 * VOR `grade.adjust` keeps this stable symbol; bake.ts `applyGradeRgba8` is the same path for LUT consumers.
 */
export function applyGradeRgba8IdentityOnly(
  rgba: Uint8ClampedArray | Uint8Array,
  grade: GradeSpec,
  intensity = 1
): Uint8ClampedArray | Uint8Array {
  const g = cleanGradeSpec(grade)
  if (isIdentityGrade(g) || intensity <= 0) return rgba
  const n = (rgba.length / 4) | 0
  for (let i = 0; i < n; i++) {
    const o = i * 4
    const [r, gg, b] = applyFullGradeRgb01(rgba[o]! / 255, rgba[o + 1]! / 255, rgba[o + 2]! / 255, g, intensity)
    rgba[o] = Math.round(r * 255)
    rgba[o + 1] = Math.round(gg * 255)
    rgba[o + 2] = Math.round(b * 255)
  }
  return rgba
}
