/**
 * Mixer logic of the Music Studio (DAW-C7), pure: what is audible, where a send taps the signal, and names for new
 * mixer tracks. The stored data is in `model.ts` (track types, `parent`, `sends`, `invert`); nothing here changes it.
 */
import { mixAncestors, type MusicSection, type MusicSend, type MusicTrack } from './model'

const trackOf = (s: MusicSection, id: string): MusicTrack | undefined => s.tracks.find((t) => t.id === id)

/** A track is muted when it, or any folder or group bus it is in, is muted. */
export function isMutedInMix(s: MusicSection, id: string): boolean {
  const t = trackOf(s, id)
  if (!t) return false
  return t.mute || mixAncestors(s, id).some((a) => trackOf(s, a)?.mute === true)
}

/**
 * Solo: when any track is soloed, only the soloed track and the members of a soloed folder or bus are audible.
 * A muted track is never audible.
 */
export function isAudibleInMix(s: MusicSection, id: string): boolean {
  if (isMutedInMix(s, id)) return false
  if (!s.tracks.some((t) => t.solo)) return true
  const t = trackOf(s, id)
  if (!t) return false
  return t.solo || mixAncestors(s, id).some((a) => trackOf(s, a)?.solo === true)
}

/**
 * The level a send taps, in dB relative to the source's own signal path: a pre-fader send (`post: false`) is
 * independent of the track fader; a post-fader send follows it (its tap moves with `gainDb`).
 */
export function sendTapDb(track: Pick<MusicTrack, 'gainDb'>, send: Pick<MusicSend, 'level' | 'post'>): number {
  return send.post ? track.gainDb + send.level : send.level
}

/** Polarity (phase) sign of a track: -1 when inverted. */
export function polaritySign(track: Pick<MusicTrack, 'invert'>): 1 | -1 {
  return track.invert === true ? -1 : 1
}

/** The tracks that send into an aux return, with the tap level of each send. */
export function returnInputs(s: MusicSection, auxId: string): Array<{ trackId: string; sendId: string; tapDb: number }> {
  const out: Array<{ trackId: string; sendId: string; tapDb: number }> = []
  for (const t of s.tracks) {
    for (const send of t.sends ?? []) {
      if (send.to === auxId) out.push({ trackId: t.id, sendId: send.id, tapDb: sendTapDb(t, send) })
    }
  }
  return out
}

/** A name for a new mixer track of this kind: "<label> n" with the smallest n not used yet. */
export function nextMixName(s: MusicSection | null, label: 'Folder' | 'Group' | 'Return'): string {
  const used = new Set((s?.tracks ?? []).map((t) => t.name))
  let n = 1
  while (used.has(`${label} ${n}`)) n += 1
  return `${label} ${n}`
}
