/**
 * User / Library LUT apply binding (COLOUR-K6).
 * Clip stores a Library LUT id + intensity + order vs colour correction.
 * Missing / empty id = no user LUT (picture unchanged).
 */

import { sampleLut3d } from './bake'
import { expand1dTo3d, type ParsedCube } from './cubeParse'

/** Pipeline order relative to the nondestructive colour grade (COLOUR-K5). */
export type LutOrder = 'grade-then-lut' | 'lut-then-grade'

export const DEFAULT_LUT_ORDER: LutOrder = 'grade-then-lut'

export interface UserLutRef {
  /** Library LUT id (`mmlut:…` / builtin id / store id). Empty = none. */
  id: string
  /** 0..1 (UI shows 0–100%). */
  intensity: number
  /** Default: colour correction then LUT. */
  order: LutOrder
}

export const NO_USER_LUT: Readonly<UserLutRef> = Object.freeze({
  id: '',
  intensity: 1,
  order: DEFAULT_LUT_ORDER
})

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

export function cleanUserLutRef(raw: unknown): UserLutRef {
  if (raw == null || typeof raw !== 'object') return { ...NO_USER_LUT }
  const o = raw as Record<string, unknown>
  const id = typeof o.id === 'string' ? o.id.trim() : ''
  const intensity = clamp01(
    typeof o.intensity === 'number' ? o.intensity : typeof o.intensity === 'string' ? Number(o.intensity) : 1
  )
  const order: LutOrder = o.order === 'lut-then-grade' ? 'lut-then-grade' : DEFAULT_LUT_ORDER
  if (!id || !(intensity > 0)) return { id: '', intensity: 1, order: DEFAULT_LUT_ORDER }
  return { id, intensity: Number.isFinite(intensity) ? intensity : 1, order }
}

/** Persist only when a LUT is applied. */
export function userLutForSave(ref: UserLutRef | null | undefined): UserLutRef | undefined {
  const c = cleanUserLutRef(ref)
  if (!c.id) return undefined
  return { id: c.id, intensity: c.intensity, order: c.order }
}

export function hasUserLut(ref: UserLutRef | null | undefined): boolean {
  return Boolean(cleanUserLutRef(ref).id)
}

/**
 * Sample a parsed cube at RGB 0..1 (domain remapped). 1D is expanded.
 * Returns display RGB in 0..1 (clamped).
 */
export function sampleUserLut(cube: ParsedCube, r: number, g: number, b: number): [number, number, number] {
  const c3 = cube.kind === '1d' ? expand1dTo3d(cube) : cube
  const spanR = c3.domainMax[0]! - c3.domainMin[0]!
  const spanG = c3.domainMax[1]! - c3.domainMin[1]!
  const spanB = c3.domainMax[2]! - c3.domainMin[2]!
  // Map 0..1 display into domain, sample, map back to 0..1
  const ir = c3.domainMin[0]! + clamp01(r) * spanR
  const ig = c3.domainMin[1]! + clamp01(g) * spanG
  const ib = c3.domainMin[2]! + clamp01(b) * spanB
  // sampleLut3d expects 0..1 lattice coords — normalise domain → unit cube
  const ur = spanR > 0 ? (ir - c3.domainMin[0]!) / spanR : 0
  const ug = spanG > 0 ? (ig - c3.domainMin[1]!) / spanG : 0
  const ub = spanB > 0 ? (ib - c3.domainMin[2]!) / spanB : 0
  const [or, og, ob] = sampleLut3d(c3.data, c3.size, ur, ug, ub)
  return [
    spanR > 0 ? (or - c3.domainMin[0]!) / spanR : or,
    spanG > 0 ? (og - c3.domainMin[1]!) / spanG : og,
    spanB > 0 ? (ob - c3.domainMin[2]!) / spanB : ob
  ].map(clamp01) as [number, number, number]
}

/** Apply LUT to RGB with intensity blend toward the source. */
export function applyUserLutRgb01(
  r: number,
  g: number,
  b: number,
  cube: ParsedCube,
  intensity = 1
): [number, number, number] {
  const t = clamp01(intensity)
  if (t <= 0) return [clamp01(r), clamp01(g), clamp01(b)]
  const [lr, lg, lb] = sampleUserLut(cube, r, g, b)
  if (t >= 1) return [lr, lg, lb]
  return [r + (lr - r) * t, g + (lg - g) * t, b + (lb - b) * t].map(clamp01) as [number, number, number]
}

/** Apply LUT in-place to RGBA8 (alpha unchanged). */
export function applyUserLutRgba8(
  rgba: Uint8ClampedArray | Uint8Array,
  cube: ParsedCube,
  intensity = 1,
  out?: Uint8ClampedArray | Uint8Array
): Uint8ClampedArray | Uint8Array {
  const dest = out ?? rgba
  const t = clamp01(intensity)
  if (t <= 0) {
    if (dest !== rgba) dest.set(rgba)
    return dest
  }
  const n = (rgba.length / 4) | 0
  for (let i = 0; i < n; i++) {
    const o = i * 4
    const [r, g, b] = applyUserLutRgb01(rgba[o]! / 255, rgba[o + 1]! / 255, rgba[o + 2]! / 255, cube, t)
    dest[o] = Math.round(r * 255)
    dest[o + 1] = Math.round(g * 255)
    dest[o + 2] = Math.round(b * 255)
    dest[o + 3] = rgba[o + 3]!
  }
  return dest
}

/** Segment-cache key fragment (empty when no LUT). */
export function userLutCacheKey(ref: UserLutRef | null | undefined): string {
  const c = cleanUserLutRef(ref)
  if (!c.id) return ''
  return `ul1:${c.id}:${c.intensity.toFixed(4)}:${c.order}`
}
