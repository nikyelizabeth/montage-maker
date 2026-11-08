/**
 * DAW-UI-polish cp1: arrangement track heights. View state only (never in the project file, never in undo, nothing sent to the
 * engine). Three presets plus a free drag size; a per-track override wins over the "all tracks" preset. Pure helpers.
 */
export type HeightPreset = 'compact' | 'normal' | 'expanded'
export const PRESET_PX: Readonly<Record<HeightPreset, number>> = { compact: 32, normal: 56, expanded: 120 }
export const MIN_TRACK_H = 28
export const MAX_TRACK_H = 360
export const PRESETS: readonly HeightPreset[] = ['compact', 'normal', 'expanded']

export interface TrackHeights {
  /** The preset every track without an override uses. */
  all: HeightPreset
  /** Track id -> pixels (a preset button or a dragged edge). */
  per: Readonly<Record<string, number>>
}
export const DEFAULT_HEIGHTS: TrackHeights = { all: 'normal', per: {} }

export const clampHeight = (px: number): number => (Number.isFinite(px) ? Math.min(MAX_TRACK_H, Math.max(MIN_TRACK_H, Math.round(px))) : PRESET_PX.normal)
export const heightOf = (h: TrackHeights, id: string): number => h.per[id] ?? PRESET_PX[h.all]
/** Compact lanes keep name + M/S only; the header hides secondary controls below this height. */
export const isCompact = (px: number): boolean => px < 44

/** The next preset size above px; after the largest it wraps to compact. */
export const nextPreset = (px: number): HeightPreset => PRESETS.find((p) => PRESET_PX[p] > px) ?? 'compact'
export const setAllPreset = (h: TrackHeights, all: HeightPreset): TrackHeights => ({ all, per: {} })
export const setTrackHeight = (h: TrackHeights, id: string, px: number): TrackHeights => ({ ...h, per: { ...h.per, [id]: clampHeight(px) } })
export const setTrackPreset = (h: TrackHeights, id: string, p: HeightPreset): TrackHeights => setTrackHeight(h, id, PRESET_PX[p])

/** Vertical zoom: every track (override or not) scales together, clamped. */
export function zoomHeights(h: TrackHeights, ids: readonly string[], factor: number): TrackHeights {
  const per: Record<string, number> = {}
  for (const id of ids) per[id] = clampHeight(heightOf(h, id) * factor)
  return { ...h, per }
}

/** Drop overrides for tracks that no longer exist. */
export function pruneHeights(h: TrackHeights, ids: readonly string[]): TrackHeights {
  const keep = Object.keys(h.per).filter((k) => ids.includes(k))
  return keep.length === Object.keys(h.per).length ? h : { ...h, per: Object.fromEntries(keep.map((k) => [k, h.per[k]])) }
}

/** Lane index under y (px from the top of the lanes), clamped to the first/last lane; -1 with no lanes. */
export function laneAtHeights(y: number, heights: readonly number[]): number {
  if (!heights.length) return -1
  let top = 0
  for (let i = 0; i < heights.length; i++) {
    top += heights[i]
    if (y < top) return i
  }
  return heights.length - 1
}

/** Reads stored JSON defensively; anything malformed gives the defaults. */
export function parseHeights(raw: unknown): TrackHeights {
  if (!raw || typeof raw !== 'object') return DEFAULT_HEIGHTS
  const r = raw as { all?: unknown; per?: unknown }
  const all = PRESETS.find((p) => p === r.all) ?? 'normal'
  const per: Record<string, number> = {}
  if (r.per && typeof r.per === 'object') for (const [k, v] of Object.entries(r.per as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v)) per[k] = clampHeight(v)
  return { all, per }
}
