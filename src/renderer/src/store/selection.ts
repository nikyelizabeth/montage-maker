import { useSyncExternalStore } from 'react'
import { allRefs, refKey, type ClipRef } from '../../../shared/montage/edit'
import type { Arrangement } from '../../../shared/montage/model'
import * as store from './project'

/**
 * Selected timeline clips, by `scene/panel/clip` key. Not part of the project or its history;
 * clips that disappear (undo, regenerate, another project) drop out of the selection.
 */
export interface Selection {
  keys: ReadonlySet<string>
  /** Last clip clicked without Shift: where a Shift range starts. */
  anchor: string | null
}

let sel: Selection = { keys: new Set(), anchor: null }
const listeners = new Set<() => void>()

function emit(next: Selection): void {
  sel = next
  for (const l of listeners) l()
}

export const getSelection = (): Selection => sel

/**
 * In a pop-out window (D3.6) the selection belongs to the editor: a change is shown here at once and sent to the editor,
 * which publishes the result to every window. The editor window has no router.
 */
let router: ((s: Selection) => void) | null = null
export function setSelectionRouter(fn: ((s: Selection) => void) | null): void {
  router = fn
}

export function setSelection(keys: Iterable<string>, anchor: string | null = sel.anchor): void {
  const next = { keys: new Set(keys), anchor }
  emit(next)
  router?.(next)
}

/** In-app check hook (same pattern as `__mmOps`): select clips by key instead of by pixel clicks. */
if (typeof window !== 'undefined') (window as unknown as { __mmSel?: unknown }).__mmSel = { set: (keys: string[]) => setSelection(keys, keys[0] ?? null), get: () => [...sel.keys] }

export const clearSelection = (): void => {
  if (sel.keys.size || sel.anchor) setSelection([], null)
}

/** The editor's selection arrived (a pop-out window): shown without being sent back. */
export function applyRemoteSelection(keys: Iterable<string>, anchor: string | null): void {
  emit({ keys: new Set(keys), anchor })
}

export function subscribeSelection(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function selectedRefs(): ClipRef[] {
  const order = allRefs(store.getState().project.arrangement)
  return order.filter((r) => sel.keys.has(refKey(r)))
}

let seen: Arrangement | null = null
let existing = new Set<string>()
/** Selection of each sequence that is not the active one (view state; switching tabs restores it). */
const stashed = new Map<string, Selection>()
let seenSequence = store.getState().activeSequence
store.subscribe(() => {
  const st = store.getState()
  if (st.activeSequence !== seenSequence) {
    stashed.set(seenSequence, sel)
    const back = stashed.get(st.activeSequence)
    stashed.delete(st.activeSequence)
    seenSequence = st.activeSequence
    seen = null
    emit(back ?? { keys: new Set(), anchor: null })
  }
  const a = st.project.arrangement
  if (a === seen) return
  seen = a
  if (!sel.keys.size && !sel.anchor) return
  existing = new Set(allRefs(a).map(refKey))
  const keep = [...sel.keys].filter((k) => existing.has(k))
  const anchor = sel.anchor && existing.has(sel.anchor) ? sel.anchor : null
  if (keep.length !== sel.keys.size || anchor !== sel.anchor) emit({ keys: new Set(keep), anchor })
})

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSelection(): Selection {
  return useSyncExternalStore(subscribe, getSelection)
}

const revealers = new Set<(key: string) => boolean>()

/** Asks the timeline to scroll a clip into view (its zoom stays as it is). False when no timeline showed it. */
export function revealInTimeline(key: string): boolean {
  let shown = false
  for (const r of revealers) if (r(key)) shown = true
  return shown
}

export function onRevealInTimeline(fn: (key: string) => boolean): () => void {
  revealers.add(fn)
  return () => revealers.delete(fn)
}
