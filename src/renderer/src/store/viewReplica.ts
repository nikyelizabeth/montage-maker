import { useSyncExternalStore } from 'react'
import type { Draft } from 'immer'
import { ViewClient } from '../../../shared/intents'
import type { Project } from '../../../shared/types'
import * as store from './project'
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
      if (shared) store.mirror(shared)
      drain()
      for (const l of listeners) l()
    }
  )
  client = c
  store.setViewRouter({
    edit: (label, recipe, opts) => queueEdit(label, recipe, opts.coalesce),
    undo: () => void viewUndo(),
    redo: () => void viewRedo(),
    jumpTo: (stepId) => void viewJumpTo(stepId)
  })
  const offs = [api.onMessage((m) => c.message(m)), api.onResult((r) => c.result(r)), api.onResume(() => c.resync())]
  c.start()
  return () => {
    for (const off of offs) off()
    client = null
    shared = null
    pending = null
    store.setViewRouter(null)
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
export const viewJumpTo = (stepId: number): boolean => client?.jumpTo(stepId) ?? false

/**
 * Panels written for the editor's store call edit on every pointer move of a drag. A view sends one intent at a time:
 * while one waits for the editor's answer (the replica's revision moving, or a short timeout) only the latest
 * further edit is kept, then sent. The editor merges them through the coalesce key into one undo step.
 */
type Queued = { label: string; recipe: (d: Draft<Project>) => void; coalesce?: string }
let pending: Queued | null = null
let inflightRev = -1
let inflightAt = 0
const INFLIGHT_MS = 1500

function inflight(): boolean {
  return inflightRev >= 0 && !!client && client.replica.rev === inflightRev && Date.now() - inflightAt < INFLIGHT_MS
}

function send(q: Queued): void {
  if (client?.edit(q.label, q.recipe, q.coalesce ? { coalesce: q.coalesce } : {})) {
    inflightRev = client.replica.rev
    inflightAt = Date.now()
  }
}

function queueEdit(label: string, recipe: Queued['recipe'], coalesce?: string): void {
  const q = { label, recipe, ...(coalesce ? { coalesce } : {}) }
  if (inflight()) {
    pending = q
    setTimeout(drain, INFLIGHT_MS + 10)
  } else send(q)
}

function drain(): void {
  if (!pending || inflight()) return
  const q = pending
  pending = null
  send(q)
}
