/**
 * MX-1c: which mixer strips are drawn. This is VIEW state only (never saved with the project, never changes a track): hiding a strip
 * does not mute or remove the track, hidden tracks still play and export, and collapsing a folder only hides its members' strips.
 */
export interface MixerView {
  /** Wide strips show everything; narrow strips are slimmer for large sessions. */
  wide: boolean
  hidden: readonly string[]
  collapsed: readonly string[]
}

export const DEFAULT_MIXER_VIEW: MixerView = { wide: true, hidden: [], collapsed: [] }

interface TrackRef { id: string; parent?: string | null }

/** Ids of every ancestor of `id` (nearest first); stops on a loop or a missing parent. */
export function ancestorsOf(tracks: readonly TrackRef[], id: string): string[] {
  const byId = new Map(tracks.map((t) => [t.id, t]))
  const out: string[] = []
  let cur = byId.get(id)?.parent ?? null
  while (cur && !out.includes(cur) && out.length <= tracks.length) {
    out.push(cur)
    cur = byId.get(cur)?.parent ?? null
  }
  return out
}

/** Why a strip is not drawn: hidden by the user, inside a collapsed folder, or null when it is drawn. */
export function stripHiddenReason(tracks: readonly TrackRef[], view: MixerView, id: string): 'hidden' | 'collapsed' | null {
  if (view.hidden.includes(id)) return 'hidden'
  return ancestorsOf(tracks, id).some((a) => view.collapsed.includes(a)) ? 'collapsed' : null
}

export const visibleStripIds = (tracks: readonly TrackRef[], view: MixerView): string[] =>
  tracks.filter((t) => stripHiddenReason(tracks, view, t.id) === null).map((t) => t.id)

const toggle = (list: readonly string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

export const toggleHidden = (v: MixerView, id: string): MixerView => ({ ...v, hidden: toggle(v.hidden, id) })
export const toggleCollapsed = (v: MixerView, id: string): MixerView => ({ ...v, collapsed: toggle(v.collapsed, id) })
export const showAll = (v: MixerView): MixerView => ({ ...v, hidden: [] })
/** Drops ids of tracks that no longer exist so the lists cannot grow forever. */
export const pruneView = (v: MixerView, existing: readonly string[]): MixerView => {
  const keep = new Set(existing)
  return { ...v, hidden: v.hidden.filter((x) => keep.has(x)), collapsed: v.collapsed.filter((x) => keep.has(x)) }
}
