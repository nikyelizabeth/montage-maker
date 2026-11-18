import { useSyncExternalStore } from 'react'
import type { Arrangement } from '../../../../shared/montage/model'
import type { MediaItem } from '../../../../shared/types'
import * as store from '../project'
import { buildAngles, switchAngle, syncTake, takeEnvelope, type AngleSnap, type BuildAnglesResult, type SwitchResult, type SyncedTake, type TakeSync } from './cmWave2Takes'

/**
 * Music Video multicam takes (CM-3) view state: whether the takes toolbar shows, the switch snap, the chosen takes and
 * their sync results. UI state for this window session only; nothing here is saved. Only `buildAnglesNow` and
 * `switchAngleNow` edit the project, each as one undo step.
 */
export interface TakeEntry {
  sourceId: string
  /** Sync result; undefined until synced, null when the take has no usable sound. */
  sync?: TakeSync | null
}

export interface TakeState {
  show: boolean
  snap: AngleSnap
  takes: readonly TakeEntry[]
  busy: boolean
}

let state: TakeState = { show: false, snap: 'beat', takes: [], busy: false }
const listeners = new Set<() => void>()
const emit = (next: TakeState): void => {
  state = next
  listeners.forEach((l) => l())
}

export const getTakes = (): TakeState => state
export const useTakes = (): TakeState =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => state
  )

export function setTakes(patch: Partial<Pick<TakeState, 'show' | 'snap'>>): void {
  emit({ ...state, ...patch })
}

/** Adds a take (a video in the project's media); a take added again is ignored. At most 9 (one key each). */
export function addTake(sourceId: string): void {
  if (state.takes.some((t) => t.sourceId === sourceId) || state.takes.length >= 9) return
  emit({ ...state, takes: [...state.takes, { sourceId }] })
}

export function removeTake(sourceId: string): void {
  emit({ ...state, takes: state.takes.filter((t) => t.sourceId !== sourceId) })
}

/**
 * Syncs every chosen take to the song: the take's sound (the same waveform peaks the timeline draws) against the song's
 * energy curve at `SYNC_BIN_SEC`. `song` is that curve; `fetch` loads a file's peaks (100 a second, 0..255).
 */
export async function syncTakes(song: ArrayLike<number>, paths: ReadonlyMap<string, string>, fetch: (file: string) => Promise<Uint8Array | null>): Promise<void> {
  if (state.busy) return
  emit({ ...state, busy: true })
  try {
    const out: TakeEntry[] = []
    for (const t of state.takes) {
      const file = paths.get(t.sourceId)
      const peaks = file ? await fetch(file).catch(() => null) : null
      out.push({ sourceId: t.sourceId, sync: peaks ? syncTake(song, takeEnvelope(peaks)) : null })
    }
    // Keep takes added or removed while syncing as they are now.
    const done = new Map(out.map((t) => [t.sourceId, t]))
    emit({ ...state, busy: false, takes: state.takes.map((t) => done.get(t.sourceId) ?? t) })
  } catch {
    emit({ ...state, busy: false })
  }
}

/** The synced takes, in their chosen order, with their lengths (seconds) from the media items. */
export function syncedTakes(takes: readonly TakeEntry[], lengths: ReadonlyMap<string, number>): SyncedTake[] {
  const out: SyncedTake[] = []
  for (const t of takes) {
    const len = lengths.get(t.sourceId)
    if (t.sync && len && len > 0) out.push({ sourceId: t.sourceId, offset: t.sync.offset, length: len })
  }
  return out
}

function itemsAndTakes(): { items: Map<string, MediaItem>; takes: SyncedTake[] } {
  const p = store.getState().project
  const items = new Map(p.media.map((m) => [m.id, m]))
  const lengths = new Map(p.media.map((m) => [m.id, m.naturalDuration ?? 0]))
  return { items, takes: syncedTakes(state.takes, lengths) }
}

/** "Build angles" as ONE undo step; a dry run on a copy first, so a no-op never adds an empty undo step. */
export function buildAnglesNow(songLength: number): BuildAnglesResult {
  const { items, takes } = itemsAndTakes()
  const p = store.getState().project
  const probe = buildAngles(structuredClone(p.arrangement) as Arrangement, takes, p.render.fps, items, songLength)
  if (!probe.laid && !probe.stacked) return probe
  let res = probe
  store.edit(`Build angles: ${takes.length} ${takes.length === 1 ? 'take' : 'takes'}`, (d) => {
    res = buildAngles(d.arrangement as Arrangement, takes, d.render.fps, items, songLength)
  })
  return res
}

/** Switches to take `sourceId` from song time `t` (already snapped) as ONE undo step ("Angle 2 at 0:41"). */
export function switchAngleNow(t: number, sourceId: string, label: string): SwitchResult {
  const { items, takes } = itemsAndTakes()
  const take = takes.find((k) => k.sourceId === sourceId)
  if (!take) return { ok: false, reason: 'Sync this take first.' }
  const p = store.getState().project
  const probe = switchAngle(structuredClone(p.arrangement) as Arrangement, t, take, takes, p.render.fps, items)
  if (!probe.ok) return probe
  let res: SwitchResult = probe
  store.edit(label, (d) => {
    res = switchAngle(d.arrangement as Arrangement, t, take, takes, d.render.fps, items)
  })
  return res
}
