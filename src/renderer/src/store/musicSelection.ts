import { useSyncExternalStore } from 'react'
import type { MusicSelection } from '../../../shared/music/inspectorKinds'

/** What is selected in the Music Studio arrangement (clips, or one track), shared by the arrangement and the Inspector. View state only. */
let sel: MusicSelection = { clips: [], track: null }
const listeners = new Set<() => void>()
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const set = (next: MusicSelection): void => {
  sel = next
  listeners.forEach((l) => l())
}

export const musicSelection = (): MusicSelection => sel
export const useMusicSelection = (): MusicSelection => useSyncExternalStore(subscribe, musicSelection)
/** Selecting clips clears the track selection. */
export const setSelectedClips = (next: readonly string[] | ((prev: readonly string[]) => readonly string[])): void =>
  set({ clips: typeof next === 'function' ? next(sel.clips) : next, track: null })
export const setSelectedTrack = (id: string | null): void => set({ clips: [], track: id })
export const setSelectedMidi = (clipId: string, noteIds: readonly string[]): void => set({ clips: [], track: null, midi: { clipId, noteIds } })
