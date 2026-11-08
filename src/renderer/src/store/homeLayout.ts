import { useSyncExternalStore } from 'react'
import { defaultHomeLayout, parseHomeLayout, type HomeLayout } from '../../../shared/homeLayout'

/** Home layout per profile (UI pref in local storage; memory only if storage is unavailable). */
const PREFIX = 'mm.homeLayout.'
const mem = new Map<string, HomeLayout>()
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

export function setHomeLayout(profile: string | null | undefined, l: HomeLayout): void {
  const k = keyOf(profile)
  mem.set(k, l)
  try {
    localStorage.setItem(k, JSON.stringify(l))
  } catch {
    /* memory only */
  }
  subs.forEach((f) => f())
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useHomeLayout = (profile: string | null | undefined): HomeLayout => useSyncExternalStore(subscribe, () => load(profile))
export const getHomeLayout = load
