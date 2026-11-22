/**
 * Image Studio quick-edit (IMG-quick-edit, dark behind `imageStudio`). Pure: no I/O, no Electron.
 * A small NON-DESTRUCTIVE edit stack (turn, crop, adjust, filter) kept next to a picture, never inside it: the original file is
 * never written. There is no second filter implementation: adjust is the shared colour grade (`colour/gradeSpec` + `colour/bake`,
 * the VOR `grade.adjust` maths) and the filters reuse the per-pixel formulas of `montage/filters` (sepia/grey/warm/cool/invert).
 * The stack is additive JSON (`version` + optional fields); readers clean hostile input and unknown keys are ignored.
 */
import { applyGradeRgba8 } from './colour/bake'
import { IDENTITY_ADJUSTMENTS, identityGrade, isIdentityAdjustments, type GradeAdjustments, type GradeSpec } from './colour/gradeSpec'
import { bwContrast, gradeGains, greyMatrix, sepiaMatrix } from './montage/filters'
import { cleanLocalAdjustments, localAdjustmentsActive, type LocalAdjustment } from './imageMasks'
import { cleanImageFilters, imageFiltersActive, type ImageFilterEntry } from './imageFilters'
import { cleanRetouch, imageRetouchActive, type RetouchOp } from './imageRetouch'

export const QUICK_EDIT_VERSION = 1 as const

/** Per-pixel filters of quick-edit: a subset of the shared catalogue (the ones that need no neighbourhood or lens maths). */
export const QUICK_EDIT_FILTERS = ['sepia', 'bwContrast', 'warm', 'cool', 'invert'] as const
export type QuickEditFilterName = (typeof QUICK_EDIT_FILTERS)[number]

export const QUICK_EDIT_FILTER_LABEL: Record<QuickEditFilterName, string> = {
  sepia: 'Sepia',
  bwContrast: 'Black and white',
  warm: 'Warm',
  cool: 'Cool',
  invert: 'Negative'
}

/** Crop rectangle in 0..1 of the turned picture (so it is independent of the resolution it is applied at). */
export interface QuickEditCrop { x: number; y: number; w: number; h: number }
export type QuickEditTurn = 0 | 90 | 180 | 270

export interface QuickEditStack {
  version: typeof QUICK_EDIT_VERSION
  /** Clockwise quarter turns. */
  turn: QuickEditTurn
  /** Absent = the whole picture. */
  crop?: QuickEditCrop
  /** The shared grade adjustments (identity = all zero). */
  adjust: GradeAdjustments
  /** Absent = no filter. Strength 0..1. */
  filter?: { name: QuickEditFilterName; strength: number }
  /** IMG-masks: local adjustments, each limited by a selection/paint/gradient mask (coordinates relative to the turned + cropped picture). Additive; absent = none. */
  local?: LocalAdjustment[]
  /** IMG-filters: ordered blur/sharpen/noise/distort/render filters applied after colour and local adjustments. Additive; absent = none. */
  filters?: ImageFilterEntry[]
  /** IMG-retouch: ordered clone/heal/dodge/burn/blur/sharpen/smudge strokes, applied after local adjustments and before the filters. Additive; absent = none. */
  retouch?: RetouchOp[]
}

export const identityQuickEdit = (): QuickEditStack => ({ version: QUICK_EDIT_VERSION, turn: 0, adjust: { ...IDENTITY_ADJUSTMENTS } })

const num = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

const MIN_CROP = 0.01

function cleanCrop(raw: unknown): QuickEditCrop | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const x = num(o.x, 0, 1 - MIN_CROP, 0)
  const y = num(o.y, 0, 1 - MIN_CROP, 0)
  const w = num(o.w, MIN_CROP, 1 - x, 1 - x)
  const h = num(o.h, MIN_CROP, 1 - y, 1 - y)
  return x === 0 && y === 0 && w === 1 && h === 1 ? undefined : { x, y, w, h }
}

/** Hostile-input reader: anything unusable becomes identity for that part; values are clamped. */
export function cleanQuickEdit(raw: unknown): QuickEditStack {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const adj = (o.adjust && typeof o.adjust === 'object' ? o.adjust : {}) as Record<string, unknown>
  const adjust = { ...IDENTITY_ADJUSTMENTS }
  for (const k of Object.keys(IDENTITY_ADJUSTMENTS) as (keyof GradeAdjustments)[]) {
    const r = k === 'exposure' ? 5 : 1
    adjust[k] = num(adj[k], -r, r, 0)
  }
  const out: QuickEditStack = { version: QUICK_EDIT_VERSION, turn: o.turn === 90 || o.turn === 180 || o.turn === 270 ? o.turn : 0, adjust }
  const crop = cleanCrop(o.crop)
  if (crop) out.crop = crop
  const f = o.filter && typeof o.filter === 'object' ? (o.filter as Record<string, unknown>) : null
  if (f && (QUICK_EDIT_FILTERS as readonly unknown[]).includes(f.name)) {
    const strength = num(f.strength, 0, 1, 1)
    if (strength > 0) out.filter = { name: f.name as QuickEditFilterName, strength }
  }
  const local = cleanLocalAdjustments(o.local)
  if (local) out.local = local
  const filters = cleanImageFilters(o.filters)
  if (filters) out.filters = filters
  const retouch = cleanRetouch(o.retouch)
  if (retouch) out.retouch = retouch
  return out
}

export const isIdentityQuickEdit = (s: QuickEditStack): boolean => {
  const c = cleanQuickEdit(s)
  return c.turn === 0 && !c.crop && !c.filter && isIdentityAdjustments(c.adjust) && !localAdjustmentsActive(c.local) && !imageFiltersActive(c.filters) && !imageRetouchActive(c.retouch)
}

/** Pixel rectangle of a crop on a `w` x `h` (already turned) picture; at least 1 x 1, always inside. */
export function cropToPixels(crop: QuickEditCrop | undefined, w: number, h: number): { left: number; top: number; width: number; height: number } {
  if (!crop) return { left: 0, top: 0, width: w, height: h }
  const left = Math.min(w - 1, Math.round(crop.x * w))
  const top = Math.min(h - 1, Math.round(crop.y * h))
  return { left, top, width: Math.max(1, Math.min(w - left, Math.round(crop.w * w))), height: Math.max(1, Math.min(h - top, Math.round(crop.h * h))) }
}

const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v))

/** One filter over RGBA8 in place; alpha untouched. Formulas come from `montage/filters` (same as preview and video export). */
export function applyQuickFilterRgba8(rgba: Uint8ClampedArray | Uint8Array, name: QuickEditFilterName, strength: number): void {
  const s = Math.min(1, Math.max(0, strength))
  if (s <= 0) return
  const n = (rgba.length / 4) | 0
  const mix = name === 'sepia' ? sepiaMatrix(s) : name === 'bwContrast' ? greyMatrix(s) : null
  const gains = name === 'warm' || name === 'cool' ? gradeGains(name, s) : null
  const k = bwContrast(s)
  for (let i = 0; i < n; i++) {
    const o = i * 4
    const r = rgba[o]!, g = rgba[o + 1]!, b = rgba[o + 2]!
    let R = r, G = g, B = b
    if (mix) {
      R = mix[0]! * r + mix[1]! * g + mix[2]! * b
      G = mix[3]! * r + mix[4]! * g + mix[5]! * b
      B = mix[6]! * r + mix[7]! * g + mix[8]! * b
      if (name === 'bwContrast') { R = (R - 128) * k + 128; G = (G - 128) * k + 128; B = (B - 128) * k + 128 }
    } else if (gains) {
      R = r * gains[0]; G = g * gains[1]; B = b * gains[2]
    } else {
      R = r + s * (255 - 2 * r); G = g + s * (255 - 2 * g); B = b + s * (255 - 2 * b)
    }
    rgba[o] = clamp255(R); rgba[o + 1] = clamp255(G); rgba[o + 2] = clamp255(B)
  }
}

/** The colour part of the stack (adjust, then filter) over RGBA8 in place. Turn and crop are geometry and are done by the decoder side. */
export function applyQuickEditColourRgba8(rgba: Uint8ClampedArray | Uint8Array, stack: QuickEditStack): void {
  const s = cleanQuickEdit(stack)
  if (!isIdentityAdjustments(s.adjust)) {
    const grade: GradeSpec = { ...identityGrade(), adjustments: s.adjust }
    applyGradeRgba8(rgba, grade)
  }
  if (s.filter) applyQuickFilterRgba8(rgba, s.filter.name, s.filter.strength)
}
