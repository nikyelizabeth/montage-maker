/**
 * MX-1c: which mixer strips are drawn. This is VIEW state only (never saved with the project, never changes a track): hiding a strip
 * does not mute or remove the track, hidden tracks still play and export, and collapsing a folder only hides its members' strips.
 */
export interface MixerView {
  /** Wide strips show everything; narrow strips are slimmer for large sessions. */
  wide: boolean
  hidden: readonly string[]
  collapsed: readonly string[]
  /** DAW-UI-polish cp2: height in px of every fader and meter (the mixer can take more height). */
  faderHeight: number
  /** Strips whose detail rows (style, routing, sends, record input) are folded away; the default is every strip expanded. */
  folded: readonly string[]
}

export const FADER_HEIGHT_DEFAULT = 140
export const FADER_HEIGHT_MIN = 90
export const FADER_HEIGHT_MAX = 360
export const FADER_HEIGHT_STEP = 30

export const DEFAULT_MIXER_VIEW: MixerView = { wide: true, hidden: [], collapsed: [], faderHeight: FADER_HEIGHT_DEFAULT, folded: [] }

/** Keeps a fader height inside the allowed range (a bad number falls back to the default). */
export const clampFaderHeight = (px: number): number =>
  Number.isFinite(px) ? Math.round(Math.max(FADER_HEIGHT_MIN, Math.min(FADER_HEIGHT_MAX, px))) : FADER_HEIGHT_DEFAULT
export const setFaderHeight = (v: MixerView, px: number): MixerView => ({ ...v, faderHeight: clampFaderHeight(px) })
export const toggleFolded = (v: MixerView, id: string): MixerView => ({ ...v, folded: v.folded.includes(id) ? v.folded.filter((x) => x !== id) : [...v.folded, id] })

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
  return { ...v, hidden: v.hidden.filter((x) => keep.has(x)), collapsed: v.collapsed.filter((x) => keep.has(x)), folded: v.folded.filter((x) => keep.has(x)) }
}

/** Labelled summary rows of one strip (Mixer board): real insert/send data only, "–" when the strip has none. */
export interface StripSummaryTrack { inserts?: readonly { type: string; bypass: boolean }[]; sends?: readonly unknown[] }
export function stripSummary(t: StripSummaryTrack): { effects: string; eq: string; dyn: string; sends: string } {
  const ins = t.inserts ?? []
  const state = (list: readonly { bypass: boolean }[]): string => (list.length === 0 ? '–' : list.every((i) => i.bypass) ? 'Off' : list.length === 1 ? 'On' : `${list.length} on`)
  const eq = ins.filter((i) => i.type === 'eq' || i.type === 'highpass' || i.type === 'lowpass')
  const dyn = ins.filter((i) => i.type === 'compressor' || i.type === 'limiter' || i.type === 'gate')
  const fx = ins.filter((i) => i.type === 'delay' || i.type === 'reverb')
  const n = t.sends?.length ?? 0
  return { effects: state(fx), eq: state(eq), dyn: state(dyn), sends: n === 0 ? '–' : String(n) }
}
