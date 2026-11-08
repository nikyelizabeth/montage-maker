import { useSyncExternalStore } from 'react'
import { parseFavourites, toggleFavourite } from '../../../shared/hubFavourites'

/** Home favourites per profile (UI pref in local storage; memory only if storage is unavailable). */
const PREFIX = 'mm.hubFavourites.'
const mem = new Map<string, readonly string[]>()
const subs = new Set<() => void>()

const keyOf = (profile: string | null | undefined): string => PREFIX + (profile ?? '')

function load(profile: string | null | undefined): readonly string[] {
  const k = keyOf(profile)
  const have = mem.get(k)
  if (have) return have
  let list: readonly string[] = []
  try {
    list = parseFavourites(localStorage.getItem(k))
  } catch {
    /* memory only */
  }
  mem.set(k, list)
  return list
}

export function toggleHubFavourite(profile: string | null | undefined, file: string): void {
  const k = keyOf(profile)
  const next = toggleFavourite(load(profile), file)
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

export const useHubFavourites = (profile: string | null | undefined): readonly string[] => useSyncExternalStore(subscribe, () => load(profile))
