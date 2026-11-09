import { useSyncExternalStore } from 'react'
import type { MusicSelection } from '../../../shared/music/inspectorKinds'

/**
 * What is selected in the Music Studio arrangement (clips, or one track, or notes of a MIDI clip), shared by the arrangement,
 * the piano roll and the Inspector. View state only. DAW-CARRY-5b: shared across windows through `uiSync` (`musicSelection`):
 * the editor publishes every change; a pop-out shows its own change at once and sends it to the editor through the router
 * (the editor validates it and tells the other windows).
 */
let sel: MusicSelection = { clips: [], track: null }
const listeners = new Set<() => void>()
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const emit = (next: MusicSelection): void => {
  sel = next
  listeners.forEach((l) => l())
}
let router: ((s: MusicSelection) => void) | null = null
/** A pop-out sends its changes to the editor; the editor window has no router. */
export function setMusicSelectionRouter(fn: ((s: MusicSelection) => void) | null): void {
  router = fn
}
const set = (next: MusicSelection): void => {
  emit(next)
  router?.(next)
}

export const musicSelection = (): MusicSelection => sel
export const useMusicSelection = (): MusicSelection => useSyncExternalStore(subscribe, musicSelection)
export const subscribeMusicSelection = subscribe
/** Selecting clips clears the track selection. */
export const setSelectedClips = (next: readonly string[] | ((prev: readonly string[]) => readonly string[])): void =>
  set({ clips: typeof next === 'function' ? next(sel.clips) : next, track: null })
export const setSelectedTrack = (id: string | null): void => set({ clips: [], track: id })
export const setSelectedMidi = (clipId: string, noteIds: readonly string[]): void => set({ clips: [], track: null, midi: { clipId, noteIds } })

const same = (a: MusicSelection, b: MusicSelection): boolean =>
  a.track === b.track &&
  a.clips.length === b.clips.length && a.clips.every((c, i) => c === b.clips[i]) &&
  (a.midi?.clipId ?? null) === (b.midi?.clipId ?? null) &&
  (a.midi?.noteIds.length ?? 0) === (b.midi?.noteIds.length ?? 0) && (a.midi?.noteIds ?? []).every((n, i) => n === b.midi!.noteIds[i])

/** The selection another window made (editor publish in a pop-out, a pop-out's intent in the editor); never routed back. */
export function applyRemoteMusicSelection(next: MusicSelection): void {
  if (!same(sel, next)) emit(next)
}
