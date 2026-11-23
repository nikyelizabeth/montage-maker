/**
 * Linked variations (VAR-core): overlay types, per-item inherit/override, stable item keys, pure ops.
 * An overlay is stored on the master project (`Project.variations`, sealed with the project file); it never
 * copies the master. Pure: no Electron, React, fs, clock or random (callers pass ids).
 */
import type { Arrangement, ClipInstance } from '../montage/model'
import { ABSENT_HASH, canonicalConflicts, classifyThreeWay, cleanConflicts, hashValue, makeConflict, type ConflictChoice, type ConflictRecord } from '../conflicts/model'

export const VARIATIONS_FEATURE = 'linked-variations'

export const VARIATION_KINDS = ['youtube-16x9', 'vertical-9x16', 'square-1x1-teaser', 'lyric-video', 'clean-version', 'custom'] as const
export type VariationKind = (typeof VARIATION_KINDS)[number]

/** Bounds (documented large-project limit): a variation stores one entry per overridden item, never per master item. */
export const MAX_VARIATIONS = 32
export const MAX_OVERRIDES = 5000
export const MAX_EXCLUDED = 20000

export type ItemKind = 'clip' | 'text' | 'layer'
/** Stable override key: the item's existing id under the current edit rules, prefixed by its kind. */
export const itemKey = (kind: ItemKind, id: string): string => `${kind}:${id}`
export const keyKind = (key: string): ItemKind | null => {
  const k = key.slice(0, key.indexOf(':'))
  return k === 'clip' || k === 'text' || k === 'layer' ? k : null
}

export interface ItemLoc {
  sceneId: string
  panelId: string
}

/** A variation's own version of one master item. Absent key = inherit. */
export interface ItemOverride {
  /** Fingerprint of the master item when the override was made / last accepted (`ABSENT_HASH`: none). */
  baseHash: string
  /** The variation's version of the item (a full item with the same id). */
  value: Record<string, unknown>
  /** Where a clip lives, so a master-removed override can still be placed. */
  loc?: ItemLoc
}

export interface VariationOverlay {
  id: string
  name: string
  kind: VariationKind
  /** Target frame (feeds manual reframe); the effective project keeps the master's render settings. */
  canvas?: { w: number; h: number }
  /** Item keys left out of this variation (clean-version exclusions). Wins over an override. */
  excluded: string[]
  overrides: Record<string, ItemOverride>
  /** REFERENCE to an existing audio mix id; fail closed when missing. */
  mixRef?: string
  /** REFERENCE into exportGoals/exportFormats (goal id); fail closed when missing. */
  exportRef?: string
  /** Slot shapes for later language/caption versions (hooks only). */
  slots?: Record<string, unknown>
  conflicts: ConflictRecord[]
  [extra: string]: unknown
}

export interface VariationsBlock {
  v: 1
  /** The variation shown/edited, absent: the master. */
  active?: string
  overlays: VariationOverlay[]
  [extra: string]: unknown
}

export interface MasterItem {
  kind: ItemKind
  id: string
  value: Record<string, unknown>
  loc?: ItemLoc
}

/** Every overridable master item (main arrangement only in v1), keyed by `itemKey`. */
export function collectItems(a: Arrangement): Map<string, MasterItem> {
  const out = new Map<string, MasterItem>()
  for (const s of a.scenes)
    for (const p of s.panels)
      for (const c of p.clips) out.set(itemKey('clip', c.id), { kind: 'clip', id: c.id, value: c as unknown as Record<string, unknown>, loc: { sceneId: s.id, panelId: p.id } })
  for (const t of a.texts ?? []) out.set(itemKey('text', t.id), { kind: 'text', id: t.id, value: t as unknown as Record<string, unknown> })
  for (const l of a.layers ?? []) out.set(itemKey('layer', l.id), { kind: 'layer', id: l.id, value: l as unknown as Record<string, unknown> })
  return out
}

export type { ClipInstance }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

function cleanOverride(key: string, raw: unknown): ItemOverride | null {
  if (!isObj(raw) || keyKind(key) === null || typeof raw.baseHash !== 'string' || !isObj(raw.value)) return null
  const loc = isObj(raw.loc) && typeof raw.loc.sceneId === 'string' && typeof raw.loc.panelId === 'string' ? { sceneId: raw.loc.sceneId, panelId: raw.loc.panelId } : undefined
  return { ...(raw as unknown as ItemOverride), baseHash: raw.baseHash, value: raw.value, ...(loc ? { loc } : {}) }
}

function cleanOverlay(raw: unknown): VariationOverlay | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.name !== 'string') return null
  const kind: VariationKind = (VARIATION_KINDS as readonly string[]).includes(raw.kind as string) ? (raw.kind as VariationKind) : 'custom'
  const overrides: Record<string, ItemOverride> = {}
  if (isObj(raw.overrides)) {
    for (const k of Object.keys(raw.overrides).sort().slice(0, MAX_OVERRIDES)) {
      const o = cleanOverride(k, raw.overrides[k])
      if (o) overrides[k] = o
    }
  }
  const excluded = Array.isArray(raw.excluded) ? [...new Set(raw.excluded.filter((k): k is string => typeof k === 'string' && keyKind(k) !== null))].sort().slice(0, MAX_EXCLUDED) : []
  const c = raw.canvas
  const canvas = isObj(c) && finite(c.w) && finite(c.h) && c.w > 0 && c.h > 0 ? { w: Math.round(c.w), h: Math.round(c.h) } : undefined
  const { canvas: _c, mixRef: _m, exportRef: _e, slots: _s, ...rest } = raw
  void _c
  void _m
  void _e
  void _s
  return {
    ...(rest as Record<string, unknown>),
    id: raw.id,
    name: raw.name,
    kind,
    ...(canvas ? { canvas } : {}),
    excluded,
    overrides,
    ...(typeof raw.mixRef === 'string' && raw.mixRef ? { mixRef: raw.mixRef } : {}),
    ...(typeof raw.exportRef === 'string' && raw.exportRef ? { exportRef: raw.exportRef } : {}),
    ...(isObj(raw.slots) ? { slots: raw.slots } : {}),
    conflicts: cleanConflicts(raw.conflicts)
  }
}

/**
 * Reads the stored block defensively (unknown fields round-trip). Returns undefined when there is nothing to
 * keep: the key stays absent until a variation exists, so untouched projects stay byte-stable.
 */
export function cleanVariations(raw: unknown): VariationsBlock | undefined {
  if (!isObj(raw) || !Array.isArray(raw.overlays)) return undefined
  const seen = new Set<string>()
  const overlays: VariationOverlay[] = []
  for (const r of raw.overlays) {
    const o = cleanOverlay(r)
    if (!o || seen.has(o.id)) continue
    seen.add(o.id)
    overlays.push(o)
    if (overlays.length >= MAX_VARIATIONS) break
  }
  if (!overlays.length) return undefined
  const { overlays: _o, active: _a, v: _v, ...rest } = raw
  void _o
  void _a
  void _v
  return { ...(rest as Record<string, unknown>), v: 1, ...(typeof raw.active === 'string' && seen.has(raw.active) ? { active: raw.active } : {}), overlays }
}

export function usesVariations(block: VariationsBlock | undefined): boolean {
  return !!block && block.overlays.length > 0
}

export interface NewVariation {
  id: string
  name: string
  kind: VariationKind
  canvas?: { w: number; h: number }
}

/** Adds a variation (inherits everything). Returns null when the id exists or the cap is reached. */
export function createVariation(block: VariationsBlock | undefined, spec: NewVariation): VariationsBlock | null {
  const overlays = block?.overlays ?? []
  if (!spec.id || overlays.length >= MAX_VARIATIONS || overlays.some((o) => o.id === spec.id)) return null
  const overlay: VariationOverlay = { id: spec.id, name: spec.name, kind: spec.kind, ...(spec.canvas ? { canvas: spec.canvas } : {}), excluded: [], overrides: {}, conflicts: [] }
  return { ...(block ?? {}), v: 1, overlays: [...overlays, overlay] }
}

/** Removes one overlay only; the master and its media are never touched. */
export function deleteVariation(block: VariationsBlock, id: string): VariationsBlock | undefined {
  const overlays = block.overlays.filter((o) => o.id !== id)
  if (overlays.length === block.overlays.length) return block
  if (!overlays.length) return undefined
  const { active, ...rest } = block
  return { ...rest, ...(active && active !== id ? { active } : {}), overlays }
}

export function setActiveVariation(block: VariationsBlock, id: string | null): VariationsBlock {
  const { active: _a, ...rest } = block
  void _a
  return id && block.overlays.some((o) => o.id === id) ? { ...rest, active: id } : { ...rest }
}

const replaceOverlay = (block: VariationsBlock, o: VariationOverlay): VariationsBlock => ({ ...block, overlays: block.overlays.map((x) => (x.id === o.id ? o : x)) })

/** Returns the block with `fn` applied to one overlay (null when the overlay does not exist or fn refuses). */
export function updateOverlay(block: VariationsBlock, id: string, fn: (o: VariationOverlay) => VariationOverlay | null): VariationsBlock | null {
  const o = block.overlays.find((x) => x.id === id)
  if (!o) return null
  const next = fn(o)
  return next ? replaceOverlay(block, next) : null
}

/** Makes the variation's own version of a master item. `value.id` must equal the item id. Null when refused. */
export function overrideItem(o: VariationOverlay, master: Arrangement, key: string, value: Record<string, unknown>): VariationOverlay | null {
  const item = collectItems(master).get(key)
  const existing = o.overrides[key]
  if (!item || value.id !== item.id) return null
  if (!existing && Object.keys(o.overrides).length >= MAX_OVERRIDES) return null
  const override: ItemOverride = { baseHash: existing?.baseHash ?? hashValue(item.value), value, ...(item.loc ? { loc: item.loc } : {}) }
  return { ...o, overrides: { ...o.overrides, [key]: override } }
}

/** Back to inheriting the master's version (also forgets any open conflict on it). */
export function revertItem(o: VariationOverlay, key: string): VariationOverlay {
  if (!(key in o.overrides)) return o
  const { [key]: _gone, ...overrides } = o.overrides
  void _gone
  return { ...o, overrides, conflicts: o.conflicts.filter((c) => c.itemId !== key) }
}

export function excludeItem(o: VariationOverlay, key: string, excluded: boolean): VariationOverlay {
  const has = o.excluded.includes(key)
  if (excluded === has) return o
  if (excluded && (keyKind(key) === null || o.excluded.length >= MAX_EXCLUDED)) return o
  return { ...o, excluded: excluded ? [...o.excluded, key].sort() : o.excluded.filter((k) => k !== key) }
}

/**
 * Master propagation: re-checks every override against the current master. Overrides are always preserved;
 * a master change to an overridden item raises a conflict (never an automatic overwrite). Deterministic.
 */
export function propagate(o: VariationOverlay, master: Arrangement): VariationOverlay {
  const items = collectItems(master)
  const found: ConflictRecord[] = []
  for (const key of Object.keys(o.overrides)) {
    const ov = o.overrides[key]
    const m = items.get(key)
    const masterHash = m ? hashValue(m.value) : null
    const kind = classifyThreeWay(ov.baseHash === ABSENT_HASH ? null : ov.baseHash, masterHash, hashValue(ov.value))
    if (kind) found.push(makeConflict(key, kind, ov.baseHash, masterHash, hashValue(ov.value)))
  }
  return { ...o, conflicts: canonicalConflicts(found) }
}

/** Explicit resolution of one conflict. Returns null for an unknown conflict. The caller keeps the previous block for undo. */
export function resolveConflict(o: VariationOverlay, master: Arrangement, conflictId: string, choice: ConflictChoice): VariationOverlay | null {
  const c = o.conflicts.find((x) => x.id === conflictId)
  if (!c) return null
  const conflicts = o.conflicts.filter((x) => x.id !== conflictId)
  if (choice === 'take-master') {
    const { [c.itemId]: _gone, ...overrides } = o.overrides
    void _gone
    return { ...o, overrides, conflicts }
  }
  const ov = o.overrides[c.itemId]
  if (!ov) return { ...o, conflicts }
  const m = collectItems(master).get(c.itemId)
  return { ...o, overrides: { ...o.overrides, [c.itemId]: { ...ov, baseHash: m ? hashValue(m.value) : ABSENT_HASH } }, conflicts }
}

/** Override/exclusion keys follow an id remap (`oldKey -> newKey`), so edits that re-id items do not orphan overrides. */
export function remapOverrideKeys(o: VariationOverlay, map: Record<string, string>): VariationOverlay {
  const to = (k: string): string => map[k] ?? k
  const overrides: Record<string, ItemOverride> = {}
  for (const k of Object.keys(o.overrides)) {
    const nk = to(k)
    const ov = o.overrides[k]
    overrides[nk] = nk === k ? ov : { ...ov, value: { ...ov.value, id: nk.slice(nk.indexOf(':') + 1) } }
  }
  return {
    ...o,
    overrides,
    excluded: [...new Set(o.excluded.map(to))].sort(),
    conflicts: canonicalConflicts(o.conflicts.map((c) => (map[c.itemId] ? { ...c, itemId: to(c.itemId), id: `${to(c.itemId)}${c.id.slice(c.itemId.length)}` } : c)))
  }
}
