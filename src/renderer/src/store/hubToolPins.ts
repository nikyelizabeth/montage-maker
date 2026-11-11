import { useSyncExternalStore } from 'react'
import { parseToolPins, toggleToolPin } from '../../../shared/hubToolPins'

/** Home pinned tools per profile (UI pref in local storage). */
const PREFIX = 'mm.hubToolPins.'
const mem = new Map<string, readonly string[]>()
const subs = new Set<() => void>()

const keyOf = (profile: string | null | undefined): string => PREFIX + (profile ?? '')

function load(profile: string | null | undefined): readonly string[] {
  const k = keyOf(profile)
  const have = mem.get(k)
  if (have) return have
  let list: readonly string[] = []
  try {
    list = parseToolPins(localStorage.getItem(k))
  } catch {
    /* memory only */
  }
  mem.set(k, list)
  return list
}

export function toggleHubToolPin(profile: string | null | undefined, id: string): void {
  const k = keyOf(profile)
  const next = toggleToolPin(load(profile), id)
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

export const useHubToolPins = (profile: string | null | undefined): readonly string[] =>
  useSyncExternalStore(subscribe, () => load(profile))
