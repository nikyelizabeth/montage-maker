/**
 * Arrangement edit groups (Labs): session membership of tracks whose clip edits
 * (move / trim / split / fade / delete) apply together as one undo batch.
 * Control plane only — never touch the audio thread. Membership is in-memory for
 * this Labs work-ahead (project persistence needs a later model field).
 */

import type { MusicClip, MusicCommand, MusicSection, MusicTrack } from './model'

/** Labs gate id (default off). */
export const EDIT_GROUPS_LABS_ID = 'labs.editGroups' as const

export interface EditGroup {
  id: string
  /** Member track ids (audio tracks that share edits). */
  trackIds: readonly string[]
}

const groups = new Map<string, Set<string>>()
const trackToGroup = new Map<string, string>()

/** Test / Labs reset: drop every session edit group. */
export function clearEditGroups(): void {
  groups.clear()
  trackToGroup.clear()
}

export function listEditGroups(): EditGroup[] {
  return [...groups.entries()].map(([id, set]) => ({ id, trackIds: [...set] }))
}

export function editGroupIdForTrack(trackId: string): string | null {
  return trackToGroup.get(trackId) ?? null
}

export function editGroupTrackIds(groupId: string): readonly string[] {
  const set = groups.get(groupId)
  return set ? [...set] : []
}

/**
 * Link two or more tracks into one edit group. A track already in another group
 * is moved. Returns the group id, or null when fewer than two distinct ids.
 */
export function linkTracksForEditGroup(trackIds: readonly string[], groupId?: string): string | null {
  const unique = [...new Set(trackIds.filter((id) => typeof id === 'string' && id.length > 0))]
  if (unique.length < 2) return null
  for (const id of unique) unlinkTrackFromEditGroup(id)
  const gid = groupId && groupId.length ? groupId : `eg-${unique.slice().sort().join('-').slice(0, 48)}`
  const set = new Set(unique)
  groups.set(gid, set)
  for (const id of unique) trackToGroup.set(id, gid)
  return gid
}

export function unlinkTrackFromEditGroup(trackId: string): void {
  const gid = trackToGroup.get(trackId)
  if (!gid) return
  trackToGroup.delete(trackId)
  const set = groups.get(gid)
  if (!set) return
  set.delete(trackId)
  if (set.size < 2) {
    for (const id of set) trackToGroup.delete(id)
    groups.delete(gid)
  }
}

export function dissolveEditGroup(groupId: string): void {
  const set = groups.get(groupId)
  if (!set) return
  for (const id of set) trackToGroup.delete(id)
  groups.delete(groupId)
}

export interface ClipLocation {
  track: MusicTrack
  clip: MusicClip
}

export function locateClip(section: MusicSection, clipId: string): ClipLocation | null {
  for (const track of section.tracks) {
    const clip = (track.clips ?? []).find((c) => c.id === clipId)
    if (clip) return { track, clip }
  }
  return null
}

/** Same timeline start + length on another member track (phase-aligned multi-mic takes). */
export function parallelGroupClips(
  section: MusicSection,
  primary: MusicClip,
  memberTrackIds: readonly string[]
): MusicClip[] {
  const members = new Set(memberTrackIds)
  const out: MusicClip[] = []
  for (const track of section.tracks) {
    if (!members.has(track.id) || track.type !== 'audio') continue
    for (const c of track.clips ?? []) {
      if (c.id === primary.id) continue
      if (c.start === primary.start && c.length === primary.length) out.push(c)
    }
  }
  return out
}

/** Clips on member tracks that contain timeline sample `at` (strictly inside), excluding primary. */
export function parallelClipsContaining(
  section: MusicSection,
  primaryId: string,
  at: number,
  memberTrackIds: readonly string[]
): MusicClip[] {
  const members = new Set(memberTrackIds)
  const out: MusicClip[] = []
  for (const track of section.tracks) {
    if (!members.has(track.id) || track.type !== 'audio') continue
    for (const c of track.clips ?? []) {
      if (c.id === primaryId) continue
      if (at > c.start && at < c.start + c.length) out.push(c)
    }
  }
  return out
}

function memberIdsForClip(section: MusicSection, clipId: string, enabled: boolean): readonly string[] | null {
  if (!enabled) return null
  const loc = locateClip(section, clipId)
  if (!loc) return null
  const gid = editGroupIdForTrack(loc.track.id)
  if (!gid) return null
  return editGroupTrackIds(gid)
}

/** One undo batch (or a single command) to move a clip and its phase-aligned group mates by the same delta. */
export function planGroupMove(
  section: MusicSection,
  clipId: string,
  start: number,
  opts: { trackId?: string; enabled: boolean }
): MusicCommand {
  const single: MusicCommand = {
    op: 'moveClip',
    id: clipId,
    start,
    ...(opts.trackId ? { trackId: opts.trackId } : {})
  }
  // Cross-track moves stay single-clip — group edit is timeline-aligned, not re-routing.
  if (opts.trackId || !opts.enabled) return single
  const loc = locateClip(section, clipId)
  const members = memberIdsForClip(section, clipId, true)
  if (!loc || !members) return single
  const delta = start - loc.clip.start
  if (delta === 0) return single
  const peers = parallelGroupClips(section, loc.clip, members)
  if (!peers.length) return single
  return {
    op: 'batch',
    label: 'Move grouped clips',
    commands: [
      { op: 'moveClip', id: clipId, start },
      ...peers.map((c) => ({ op: 'moveClip' as const, id: c.id, start: c.start + delta }))
    ]
  }
}

/** Trim primary + phase-aligned mates with the same start/sourceStart/length deltas. */
export function planGroupTrim(
  section: MusicSection,
  clipId: string,
  next: { sourceStart: number; length: number; start: number },
  enabled: boolean
): MusicCommand {
  const single: MusicCommand = { op: 'trimClip', id: clipId, ...next }
  if (!enabled) return single
  const loc = locateClip(section, clipId)
  const members = memberIdsForClip(section, clipId, true)
  if (!loc || !members) return single
  const dStart = next.start - loc.clip.start
  const dSource = next.sourceStart - loc.clip.sourceStart
  const dLen = next.length - loc.clip.length
  if (dStart === 0 && dSource === 0 && dLen === 0) return single
  const peers = parallelGroupClips(section, loc.clip, members)
  if (!peers.length) return single
  return {
    op: 'batch',
    label: 'Trim grouped clips',
    commands: [
      { op: 'trimClip', id: clipId, ...next },
      ...peers.map((c) => ({
        op: 'trimClip' as const,
        id: c.id,
        start: c.start + dStart,
        sourceStart: c.sourceStart + dSource,
        length: c.length + dLen
      }))
    ]
  }
}

/** Delete selected clips plus phase-aligned mates on their edit groups (one undo). */
export function planGroupRemove(section: MusicSection, clipIds: readonly string[], enabled: boolean): MusicCommand {
  const ids = new Set<string>()
  for (const id of clipIds) {
    ids.add(id)
    if (!enabled) continue
    const loc = locateClip(section, id)
    const members = memberIdsForClip(section, id, true)
    if (!loc || !members) continue
    for (const p of parallelGroupClips(section, loc.clip, members)) ids.add(p.id)
  }
  const list = [...ids]
  if (list.length <= 1) return { op: 'removeClip', id: list[0] ?? clipIds[0]! }
  return {
    op: 'batch',
    label: 'Delete grouped clips',
    commands: list.map((id) => ({ op: 'removeClip' as const, id }))
  }
}

/** Split primary and every group mate that contains `at` (one undo). */
export function planGroupSplit(
  section: MusicSection,
  clipId: string,
  at: number,
  newId: () => string,
  enabled: boolean
): MusicCommand {
  if (!enabled) return { op: 'splitClip', id: clipId, at, newId: newId() }
  const loc = locateClip(section, clipId)
  const members = memberIdsForClip(section, clipId, true)
  if (!loc || !members || !(at > loc.clip.start && at < loc.clip.start + loc.clip.length)) {
    return { op: 'splitClip', id: clipId, at, newId: newId() }
  }
  const peers = parallelClipsContaining(section, clipId, at, members)
  if (!peers.length) return { op: 'splitClip', id: clipId, at, newId: newId() }
  return {
    op: 'batch',
    label: 'Split grouped clips',
    commands: [
      { op: 'splitClip', id: clipId, at, newId: newId() },
      ...peers.map((c) => ({ op: 'splitClip' as const, id: c.id, at, newId: newId() }))
    ]
  }
}

/** Apply the same fade lengths to primary + phase-aligned mates (one undo). */
export function planGroupFades(
  section: MusicSection,
  clipId: string,
  fadeIn: number,
  fadeOut: number,
  enabled: boolean
): MusicCommand {
  const single: MusicCommand = { op: 'setClipFades', id: clipId, fadeIn, fadeOut }
  if (!enabled) return single
  const loc = locateClip(section, clipId)
  const members = memberIdsForClip(section, clipId, true)
  if (!loc || !members) return single
  const peers = parallelGroupClips(section, loc.clip, members)
  if (!peers.length) return single
  return {
    op: 'batch',
    label: 'Fade grouped clips',
    commands: [
      { op: 'setClipFades', id: clipId, fadeIn, fadeOut },
      ...peers.map((c) => ({ op: 'setClipFades' as const, id: c.id, fadeIn, fadeOut }))
    ]
  }
}

/** Track ids for clips currently selected (for the Link toolbar action). */
export function trackIdsForClips(section: MusicSection, clipIds: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const id of clipIds) {
    const loc = locateClip(section, id)
    if (!loc || seen.has(loc.track.id)) continue
    seen.add(loc.track.id)
    out.push(loc.track.id)
  }
  return out
}
