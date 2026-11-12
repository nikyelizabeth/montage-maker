import { useSyncExternalStore } from 'react'
import { defaultHomeLayout, parseHomeLayout, type HomeLayout } from '../../../shared/homeLayout'

/** Home layout per profile (UI pref in local storage; memory only if storage is unavailable). */
const PREFIX = 'mm.homeLayout.'
const mem = new Map<string, HomeLayout>()
/** One-step undo of the last layout mutation (session only; not persisted). */
const undo = new Map<string, HomeLayout>()
const subs = new Set<() => void>()
const keyOf = (profile: string | null | undefined): string => PREFIX + (profile ?? '')

function load(profile: string | null | undefined): HomeLayout {
  const k = keyOf(profile)
  const have = mem.get(k)
  if (have) return have
  let l = defaultHomeLayout()
  try {
    l = parseHomeLayout(localStorage.getItem(k))
  } catch {
    /* memory only */
  }
  mem.set(k, l)
  return l
}

function persist(profile: string | null | undefined, l: HomeLayout): void {
  const k = keyOf(profile)
  mem.set(k, l)
  try {
    localStorage.setItem(k, JSON.stringify(l))
  } catch {
    /* memory only */
  }
  subs.forEach((f) => f())
}

export function setHomeLayout(profile: string | null | undefined, l: HomeLayout, opts?: { undoable?: boolean }): void {
  const k = keyOf(profile)
  if (opts?.undoable !== false) {
    const prev = mem.get(k) ?? load(profile)
    undo.set(k, prev)
  }
  persist(profile, l)
}

/** Restores the previous layout from the last undoable setHomeLayout. */
export function undoHomeLayout(profile: string | null | undefined): boolean {
  const k = keyOf(profile)
  const prev = undo.get(k)
  if (!prev) return false
  undo.delete(k)
  persist(profile, prev)
  return true
}

export function canUndoHomeLayout(profile: string | null | undefined): boolean {
  return undo.has(keyOf(profile))
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useHomeLayout = (profile: string | null | undefined): HomeLayout => useSyncExternalStore(subscribe, () => load(profile))
export const getHomeLayout = load

/** Test helper: clear in-memory layout + undo for a profile key. */
export function _resetHomeLayoutStoreForTests(): void {
  mem.clear()
  undo.clear()
  subs.forEach((f) => f())
}
