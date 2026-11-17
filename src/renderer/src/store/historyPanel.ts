/**
 * Open state for the Edit History panel (E7). Session UI only — not part of the project or undo stack.
 * Document replace (`store.load`) closes the panel so a later unlock does not reopen empty chrome;
 * App lock / decoy call `setHistoryOpen(false)` from App (same API).
 */
import { useSyncExternalStore } from 'react'
import type { HistoryLocation, HistoryStudio } from '../../../shared/history'
import * as store from './project'
import { musicSelection, setSelectedClips, setSelectedTrack } from './musicSelection'
import { getSelection, revealInTimeline, setSelection } from './selection'

let open = false
const listeners = new Set<() => void>()

export function setHistoryOpen(v: boolean): void {
  if (v === open) return
  open = v
  for (const l of listeners) l()
}

/** Read the session open flag (tests / harness); not React state. */
export function isHistoryOpen(): boolean {
  return open
}

export function useHistoryOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open
  )
}

// Open / new / session restore / lockWorkspace all go through load — close chrome only (stacks already cleared).
store.onLoad(() => setHistoryOpen(false))

let studioProvider: (() => HistoryStudio) | null = null
let switchStudio: ((s: HistoryStudio) => void) | null = null

/** App registers the current studio and a switcher so jumps can restore the area. */
export function setHistoryStudioHooks(hooks: { getStudio: () => HistoryStudio; switchStudio: (s: HistoryStudio) => void } | null): void {
  studioProvider = hooks?.getStudio ?? null
  switchStudio = hooks?.switchStudio ?? null
}

export function captureHistoryLocation(): HistoryLocation | undefined {
  const loc: HistoryLocation = {}
  const studio = studioProvider?.()
  if (studio) loc.studio = studio
  const keys = [...getSelection().keys]
  if (keys.length) {
    loc.clipKeys = keys
    const sceneId = keys[0]?.split('/')[0]
    if (sceneId) loc.sceneId = sceneId
  }
  const music = musicSelection()
  if (music.clips.length) loc.clipIds = [...music.clips]
  if (music.track) loc.trackIds = [music.track]
  if (!loc.studio && !loc.clipKeys?.length && !loc.clipIds?.length && !loc.trackIds?.length && !loc.sceneId) return undefined
  return loc
}

/** After jumpTo: show the studio/selection the step recorded. */
export function restoreHistoryLocation(loc: HistoryLocation | undefined): void {
  if (!loc) return
  if (loc.studio && switchStudio) switchStudio(loc.studio)
  if (loc.clipKeys?.length) {
    setSelection(loc.clipKeys, loc.clipKeys[0] ?? null)
    revealInTimeline(loc.clipKeys[0]!)
  }
  if (loc.clipIds?.length) setSelectedClips(loc.clipIds)
  else if (loc.trackIds?.length) setSelectedTrack(loc.trackIds[0] ?? null)
}

/** Jump and restore location in one step (editor or view router). */
export function jumpHistory(stepId: number): boolean {
  const before = store.historyStep(stepId)
  const ok = store.jumpTo(stepId)
  if (ok) restoreHistoryLocation(before?.location ?? store.historyStep(stepId)?.location)
  return ok
}

/** In-app check hook (same pattern as `__mmOps`). */
if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmHistory?: unknown }).__mmHistory = {
    open: () => setHistoryOpen(true),
    close: () => setHistoryOpen(false),
    get: () => store.getHistory(),
    jump: jumpHistory
  }
}
