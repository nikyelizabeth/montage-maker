import { useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'
import { defaultTimelineView, parseTimelineView, pruneOrder, sameTimelineView, type TimelineViewState } from '../../../shared/timelineView'

/**
 * Timeline view state (zoom, scroll, hidden rows, row height, label width, density, expanded texts) for the open
 * project: view state, not in the project file or undo. The editor keeps it per saved-project path (hashed) in local
 * storage with a bounded number of remembered projects; an unsaved project keeps it in memory only. The detached
 * Timeline window has no storage of its own: it mirrors the editor's copy (`applyRemote`) and sends its changes
 * through the `router` (an intent the editor validates), so both windows start from the same state.
 */
const PREFIX = 'mm.timelineView.'
const ORDER_KEY = 'mm.timelineView.order'
const WRITE_MS = 300

let current: TimelineViewState = defaultTimelineView()
let key = ''
let router: ((v: TimelineViewState) => void) | null = null
const subs = new Set<() => void>()
let writeTimer: ReturnType<typeof setTimeout> | null = null

const notify = (): void => subs.forEach((f) => f())

function read(k: string): TimelineViewState {
  if (!k) return defaultTimelineView()
  try {
    const raw = localStorage.getItem(PREFIX + k)
    return (raw ? parseTimelineView(JSON.parse(raw)) : null) ?? defaultTimelineView()
  } catch {
    return defaultTimelineView()
  }
}

function persistNow(): void {
  writeTimer = null
  if (!key) return
  try {
    const def = defaultTimelineView()
    if (sameTimelineView(current, def)) localStorage.removeItem(PREFIX + key)
    else {
      localStorage.setItem(PREFIX + key, JSON.stringify(current))
      let order: string[] = []
      try {
        const o = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]')
        if (Array.isArray(o)) order = o.filter((x): x is string => typeof x === 'string')
      } catch {
        /* start a new order */
      }
      const p = pruneOrder([...order.filter((k) => k !== key), key])
      for (const k of p.drop) localStorage.removeItem(PREFIX + k)
      localStorage.setItem(ORDER_KEY, JSON.stringify(p.order))
    }
  } catch {
    /* memory only */
  }
}

const schedulePersist = (): void => {
  if (router || !key) return
  if (writeTimer) clearTimeout(writeTimer)
  writeTimer = setTimeout(persistNow, WRITE_MS)
}

/** Editor: switch to a project's saved view state (called when the open project's path changes). */
export function bindTimelineProject(filePath: string | null): void {
  const k = pathKey(filePath)
  if (writeTimer) {
    clearTimeout(writeTimer)
    persistNow()
  }
  if (k === key) return
  // A different project (or path) starts from its own saved state; an unsaved one starts from the defaults.
  key = k
  current = read(k)
  notify()
}

export const getTimelineView = (): TimelineViewState => current

/** A change from this window's UI. In a pop-out it goes to the editor; in the editor it is kept and saved. */
export function patchTimelineView(patch: Partial<TimelineViewState>): void {
  const next = parseTimelineView({ ...current, ...patch })
  if (!next || sameTimelineView(next, current)) return
  current = next
  if (router) router(next)
  else schedulePersist()
  notify()
}

/** The editor applied a validated state from a pop-out, or a pop-out received the editor's copy. */
export function applyRemoteTimelineView(v: TimelineViewState): void {
  if (sameTimelineView(v, current)) return
  current = v
  if (!router) schedulePersist()
  notify()
}

/** Pop-out windows: where local changes go (null in the editor). */
export function setTimelineViewRouter(r: ((v: TimelineViewState) => void) | null): void {
  router = r
}

export function subscribeTimelineView(l: () => void): () => void {
  subs.add(l)
  return () => subs.delete(l)
}

export const useTimelineView = (): TimelineViewState => useSyncExternalStore(subscribeTimelineView, getTimelineView)
