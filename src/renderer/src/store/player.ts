import { useSyncExternalStore } from 'react'
import { queueFrom, type PlayerItem } from '../../../shared/player'

/**
 * The docked media player's queue (MP-1). Nothing is stored on disk: no history, no "recent" list, so there is nothing to
 * clear on lock beyond closing the player. The montage Preview, its clock and the project playhead are never involved.
 */
export interface PlayerQueue {
  items: PlayerItem[]
  index: number
}

let state: PlayerQueue | null = null
const subs = new Set<() => void>()
const emit = (): void => subs.forEach((fn) => fn())

export const getPlayer = (): PlayerQueue | null => state

export function openPlayer(q: PlayerQueue | null): void {
  state = q && q.items.length ? { items: q.items, index: Math.min(Math.max(q.index, 0), q.items.length - 1) } : null
  emit()
}

/** Plays `clicked` from a list of items (the others become next/previous). */
export function playFromList(all: { path?: string | null; title?: string }[], clicked: { path?: string | null }): boolean {
  if (!clicked.path) return false
  const q = queueFrom(all, clicked.path)
  if (!q) return false
  openPlayer(q)
  return true
}

export function setPlayerIndex(i: number): void {
  if (!state || i < 0 || i >= state.items.length || i === state.index) return
  state = { ...state, index: i }
  emit()
}

/** Closes the player and forgets the queue (also called when the app or a protected folder locks). */
export function closePlayer(): void {
  if (!state) return
  state = null
  emit()
}

/** Drops protected items; closes the player if nothing else is left. */
export function dropProtectedFromPlayer(isProtected: (p: string) => boolean): void {
  if (!state) return
  if (isProtected(state.items[state.index].path)) return closePlayer()
  const items = state.items.filter((x) => !isProtected(x.path))
  if (items.length === state.items.length) return
  const cur = state.items[state.index].path
  state = { items, index: Math.max(0, items.findIndex((x) => x.path === cur)) }
  emit()
}

const subscribe = (fn: () => void): (() => void) => {
  subs.add(fn)
  return () => subs.delete(fn)
}

export const usePlayerQueue = (): PlayerQueue | null => useSyncExternalStore(subscribe, getPlayer)
