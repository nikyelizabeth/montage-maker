import { useSyncExternalStore } from 'react'
import { ViewClient } from '../../../shared/intents'
import type { SharedProject } from '../../../shared/replica'

/**
 * The read-only project in a view window (D3.3b). A view never loads a session, autosaves or edits: it follows the
 * editor's replication and sends intents. Panels read it with `useShared()` and change it with `viewEdit`,
 * `viewUndo` and `viewRedo` (commit on pointer-up, never during a drag). Not used in the editor window.
 */
let client: ViewClient | null = null
let shared: SharedProject | null = null
const listeners = new Set<() => void>()

/** Starts following the editor; returns the stop function. */
export function startViewMode(): () => void {
  const api = window.api.replica
  const c = new ViewClient(
    { request: () => api.request(), sendIntent: (i) => api.sendIntent(i) },
    () => {
      shared = c.replica.state
      for (const l of listeners) l()
    }
  )
  client = c
  const offs = [api.onMessage((m) => c.message(m)), api.onResult((r) => c.result(r)), api.onResume(() => c.resync())]
  c.start()
  return () => {
    for (const off of offs) off()
    client = null
    shared = null
  }
}

/** The editor's project and meta (null until the first snapshot). */
export function useShared(): SharedProject | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => shared
  )
}

export const viewEdit: ViewClient['edit'] = (label, recipe, opts) => client?.edit(label, recipe, opts) ?? false
export const viewUndo = (): boolean => client?.undo() ?? false
export const viewRedo = (): boolean => client?.redo() ?? false
