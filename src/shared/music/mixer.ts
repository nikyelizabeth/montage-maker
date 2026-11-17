/**
 * Mixer logic of the Music Studio (DAW-C7), pure: what is audible, where a send taps the signal, and names for new
 * mixer tracks. The stored data is in `model.ts` (track types, `parent`, `sends`, `invert`); nothing here changes it.
 */
import { MASTER_OUTPUT, feedTargets, mixAncestors, type MusicOutput, type MusicSection, type MusicSend, type MusicTrack } from './model'
import { defaultLayout, defaultRouting } from './channelLayout'
import { keyEdges } from './keyRouting'

const trackOf = (s: MusicSection, id: string): MusicTrack | undefined => s.tracks.find((t) => t.id === id)

/** A track is muted when it, or any folder or group bus it is in, is muted. */
export function isMutedInMix(s: MusicSection, id: string): boolean {
  const t = trackOf(s, id)
  if (!t) return false
  return t.mute || mixAncestors(s, id).some((a) => trackOf(s, a)?.mute === true)
}

/**
 * Solo-safe for a strip: stays audible when someone else is soloed (keeps aux returns in the send path).
 * Aux/return default on when the field is absent; other types default off. Explicit false opts out.
 */
export function isTrackSoloSafe(t: Pick<MusicTrack, 'type' | 'soloSafe'>): boolean {
  if (t.soloSafe === true) return true
  if (t.soloSafe === false) return false
  return t.type === 'aux'
}

/**
 * Solo: when any track is soloed, only the soloed track, members of a soloed folder/bus, and solo-safe strips are audible.
 * A muted track is never audible. Soloing a solo-safe return never mutes that return.
 */
export function isAudibleInMix(s: MusicSection, id: string): boolean {
  if (isMutedInMix(s, id)) return false
  if (!s.tracks.some((t) => t.solo)) return true
  const t = trackOf(s, id)
  if (!t) return false
  if (isTrackSoloSafe(t)) return true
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

/** DAW-C13: where a track's output goes and with which map (absent output: master with the stereo default). */
export function trackOutput(s: MusicSection, id: string): MusicOutput {
  const stored = trackOf(s, id)?.output
  return stored ?? { to: MASTER_OUTPUT, matrix: defaultRouting(defaultLayout(), defaultLayout()) }
}

/**
 * DAW-C13: mix order for the engine graph: every track comes after all tracks that feed it through their outputs, so a bus or
 * return is rendered after its sources. Stable (stored order breaks ties). Folders are included; they have no output.
 */
export function mixOrder(s: MusicSection): string[] {
  // DAW-CARRY-2: sends to aux returns are edges too (a return renders after every track that sends into it).
  // R12b-strip-sidechain-routing: a playing sidechain key is an edge too (the key source renders before the keyed track).
  const keyed = new Map<string, string[]>()
  for (const e of keyEdges(s)) keyed.set(e.from, [...(keyed.get(e.from) ?? []), e.to])
  const targets = (t: MusicTrack): string[] => [...feedTargets(t), ...(keyed.get(t.id) ?? [])]
  const feeds = new Map<string, number>()
  for (const t of s.tracks) feeds.set(t.id, 0)
  for (const t of s.tracks) for (const to of targets(t)) if (feeds.has(to)) feeds.set(to, (feeds.get(to) ?? 0) + 1)
  const done: string[] = []
  const left = s.tracks.slice()
  while (left.length > 0) {
    const i = left.findIndex((t) => (feeds.get(t.id) ?? 0) === 0)
    const [t] = left.splice(i < 0 ? 0 : i, 1)
    done.push(t.id)
    for (const to of targets(t)) if (feeds.has(to)) feeds.set(to, (feeds.get(to) ?? 1) - 1)
  }
  return done
}

/** A name for a new mixer track of this kind: "<label> n" with the smallest n not used yet. */
export function nextMixName(s: MusicSection | null, label: 'Folder' | 'Group' | 'Return'): string {
  const used = new Set((s?.tracks ?? []).map((t) => t.name))
  let n = 1
  while (used.has(`${label} ${n}`)) n += 1
  return `${label} ${n}`
}
