/**
 * Sidechain keys in a stem render (R12b-strip-sidechain-finish), pure.
 *
 * A stem solos its own tracks, so a key source outside the stem would go silent and the keyed compressor or gate would stop
 * ducking: the music stem would not match the music in the full mix. Decision: a key follows the FULL-MIX state of its source.
 * A source that plays in the full mix but not in the stem is rendered key-only: soloed (so its own sources, bus members and
 * instrument score play) but with no output and no sends outside the key-only set, so it adds nothing to the stem file.
 * A source that is muted or soloed away in the full mix stays a silent key, as in the full mix.
 * Audio followers (modulation.ts) are handled the same way: the source of a follower whose target plays in the stem (or is
 * the master, which every stem plays through) is kept key-only, so the follower hears what it hears in the full mix.
 */
import { isAudibleInMix } from './mixer'
import { keyEdges } from './keyRouting'
import { followerEdges } from './modulation'
import { feedTargets, type MusicSection } from './model'

/** Tracks a stem graph renders key-only: `play` (no output, no sends leaving the set) and `silent` (muted). */
export interface StemKeyOnly { play: ReadonlySet<string>; silent: ReadonlySet<string> }

export interface StemKeyPlan {
  /** The section the stem renders: the stem's tracks plus the key-only sources soloed. */
  section: MusicSection
  /** Null when no key source has to be kept (the plain stem section is rendered as before). */
  keyOnly: StemKeyOnly | null
}

const soloOnly = (section: MusicSection, ids: ReadonlySet<string>): MusicSection =>
  ({ ...section, tracks: section.tracks.map((t) => (t.solo === ids.has(t.id) ? t : { ...t, solo: ids.has(t.id) })) })

/** The stem of `trackIds` with its key sources kept as in the full mix. Empty `trackIds` = the full mix, unchanged. */
export function stemKeyPlan(section: MusicSection, trackIds: readonly string[]): StemKeyPlan {
  const ids = new Set(trackIds)
  if (!ids.size) return { section, keyOnly: null }
  const plain = soloOnly(section, ids)
  const edges: Array<{ from: string; to: string }> = [...keyEdges(section), ...followerEdges(section)]
  if (!edges.length) return { section: plain, keyOnly: null }
  const sources = new Set<string>()
  // A keyed track that plays in the stem needs its source; a key-only source needs its own key sources and the tracks that
  // feed it through an output or a send (solo membership follows folders/parents only). Repeat until stable.
  const add = (sec: MusicSection, id: string): boolean => {
    if (sources.has(id) || isAudibleInMix(sec, id) || !isAudibleInMix(section, id)) return false
    sources.add(id)
    return true
  }
  for (let grew = true; grew;) {
    grew = false
    const sec = soloOnly(section, new Set([...ids, ...sources]))
    for (const e of edges) if ((e.to === 'master' || isAudibleInMix(sec, e.to)) && add(sec, e.from)) grew = true
    for (const t of section.tracks) if (feedTargets(t).some((to) => sources.has(to)) && add(sec, t.id)) grew = true
  }
  if (!sources.size) return { section: plain, keyOnly: null }
  const keyed = soloOnly(section, new Set([...ids, ...sources]))
  // Everything the extra solos made audible (the sources and the members of a source bus) is key-only.
  const play = new Set<string>()
  const silent = new Set<string>()
  for (const t of section.tracks) {
    if (!isAudibleInMix(keyed, t.id) || isAudibleInMix(plain, t.id)) continue
    if (isAudibleInMix(section, t.id)) play.add(t.id)
    else silent.add(t.id)
  }
  return { section: keyed, keyOnly: { play, silent } }
}
