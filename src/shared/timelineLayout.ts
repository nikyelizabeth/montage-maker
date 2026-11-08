/**
 * Timeline row geometry (pure, view only): how tall the panel rows are for a given number of rows, the space
 * left for them and the person's density choice. Rows never go below a readable minimum; when they do not fit,
 * the panel group scrolls (the bottom bands keep their fixed minimum).
 */

export type RowDensity = 'compact' | 'normal' | 'large'

export const ROW_DENSITIES: readonly RowDensity[] = ['compact', 'normal', 'large']

/** Smallest and largest panel row height (px) per density. */
export const DENSITY_LIMITS: Record<RowDensity, { min: number; max: number }> = {
  compact: { min: 10, max: 16 },
  normal: { min: 12, max: 24 },
  large: { min: 18, max: 40 }
}

/** Absolute bounds after the fine step (`rowStep`) is applied. */
export const ROW_H_MIN = 8
export const ROW_H_MAX = 160

export function isRowDensity(v: unknown): v is RowDensity {
  return v === 'compact' || v === 'normal' || v === 'large'
}

/**
 * Height of one panel row: the rows share `availableH` equally, clamped to the density's readable range.
 * With many rows the minimum wins and the group scrolls. Non-finite or negative input gives the minimum.
 */
export function rowHeight(count: number, availableH: number, density: RowDensity = 'normal'): number {
  const lim = DENSITY_LIMITS[isRowDensity(density) ? density : 'normal']
  const n = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1
  const avail = Number.isFinite(availableH) ? Math.max(0, availableH) : 0
  return Math.max(lim.min, Math.min(lim.max, Math.floor(avail / n)))
}

/**
 * Largest row height (px) when the stack is shorter than the window: rows grow into the free space instead of
 * leaving a blank area, up to this per-density limit (`rowHeight` keeps the tighter `DENSITY_LIMITS.max`).
 */
export const FILL_MAX: Record<RowDensity, number> = { compact: 24, normal: 34, large: 64 }

/** Like `rowHeight` but rows may grow to `FILL_MAX` to use free vertical space; never below `rowHeight`. */
export function fillRowHeight(count: number, availableH: number, density: RowDensity = 'normal'): number {
  const d = isRowDensity(density) ? density : 'normal'
  const n = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1
  const avail = Number.isFinite(availableH) ? Math.max(0, availableH) : 0
  const grown = Math.min(FILL_MAX[d], Math.floor(avail / n))
  return Math.max(rowHeight(count, availableH, d), grown)
}

/** Apply the fine step (a 1.25 factor per step) and keep the result in the absolute bounds. */
export function stepRowHeight(base: number, step: number): number {
  const s = Number.isFinite(step) ? step : 0
  return Math.max(ROW_H_MIN, Math.min(ROW_H_MAX, Math.round(base * Math.pow(1.25, s))))
}

/** Where a double-click on a clip puts the playhead: the clip start, on the frame grid, inside the playable range. */
export function clipJumpTime(clipStart: number, videoDuration: number, fps: number): number {
  const f = Number.isFinite(fps) && fps > 0 ? fps : 30
  const end = Math.max(0, (Number.isFinite(videoDuration) ? videoDuration : 0) - 1 / f)
  const t = Number.isFinite(clipStart) ? clipStart : 0
  return Math.min(end, Math.max(0, Math.round(t * f) / f))
}

// ---- Group stack (plan B1): vertical sections with header, collapsed summary and content ----

export type GroupId = 'panels' | 'music' | 'text' | 'backgrounds' | 'overlays'

/** Stacking order, top to bottom. */
export const GROUP_ORDER: readonly GroupId[] = ['panels', 'music', 'text', 'backgrounds', 'overlays']

/** A group's label row: a thin divider in the header column (VideoEditor board). */
export const GROUP_HEADER_H = 14
/** The single "+ Add track" row under the stack when empty groups are hidden. */
export const ADD_ROW_H = 16
export const GROUP_SUMMARY_H = 10

export interface GroupInput {
  id: GroupId
  /** Content height when open (rows x row height). 0 with no items. */
  contentH: number
  collapsed: boolean
  /** Number of items; a group with none and no header request takes no space. */
  count: number
  /** Override the header height (0 = no header, as the legacy pinned bands have). Default `GROUP_HEADER_H`. */
  headerH?: number
}

export interface GroupBox {
  id: GroupId
  y: number
  /** Total height of the section. */
  h: number
  headerY: number
  headerH: number
  /** Summary strip when collapsed, otherwise the content: `bodyY`..`bodyY+bodyH`. */
  bodyY: number
  bodyH: number
  collapsed: boolean
  summary: boolean
}

export interface GroupLayout {
  boxes: GroupBox[]
  /** Total stack height. */
  h: number
  /** Free space under the stack in a window of `viewH`; 0 when the stack is taller (it scrolls). */
  slack: number
}

const fin = (v: number): number => (Number.isFinite(v) ? Math.max(0, v) : 0)

/** Stack the sections in `GROUP_ORDER` (inputs may come in any order; missing ones are left out). */
export function layoutGroups(inputs: readonly GroupInput[], viewH = 0, top = 0): GroupLayout {
  const byId = new Map(inputs.map((g) => [g.id, g]))
  const boxes: GroupBox[] = []
  let y = fin(top)
  for (const id of GROUP_ORDER) {
    const g = byId.get(id)
    if (!g) continue
    const headerH = g.headerH === undefined ? GROUP_HEADER_H : fin(g.headerH)
    const empty = fin(g.count) === 0
    const collapsed = g.collapsed && !empty
    const bodyH = empty ? 0 : collapsed ? GROUP_SUMMARY_H : fin(g.contentH)
    const h = headerH + bodyH
    boxes.push({ id, y, h, headerY: y, headerH, bodyY: y + headerH, bodyH, collapsed, summary: collapsed })
    y += h
  }
  return { boxes, h: y, slack: Math.max(0, fin(viewH) - y) }
}

export type GroupHit = { id: GroupId; part: 'header' | 'body' }

/** Which section and part sits at `y` (stack coordinates, vertical scroll already added); null outside the stack. */
export function groupAt(layout: GroupLayout, y: number): GroupHit | null {
  if (!Number.isFinite(y)) return null
  for (const b of layout.boxes) {
    if (y < b.y || y >= b.y + b.h) continue
    return { id: b.id, part: y < b.bodyY ? 'header' : 'body' }
  }
  return null
}

export interface TimeSpan {
  from: number
  to: number
}

/** Union of time spans (collapsed group summary): sorted, overlapping or touching spans merged; bad input dropped. */
export function mergeSpans(spans: readonly TimeSpan[], gap = 0): TimeSpan[] {
  const ok = spans.filter((s) => Number.isFinite(s.from) && Number.isFinite(s.to) && s.to > s.from).sort((a, b) => a.from - b.from)
  const g = Number.isFinite(gap) ? Math.max(0, gap) : 0
  const out: TimeSpan[] = []
  for (const s of ok) {
    const last = out[out.length - 1]
    if (last && s.from <= last.to + g) last.to = Math.max(last.to, s.to)
    else out.push({ from: s.from, to: s.to })
  }
  return out
}

/** Body heights of the pinned bottom groups (a folded group passes `GROUP_SUMMARY_H`, or 0 when it is empty). */
export interface BottomBodies {
  music: number
  overlays: number
  text: number
}

/** y of each bottom group's header and body, laid out upward from the bottom edge `h` (Music, Overlays, Text). */
export interface BottomLayout {
  musicHdr: number
  music: number
  ovHdr: number
  ov: number
  textHdr: number
  text: number
  total: number
}

/**
 * `hidden` lists empty groups taken out of the stack (no header, no body); `addRowH` reserves the single
 * "+ Add track" row under the stack (0 when no group is hidden).
 */
export function bottomLayout(h: number, b: BottomBodies, hidden: Partial<Record<keyof BottomBodies, boolean>> = {}, addRowH = 0): BottomLayout {
  const H = (Number.isFinite(h) ? h : 0) - Math.max(0, addRowH)
  const hdr = (k: keyof BottomBodies): number => (hidden[k] ? 0 : GROUP_HEADER_H)
  const body = (k: keyof BottomBodies): number => (hidden[k] ? 0 : Math.max(0, b[k]))
  const text = H - body('text')
  const textHdr = text - hdr('text')
  const ov = textHdr - body('overlays')
  const ovHdr = ov - hdr('overlays')
  const music = ovHdr - body('music')
  const musicHdr = music - hdr('music')
  return { musicHdr, music, ovHdr, ov, textHdr, text, total: (Number.isFinite(h) ? h : 0) - musicHdr }
}

/** Vertical space the panel group may use: what is left under the header after the bottom bands' fixed minimum. */
export function panelSpace(viewH: number, headerH: number, bandsMinH: number): number {
  return Math.max(0, (Number.isFinite(viewH) ? viewH : 0) - headerH - bandsMinH)
}
