/**
 * Snapping and nudging a text box on the preview (spec §21). Pure. Boxes and lines here are 0..1
 * of the whole frame unless said otherwise; `TextScript` boxes are 0..1 of their target.
 */
import { SAFE_AREAS } from './text'
import type { Frac } from './textPlace'

/** How close (screen pixels) an edge or centre must come to a line to snap to it. */
export const SNAP_PX = 6

/** Lines a box can snap to, per axis (frame fractions). */
export interface SnapLines {
  x: number[]
  y: number[]
}

/** A line the box is snapped to (drawn as a guide while dragging). */
export interface Guide {
  axis: 'x' | 'y'
  at: number
}

const thirds = (lo: number, size: number): number[] => [lo, lo + size / 2, lo + size]

/**
 * What a text in `target` snaps to: the target's edges and centre lines; for whole-frame texts also
 * the title-safe and action-safe margins; and the edges and centres of the `others` boxes.
 */
export function snapLines(target: Frac, frame: boolean, others: Frac[] = []): SnapLines {
  const x = thirds(target.x, target.w)
  const y = thirds(target.y, target.h)
  if (frame) {
    for (const m of [SAFE_AREAS.title, SAFE_AREAS.action]) {
      x.push(m, 1 - m)
      y.push(m, 1 - m)
    }
  }
  for (const o of others) {
    x.push(...thirds(o.x, o.w))
    y.push(...thirds(o.y, o.h))
  }
  return { x, y }
}

/** The nearest (line − point) within `tol` over the box's candidate points, or null. */
function nearest(points: number[], lines: number[], tol: number): { d: number; at: number } | null {
  let best: { d: number; at: number } | null = null
  for (const p of points)
    for (const l of lines) {
      const d = l - p
      if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: l }
    }
  return best
}

/**
 * Snaps a box being moved (its left/centre/right and top/middle/bottom) or resized from its
 * bottom-right corner (its right and bottom edges only, never under `min`). `tol` is the snap
 * distance per axis in frame fractions (screen pixels ÷ picture size, so it doesn't depend on the
 * preview's size). Returns the box and the lines it snapped to.
 */
export function snapBox(box: Frac, mode: 'move' | 'size', lines: SnapLines, tol: { x: number; y: number }, min = 0): { box: Frac; guides: Guide[] } {
  const out = { ...box }
  const guides: Guide[] = []
  if (mode === 'move') {
    const sx = nearest(thirds(box.x, box.w), lines.x, tol.x)
    if (sx) {
      out.x += sx.d
      guides.push({ axis: 'x', at: sx.at })
    }
    const sy = nearest(thirds(box.y, box.h), lines.y, tol.y)
    if (sy) {
      out.y += sy.d
      guides.push({ axis: 'y', at: sy.at })
    }
  } else {
    const sx = nearest([box.x + box.w], lines.x, tol.x)
    if (sx && box.w + sx.d >= min) {
      out.w += sx.d
      guides.push({ axis: 'x', at: sx.at })
    }
    const sy = nearest([box.y + box.h], lines.y, tol.y)
    if (sy && box.h + sy.d >= min) {
      out.h += sy.d
      guides.push({ axis: 'y', at: sy.at })
    }
  }
  return { box: out, guides }
}

/** A box of a target as frame fractions. */
export const toFrame = (b: Frac, t: Frac): Frac => ({ x: t.x + b.x * t.w, y: t.y + b.y * t.h, w: b.w * t.w, h: b.h * t.h })

/** A frame box as fractions of target `t`. */
export const fromFrame = (b: Frac, t: Frac): Frac => ({
  x: t.w > 0 ? (b.x - t.x) / t.w : b.x,
  y: t.h > 0 ? (b.y - t.y) / t.h : b.y,
  w: t.w > 0 ? b.w / t.w : b.w,
  h: t.h > 0 ? b.h / t.h : b.h
})

/**
 * The move (in target fractions) for nudging a box by `dx`, `dy` output pixels in a target `t`
 * (frame fractions) of a `W`×`H` picture: one pixel of the output is 1/(W·t.w) of the target's width.
 */
export function nudgeBy(dx: number, dy: number, t: Frac, W: number, H: number): { x: number; y: number } {
  return { x: t.w > 0 && W > 0 ? dx / (W * t.w) : 0, y: t.h > 0 && H > 0 ? dy / (H * t.h) : 0 }
}

/**
 * An overlay box (0..1 of its target) moved so it stays inside the target (spec §22). A box larger
 * than the target along a side can only move while it still covers the target along that side.
 */
export function keepInside(b: Frac): Frac {
  const clamp = (v: number, size: number): number => Math.min(Math.max(0, 1 - size), Math.max(Math.min(0, 1 - size), v))
  return { ...b, x: clamp(b.x, b.w), y: clamp(b.y, b.h) }
}

/**
 * An overlay box being resized from its bottom-right corner, limited to its target's right and
 * bottom edges (never under `min`); `keepShape` limits both sides together so the proportions stay.
 */
export function limitSize(b: Frac, keepShape: boolean, min = 0.01): Frac {
  const roomW = Math.max(min, 1 - Math.max(0, b.x))
  const roomH = Math.max(min, 1 - Math.max(0, b.y))
  if (keepShape && b.w > 0 && b.h > 0) {
    const k = Math.min(1, roomW / b.w, roomH / b.h)
    return { ...b, w: Math.max(min, b.w * k), h: Math.max(min, b.h * k) }
  }
  return { ...b, w: Math.max(min, Math.min(roomW, b.w)), h: Math.max(min, Math.min(roomH, b.h)) }
}

/** Arrow keys as a nudge in output pixels (Shift: 10), or null for other keys. */
export function nudgeKey(key: string, shift: boolean): { dx: number; dy: number } | null {
  const n = shift ? 10 : 1
  switch (key) {
    case 'ArrowLeft':
      return { dx: -n, dy: 0 }
    case 'ArrowRight':
      return { dx: n, dy: 0 }
    case 'ArrowUp':
      return { dx: 0, dy: -n }
    case 'ArrowDown':
      return { dx: 0, dy: n }
    default:
      return null
  }
}
