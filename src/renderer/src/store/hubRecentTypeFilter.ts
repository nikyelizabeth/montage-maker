import { useSyncExternalStore } from 'react'
import { parseRecentTypeFilter } from '../../../shared/hubRecentTypeFilter'
import type { WorkspaceMode } from '../../../shared/workspaceMode'

/** Home recent-projects type filter per profile (UI pref in local storage; memory only if storage is unavailable). */
const PREFIX = 'mm.hubRecentTypeFilter.'
const mem = new Map<string, readonly WorkspaceMode[]>()
const subs = new Set<() => void>()

const keyOf = (profile: string | null | undefined): string => PREFIX + (profile ?? '')

function load(profile: string | null | undefined): readonly WorkspaceMode[] {
  const k = keyOf(profile)
  const have = mem.get(k)
  if (have) return have
  let list: readonly WorkspaceMode[] = []
  try {
    list = parseRecentTypeFilter(localStorage.getItem(k))
  } catch {
    /* memory only */
  }
  mem.set(k, list)
  return list
}

export function setHubRecentTypeFilter(profile: string | null | undefined, sel: readonly WorkspaceMode[]): void {
  const k = keyOf(profile)
  const next = [...sel]
  mem.set(k, next)
  try {
    if (next.length) localStorage.setItem(k, JSON.stringify(next))
    else localStorage.removeItem(k)
  } catch {
    /* memory only */
  }
  subs.forEach((f) => f())
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useHubRecentTypeFilter = (profile: string | null | undefined): readonly WorkspaceMode[] =>
  useSyncExternalStore(subscribe, () => load(profile))

/** Test helper: clear in-memory cache (and optionally wipe localStorage keys for PREFIX). */
export function _resetHubRecentTypeFilterStoreForTests(): void {
  mem.clear()
}
