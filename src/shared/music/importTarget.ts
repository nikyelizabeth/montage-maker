import type { MusicSection, MusicTrack } from './model'

/**
 * Which track an imported clip goes on (DAW-B9f): the first editable audio track with no clip overlapping [start, start + length).
 * Returns null when every audio track is busy there (the caller then adds one track). Without this, repeated "Add audio" at
 * the same playhead stacked every clip on Audio 1, hiding all but one.
 */
export function pickImportTrack(section: MusicSection | null, start: number, length: number): MusicTrack | null {
  if (!section) return null
  const end = start + length
  return (
    section.tracks.find((t) => t.type === 'audio' && !(t.clips ?? []).some((c) => c.start < end && start < c.start + c.length)) ?? null
  )
}

/** A name for a new audio track: "Audio n" with the smallest n not already used. */
export function nextAudioTrackName(section: MusicSection | null): string {
  const used = new Set((section?.tracks ?? []).map((t) => t.name))
  let n = (section?.tracks.length ?? 0) + 1
  while (used.has(`Audio ${n}`)) n += 1
  return `Audio ${n}`
}
