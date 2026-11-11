import { useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'
import {
  defaultTrackGroupsView,
  parseTrackGroupsView,
  sameTrackGroupsView,
  type TrackGroupsView
} from '../../../shared/trackGroups'

/**
 * Per-project collapse state for timeline / arrangement track sections and purpose groups.
 * View state only (hashed path in localStorage; memory-only while unsaved). Never in the project file or undo.
 */
const PREFIX = 'mm.trackGroups.'
const mem = new Map<string, TrackGroupsView>()
const subs = new Set<() => void>()

export function getTrackGroups(filePath: string | null): TrackGroupsView {
  const key = pathKey(filePath)
  const have = mem.get(key)
  if (have) return have
  let v = defaultTrackGroupsView()
  if (key) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (raw) v = parseTrackGroupsView(JSON.parse(raw))
    } catch {
      /* storage unavailable or malformed: defaults */
    }
  }
  mem.set(key, v)
  return v
}

export function putTrackGroups(filePath: string | null, next: TrackGroupsView): void {
  const key = pathKey(filePath)
  const prev = mem.get(key) ?? defaultTrackGroupsView()
  if (sameTrackGroupsView(prev, next)) return
  mem.set(key, next)
  if (key) {
    try {
      if (!next.collapsed.length) localStorage.removeItem(PREFIX + key)
      else localStorage.setItem(PREFIX + key, JSON.stringify(next))
    } catch {
      /* memory only */
    }
  }
  subs.forEach((f) => f())
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useTrackGroups = (filePath: string | null): TrackGroupsView =>
  useSyncExternalStore(subscribe, () => getTrackGroups(filePath))
