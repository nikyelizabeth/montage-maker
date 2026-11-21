/**
 * FX-W1: named reusable effect stacks / transition sets / looks in a per-profile store.
 * Pure schema + edits (main: src/main/fxPresets.ts seals with the existing profile data key).
 * Text-style kind is reserved for a later M1 browser; brand kit (SF-8) stays deferred.
 * Imported data is untrusted: size-capped, schema/range checked, never clamped or executed.
 */

import { cleanLookPreset, lookPresetLeaksMedia, type LookPreset } from '../colour/lookPreset'
import { FILTER_LABELS, type FilterName, type Transition, type TransitionKind } from '../types'
import type { FilterStep } from './effects'

export const FX_PRESET_STORE_FORMAT = 'montage-fx-presets' as const
export const FX_PRESET_FILE_FORMAT = 'montage-fx-preset' as const
export const FX_PRESET_VERSION = 1 as const
export const FX_PRESET_NEWER_MESSAGE = 'This preset was made with a newer version of Montage Mirage and cannot be used here.'

/** Caps for the profile store and one exported file (untrusted import). */
export const FX_PRESET_CAPS = {
  presets: 500,
  name: 80,
  id: 80,
  steps: 32,
  transitions: 32,
  fileBytes: 64 * 1024,
  storeBytesPerPreset: 8192,
  /** One preset's JSON size (same as the file cap). */
  presetBytes: 64 * 1024,
  /** Whole store JSON size; `addFxPreset` refuses past this (same value main uses for its read cap). */
  storeBytes: 500 * 8192 + 64 * 1024
} as const

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/** First-slice kinds. `textStyle` is a schema hook only (refused in v1 store bodies). */
export const FX_PRESET_KINDS = ['effectStack', 'transitionSet', 'look', 'textStyle'] as const
export type FxPresetKind = (typeof FX_PRESET_KINDS)[number]
export const FX_PRESET_STORE_KINDS = ['effectStack', 'transitionSet', 'look'] as const
export type FxPresetStoreKind = (typeof FX_PRESET_STORE_KINDS)[number]

const FILTER_NAMES = new Set<string>(Object.keys(FILTER_LABELS))
const TRANSITION_KINDS = new Set<TransitionKind>([
  'cut',
  'dissolve',
  'fade',
  'spiral',
  'pulseZoom',
  'radialWipe',
  'breathe',
  'tunnel',
  'lumaWipe',
  'lumaWipeInverse'
])

const KNOWN_BASE = new Set(['id', 'name', 'kind', 'version'])
const KNOWN_STACK = new Set([...KNOWN_BASE, 'steps'])
const KNOWN_TX = new Set([...KNOWN_BASE, 'options'])
const KNOWN_LOOK = new Set([...KNOWN_BASE, 'parts', 'grade', 'userLut', 'effects'])
const KNOWN_FILE = new Set(['format', 'version', 'preset'])
const KNOWN_STORE = new Set(['format', 'version', 'presets'])

export interface FxEffectStackPreset {
  id: string
  name: string
  kind: 'effectStack'
  version: typeof FX_PRESET_VERSION
  steps: FilterStep[]
  /** Unknown supported fields preserved on round-trip. */
  [k: string]: unknown
}

export interface FxTransitionSetPreset {
  id: string
  name: string
  kind: 'transitionSet'
  version: typeof FX_PRESET_VERSION
  options: Transition[]
  [k: string]: unknown
}

export interface FxLookPreset {
  id: string
  name: string
  kind: 'look'
  version: typeof FX_PRESET_VERSION
  parts: LookPreset['parts']
  grade?: LookPreset['grade']
  userLut?: LookPreset['userLut']
  effects?: LookPreset['effects']
  [k: string]: unknown
}

export type FxPreset = FxEffectStackPreset | FxTransitionSetPreset | FxLookPreset

export interface FxPresetStore {
  format: typeof FX_PRESET_STORE_FORMAT
  version: typeof FX_PRESET_VERSION
  presets: FxPreset[]
}

export const emptyFxPresetStore = (): FxPresetStore => ({
  format: FX_PRESET_STORE_FORMAT,
  version: FX_PRESET_VERSION,
  presets: []
})

export type FxStoreResult = { ok: true; store: FxPresetStore } | { ok: false; reason: string }
export type FxFileResult = { ok: true; preset: FxPreset } | { ok: false; reason: string }

export interface FxImportConflict {
  field: 'id' | 'name'
  existingId: string
  existingName: string
  incomingId: string
  incomingName: string
}

const presetName = (n: unknown): string | null => {
  if (typeof n !== 'string') return null
  const t = n.trim()
  // eslint-disable-next-line no-control-regex
  return t.length >= 1 && t.length <= FX_PRESET_CAPS.name && !/[\u0000-\u001f\u007f]/.test(t) ? t : null
}

const presetId = (n: unknown): string | null => {
  if (typeof n !== 'string') return null
  const t = n.trim()
  // eslint-disable-next-line no-control-regex
  return t.length >= 1 && t.length <= FX_PRESET_CAPS.id && !/[\u0000-\u001f\u007f]/.test(t) ? t : null
}

function extrasOf(raw: Record<string, unknown>, known: Set<string>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (known.has(k) || UNSAFE_KEYS.has(k)) continue
    if (v === undefined) continue
    out[k] = JSON.parse(JSON.stringify(v))
  }
  return out
}

function parseFilterStep(raw: unknown): FilterStep | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (typeof o.name !== 'string' || !FILTER_NAMES.has(o.name)) return null
  const step: FilterStep = { name: o.name as FilterName }
  if (o.strength !== undefined) {
    if (typeof o.strength !== 'number' || !Number.isFinite(o.strength) || o.strength < 0 || o.strength > 1) return null
    step.strength = o.strength
  }
  return step
}

function parseTransition(raw: unknown): Transition | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (typeof o.kind !== 'string' || !TRANSITION_KINDS.has(o.kind as TransitionKind)) return null
  if (typeof o.duration !== 'number' || !Number.isFinite(o.duration) || o.duration < 0 || o.duration > 10) return null
  const t: Transition = { kind: o.kind as TransitionKind, duration: o.duration }
  if (o.color !== undefined) {
    if (typeof o.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(o.color)) return null
    t.color = o.color.toLowerCase()
  }
  if (o.direction !== undefined) {
    if (o.direction !== 'cw' && o.direction !== 'ccw') return null
    t.direction = o.direction
  }
  if (o.intensity !== undefined) {
    if (typeof o.intensity !== 'number' || !Number.isFinite(o.intensity) || o.intensity < 0 || o.intensity > 1) return null
    t.intensity = o.intensity
  }
  if (o.softness !== undefined) {
    if (typeof o.softness !== 'number' || !Number.isFinite(o.softness) || o.softness < 0 || o.softness > 1) return null
    t.softness = o.softness
  }
  return t
}

/** Hostile tree check: paths, cube lattices, oversized blobs. */
export function fxPresetLeaksMedia(preset: unknown): boolean {
  return lookPresetLeaksMedia(preset)
}

/**
 * Parse one preset body. Malformed / leaking / textStyle / unknown kind → null (atomic refuse).
 * Unknown supported fields (keys outside the known set) are preserved.
 */
export function parseFxPreset(raw: unknown): FxPreset | null {
  const out = parseFxPresetBody(raw)
  // An over-size preset is refused, never truncated.
  return out && JSON.stringify(out).length <= FX_PRESET_CAPS.presetBytes ? out : null
}

function parseFxPresetBody(raw: unknown): FxPreset | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  if (fxPresetLeaksMedia(raw)) return null
  const o = raw as Record<string, unknown>
  const id = presetId(o.id)
  const name = presetName(o.name)
  if (!id || !name || name !== (typeof o.name === 'string' ? o.name.trim() : o.name)) return null
  if (o.version !== FX_PRESET_VERSION) return null
  if (o.kind === 'textStyle') return null
  if (o.kind === 'effectStack') {
    if (!Array.isArray(o.steps) || o.steps.length < 1 || o.steps.length > FX_PRESET_CAPS.steps) return null
    const steps: FilterStep[] = []
    for (const s of o.steps) {
      const step = parseFilterStep(s)
      if (!step) return null
      steps.push(step)
    }
    const out: FxEffectStackPreset = { id, name, kind: 'effectStack', version: FX_PRESET_VERSION, steps, ...extrasOf(o, KNOWN_STACK) }
    return fxPresetLeaksMedia(out) ? null : out
  }
  if (o.kind === 'transitionSet') {
    if (!Array.isArray(o.options) || o.options.length < 1 || o.options.length > FX_PRESET_CAPS.transitions) return null
    const options: Transition[] = []
    for (const t of o.options) {
      const tx = parseTransition(t)
      if (!tx) return null
      options.push(tx)
    }
    const out: FxTransitionSetPreset = { id, name, kind: 'transitionSet', version: FX_PRESET_VERSION, options, ...extrasOf(o, KNOWN_TX) }
    return fxPresetLeaksMedia(out) ? null : out
  }
  if (o.kind === 'look') {
    const look = cleanLookPreset({
      id,
      name,
      version: 1,
      parts: o.parts,
      grade: o.grade,
      userLut: o.userLut,
      effects: o.effects
    })
    if (!look) return null
    const out: FxLookPreset = {
      id: look.id,
      name: look.name,
      kind: 'look',
      version: FX_PRESET_VERSION,
      parts: look.parts,
      ...(look.grade ? { grade: look.grade } : {}),
      ...(look.userLut ? { userLut: look.userLut } : {}),
      ...(look.effects !== undefined ? { effects: look.effects } : {}),
      ...extrasOf(o, KNOWN_LOOK)
    }
    return fxPresetLeaksMedia(out) ? null : out
  }
  return null
}

/** Valid store (fresh copy) or null. Atomic: one bad preset refuses the whole store. */
export function parseFxPresetStore(raw: unknown): FxPresetStore | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  if (fxPresetLeaksMedia(raw)) return null
  const o = raw as Record<string, unknown>
  if (o.format !== FX_PRESET_STORE_FORMAT || o.version !== FX_PRESET_VERSION) return null
  if (!Array.isArray(o.presets) || o.presets.length > FX_PRESET_CAPS.presets) return null
  const seen = new Set<string>()
  const presets: FxPreset[] = []
  for (const p of o.presets) {
    const parsed = parseFxPreset(p)
    if (!parsed || seen.has(parsed.id)) return null
    seen.add(parsed.id)
    presets.push(parsed)
  }
  // Preserve unknown store-level supported fields.
  const extras = extrasOf(o, KNOWN_STORE)
  return { format: FX_PRESET_STORE_FORMAT, version: FX_PRESET_VERSION, presets, ...extras }
}

/** Id/name collisions against the current store (preview before write). */
export function previewFxPresetImport(store: FxPresetStore, preset: FxPreset): FxImportConflict[] {
  const conflicts: FxImportConflict[] = []
  for (const p of store.presets) {
    if (p.id === preset.id) {
      conflicts.push({
        field: 'id',
        existingId: p.id,
        existingName: p.name,
        incomingId: preset.id,
        incomingName: preset.name
      })
    } else if (p.name === preset.name && p.kind === preset.kind) {
      conflicts.push({
        field: 'name',
        existingId: p.id,
        existingName: p.name,
        incomingId: preset.id,
        incomingName: preset.name
      })
    }
  }
  return conflicts
}

/**
 * Add a preset. `replaceId` replaces that existing row (same or new id). Without it, id/name conflicts are refused
 * so the caller can show a conflict preview first.
 */
export function addFxPreset(
  store: FxPresetStore,
  preset: FxPreset,
  opts: { replaceId?: string } = {}
): FxStoreResult {
  const parsed = parseFxPreset(preset)
  if (!parsed) return { ok: false, reason: 'These settings cannot be saved as a preset.' }
  if (store.presets.length >= FX_PRESET_CAPS.presets && !opts.replaceId) {
    return { ok: false, reason: `At most ${FX_PRESET_CAPS.presets} presets can be saved.` }
  }
  if (opts.replaceId) {
    if (!store.presets.some((p) => p.id === opts.replaceId)) {
      return { ok: false, reason: 'That preset is not there.' }
    }
    if (parsed.id !== opts.replaceId && store.presets.some((p) => p.id === parsed.id)) {
      return { ok: false, reason: 'That preset id cannot be used.' }
    }
    const presets = store.presets.map((p) => (p.id === opts.replaceId ? parsed : p))
    return capStore({ ...store, presets })
  }
  const conflicts = previewFxPresetImport(store, parsed)
  if (conflicts.length) {
    return {
      ok: false,
      reason: conflicts[0]!.field === 'id' ? 'A preset with that id is already saved.' : 'A preset with that name is already saved.'
    }
  }
  return capStore({ ...store, presets: [...store.presets, parsed] })
}

function capStore(store: FxPresetStore): FxStoreResult {
  if (JSON.stringify(store).length > FX_PRESET_CAPS.storeBytes) {
    return { ok: false, reason: 'The preset store is full; delete a preset first.' }
  }
  return { ok: true, store }
}

export function renameFxPreset(store: FxPresetStore, id: string, name: string): FxStoreResult {
  const n = presetName(name)
  if (n === null) return { ok: false, reason: `A preset name has 1 to ${FX_PRESET_CAPS.name} characters.` }
  const cur = store.presets.find((p) => p.id === id)
  if (!cur) return { ok: false, reason: 'That preset is not there.' }
  if (store.presets.some((p) => p.id !== id && p.kind === cur.kind && p.name === n)) {
    return { ok: false, reason: 'A preset with that name is already saved.' }
  }
  return { ok: true, store: { ...store, presets: store.presets.map((p) => (p.id === id ? { ...p, name: n } : p)) } }
}

export function deleteFxPreset(store: FxPresetStore, id: string): FxStoreResult {
  if (!store.presets.some((p) => p.id === id)) return { ok: false, reason: 'That preset is not there.' }
  return { ok: true, store: { ...store, presets: store.presets.filter((p) => p.id !== id) } }
}

/** Single-file export text (`montage-fx-preset`). */
export function fxPresetFileText(preset: FxPreset): string {
  const parsed = parseFxPreset(preset)
  if (!parsed) throw new Error('These settings cannot be exported as a preset.')
  const { id: _id, ...body } = parsed
  return JSON.stringify({ format: FX_PRESET_FILE_FORMAT, version: FX_PRESET_VERSION, preset: body }, null, 2)
}

/**
 * Parse one `montage-fx-preset` file. Size checked before parse (`bytes` = on-disk size).
 * Assigns a fresh id when the file omits one (import always gets a new id unless replace is chosen later).
 */
export function parseFxPresetFile(text: string, bytes = new TextEncoder().encode(text).length, newId: () => string = () => `fx_${Date.now().toString(36)}`): FxFileResult {
  const bad = (reason: string): FxFileResult => ({ ok: false, reason })
  // The reported size is not trusted: the text itself is measured too.
  if (Math.max(bytes, text.length > FX_PRESET_CAPS.fileBytes / 3 ? new TextEncoder().encode(text).length : 0) > FX_PRESET_CAPS.fileBytes) return bad(`This preset file is too large (at most ${FX_PRESET_CAPS.fileBytes / 1024} KB).`)
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return bad('This file is not a Montage Mirage effect preset.')
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('This file is not a Montage Mirage effect preset.')
  const o = raw as Record<string, unknown>
  if (o.format !== FX_PRESET_FILE_FORMAT) return bad('This file is not a Montage Mirage effect preset.')
  if (!Number.isInteger(o.version) || (o.version as number) < 1) return bad('This preset file is damaged (bad version).')
  if ((o.version as number) > FX_PRESET_VERSION) return bad(FX_PRESET_NEWER_MESSAGE)
  if (typeof o.preset !== 'object' || o.preset === null || Array.isArray(o.preset)) return bad('This preset file is damaged.')
  const body = o.preset as Record<string, unknown>
  const id = presetId(body.id) ?? newId()
  const parsed = parseFxPreset({ ...body, id, version: FX_PRESET_VERSION })
  if (!parsed) return bad('This preset cannot be used.')
  // Preserve unknown file-level supported fields onto the preset via extras already handled in parseFxPreset.
  void extrasOf(o, KNOWN_FILE)
  return { ok: true, preset: parsed }
}
