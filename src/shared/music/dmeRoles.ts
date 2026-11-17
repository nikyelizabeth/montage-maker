/**
 * R12b-dme: dialogue / music / effects roles of the tracks of a music section, for "Dialogue, music and effects" stem export
 * (three labelled stems, the usual delivery for film and video post). Pure: no Node, Electron or engine imports.
 *
 * A track's role, first match wins:
 * 1. its own `dmeRole` tag (an optional track field, kept like every unknown key; an invalid value is ignored, never rewritten);
 * 2. the nearest folder or group bus above it with a `dmeRole` tag;
 * 3. a role word in its own name, then in the names of the folders and group buses above it (nearest first),
 *    e.g. "VO 1" or a "Dialogue" folder -> dialogue, "Foley" or "SFX" -> effects, "Score" -> music;
 * 4. Combined projects (the music section carries a `combined` bridge flag): an audio track whose clips all come from the
 *    project's (video side) media -> dialogue, the production sound recorded with the picture;
 * 5. otherwise music (this is the music section: instruments, MIDI and plain audio tracks are music by default).
 */
import { mixAncestors, type MusicSection, type MusicTrack } from './model'
import { readCombinedBridge } from '../commandsCombinedActions'

export type DmeRole = 'dialogue' | 'music' | 'effects'
/** Stem order; the stem number of a role is its place here + 1, so a role always has the same number. */
export const DME_ROLES: readonly DmeRole[] = ['dialogue', 'music', 'effects']
export const DME_LABEL: Record<DmeRole, string> = { dialogue: 'Dialogue', music: 'Music', effects: 'Effects' }
/** The optional track field holding an explicit role. */
export const DME_FIELD = 'dmeRole'

/** Why a track got its role (shown in tests and reports; `tag`/`folderTag` are explicit, the rest automatic). */
export type DmeReason = 'tag' | 'folderTag' | 'name' | 'folderName' | 'combinedVideo' | 'default'
export interface DmeAssignment { role: DmeRole; reason: DmeReason }

/** A stored role, or null when absent or not one of the three. */
export function parseDmeRole(v: unknown): DmeRole | null {
  return typeof v === 'string' && (DME_ROLES as readonly string[]).includes(v) ? (v as DmeRole) : null
}

const WORDS: Record<DmeRole, ReadonlySet<string>> = {
  dialogue: new Set(['dialog', 'dialogue', 'dialogues', 'dlg', 'dx', 'vo', 'voice', 'voices', 'voiceover', 'narration', 'narrator', 'interview', 'lav', 'lavalier', 'boom', 'adr', 'speech', 'dub']),
  music: new Set(['music', 'mx', 'score', 'song', 'songs', 'soundtrack']),
  effects: new Set(['effect', 'effects', 'sfx', 'fx', 'foley', 'ambience', 'ambiance', 'ambient', 'amb', 'roomtone', 'whoosh', 'whooshes', 'impact', 'impacts', 'hits'])
}

/** The role a name asks for: the first word (case-insensitive, trailing numbers dropped: "VO2") that is a role word. */
export function dmeRoleFromName(name: string): DmeRole | null {
  for (const raw of name.toLowerCase().split(/[^a-z0-9]+/)) {
    const w = raw.replace(/\d+$/, '')
    if (!w) continue
    for (const r of DME_ROLES) if (WORDS[r].has(w)) return r
  }
  return null
}

/** True when the music section belongs to a Combined (music + video) project. */
export const isCombinedSection = (section: MusicSection): boolean => Object.keys(readCombinedBridge(section)).length > 0

/** The role of one track (see the module comment for the order). An unknown id reads as music. */
export function dmeRoleOf(section: MusicSection, trackId: string): DmeAssignment {
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  const t = byId.get(trackId)
  if (!t) return { role: 'music', reason: 'default' }
  const own = parseDmeRole(t[DME_FIELD])
  if (own) return { role: own, reason: 'tag' }
  const above = mixAncestors(section, trackId).map((id) => byId.get(id)).filter((a): a is MusicTrack => !!a)
  for (const a of above) {
    const r = parseDmeRole(a[DME_FIELD])
    if (r) return { role: r, reason: 'folderTag' }
  }
  const named = dmeRoleFromName(t.name)
  if (named) return { role: named, reason: 'name' }
  for (const a of above) {
    const r = dmeRoleFromName(a.name)
    if (r) return { role: r, reason: 'folderName' }
  }
  const clips = t.clips ?? []
  if (t.type === 'audio' && clips.length && isCombinedSection(section) && clips.every((c) => c.media?.kind === 'project')) return { role: 'dialogue', reason: 'combinedVideo' }
  return { role: 'music', reason: 'default' }
}

/** The tracks of each role, in track order (only the ids given, e.g. the audible ones). */
export function groupByDmeRole(section: MusicSection, trackIds: readonly string[]): Record<DmeRole, string[]> {
  const out: Record<DmeRole, string[]> = { dialogue: [], music: [], effects: [] }
  for (const id of trackIds) out[dmeRoleOf(section, id).role].push(id)
  return out
}

/**
 * The section with track `trackId` tagged `role` (null removes the tag, back to automatic). Unknown track: unchanged.
 * Pure; a caller applies it as one undoable edit.
 */
export function setDmeRole(section: MusicSection, trackId: string, role: DmeRole | null): MusicSection {
  if (!section.tracks.some((t) => t.id === trackId)) return section
  return {
    ...section,
    tracks: section.tracks.map((t) => {
      if (t.id !== trackId) return t
      const { [DME_FIELD]: _old, ...rest } = t
      void _old
      return (role ? { ...rest, [DME_FIELD]: role } : rest) as MusicTrack
    })
  }
}
