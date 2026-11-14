/**
 * Delete-track helpers (PARITY-DAW-track-punch): count clips that would go with a track,
 * and run `removeTrack` as one undo step. When clips exist, UI confirms via the pending dialog.
 */
import { useSyncExternalStore } from 'react'
import type { MusicSection } from '../../../shared/music/model'
import { musicCommand } from './musicEdits'
import { musicSelection, setSelectedTrack } from './musicSelection'

/** Clips on the track itself (audio clips + MIDI clips routed to this track id). */
export function trackClipCount(section: MusicSection, trackId: string): number {
  const t = section.tracks.find((x) => x.id === trackId)
  if (!t) return 0
  const audio = (t.clips ?? []).length
  const midi = (section.midi?.clips ?? []).filter((c) => c.trackId === trackId).length
  return audio + midi
}

export function removeTrackNeedsConfirm(section: MusicSection, trackId: string): boolean {
  return trackClipCount(section, trackId) > 0
}

/** Runs removeTrack; clears selection when the deleted track was selected. Returns refusal text or null. */
export function runRemoveTrack(trackId: string): string | null {
  const why = musicCommand({ op: 'removeTrack', id: trackId })
  if (!why && musicSelection().track === trackId) setSelectedTrack(null)
  return why
}

export type PendingRemoveTrack = { id: string; name: string; clips: number }

let pending: PendingRemoveTrack | null = null
const listeners = new Set<() => void>()
const emit = (): void => { for (const l of listeners) l() }

export const pendingRemoveTrack = (): PendingRemoveTrack | null => pending
export const usePendingRemoveTrack = (): PendingRemoveTrack | null =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, pendingRemoveTrack)

/** Ask to delete: immediate when empty; otherwise open the confirm dialog. */
export function requestRemoveTrack(section: MusicSection, trackId: string): string | null {
  const t = section.tracks.find((x) => x.id === trackId)
  if (!t) return 'No such track.'
  const clips = trackClipCount(section, trackId)
  if (clips === 0) return runRemoveTrack(trackId)
  pending = { id: t.id, name: t.name, clips }
  emit()
  return null
}

export function confirmPendingRemoveTrack(): string | null {
  const p = pending
  if (!p) return null
  pending = null
  emit()
  return runRemoveTrack(p.id)
}

export function cancelPendingRemoveTrack(): void {
  if (!pending) return
  pending = null
  emit()
}
