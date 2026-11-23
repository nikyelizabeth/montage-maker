/**
 * MX-1c: which mixer strips are drawn. This is VIEW state only (never saved with the project, never changes a track): hiding a strip
 * does not mute or remove the track, hidden tracks still play and export, and collapsing a folder only hides its members' strips.
 */
export interface MixerView {
  /** Wide strips show everything; narrow strips are slimmer for large sessions. */
  wide: boolean
  hidden: readonly string[]
  collapsed: readonly string[]
  /** DAW-UI-polish cp2: smallest height in px of every fader and meter. Faders and meters grow to fill the mixer panel's height
   *  (docked mixer and Mix view); below this height the panel scrolls instead of shrinking them further. */
  faderHeight: number
  /** Strips whose detail rows (style, routing, sends, record input) are folded away; the default is every strip expanded. */
  folded: readonly string[]
}

export const FADER_HEIGHT_DEFAULT = 90
/** POLISH-B4b L3: allow shorter faders so name/dB/M/S stay on screen at 125%/150% without scrolling. */
export const FADER_HEIGHT_MIN = 60
export const FADER_HEIGHT_MAX = 360
export const FADER_HEIGHT_STEP = 30

/** Docked mixer: width in px of the whole strips that fit in `availablePx` (never a sliced strip; at least one strip). */
export function wholeStripsWidth(availablePx: number, stripPx: number, gapPx: number): number {
  if (!(stripPx > 0)) return 0
  const gap = Math.max(0, gapPx)
  const n = Math.max(1, Math.floor((Math.max(0, availablePx) + gap) / (stripPx + gap)))
  return n * stripPx + (n - 1) * gap
}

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

// Short names for the narrow strip chips; a type missing here would show its raw saved id.
const CHIP_LABEL: Record<string, string> = {
  eq: 'EQ', highpass: 'HP', lowpass: 'LP', compressor: 'Comp', limiter: 'Limit', gate: 'Gate', delay: 'Delay', reverb: 'Reverb',
  parametricEq: 'P-EQ', chorus: 'Chorus', flanger: 'Flanger', saturation: 'Sat', utility: 'Utility', convReverb: 'Conv', deEsser: 'De-ess', multiband: 'Multi', hardware: 'HW', amp: 'Amp', cabinet: 'Cab',
  phaser: 'Phaser', autoFilter: 'AutoFlt', transient: 'Trans', imager: 'Imager', crusher: 'Crush'
}
export const CHIP_SLOTS = 3
export interface InsertChip { label: string; bypass: boolean; more?: number }
/** Insert slots of a strip card: the real inserts as chips (up to CHIP_SLOTS; the last shows "+n" when more exist), padded with null for empty slots. */
export function stripChips(t: { inserts?: readonly { type: string; bypass: boolean }[] }): Array<InsertChip | null> {
  const ins = t.inserts ?? []
  const out: Array<InsertChip | null> = ins.slice(0, CHIP_SLOTS).map((i) => ({ label: CHIP_LABEL[i.type] ?? i.type, bypass: i.bypass }))
  if (ins.length > CHIP_SLOTS) out[CHIP_SLOTS - 1] = { label: `+${ins.length - CHIP_SLOTS + 1}`, bypass: false, more: ins.length - CHIP_SLOTS + 1 }
  while (out.length < CHIP_SLOTS) out.push(null)
  return out
}
export const SEND_BAR_FLOOR_DB = -60
/** Send bars of a strip card: one per real send, fill 0..1 from the send level in dB (floor -60 dB, top 0 dB). */
export function sendBars(t: { sends?: readonly { id?: string; to: string; level: number }[] }, nameOf: (id: string) => string): Array<{ key: string; name: string; fill: number }> {
  return (t.sends ?? []).map((s, i) => ({ key: s.id ?? String(i), name: nameOf(s.to), fill: Math.max(0, Math.min(1, (s.level - SEND_BAR_FLOOR_DB) / -SEND_BAR_FLOOR_DB)) }))
}
export const SEND_SLOTS = 2
export type SendSlot = { key: string; name: string; fill: number } | { key: string; more: number; names: string[] } | null
/** Send area of a strip card: always SEND_SLOTS rows so every strip in a row has the same height (faders, dB and M/S line up).
 *  Up to SEND_SLOTS real bars; with more sends the last slot is "+n" naming the folded sends; empty slots are null. */
export function sendSlots(bars: ReadonlyArray<{ key: string; name: string; fill: number }>): SendSlot[] {
  const out: SendSlot[] = bars.slice(0, SEND_SLOTS).map((b) => ({ ...b }))
  if (bars.length > SEND_SLOTS) {
    const folded = bars.slice(SEND_SLOTS - 1)
    out[SEND_SLOTS - 1] = { key: 'more', more: folded.length, names: folded.map((b) => b.name) }
  }
  while (out.length < SEND_SLOTS) out.push(null)
  return out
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
