import { useSyncExternalStore } from 'react'
import {
  hideFromHome,
  homeLibraryCandidates,
  homeProjectFiles,
  parsePathList,
  pinToHome,
  restoreToHome,
  unpinFromHome
} from '../../../shared/homeProjects'

/** Per-profile Home hide + pin lists (UI pref in local storage; memory only if unavailable). */
const HIDDEN_PREFIX = 'mm.homeHidden.'
const PINNED_PREFIX = 'mm.homePinned.'
const memHidden = new Map<string, readonly string[]>()
const memPinned = new Map<string, readonly string[]>()
const subs = new Set<() => void>()

const keyHidden = (profile: string | null | undefined): string => HIDDEN_PREFIX + (profile ?? '')
const keyPinned = (profile: string | null | undefined): string => PINNED_PREFIX + (profile ?? '')

function loadList(map: Map<string, readonly string[]>, key: string): readonly string[] {
  const have = map.get(key)
  if (have) return have
  let list: readonly string[] = []
  try {
    list = parsePathList(localStorage.getItem(key))
  } catch {
    /* memory only */
  }
  map.set(key, list)
  return list
}

function saveList(map: Map<string, readonly string[]>, key: string, next: readonly string[]): void {
  map.set(key, next)
  try {
    if (next.length) localStorage.setItem(key, JSON.stringify(next))
    else localStorage.removeItem(key)
  } catch {
    /* memory only */
  }
  subs.forEach((f) => f())
}

const loadHidden = (profile: string | null | undefined): readonly string[] => loadList(memHidden, keyHidden(profile))
const loadPinned = (profile: string | null | undefined): readonly string[] => loadList(memPinned, keyPinned(profile))

export function removeProjectFromHome(profile: string | null | undefined, file: string): void {
  saveList(memHidden, keyHidden(profile), hideFromHome(loadHidden(profile), file))
}

export function restoreProjectToHome(profile: string | null | undefined, file: string): void {
  const hidden = restoreToHome(loadHidden(profile), file)
  saveList(memHidden, keyHidden(profile), hidden)
  // Ensure it appears even when not in recent: pin it.
  const { pinned } = pinToHome(loadPinned(profile), hidden, file)
  saveList(memPinned, keyPinned(profile), pinned)
}

export function addProjectToHome(profile: string | null | undefined, file: string): void {
  const { pinned, hidden } = pinToHome(loadPinned(profile), loadHidden(profile), file)
  saveList(memHidden, keyHidden(profile), hidden)
  saveList(memPinned, keyPinned(profile), pinned)
}

export function unpinHomeProject(profile: string | null | undefined, file: string): void {
  saveList(memPinned, keyPinned(profile), unpinFromHome(loadPinned(profile), file))
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export function useHomeHidden(profile: string | null | undefined): readonly string[] {
  return useSyncExternalStore(subscribe, () => loadHidden(profile))
}

export function useHomePinned(profile: string | null | undefined): readonly string[] {
  return useSyncExternalStore(subscribe, () => loadPinned(profile))
}

export function useHomeProjectFiles(profile: string | null | undefined, recent: readonly string[], cap = 8): readonly string[] {
  const hidden = useHomeHidden(profile)
  const pinned = useHomePinned(profile)
  return homeProjectFiles(recent, pinned, hidden, cap)
}

export function useHomeLibraryCandidates(profile: string | null | undefined, recent: readonly string[]): readonly string[] {
  const hidden = useHomeHidden(profile)
  const pinned = useHomePinned(profile)
  return homeLibraryCandidates(recent, pinned, hidden)
}
