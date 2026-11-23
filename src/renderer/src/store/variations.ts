/**
 * Variations UI model (VAR-UI-manager): thin, undoable renderer glue over the pure VAR-core ops in `shared/variations`.
 * Every change is ONE `store.edit` step (so Undo/Redo work and nothing is half applied); the preview reads
 * `previewProject`, which calls the SAME resolver as export (`resolveVariation`), never a second player path.
 * Nothing here deletes media or touches any file: variations are an overlay inside the sealed project file.
 */
import { castDraft } from 'immer'
import { useSyncExternalStore } from 'react'
import { withRequires } from '../../../shared/montage/migrate'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import type { ConflictChoice } from '../../../shared/conflicts/model'
import type { Project } from '../../../shared/types'
import {
  MAX_VARIATIONS, VARIATION_KINDS, cleanVariations, collectItems, createVariation, deleteVariation, excludeItem, itemKey, overrideItem, propagate,
  resolveConflict, revertItem, setActiveVariation, updateOverlay, usesVariations,
  type VariationKind, type VariationOverlay, type VariationsBlock
} from '../../../shared/variations/model'
import { resolveVariation } from '../../../shared/variations/resolve'
import * as store from './project'
import { getSelection } from './selection'

export const VARIATION_KIND_LABEL: Record<VariationKind, string> = {
  'youtube-16x9': 'YouTube 16:9',
  'vertical-9x16': 'Vertical 9:16',
  'square-1x1-teaser': 'Square teaser 1:1',
  'lyric-video': 'Lyric video',
  'clean-version': 'Clean version',
  custom: 'Custom'
}
export const VARIATION_KIND_CANVAS: Partial<Record<VariationKind, { w: number; h: number }>> = {
  'youtube-16x9': { w: 1920, h: 1080 },
  'vertical-9x16': { w: 1080, h: 1920 },
  'square-1x1-teaser': { w: 1080, h: 1080 }
}
export { VARIATION_KINDS, MAX_VARIATIONS }
export type { VariationKind }

const blockOf = (p: Project): VariationsBlock | undefined => p.variations
export const currentBlock = (): VariationsBlock | undefined => blockOf(store.getState().project)

/** The overlay being viewed/edited, or null when the master is shown. */
export function activeOverlay(p: Project = store.getState().project): VariationOverlay | null {
  const b = blockOf(p)
  return b?.active ? (b.overlays.find((o) => o.id === b.active) ?? null) : null
}

/** What the preview shows: the master, or the resolved variation (same pure resolver as export). A failed resolve shows the master. */
export function previewProject(p: Project): Project {
  const o = activeOverlay(p)
  if (!o) return p
  const r = resolveVariation(p, o)
  return r.ok ? r.project : p
}

/** Why the master cannot take variation edits right now (null when it can). Variations cover the main arrangement only. */
export function variationRefusal(): string | null {
  const s = store.getState()
  return s.activeSequence !== MAIN_SEQUENCE_ID ? 'Variations cover the main arrangement. Switch back to the main sequence first.' : null
}

let counter = 0
const newVariationId = (): string => `var-${(globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${(counter += 1)}`).slice(0, 12)}`

/** Writes the block (or removes the key) and re-derives `requires`, as ONE undo step. */
function write(label: string, next: VariationsBlock | undefined): void {
  store.edit(label, (d) => {
    const { variations: _old, ...rest } = d as unknown as Project
    void _old
    const clean = cleanVariations(next)
    const stamped = withRequires(clean ? { ...rest, variations: clean } : rest) as Project
    if (stamped.variations) d.variations = castDraft(stamped.variations)
    else delete d.variations
    if (stamped.requires) d.requires = castDraft(stamped.requires)
    else delete d.requires
  })
}

/** Applies `fn` to the active overlay as one undo step. Returns the refusal reason or null. */
function onActive(label: string, fn: (o: VariationOverlay, master: Project) => VariationOverlay | null): string | null {
  const bad = variationRefusal()
  if (bad) return bad
  const p = store.getState().project
  const b = blockOf(p)
  const o = activeOverlay(p)
  if (!b || !o) return 'Switch to a variation first.'
  const next = updateOverlay(b, o.id, (x) => fn(x, p))
  if (!next) return 'That change is not possible.'
  write(label, next)
  return null
}

export function createNewVariation(name: string, kind: VariationKind): string | null {
  const bad = variationRefusal()
  if (bad) return bad
  const p = store.getState().project
  const canvas = VARIATION_KIND_CANVAS[kind]
  const next = createVariation(blockOf(p), { id: newVariationId(), name: name.trim() || VARIATION_KIND_LABEL[kind], kind, ...(canvas ? { canvas } : {}) })
  if (!next) return `A project holds up to ${MAX_VARIATIONS} variations.`
  const created = next.overlays[next.overlays.length - 1]
  write('Create variation', setActiveVariation(next, created.id))
  return null
}

/** A copy of one variation (its own overrides, exclusions and links), named "<name> copy". */
export function duplicateVariation(id: string): string | null {
  const bad = variationRefusal()
  if (bad) return bad
  const p = store.getState().project
  const b = blockOf(p)
  const src = b?.overlays.find((o) => o.id === id)
  if (!b || !src) return 'That variation no longer exists.'
  const made = createVariation(b, { id: newVariationId(), name: `${src.name} copy`, kind: src.kind, ...(src.canvas ? { canvas: src.canvas } : {}) })
  if (!made) return `A project holds up to ${MAX_VARIATIONS} variations.`
  const copy = made.overlays[made.overlays.length - 1]
  const full: VariationOverlay = { ...src, id: copy.id, name: copy.name, conflicts: [...src.conflicts] }
  write('Duplicate variation', setActiveVariation({ ...made, overlays: made.overlays.map((o) => (o.id === copy.id ? full : o)) }, copy.id))
  return null
}

export function renameVariation(id: string, name: string): string | null {
  const b = blockOf(store.getState().project)
  const n = name.trim()
  if (!b || !n) return 'Type a name.'
  const next = updateOverlay(b, id, (o) => ({ ...o, name: n }))
  if (!next) return 'That variation no longer exists.'
  write('Rename variation', next)
  return null
}

/** Switching is a view change, not an edit of the content: it is undoable like any step so the user can step back. */
export function switchVariation(id: string | null): string | null {
  const bad = variationRefusal()
  if (bad) return bad
  const b = blockOf(store.getState().project)
  if (!b) return null
  if ((b.active ?? null) === id) return null
  if (id && !b.overlays.some((o) => o.id === id)) return 'That variation no longer exists.'
  const next = setActiveVariation(b, id)
  store.edit(id ? 'Show variation' : 'Show master', (d) => {
    if (next.active) d.variations = castDraft(next)
    else if (d.variations) delete d.variations.active
  }, { record: false, silent: true, keepHistory: true })
  return null
}

/** Cycles master -> variation 1 -> ... -> master (Ctrl K "next variation"). */
export function nextVariation(): string | null {
  const b = currentBlock()
  if (!b) return 'Create a variation first.'
  const ids: (string | null)[] = [null, ...b.overlays.map((o) => o.id)]
  const at = ids.indexOf(b.active ?? null)
  return switchVariation(ids[(at + 1) % ids.length])
}

/** Removes one variation overlay. The master and every media file stay exactly as they are. */
export function removeVariation(id: string): string | null {
  const b = currentBlock()
  if (!b || !b.overlays.some((o) => o.id === id)) return 'That variation no longer exists.'
  write('Delete variation', deleteVariation(b, id))
  return null
}

/** Clip ids selected on the timeline (selection keys are `scene/panel/clip`). */
export function selectedClipIds(): string[] {
  const p = store.getState().project
  const ids = new Set(p.arrangement.scenes.flatMap((s) => s.panels.flatMap((pn) => pn.clips.map((c) => c.id))))
  return [...getSelection().keys].map((k) => k.slice(k.lastIndexOf('/') + 1)).filter((id) => ids.has(id))
}

export type ItemState = 'inherited' | 'overridden' | 'excluded'

export interface ItemInfo {
  key: string
  state: ItemState
  conflict: boolean
}

/** Inherit/override state of one master item in the active variation (null when the master is shown or the item is unknown). */
export function itemInfo(p: Project, key: string): ItemInfo | null {
  const o = activeOverlay(p)
  if (!o || !collectItems(p.arrangement).has(key)) return null
  const state: ItemState = o.excluded.includes(key) ? 'excluded' : key in o.overrides ? 'overridden' : 'inherited'
  return { key, state, conflict: o.conflicts.some((c) => c.itemId === key) }
}

export function overrideClip(clipId: string): string | null {
  const key = itemKey('clip', clipId)
  return onActive('Override in variation', (o, p) => {
    const item = collectItems(p.arrangement).get(key)
    return item ? overrideItem(o, p.arrangement, key, { ...item.value }) : null
  })
}

/** "Reset to master": the clip inherits again (also clears a leave-out and any conflict on it). One undo step. */
export function resetClipToMaster(clipId: string): string | null {
  const key = itemKey('clip', clipId)
  return onActive('Reset to master', (o) => excludeItem(revertItem(o, key), key, false))
}

export function setClipExcluded(clipId: string, excluded: boolean): string | null {
  const key = itemKey('clip', clipId)
  return onActive(excluded ? 'Leave out of variation' : 'Put back in variation', (o) => excludeItem(o, key, excluded))
}

/** Sets the length (seconds) of the variation's own copy of the clip (making the override first when needed). */
export function setOverrideDuration(clipId: string, seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds < 0.1 || seconds > 36000) return 'Type a length between 0.1 s and 10 hours.'
  const key = itemKey('clip', clipId)
  return onActive('Change clip in variation', (o, p) => {
    const item = collectItems(p.arrangement).get(key)
    if (!item) return null
    const base = o.overrides[key]?.value ?? item.value
    return overrideItem(o, p.arrangement, key, { ...base, duration: Math.round(seconds * 1000) / 1000 })
  })
}

/** Re-checks the active variation against the master (master edits raise conflicts, never overwrite). One step only when something changed. */
export function checkConflicts(): string | null {
  return onActive('Check variation against master', (o, p) => {
    const next = propagate(o, p.arrangement)
    return JSON.stringify(next.conflicts) === JSON.stringify(o.conflicts) ? o : next
  })
}

export function resolveVariationConflict(conflictId: string, choice: ConflictChoice): string | null {
  return onActive(choice === 'take-master' ? 'Take master version' : 'Keep variation version', (o, p) => resolveConflict(o, p.arrangement, conflictId, choice))
}

export function useVariations(): { block: VariationsBlock | undefined; active: VariationOverlay | null; count: number } {
  const p = useSyncExternalStore(store.subscribe, () => store.getState().project)
  return { block: blockOf(p), active: activeOverlay(p), count: blockOf(p)?.overlays.length ?? 0 }
}

export const hasVariations = (): boolean => usesVariations(currentBlock())

// ---- Dialog open state (not part of the project) ----
/** What the dialog shows first: the list, the "new variation" form, a delete confirmation of the active one, or its conflicts. */
export type VariationsIntent = 'list' | 'create' | 'delete' | 'conflicts'
let dialog: VariationsIntent | null = null
const dialogListeners = new Set<() => void>()
export function setVariationsDialog(intent: VariationsIntent | null): void {
  if (dialog === intent) return
  dialog = intent
  for (const l of dialogListeners) l()
}
export const variationsDialog = (): VariationsIntent | null => dialog
export function useVariationsDialog(): VariationsIntent | null {
  return useSyncExternalStore((l) => { dialogListeners.add(l); return () => { dialogListeners.delete(l) } }, () => dialog)
}
