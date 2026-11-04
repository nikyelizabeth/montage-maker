import { MIN_AREA, type BgArea } from './bgAreas'
import type { Guide } from './textSnap'

/**
 * Moving and resizing a background area on the Preview (G5). Pure: fractions of the frame in,
 * fractions out. Snaps like panels do: frame edges and centre, other areas, panel edges and a
 * twelfths grid; Alt (`free`) turns snapping off.
 */
export type AreaDragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se'

export interface AreaLines {
  x: number[]
  y: number[]
}

const twelfths = Array.from({ length: 13 }, (_, i) => i / 12)

/** Lines an area snaps to: the frame, its twelfths, the other areas and the panel cells (all frame fractions). */
export function areaLines(others: BgArea[], panels: BgArea[]): AreaLines {
  const x = [...twelfths, 0.5]
  const y = [...twelfths, 0.5]
  for (const o of others) {
    x.push(o.x, o.x + o.w / 2, o.x + o.w)
    y.push(o.y, o.y + o.h / 2, o.y + o.h)
  }
  for (const p of panels) {
    x.push(p.x, p.x + p.w)
    y.push(p.y, p.y + p.h)
  }
  return { x, y }
}

/** The line nearest to any of `points` within `tol`: how far to move, and the line. */
function nearest(points: number[], lines: number[], tol: number): { d: number; at: number } | null {
  let best: { d: number; at: number } | null = null
  for (const p of points)
    for (const l of lines) {
      const d = l - p
      if (Math.abs(d) <= tol + 1e-9 && (!best || Math.abs(d) < Math.abs(best.d) - 1e-12)) best = { d, at: l }
    }
  return best
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/**
 * The area after dragging by (dx, dy) frame fractions from `start`. `tol` is the snap distance per axis.
 * Resizing moves the grabbed corner only; the area never leaves the frame or gets under MIN_AREA.
 */
export function dragArea(start: BgArea, mode: AreaDragMode, dx: number, dy: number, lines: AreaLines, tol: { x: number; y: number }, free: boolean): { area: BgArea; guides: Guide[] } {
  const guides: Guide[] = []
  const snapX = (pts: number[]): number => {
    const s = free ? null : nearest(pts, lines.x, tol.x)
    if (s) guides.push({ axis: 'x', at: s.at })
    return s ? s.d : 0
  }
  const snapY = (pts: number[]): number => {
    const s = free ? null : nearest(pts, lines.y, tol.y)
    if (s) guides.push({ axis: 'y', at: s.at })
    return s ? s.d : 0
  }
  if (mode === 'move') {
    let x = clamp(start.x + dx, 0, 1 - start.w)
    let y = clamp(start.y + dy, 0, 1 - start.h)
    x = clamp(x + snapX([x, x + start.w / 2, x + start.w]), 0, 1 - start.w)
    y = clamp(y + snapY([y, y + start.h / 2, y + start.h]), 0, 1 - start.h)
    return { area: { x, y, w: start.w, h: start.h }, guides }
  }
  let l = start.x
  let t = start.y
  let r = start.x + start.w
  let b = start.y + start.h
  if (mode === 'nw' || mode === 'sw') l = clamp(l + dx, 0, 1)
  else r = clamp(r + dx, 0, 1)
  if (mode === 'nw' || mode === 'ne') t = clamp(t + dy, 0, 1)
  else b = clamp(b + dy, 0, 1)
  if (mode === 'nw' || mode === 'sw') l = clamp(l + snapX([l]), 0, 1)
  else r = clamp(r + snapX([r]), 0, 1)
  if (mode === 'nw' || mode === 'ne') t = clamp(t + snapY([t]), 0, 1)
  else b = clamp(b + snapY([b]), 0, 1)
  // Never under the smallest size: the grabbed edge stops short of the opposite one.
  if (mode === 'nw' || mode === 'sw') l = Math.min(l, r - MIN_AREA)
  else r = Math.max(r, l + MIN_AREA)
  if (mode === 'nw' || mode === 'ne') t = Math.min(t, b - MIN_AREA)
  else b = Math.max(b, t + MIN_AREA)
  return { area: { x: l, y: t, w: r - l, h: b - t }, guides }
}

/** A readout like "960 × 540 at 0, 0" for an area of a W×H frame. */
export const areaReadout = (a: BgArea, W: number, H: number): string => `${Math.round(a.w * W)} × ${Math.round(a.h * H)} at ${Math.round(a.x * W)}, ${Math.round(a.y * H)}`
