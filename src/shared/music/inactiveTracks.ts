/**
 * Inactive tracks (1.6.14). A track marked `inactive` stays in the project with every setting, clip, insert and hosted
 * plug-in slot, but playback and export treat it as absent: it is not played or rendered. Its hosted plug-ins stay
 * loaded (plug-in slots sync from the full section, so their state survives); they get no audio while it is inactive.
 * Reactivating clears the flag only, so the track returns exactly as it was.
 *
 * Control plane only: `withoutInactiveTracks` runs on the main process before the section is handed to the audio
 * service (same place VCAs and modulation are folded), so live playback and offline render agree and the real-time
 * thread gets no new work.
 */
import type { MusicSection, MusicTrack } from './model'

export const INACTIVE_TRACKS_LABS_ID = 'labs.inactiveTracks' as const

/** True when the track itself is marked inactive. */
export function isTrackInactive(t: Pick<MusicTrack, 'inactive'>): boolean {
  return t.inactive === true
}

/** Ids of tracks that do not play: marked inactive, or inside a folder/group that is. */
export function inactiveTrackIds(section: Pick<MusicSection, 'tracks'>): Set<string> {
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  const out = new Set<string>()
  for (const t of section.tracks) {
    let cur: MusicTrack | undefined = t
    for (let hops = 0; cur && hops <= section.tracks.length; hops++) {
      if (isTrackInactive(cur)) { out.add(t.id); break }
      cur = typeof cur.parent === 'string' ? byId.get(cur.parent) : undefined
    }
  }
  return out
}

/**
 * The section as playback and export see it: inactive tracks are removed, and sends that pointed at a removed
 * return are dropped from the remaining tracks. MIDI clips on removed tracks are dropped too (the instrument score
 * refuses clips whose track is missing). The input is never modified; with no inactive track it is returned as is.
 */
export function withoutInactiveTracks(section: MusicSection): MusicSection {
  const gone = inactiveTrackIds(section)
  if (gone.size === 0) return section
  const tracks = section.tracks
    .filter((t) => !gone.has(t.id))
    .map((t) => {
      const sends = t.sends
      if (!sends || !sends.some((x) => gone.has(x.to))) return t
      return { ...t, sends: sends.filter((x) => !gone.has(x.to)) }
    })
  const midi = section.midi
  if (!midi || !midi.clips.some((c) => gone.has(c.trackId))) return { ...section, tracks }
  return { ...section, tracks, midi: { ...midi, clips: midi.clips.filter((c) => !gone.has(c.trackId)) } }
}

/** Counts for the UI: how many tracks are marked inactive. */
export function inactiveCount(section: Pick<MusicSection, 'tracks'>): number {
  return section.tracks.filter(isTrackInactive).length
}

/**
 * Bulk toggle plan: the ids whose flag must change so that every id in `ids` ends up `inactive`.
 * Unknown ids and tracks already in the wanted state are skipped.
 */
export function bulkInactivePlan(section: Pick<MusicSection, 'tracks'>, ids: readonly string[], inactive: boolean): string[] {
  const want = new Set(ids)
  return section.tracks.filter((t) => want.has(t.id) && isTrackInactive(t) !== inactive).map((t) => t.id)
}
