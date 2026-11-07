import { useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'
import { DEFAULT_HEIGHTS, parseHeights, type TrackHeights } from '../../../shared/music/trackHeights'

/** DAW-UI-polish cp1: arrangement track heights per saved project (hashed path in local storage; memory only when unsaved). View state. */
const PREFIX = 'mm.trackHeights.'
const mem = new Map<string, TrackHeights>()
const subs = new Set<() => void>()

export function getHeights(filePath: string | null): TrackHeights {
  const key = pathKey(filePath)
  const have = mem.get(key)
  if (have) return have
  let h = DEFAULT_HEIGHTS
  if (key) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (raw) h = parseHeights(JSON.parse(raw))
    } catch {
      /* storage unavailable or malformed: defaults */
    }
  }
  mem.set(key, h)
  return h
}

export function putHeights(filePath: string | null, next: TrackHeights): void {
  const key = pathKey(filePath)
  mem.set(key, next)
  if (key) {
    try {
      if (next.all === 'normal' && !Object.keys(next.per).length) localStorage.removeItem(PREFIX + key)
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
export const useTrackHeights = (filePath: string | null): TrackHeights => useSyncExternalStore(subscribe, () => getHeights(filePath))
