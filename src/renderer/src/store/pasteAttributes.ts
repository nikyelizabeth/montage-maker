import { useSyncExternalStore } from 'react'
import { parseRef, refKey } from '../../../shared/montage/edit'
import { attrGroupIds, findAttrItem, planPaste, presentGroups, type AttrGroupDef, type AttrKind, type PastePlan } from '../../../shared/montage/pasteAttributes'
/** Ensure COLOUR-C4 look.* groups are registered before presentGroups runs. */
import '../../../shared/colour/lookPaste'
import { opByName } from '../../../shared/oplayer/defs'
import { applyProjectBatch } from '../../../shared/oplayer/plan'
import type { Batch } from '../../../shared/oplayer/types'
import type { Project } from '../../../shared/types'
import { onForgetLibrary } from './library'
import { opsContext } from './ops'
import * as store from './project'
import { getSelection } from './selection'
import { scopeRefs, type Scope } from './clipEdits'

/**
 * Paste Attributes (ED-PA), the editor's side: an in-memory "copied" marker (which item attributes come from, never the values:
 * they are read from the project when pasting, so Undo, Redo and edits never leave stale data) and the one operation `attributes.paste`.
 * The marker is cleared when the Library is forgotten (lock, sign-out, profile switch); nothing is stored with the project.
 */

interface Copied {
  kind: AttrKind
  source: string
}
let copied: Copied | null = null
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())
export const getCopied = (): Copied | null => copied
export const clearCopied = (): void => {
  if (!copied) return
  copied = null
  emit()
}
onForgetLibrary(clearCopied)
export function useCopied(): Copied | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getCopied
  )
}

const env = (p: Project) => ({ arrangement: p.arrangement as never, media: p.media, fps: p.render.fps })

/** Copies the attributes of the one selected clip. Returns an error text or null. */
export function copyAttributes(): string | null {
  const keys = [...getSelection().keys]
  if (keys.length !== 1) return keys.length ? 'Select just the one clip to copy from.' : 'Select the clip to copy from first.'
  const p = store.getState().project
  const found = findAttrItem(p.arrangement as never, 'clip', keys[0])
  if (!found) return 'That clip is not there.'
  if (!presentGroups(found.item, 'clip').length) return 'This clip has no settings of its own to copy.'
  copied = { kind: 'clip', source: keys[0] }
  emit()
  return null
}

/** The attributes on offer from the copied item (empty when it is gone). */
export function offered(p: Project, c: Copied): AttrGroupDef[] {
  const f = findAttrItem(p.arrangement as never, c.kind, c.source)
  return f ? presentGroups(f.item, c.kind) : []
}

/** The selected clips as paste targets. */
export const selectedTargets = (): string[] => [...getSelection().keys].filter((k) => !!parseRef(k).clip)

/** Targets for a paste scope (selected / scene / whole montage). Excludes the source when known. */
export function targetsForScope(scope: Scope, p: Project = store.getState().project, source?: string): string[] {
  const keys =
    scope === 'selected'
      ? selectedTargets()
      : scopeRefs(scope === 'panel' ? 'panel' : scope, p).map((r) => refKey(r))
  return source ? keys.filter((k) => k !== source) : keys
}

export function planFor(p: Project, c: Copied, targets: string[], groups: string[]): PastePlan | { error: string } {
  return planPaste(env(p), c.kind, c.source, targets, groups)
}

/** Applies the paste as one undo step. Returns an error text or null. */
export function runPaste(c: Copied, targets: string[], groups: string[]): string | null {
  const def = opByName('attributes.paste')
  if (!def?.apply) return 'Unknown operation.'
  const ctx = opsContext('user')
  const args = { kind: c.kind, source: c.source, targets, groups }
  const bad = def.check?.(store.getState().project, args as never, ctx) ?? null
  if (bad) return bad
  const batch: Batch = { v: 1, label: 'Paste attributes', ops: [{ id: 'pa', op: 'attributes.paste', args }] }
  store.edit(`Paste attributes (${targets.length} item${targets.length === 1 ? '' : 's'})`, (d) => applyProjectBatch(d, batch, ctx))
  return null
}

// ---- Remembered choices (this profile's settings storage) ----

const KEY = 'mm.pasteAttributes'
export function rememberedGroups(): string[] | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && attrGroupIds().includes(x)) : null
  } catch {
    return null
  }
}
export function rememberGroups(ids: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    /* kept for this session only */
  }
}

const SCOPE_KEY = 'mm.pasteAttributes.scope'
export function rememberedScope(): Scope {
  try {
    const raw = localStorage.getItem(SCOPE_KEY)
    if (raw === 'scene' || raw === 'all' || raw === 'selected' || raw === 'panel') return raw
  } catch {
    /* default */
  }
  return 'selected'
}
export function rememberScope(scope: Scope): void {
  try {
    localStorage.setItem(SCOPE_KEY, scope)
  } catch {
    /* session only */
  }
}

// ---- The dialog's open state ----

let dialogOpen = false
export function setPasteDialog(on: boolean): void {
  if (dialogOpen === on) return
  dialogOpen = on
  emit()
}
export function usePasteDialog(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => dialogOpen
  )
}

/** Opens the dialog; an error text when there is nothing to paste or no target. */
export function openPasteDialog(): string | null {
  if (!copied) return 'Copy attributes first: select a clip and choose Edit > Copy Attributes.'
  const p = store.getState().project
  if (!offered(p, copied).length) return 'The copied clip is gone or has nothing left to copy.'
  if (!targetsForScope(rememberedScope(), p, copied.source).length && !selectedTargets().length) {
    return 'Select the clips to paste onto first.'
  }
  setPasteDialog(true)
  return null
}

/** In-app check hook (same pattern as `__mmOps`). */
if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmPasteAttr?: unknown }).__mmPasteAttr = {
    copy: copyAttributes,
    open: openPasteDialog,
    getCopied,
    offered: (c: Copied) => offered(store.getState().project, c),
    targetsForScope
  }
}
