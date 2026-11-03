import { useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'

/**
 * Which scenes are collapsed on the timeline, per project (spec 30). View state: not in the project file
 * and not in undo history. Kept per saved-project path (hashed) in local storage so it survives reopening;
 * an unsaved project keeps it in memory only. Unknown ids are harmless and pruned when read against the scenes.
 */
const mem = new Map<string, ReadonlySet<string>>()
const subs = new Set<() => void>()
const EMPTY: ReadonlySet<string> = new Set()
const PREFIX = 'mm.collapsedScenes.'

function load(key: string): ReadonlySet<string> {
  const have = mem.get(key)
  if (have) return have
  let set: ReadonlySet<string> = EMPTY
  if (key) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      const arr = raw ? JSON.parse(raw) : []
      if (Array.isArray(arr)) set = new Set(arr.filter((x): x is string => typeof x === 'string'))
    } catch {
      /* storage unavailable: memory only */
    }
  }
  mem.set(key, set)
  return set
}

export function getCollapsed(filePath: string | null): ReadonlySet<string> {
  return load(pathKey(filePath))
}

export function setCollapsed(filePath: string | null, next: ReadonlySet<string>): void {
  const key = pathKey(filePath)
  mem.set(key, next)
  if (key) {
    try {
      if (next.size) localStorage.setItem(PREFIX + key, JSON.stringify([...next]))
      else localStorage.removeItem(PREFIX + key)
    } catch {
      /* memory only */
    }
  }
  subs.forEach((f) => f())
}

export function toggleCollapsed(filePath: string | null, ids: string[], collapse: boolean): void {
  const n = new Set(getCollapsed(filePath))
  for (const id of ids) {
    if (collapse) n.add(id)
    else n.delete(id)
  }
  setCollapsed(filePath, n)
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useCollapsed = (filePath: string | null): ReadonlySet<string> => useSyncExternalStore(subscribe, () => getCollapsed(filePath))
