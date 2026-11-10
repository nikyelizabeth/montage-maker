import { useSyncExternalStore } from 'react'
import { enqueueItems, playableItems, playerQueueOf, queueFrom, type PlayerItem } from '../../../shared/player'
import { queueForOutputs } from '../../../shared/playerSources'
import { addPlayerRecents, dropProtectedRecents } from '../../../shared/playerRecents'
import { isProtectedPath } from '../../../shared/library'
import { NO_FLOAT, floatOnEnqueue, floatOnView, type PlayerFloat } from '../../../shared/playerFloat'

/**
 * The docked media player's queue (MP-1). Nothing is stored on disk. The start panel's recents (HM-1) live in memory only,
 * hold no protected items, and are forgotten on lock. The montage Preview, its clock and the project playhead are never involved.
 */
export interface PlayerQueue {
  items: PlayerItem[]
  index: number
}

let state: PlayerQueue | null = null
let recents: PlayerItem[] = []
/** OP-2: the floating player (queue actions on another page only) and the page it belongs to (shared/playerFloat). */
let float: PlayerFloat = NO_FLOAT
/** The page App shows (told by App through notePlayerView), so a queue action knows where its float belongs. */
let shownView = 'montage'
/** Counts "show the Player page" requests (Play from a list, a job, Open file…); App answers each with openPage('player'). */
let pageAsk = 0
const subs = new Set<() => void>()
const emit = (): void => subs.forEach((fn) => fn())

export const getPlayer = (): PlayerQueue | null => state
export const getRecents = (): PlayerItem[] => recents
export const getPlayerFloat = (): PlayerFloat => float
export const getPlayerPageAsk = (): number => pageAsk

/** Plays a queue on the Player page (OP-2: playing is never the floating player). */
export function openPlayer(q: PlayerQueue | null): void {
  state = q && q.items.length ? { items: q.items, index: Math.min(Math.max(q.index, 0), q.items.length - 1) } : null
  if (state) {
    recents = addPlayerRecents(recents, state.items, isProtectedPath)
    float = NO_FLOAT
    pageAsk++
  }
  emit()
}

/** "Open file…": the user picks media files and they play on the Player page. Nothing picked = no change. */
export async function pickAndPlay(): Promise<void> {
  openPlayer(playerQueueOf(await window.api.pickFiles('media')))
}

/** App reports the shown page: the Player page adopts a floating queue (shared/playerFloat). */
export function notePlayerView(view: string): void {
  shownView = view
  const next = floatOnView(float, view)
  if (next === float) return
  float = next
  emit()
}

/** Forgets the recents (the app locked). */
export function forgetPlayerRecents(): void {
  recents = []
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

/** Plays a finished job's output (export, extract, convert, download …) in the player; false when nothing in it is playable. */
export function playOutputs(outputs: readonly string[], clicked?: string): boolean {
  const q = queueForOutputs(outputs, clicked)
  if (!q) return false
  openPlayer(q)
  return true
}

/**
 * "Add to queue" / "Play next" (MP-3). Goes to the docked player's queue; with none docked, to the detached window when one is
 * open; otherwise it starts the docked player with these items. Returns a short sentence for the caller to show.
 */
export async function enqueuePlayer(all: { path?: string | null; title?: string }[], where: 'end' | 'next'): Promise<string> {
  const items = playableItems(all)
  if (!items.length) return 'Nothing playable to add.'
  if (!state) {
    const sent = await window.api.player.enqueue(items, where).catch(() => false)
    if (sent === 0) return 'The queue in the player window is full (500 items).'
    if (sent) return where === 'next' ? 'Will play next in the player window.' : 'Added to the queue in the player window.'
  }
  const r = enqueueItems(state, items, where)
  if (!r.added) return 'The queue is full (500 items).'
  const fresh = !state
  state = r.queue
  float = floatOnEnqueue(shownView)
  emit()
  if (fresh) return 'Started the player with this item.'
  return `${r.added === 1 ? 'Added 1 item' : `Added ${r.added} items`} ${where === 'next' ? 'to play next' : 'to the end of the queue'}${r.added < items.length ? ' (the queue is full, the rest were left out)' : ''}.`
}

/** Replaces the queue after the player reordered, removed or cleared items. */
export function setPlayerQueue(q: PlayerQueue | null): void {
  state = q && q.items.length ? { items: q.items, index: clampIndex(q) } : null
  emit()
}
const clampIndex = (q: PlayerQueue): number => Math.min(Math.max(q.index, 0), q.items.length - 1)

export function setPlayerIndex(i: number): void {
  if (!state || i < 0 || i >= state.items.length || i === state.index) return
  state = { ...state, index: i }
  emit()
}

/** Closes the player and forgets the queue (also called when the app or a protected folder locks). */
export function closePlayer(): void {
  if (!state && !float.floating) return
  state = null
  float = NO_FLOAT
  emit()
}

/** Drops protected items; closes the player if nothing else is left. */
export function dropProtectedFromPlayer(isProtected: (p: string) => boolean): void {
  const kept = dropProtectedRecents(recents, isProtected)
  if (kept.length !== recents.length) {
    recents = kept
    emit()
  }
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
export const usePlayerFloat = (): PlayerFloat => useSyncExternalStore(subscribe, getPlayerFloat)
export const usePlayerPageAsk = (): number => useSyncExternalStore(subscribe, getPlayerPageAsk)
export const usePlayerRecents = (): PlayerItem[] => useSyncExternalStore(subscribe, getRecents)
