import { castDraft } from 'immer'
import { useSyncExternalStore } from 'react'
import { baseOf } from '../../../shared/montage/layoutEdit'
import { panelCount } from '../../../shared/montage/layouts'
import type { Arrangement, LayoutRef } from '../../../shared/montage/model'
import { sharingScenes } from '../../../shared/montage/panelDelete'
import * as store from './project'

/**
 * Scene layouts edited in the preview (spec §22). Only the scene's own layout changes: clips,
 * framing and panel texts and overlays are placed relative to their panel, so they follow it.
 * An edit marks the arrangement as edited by hand, as timeline edits do, so a later recipe change
 * doesn't regenerate it away.
 */

/** Writes a scene's layout; steps with the same `key` merge (one drag is one undo step). */
export function setSceneLayout(sceneId: string, layout: LayoutRef, label: string, key?: string, sticky = true): void {
  store.edit(
    label,
    (d) => {
      const scene = d.arrangement.scenes.find((s) => s.id === sceneId)
      // Inserted scenes can be arranged once they have panels of their own.
      if (!scene || !scene.panels.length) return
      scene.layout = castDraft(layout)
      d.arrangement.edited = true
    },
    key ? { coalesce: key, sticky } : {}
  )
}

/** The other scenes that use the layout this scene's edited layout came from (and so would change). */
export function scenesSharing(sceneId: string): string[] {
  return sharingScenes(store.getState().project.arrangement as Arrangement, sceneId).map((s) => s.id)
}

/** Gives every scene using the same original layout this scene's edited layout (one undo step). */
export function applyLayoutToAll(sceneId: string): number {
  const ids = new Set(scenesSharing(sceneId))
  const me = store.getState().project.arrangement.scenes.find((s) => s.id === sceneId)
  if (!me || !ids.size) return 0
  const layout = me.layout
  store.edit(`Apply layout to ${ids.size + 1} scenes`, (d) => {
    for (const s of d.arrangement.scenes) if (ids.has(s.id)) s.layout = castDraft(layout)
    d.arrangement.edited = true
  })
  return ids.size
}

/** Puts a scene's layout back to the one it was edited from (one undo step); false if it wasn't edited (or that layout has too few panels). */
export function resetSceneLayout(sceneId: string): boolean {
  const me = store.getState().project.arrangement.scenes.find((s) => s.id === sceneId)
  const base = me ? baseOf(me.layout) : null
  if (!me || !base || panelCount(base) < me.panels.length) return false
  setSceneLayout(sceneId, base, 'Reset scene layout')
  return true
}

// ---- Asking the preview to open layout editing (from the Layout section) ----

/** A request to edit a scene's layout in the preview: a scene id, or null for the scene at the playhead. */
let request: { sceneId: string | null; cell?: number; n: number } | null = null
let asked = 0
const listeners = new Set<() => void>()

/** `cell`: the panel (cell position in the scene) that starts out selected, with its resize handles showing. */
export function requestLayoutEdit(sceneId: string | null = null, cell?: number): void {
  request = { sceneId, ...(cell !== undefined ? { cell } : {}), n: ++asked }
  for (const l of listeners) l()
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** The latest request (a new object for each one). */
export function useLayoutEditRequest(): { sceneId: string | null; cell?: number; n: number } | null {
  return useSyncExternalStore(subscribe, () => request)
}
