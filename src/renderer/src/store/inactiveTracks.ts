/**
 * Inactive tracks (1.6.14): window side. One user action = one music command = one undo step (a bulk change is one batch).
 * Does not touch the audio thread; the main process drops inactive tracks before playback and export.
 */
import type { MusicSection } from '../../../shared/music/model'
import { bulkInactivePlan, INACTIVE_TRACKS_LABS_ID, isTrackInactive } from '../../../shared/music/inactiveTracks'
import { musicCommand } from './musicEdits'

export { INACTIVE_TRACKS_LABS_ID }

export function setTrackInactive(trackId: string, inactive: boolean): string | null {
  return musicCommand({ op: 'setTrackInactive', id: trackId, inactive })
}

/** Makes every listed track inactive (or active). Returns a refusal text, or null (also when nothing needed to change). */
export function setTracksInactive(section: MusicSection, ids: readonly string[], inactive: boolean): string | null {
  const todo = bulkInactivePlan(section, ids, inactive)
  if (todo.length === 0) return null
  if (todo.length === 1) return setTrackInactive(todo[0], inactive)
  return musicCommand({ op: 'batch', label: inactive ? 'Make tracks inactive' : 'Make tracks active', commands: todo.map((id) => ({ op: 'setTrackInactive' as const, id, inactive })) })
}

/** Flips one track (the Ctrl K command). */
export function toggleTrackInactive(section: MusicSection, id: string): string | null {
  const t = section.tracks.find((x) => x.id === id)
  return t ? setTrackInactive(id, !isTrackInactive(t)) : 'no such track'
}
