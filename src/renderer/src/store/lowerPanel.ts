import { useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'
import { DEFAULT_LOWER, parseLower, type LowerState } from '../../../shared/music/lowerPanel'

/** DAW-UI-polish cp4: lower panel state per saved project (hashed path in local storage; memory only when unsaved). View state. */
const PREFIX = 'mm.lowerPanel.'
const mem = new Map<string, LowerState>()
const subs = new Set<() => void>()

export function getLower(filePath: string | null): LowerState {
  const key = pathKey(filePath)
  const have = mem.get(key)
  if (have) return have
  let s = DEFAULT_LOWER
  if (key) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (raw) s = parseLower(JSON.parse(raw))
    } catch {
      /* defaults */
    }
  }
  mem.set(key, s)
  return s
}

export function putLower(filePath: string | null, next: LowerState): void {
  const key = pathKey(filePath)
  mem.set(key, next)
  if (key) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(next))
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
export const useLower = (filePath: string | null): LowerState => useSyncExternalStore(subscribe, () => getLower(filePath))

/** A clip was double-clicked in the arrangement: the workspace opens the right tab. */
export const OPEN_LOWER_EVENT = 'mm-open-lower'
