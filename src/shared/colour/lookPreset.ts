/**
 * COLOUR-C4: named versioned look presets (colour + LUT + effects).
 * Stored in profile AppSettings (encrypted with the profile when protected).
 * Payload is parameters and Library LUT ids only — never media paths or cube bytes.
 * Distinct from EffectRules SaveLook (filter-stack FilterPreset).
 */

import { gradeOf, type Graded } from './clipGrade'
import { userLutOf, type WithUserLut } from './clipUserLut'
import { cleanGradeSpec, gradeForClipSave, type GradeSpec } from './gradeSpec'
import { cleanUserLutRef, hasUserLut, type UserLutRef } from './userLut'
import { applyLookParts, snapshotLookParts } from './lookPaste'

export const LOOK_PRESET_VERSION = 1 as const

/** Which parts a preset carries / an apply call uses. */
export interface LookPresetParts {
  correction: boolean
  curves: boolean
  wheels: boolean
  lut: boolean
  effects: boolean
}

export interface LookPreset {
  id: string
  name: string
  version: typeof LOOK_PRESET_VERSION
  parts: LookPresetParts
  /** Present when any grade part is saved. */
  grade?: GradeSpec
  /** Present when a user LUT id is saved (Library / builtin id only). */
  userLut?: UserLutRef
  /** Clip/panel effect scopes when effects are saved. */
  effects?: unknown
}

declare module '../types' {
  interface AppSettings {
    /** COLOUR-C4 named look presets (grade / LUT / effects). Absent = none. */
    lookPresets?: LookPreset[]
  }
}

const PATHISH = /([A-Za-z]:\\|\\\\|\/(?:Users|home|var|tmp|media|Videos|Documents)\/)/i

export const ALL_LOOK_PARTS: LookPresetParts = {
  correction: true,
  curves: true,
  wheels: true,
  lut: true,
  effects: true
}

function cleanParts(raw: unknown): LookPresetParts {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    correction: o.correction !== false,
    curves: o.curves !== false,
    wheels: o.wheels !== false,
    lut: o.lut !== false,
    effects: o.effects !== false
  }
}

function newId(): string {
  return `look_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

/**
 * True when a preset JSON tree contains anything that looks like a filesystem path
 * or embedded cube lattice (protected: never leak plaintext media).
 */
export function lookPresetLeaksMedia(preset: unknown): boolean {
  const seen = new Set<unknown>()
  const walk = (v: unknown): boolean => {
    if (v == null) return false
    if (typeof v === 'string') {
      if (PATHISH.test(v)) return true
      if (v.includes('LUT_3D_SIZE') || v.includes('TITLE ') || /^[\d.]+\s+[\d.]+\s+[\d.]+/.test(v.trim())) return true
      return false
    }
    if (typeof v !== 'object') return false
    if (seen.has(v)) return false
    seen.add(v)
    if (Array.isArray(v)) {
      // Dense float lattices (cube data) are never stored in look presets.
      if (v.length > 64 && v.every((x) => typeof x === 'number')) return true
      return v.some(walk)
    }
    return Object.values(v as Record<string, unknown>).some(walk)
  }
  return walk(preset)
}

const EFFECT_KEYS = new Set(['filter', 'transition', 'sceneTransition', 'frame', 'overlay', 'background'])
const EFFECT_MODES = new Set(['inherit', 'override', 'off'])
const EFFECTS_MAX_JSON = 64 * 1024
const EFFECTS_MAX_DEPTH = 8

function jsonDepthOk(v: unknown, depth: number): boolean {
  if (v == null || typeof v !== 'object') return true
  if (depth > EFFECTS_MAX_DEPTH) return false
  return Object.values(v as Record<string, unknown>).every((x) => jsonDepthOk(x, depth + 1))
}

/**
 * Effects of a preset are a clip/panel EffectScopes tree: a plain object whose keys are the
 * known categories, each a Scoped rule ({ mode, value? }), bounded in size and depth.
 * Returns a deep copy, or null when anything is off (the preset is then dropped, never repaired).
 */
export function cleanPresetEffects(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  let text: string
  try {
    text = JSON.stringify(raw)
  } catch {
    return null
  }
  if (!text || text.length > EFFECTS_MAX_JSON) return null
  const copy = JSON.parse(text) as Record<string, unknown>
  if (!jsonDepthOk(copy, 0)) return null
  for (const [k, v] of Object.entries(copy)) {
    if (!EFFECT_KEYS.has(k)) return null
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    const mode = (v as Record<string, unknown>).mode
    if (typeof mode !== 'string' || !EFFECT_MODES.has(mode)) return null
  }
  return copy
}

/** Hostile-input cleaner; drops leaking or empty presets. */
export function cleanLookPreset(raw: unknown): LookPreset | null {
  if (raw == null || typeof raw !== 'object') return null
  if (lookPresetLeaksMedia(raw)) return null
  const o = raw as Record<string, unknown>
  const name = typeof o.name === 'string' ? o.name.trim().slice(0, 80) : ''
  if (!name) return null
  const id = typeof o.id === 'string' && o.id.trim() ? o.id.trim().slice(0, 80) : newId()
  const parts = cleanParts(o.parts)
  const grade = o.grade != null ? gradeForClipSave(cleanGradeSpec(o.grade)) : undefined
  const userLutRaw = cleanUserLutRef(o.userLut)
  const userLut = hasUserLut(userLutRaw) ? userLutRaw : undefined
  let effects: Record<string, unknown> | undefined
  if (o.effects !== undefined) {
    const e = cleanPresetEffects(o.effects)
    if (!e) return null
    effects = e
  }
  const out: LookPreset = {
    id,
    name,
    version: LOOK_PRESET_VERSION,
    parts: {
      correction: parts.correction && !!grade,
      curves: parts.curves && !!grade?.curves,
      wheels: parts.wheels && !!grade?.wheels,
      lut: parts.lut && !!userLut?.id,
      effects: parts.effects && effects !== undefined
    }
  }
  if (grade && (out.parts.correction || out.parts.curves || out.parts.wheels)) out.grade = grade
  if (userLut && out.parts.lut) out.userLut = userLut
  if (effects !== undefined && out.parts.effects) out.effects = effects
  if (!out.parts.correction && !out.parts.curves && !out.parts.wheels && !out.parts.lut && !out.parts.effects) return null
  if (lookPresetLeaksMedia(out)) return null
  return out
}

export function cleanLookPresetList(raw: unknown): LookPreset[] {
  if (!Array.isArray(raw)) return []
  const out: LookPreset[] = []
  const seen = new Set<string>()
  for (const row of raw) {
    const p = cleanLookPreset(row)
    if (!p || seen.has(p.id)) continue
    seen.add(p.id)
    out.push(p)
  }
  return out
}

/** Build a preset from a clip (or clip-like) using the chosen parts. */
export function lookPresetFromClip(
  src: Graded & WithUserLut & Record<string, unknown>,
  name: string,
  parts: Partial<LookPresetParts> = ALL_LOOK_PARTS
): LookPreset | null {
  const want: LookPresetParts = { ...ALL_LOOK_PARTS, ...parts }
  const snap = snapshotLookParts(src)
  const raw: LookPreset = {
    id: newId(),
    name: name.trim().slice(0, 80) || 'Look',
    version: LOOK_PRESET_VERSION,
    parts: {
      correction: !!(want.correction && snap.grade),
      curves: !!(want.curves && snap.grade?.curves),
      wheels: !!(want.wheels && snap.grade?.wheels),
      lut: !!(want.lut && snap.userLut?.id),
      effects: !!(want.effects && snap.effects !== undefined)
    },
    grade: snap.grade,
    userLut: snap.userLut,
    effects: snap.effects
  }
  return cleanLookPreset(raw)
}

/** Apply a preset onto a clip (mutates). Only parts that are both requested and present. */
export function applyLookPresetToClip(
  dst: Graded & WithUserLut & Record<string, unknown>,
  preset: LookPreset,
  parts?: Partial<LookPresetParts>
): void {
  const clean = cleanLookPreset(preset)
  if (!clean) return
  const want = { ...clean.parts, ...parts }
  applyLookParts(
    dst,
    {
      correction: !!(want.correction && clean.parts.correction),
      curves: !!(want.curves && clean.parts.curves),
      wheels: !!(want.wheels && clean.parts.wheels),
      lut: !!(want.lut && clean.parts.lut),
      effects: !!(want.effects && clean.parts.effects)
    },
    { grade: clean.grade, userLut: clean.userLut, effects: clean.effects }
  )
}

/** Whether a clip currently has anything a look preset could capture. */
export function clipHasLook(src: Graded & WithUserLut & Record<string, unknown>): boolean {
  const g = gradeOf(src)
  const saved = gradeForClipSave(g)
  return !!(saved || userLutOf(src).id || src.effects !== undefined)
}
