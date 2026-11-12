/**
 * Timeline / arrangement track grouping (view only).
 * Derives section → purpose groups from existing track types; never mutates the edit model.
 * Collapse ids are remembered per project in the renderer store (not in the project file).
 */

export type MusicGroupId = 'audio' | 'midi' | 'drums' | 'buses' | 'master' | 'other'
export type VideoGroupId = 'video' | 'overlays' | 'effects' | 'audio' | 'other'
export type TrackSectionId = 'music' | 'video'

/** Stable order of music purpose groups (empty ones are omitted by `groupMusicTracks`). */
export const MUSIC_GROUP_ORDER: readonly MusicGroupId[] = ['audio', 'midi', 'drums', 'buses', 'master', 'other']

/** Stable order of video purpose groups. */
export const VIDEO_GROUP_ORDER: readonly VideoGroupId[] = ['video', 'overlays', 'effects', 'audio', 'other']

export const MUSIC_GROUP_LABEL: Readonly<Record<MusicGroupId, string>> = {
  audio: 'Audio',
  midi: 'MIDI / Instruments',
  drums: 'Drums / Pads',
  buses: 'Buses / FX returns',
  master: 'Master',
  other: 'Other'
}

export const VIDEO_GROUP_LABEL: Readonly<Record<VideoGroupId, string>> = {
  video: 'Video',
  overlays: 'Overlays / Titles / Text',
  effects: 'Effects / Adjustment',
  audio: 'Audio (video sound)',
  other: 'Other'
}

/** Maps a music track `type` to a purpose group. Unknown types land in Other. */
export function musicGroupForType(type: string): MusicGroupId {
  if (type === 'audio') return 'audio'
  if (type === 'midi' || type === 'instrument') return 'midi'
  if (type === 'drum') return 'drums'
  if (type === 'bus' || type === 'aux') return 'buses'
  if (type === 'master') return 'master'
  return 'other'
}

/**
 * Video timeline bands → purpose groups (display taxonomy for owner request).
 * Existing canvas group ids stay the storage keys in `timelineView.collapsedGroups`.
 */
export const VIDEO_BAND_TO_PURPOSE: Readonly<Record<string, VideoGroupId>> = {
  panels: 'video',
  overlays: 'overlays',
  text: 'overlays',
  music: 'audio',
  backgrounds: 'other'
}

export const VIDEO_PURPOSE_LABEL_FOR_BAND: Readonly<Record<string, string>> = {
  panels: VIDEO_GROUP_LABEL.video,
  overlays: 'Overlays',
  text: 'Titles / Text',
  music: VIDEO_GROUP_LABEL.audio,
  backgrounds: VIDEO_GROUP_LABEL.other
}

export interface GroupedTracks<T extends { id: string; type: string }> {
  id: MusicGroupId
  label: string
  tracks: T[]
}

/** Project-order tracks bucketed into non-empty purpose groups. */
export function groupMusicTracks<T extends { id: string; type: string }>(tracks: readonly T[]): GroupedTracks<T>[] {
  const buckets = new Map<MusicGroupId, T[]>()
  for (const id of MUSIC_GROUP_ORDER) buckets.set(id, [])
  for (const t of tracks) {
    const g = musicGroupForType(typeof t.type === 'string' ? t.type : 'other')
    buckets.get(g)!.push(t)
  }
  const out: GroupedTracks<T>[] = []
  for (const id of MUSIC_GROUP_ORDER) {
    const list = buckets.get(id)!
    if (!list.length) continue
    out.push({ id, label: MUSIC_GROUP_LABEL[id], tracks: list })
  }
  return out
}

/** Collapse keys: section ids (`music` / `video`) and `music:<group>` / `video:<group>`. */
export type CollapseKey = string

export interface TrackGroupsView {
  /** Collapsed section or group keys. Empty = everything expanded (new-project default). */
  collapsed: CollapseKey[]
}

export const defaultTrackGroupsView = (): TrackGroupsView => ({ collapsed: [] })

export const musicGroupKey = (id: MusicGroupId): CollapseKey => `music:${id}`
export const videoGroupKey = (id: VideoGroupId): CollapseKey => `video:${id}`
export const sectionKey = (id: TrackSectionId): CollapseKey => id

const MAX_COLLAPSED = 64
const MAX_KEY_LEN = 40
const KEY_RE = /^(music|video)(:[a-z]+)?$/

/** Defensive parse of stored JSON; malformed → defaults (all expanded). */
export function parseTrackGroupsView(raw: unknown): TrackGroupsView {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaultTrackGroupsView()
  const c = (raw as { collapsed?: unknown }).collapsed
  if (!Array.isArray(c) || c.length > MAX_COLLAPSED) return defaultTrackGroupsView()
  const set = new Set<string>()
  for (const k of c) {
    if (typeof k !== 'string' || k.length > MAX_KEY_LEN || !KEY_RE.test(k)) continue
    set.add(k)
  }
  return { collapsed: [...set] }
}

export const isCollapsed = (view: TrackGroupsView, key: CollapseKey): boolean => view.collapsed.includes(key)

/** A track is hidden when its section or its purpose group is collapsed. */
export function isMusicTrackHidden(view: TrackGroupsView, trackType: string): boolean {
  if (isCollapsed(view, sectionKey('music'))) return true
  return isCollapsed(view, musicGroupKey(musicGroupForType(trackType)))
}

export function toggleCollapsed(view: TrackGroupsView, key: CollapseKey): TrackGroupsView {
  const on = isCollapsed(view, key)
  return { collapsed: on ? view.collapsed.filter((k) => k !== key) : [...view.collapsed, key] }
}

/** Alt+click on a section: expand all its groups when any is collapsed; otherwise collapse all of them. */
export function toggleSectionGroups(view: TrackGroupsView, section: TrackSectionId, groupIds: readonly string[]): TrackGroupsView {
  const keys = groupIds.map((g) => `${section}:${g}`)
  const anyCollapsed = keys.some((k) => isCollapsed(view, k))
  if (anyCollapsed) {
    const drop = new Set(keys)
    return { collapsed: view.collapsed.filter((k) => !drop.has(k) && k !== section) }
  }
  const set = new Set(view.collapsed)
  for (const k of keys) set.add(k)
  return { collapsed: [...set] }
}

/** Selecting a clip / hovering a drop on a collapsed group expands that group (and its section). */
export function expandForTrack(view: TrackGroupsView, trackType: string): TrackGroupsView {
  const g = musicGroupKey(musicGroupForType(trackType))
  let next = view.collapsed.filter((k) => k !== sectionKey('music') && k !== g)
  return next.length === view.collapsed.length ? view : { collapsed: next }
}

export function expandVideoGroup(view: TrackGroupsView, purpose: VideoGroupId): TrackGroupsView {
  const g = videoGroupKey(purpose)
  let next = view.collapsed.filter((k) => k !== sectionKey('video') && k !== g)
  return next.length === view.collapsed.length ? view : { collapsed: next }
}

export const sameTrackGroupsView = (a: TrackGroupsView, b: TrackGroupsView): boolean =>
  a.collapsed.length === b.collapsed.length && a.collapsed.every((k, i) => k === b.collapsed[i])

/** Compact summary-lane height for a collapsed group (clips still drawn as a strip). */
export const GROUP_SUMMARY_LANE_H = 18
