import { panelRects } from './layouts'
import type { LayoutRef } from './model'

/**
 * Background areas (G5): a background layer may fill only part of the frame, so several layers
 * sit next to each other. An area is x, y, w, h as fractions of the frame; no area = the whole frame
 * (old projects are unchanged). Pure: Preview, export and the editing tools all use these numbers.
 */
export interface BgArea {
  x: number
  y: number
  w: number
  h: number
}

/** Smallest side of an area, as a fraction of the frame. */
export const MIN_AREA = 0.05
/** The ways a split can be made. */
export type SplitPreset = 'cols2' | 'rows2' | 'cols3' | 'rows3' | 'grid2x2' | 'largeLeft2'
export const SPLIT_PRESETS: readonly SplitPreset[] = ['cols2', 'rows2', 'cols3', 'rows3', 'grid2x2', 'largeLeft2']
export const SPLIT_LABELS: Record<SplitPreset, string> = {
  cols2: '2 vertical halves',
  rows2: '2 horizontal halves',
  cols3: '3 columns',
  rows3: '3 rows',
  grid2x2: '2×2 grid',
  largeLeft2: '1 large + 2 small'
}

const num = (v: unknown): v is number => typeof v === 'number' && isFinite(v)
const r4 = (v: number): number => Math.round(v * 10000) / 10000

/**
 * An area read from a file or an edit: clamped inside the frame and at least MIN_AREA on each
 * side. Undefined when it is junk or covers the whole frame (the same as having none).
 */
export function normalizeArea(a: unknown): BgArea | undefined {
  if (!a || typeof a !== 'object') return undefined
  const o = a as Partial<BgArea>
  if (!num(o.x) || !num(o.y) || !num(o.w) || !num(o.h)) return undefined
  const w = Math.min(1, Math.max(MIN_AREA, o.w))
  const h = Math.min(1, Math.max(MIN_AREA, o.h))
  const x = Math.min(1 - w, Math.max(0, o.x))
  const y = Math.min(1 - h, Math.max(0, o.y))
  const out = { x: r4(x), y: r4(y), w: r4(w), h: r4(h) }
  return out.x === 0 && out.y === 0 && out.w === 1 && out.h === 1 ? undefined : out
}

/** The area in output pixels: whole, even numbers (video sizes), inside the frame. */
export function areaPx(a: BgArea, W: number, H: number): { x: number; y: number; w: number; h: number } {
  const even = (v: number): number => Math.round(v / 2) * 2
  const x = Math.max(0, Math.min(W - 2, even(a.x * W)))
  const y = Math.max(0, Math.min(H - 2, even(a.y * H)))
  const right = Math.max(x + 2, Math.min(W, even((a.x + a.w) * W)))
  const bottom = Math.max(y + 2, Math.min(H, even((a.y + a.h) * H)))
  return { x, y, w: right - x, h: bottom - y }
}

/** The areas of a preset, in reading order. */
export function presetAreas(kind: SplitPreset): BgArea[] {
  if (kind === 'largeLeft2') {
    const left = r4(2 / 3)
    const right = r4(1 / 3)
    return [
      { x: 0, y: 0, w: left, h: 1 },
      { x: left, y: 0, w: right, h: 0.5 },
      { x: left, y: 0.5, w: right, h: 0.5 }
    ]
  }
  if (kind === 'rows3') {
    return [0, 1, 2].map((r) => ({ x: 0, y: r4(r / 3), w: 1, h: r4(1 / 3) }))
  }
  const cols = kind === 'cols2' || kind === 'grid2x2' ? 2 : kind === 'cols3' ? 3 : 1
  const rows = kind === 'rows2' || kind === 'grid2x2' ? 2 : 1
  const out: BgArea[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: r4(c / cols), y: r4(r / rows), w: r4(1 / cols), h: r4(1 / rows) })
  return out
}

/** One area per panel cell of a layout (gutters stay uncovered: the base colour shows there). */
export function matchPanelAreas(layout: LayoutRef, W: number, H: number, gutter: number, panels: number): BgArea[] {
  return panelRects(layout, W, H, gutter)
    .slice(0, panels)
    .map((r) => normalizeArea({ x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H }) ?? { x: 0, y: 0, w: 1, h: 1 })
}

/** A short name for an area ("left half", "top right", "middle third", "custom"). */
export function areaLabel(a: BgArea | undefined): string {
  if (!a) return 'full frame'
  const near = (v: number, t: number): boolean => Math.abs(v - t) < 0.02
  const half = (v: number): boolean => near(v, 0.5)
  const third = (v: number): boolean => near(v, 1 / 3)
  const full = (v: number): boolean => near(v, 1)
  const cx = a.x + a.w / 2
  const cy = a.y + a.h / 2
  const col = cx < 0.4 ? 'left' : cx > 0.6 ? 'right' : 'middle'
  const row = cy < 0.4 ? 'top' : cy > 0.6 ? 'bottom' : 'middle'
  if (half(a.w) && full(a.h)) return `${col === 'left' ? 'left' : 'right'} half`
  if (full(a.w) && half(a.h)) return `${row === 'top' ? 'top' : 'bottom'} half`
  if (half(a.w) && half(a.h)) return `${row} ${col}`
  if (third(a.w) && full(a.h)) return `${col} third`
  if (full(a.w) && third(a.h)) return `${row} third`
  return 'custom area'
}

/** Whether two areas share some pixels. */
export const areasOverlap = (a: BgArea, b: BgArea): boolean => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6
