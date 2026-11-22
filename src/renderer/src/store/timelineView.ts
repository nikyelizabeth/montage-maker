import { useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import { activePreview } from '../preview/active'
import * as projectStore from './project'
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

/** What a sequence tab remembers while it is not the active one (view state, never saved in the project). */
export interface SequenceViewStash {
  zoom: number | null
  scrollX: number
  playhead: number
}
const sequenceViews = new Map<string, SequenceViewStash>()

/**
 * Sequence tab switch: keeps `from`'s zoom, scroll and playhead, applies `to`'s (or the defaults for one never
 * shown), and returns the playhead to restore (null = leave it). Other timeline view state is shared by all tabs.
 */
export function switchSequenceView(from: string, to: string, playhead: number): number | null {
  sequenceViews.set(from, { zoom: current.zoom, scrollX: current.scrollX, playhead })
  const back = sequenceViews.get(to)
  patchTimelineView({ zoom: back?.zoom ?? null, scrollX: back?.scrollX ?? 0 })
  return back?.playhead ?? null
}

/** Forget a sequence's remembered view (the sequence was removed, or a different project opened). */
export function forgetSequenceView(id?: string): void {
  if (id === undefined) sequenceViews.clear()
  else sequenceViews.delete(id)
}

export const peekSequenceView = (id: string): SequenceViewStash | undefined => sequenceViews.get(id)

/** Harness read-out of the timeline view state (read-only). */
if (typeof window !== 'undefined') (window as unknown as { __mmTimelineView?: unknown }).__mmTimelineView = { get: getTimelineView }

let seenSeq =projectStore.getState().activeSequence
let seenFile = projectStore.getState().filePath
projectStore.subscribe(() => {
  const st = projectStore.getState()
  const ids = new Set((st.canonical.sequences ?? []).map((q) => q.id))
  for (const id of [...sequenceViews.keys()]) if (id !== MAIN_SEQUENCE_ID && !ids.has(id)) sequenceViews.delete(id)
  if (st.filePath !== seenFile) {
    // Another project: nothing remembered carries over.
    seenFile = st.filePath
    seenSeq = st.activeSequence
    sequenceViews.clear()
    return
  }
  if (st.activeSequence === seenSeq) return
  const from = seenSeq
  seenSeq = st.activeSequence
  const t = switchSequenceView(from, st.activeSequence, activePreview()?.now() ?? 0)
  if (t !== null) setTimeout(() => activePreview()?.seek(t), 0)
})

/** Pop-out windows: where local changes go (null in the editor). */
export function setTimelineViewRouter(r: ((v: TimelineViewState) => void) | null): void {
  router = r
}

export function subscribeTimelineView(l: () => void): () => void {
  subs.add(l)
  return () => subs.delete(l)
}

export const useTimelineView = (): TimelineViewState => useSyncExternalStore(subscribeTimelineView, getTimelineView)
