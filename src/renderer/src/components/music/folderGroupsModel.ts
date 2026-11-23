/**
 * MIX-v3-folders-groups (Mixer V3.2 Top-30 items 18, 19; boards MixerV3.png, MixerV3-live.png): pure helpers for mixer folders
 * (create from the selected strips, ungroup, members, combined meter) and group membership (badges, overview). Nothing here
 * changes the sound by itself: folders only organise and pass on their mute / solo (shared/music/mixer.ts), group buses sum
 * what is routed to them, VCAs move member levels (shared/music/vca.ts). Every edit is one `batch` command (one undo step).
 */
import { MIX_TRACK_TYPES, type MusicCommand, type MusicSection } from '../../../../shared/music/model'
import { vcaAncestry, vcasOfTrack, vcaTrackIds, type VcaGroup } from '../../../../shared/music/vca'
import type { TrackMeter } from '../../../../shared/trackMeters'

type Track = MusicSection['tracks'][number]
type Refused = { reason: string }

/** Every track inside the folder, nested folders included (each once; capped so a corrupt loop cannot hang). */
export function folderDescendants(tracks: readonly Track[], folderId: string): string[] {
  const out: string[] = []
  const queue = [folderId]
  while (queue.length > 0 && out.length <= tracks.length) {
    const at = queue.shift() as string
    for (const t of tracks) {
      if (t.parent === at && t.id !== folderId && !out.includes(t.id)) {
        out.push(t.id)
        queue.push(t.id)
      }
    }
  }
  return out
}

/** The tracks whose levels make up the folder meter: its members that are not folders themselves. */
export function folderMeterIds(tracks: readonly Track[], folderId: string): string[] {
  const ids = new Set(folderDescendants(tracks, folderId))
  return tracks.filter((t) => ids.has(t.id) && t.type !== 'folder').map((t) => t.id)
}

const toDb = (lin: number): number => (lin > 0 ? 20 * Math.log10(lin) : -Infinity)

/**
 * Folder meter: the loudest member peak of one engine report, in dBFS (-Infinity when no member is in the report). A folder has
 * no audio path of its own, so this is the members' highest peak, never an invented sum.
 */
export function combinedPeakDb(report: readonly TrackMeter[], ids: readonly string[]): number {
  const want = new Set(ids)
  let top = -Infinity
  for (const m of report) if (want.has(m.id)) top = Math.max(top, toDb(m.peakL), toDb(m.peakR))
  return top
}

/** Tracks that can go into a new folder (the model only parents mixer tracks: audio, folders, groups and returns). */
export const canFolder = (t: Pick<Track, 'type'>): boolean => MIX_TRACK_TYPES.includes(t.type)

/**
 * "Folder from selected strips": a new folder at the place of the first picked track, holding the picked tracks. The folder
 * keeps the picked tracks' common parent, so a track in a group or folder keeps everything it was in (its mute / solo chain
 * only gains the new folder). Picks with different parents are refused rather than moved out of what they were in.
 */
export function createFolderCommand(section: MusicSection, picked: ReadonlySet<string>, id: string, name: string): MusicCommand | Refused {
  const members = section.tracks.filter((t) => picked.has(t.id) && canFolder(t))
  if (members.length === 0) return { reason: 'Select one or more audio, group, return or folder strips first (instrument tracks cannot go in a folder yet)' }
  const parents = new Set(members.map((t) => t.parent ?? null))
  if (parents.size > 1) return { reason: 'The selected strips are in different folders or groups. Pick strips from the same place.' }
  const parent = [...parents][0] ?? null
  const at = section.tracks.findIndex((t) => t.id === members[0].id)
  const commands: MusicCommand[] = [{ op: 'addTrack', id, name, type: 'folder' }, { op: 'reorderTrack', id, to: Math.max(0, at) }]
  if (parent !== null) commands.push({ op: 'setParent', id, parent })
  for (const t of members) commands.push({ op: 'setParent', id: t.id, parent: id })
  return { op: 'batch', label: 'Create folder', commands }
}

/**
 * Ungroup: the folder's direct members move up to the folder's own parent and the folder goes (one undo step). A muted or
 * soloed folder is refused, because removing it would change what plays.
 */
export function ungroupFolderCommand(section: MusicSection, folderId: string): MusicCommand | Refused {
  const f = section.tracks.find((t) => t.id === folderId)
  if (!f || f.type !== 'folder') return { reason: 'Select a folder strip first' }
  if (f.mute || f.solo) return { reason: `Unmute and unsolo ${f.name} first, so ungrouping does not change what you hear` }
  const up = f.parent ?? null
  const commands: MusicCommand[] = section.tracks.filter((t) => t.parent === folderId).map((t) => ({ op: 'setParent' as const, id: t.id, parent: up }))
  commands.push({ op: 'removeTrack', id: folderId })
  return { op: 'batch', label: 'Ungroup folder', commands }
}

export type GroupBadge = { id: string; kind: 'bus' | 'vca'; name: string; letter: string }

/** First letter or digit of a name, upper case ("?" when it has none). */
export const groupLetter = (name: string): string => (name.match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toLocaleUpperCase()

/** The groups a strip belongs to: the group bus its output goes to, then every VCA that controls it (parents included). */
export function groupBadges(tracks: readonly Track[], vcas: readonly VcaGroup[], trackId: string): GroupBadge[] {
  const out: GroupBadge[] = []
  const t = tracks.find((x) => x.id === trackId)
  const bus = t?.output?.to ? tracks.find((x) => x.id === t.output?.to && x.type === 'bus') : undefined
  if (bus) out.push({ id: bus.id, kind: 'bus', name: bus.name, letter: groupLetter(bus.name) })
  for (const v of vcasOfTrack(vcas, trackId)) out.push({ id: v.id, kind: 'vca', name: v.name, letter: groupLetter(v.name) })
  return out
}

export type GroupRow = { id: string; kind: 'bus' | 'vca' | 'folder'; name: string; depth: number; members: string[] }

/**
 * Group overview: every group bus (tracks routed to it), every VCA (tracks it controls, nested VCAs indented under their parent)
 * and every folder (tracks inside it). Member ids in track order. Read-only data for the overview panel.
 */
export function groupOverview(tracks: readonly Track[], vcas: readonly VcaGroup[]): GroupRow[] {
  const order = (ids: Iterable<string>): string[] => { const s = new Set(ids); return tracks.filter((t) => s.has(t.id)).map((t) => t.id) }
  const rows: GroupRow[] = []
  for (const b of tracks) if (b.type === 'bus') rows.push({ id: b.id, kind: 'bus', name: b.name, depth: 0, members: order(tracks.filter((t) => t.output?.to === b.id).map((t) => t.id)) })
  const visit = (v: VcaGroup, depth: number): void => {
    rows.push({ id: v.id, kind: 'vca', name: v.name, depth, members: order(vcaTrackIds(vcas, v.id)) })
    for (const c of vcas) if (c.parent === v.id && vcaAncestry(vcas, c.id).length > depth + 1) visit(c, depth + 1)
  }
  for (const v of vcas) if (!v.parent || !vcas.some((p) => p.id === v.parent)) visit(v, 0)
  for (const f of tracks) if (f.type === 'folder') rows.push({ id: f.id, kind: 'folder', name: f.name, depth: 0, members: order(folderDescendants(tracks, f.id)) })
  return rows
}
