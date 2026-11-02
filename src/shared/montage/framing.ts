/**
 * Framing a clip inside its panel on the preview (spec §22): pan and zoom the picture within the
 * panel's bounds. Pure. The result is the clip's `crop` (0..1 of the source), which the preview
 * (`compositor.ts`) and the export (`render.ts`) both turn into pixels through `croppedSize`,
 * `resolveFit` and `fitRect`, so a framed clip looks the same in both.
 *
 * A framing session starts from the part of the source the panel shows now (`visibleRegion`) and
 * keeps that part's shape: under Fill it has the panel's shape, so the panel stays filled and Fill
 * cuts nothing more off; under Fit it has the picture's (or crop's) shape, so the bars stay as
 * they are. The view never leaves the source, so the picture can't be panned past its edges.
 */
import type { FitMode, Flip } from '../types'
import { normalizeCrop } from './edit'
import type { Rect } from './model'
import { croppedSize, fitRect } from './resolve'

const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 }
/** The smallest view, as a share of the source each way (the crop's own minimum). */
export const MIN_VIEW = 0.05
/** Zoom per wheel notch or +/- press. */
export const ZOOM_STEP = 1.1

/**
 * The part of a `sw`×`sh` source a clip with `crop` shows in a `cw`×`ch` cell (0..1 of the source):
 * the crop, then whatever Fill cuts off around `focusX`/`focusY`. Under Fit, the crop itself.
 */
export function visibleRegion(sw: number, sh: number, crop: Rect | undefined, cw: number, ch: number, fit: FitMode, focusX = 0.5, focusY = 0.5): Rect {
  const c = crop ?? FULL
  if (!(sw > 0 && sh > 0 && cw > 0 && ch > 0)) return { ...c }
  const size = croppedSize(sw, sh, c)
  const f = fitRect(size.w, size.h, cw, ch, fit, focusX, focusY)
  return { x: c.x + f.sx / sw, y: c.y + f.sy / sh, w: f.sw / sw, h: f.sh / sh }
}

/** Keeps a view inside the source. */
export function clampView(v: Rect): Rect {
  const w = Math.min(1, Math.max(MIN_VIEW, v.w))
  const h = Math.min(1, Math.max(MIN_VIEW, v.h))
  return { x: Math.min(1 - w, Math.max(0, v.x)), y: Math.min(1 - h, Math.max(0, v.y)), w, h }
}

/** Whether there is anything to pan: the view is smaller than the source along some side. */
export const canPan = (v: Rect): boolean => v.w < 1 - 1e-4 || v.h < 1 - 1e-4

const flipsX = (f: Flip): boolean => f === 'h' || f === 'hv'
const flipsY = (f: Flip): boolean => f === 'v' || f === 'hv'

/**
 * The view after moving the picture by `dx`, `dy` (shares of its drawn width and height; positive
 * moves it right and down as seen). A mirrored panel or clip (`flip`) moves the other way in the
 * source, so the picture still follows the pointer. Clamped at the source's edges.
 */
export function panView(v: Rect, dx: number, dy: number, flip: Flip = 'none'): Rect {
  return clampView({ ...v, x: v.x - (flipsX(flip) ? -dx : dx) * v.w, y: v.y - (flipsY(flip) ? -dy : dy) * v.h })
}

/**
 * Where a view of a `sw`×`sh` source is drawn in a `cw`×`ch` cell (output pixels): the whole cell
 * under Fill (the view has its shape), centred with bars under Fit. Pointer moves and nudges are
 * shares of this rectangle, so the picture follows the pointer exactly.
 */
export function shownRect(v: Rect, sw: number, sh: number, cw: number, ch: number): { x: number; y: number; w: number; h: number } {
  const vw = v.w * sw
  const vh = v.h * sh
  if (!(vw > 0 && vh > 0)) return { x: 0, y: 0, w: cw, h: ch }
  const k = Math.min(cw / vw, ch / vh)
  return { x: (cw - vw * k) / 2, y: (ch - vh * k) / 2, w: vw * k, h: vh * k }
}

/** The move for nudging the picture by `dx`, `dy` output pixels when it is drawn `w`×`h` pixels large (`shownRect`; shares for `panView`). */
export const nudgeShare = (dx: number, dy: number, w: number, h: number): { dx: number; dy: number } => ({ dx: w > 0 ? dx / w : 0, dy: h > 0 ? dy / h : 0 })

/**
 * The view after zooming in by `factor` (>1 in, <1 out) about the point (`px`, `py`) of the drawn
 * picture (0..1 as seen), which stays over the same part of the picture. The view keeps its shape; it can't
 * grow past the source nor shrink under `MIN_VIEW` either way.
 */
export function zoomView(v: Rect, factor: number, px = 0.5, py = 0.5, flip: Flip = 'none'): Rect {
  if (!(factor > 0) || !(v.w > 0 && v.h > 0)) return clampView(v)
  const ux = flipsX(flip) ? 1 - px : px
  const uy = flipsY(flip) ? 1 - py : py
  const ax = v.x + ux * v.w
  const ay = v.y + uy * v.h
  // The same shape at the new size, limited by the source (largest) and the minimum (smallest).
  const max = Math.min(1 / v.w, 1 / v.h)
  const min = Math.max(MIN_VIEW / v.w, MIN_VIEW / v.h)
  const k = Math.min(max, Math.max(min, 1 / factor))
  const w = v.w * k
  const h = v.h * k
  return clampView({ x: ax - ux * w, y: ay - uy * h, w, h })
}

/** How far a view is zoomed in from `base` (the view the session started from at zoom 1). */
export const zoomOf = (v: Rect, base: Rect): number => (v.w > 0 ? base.w / v.w : 1)

/** The largest view of `v`'s shape that fits in the source: the most a session can zoom out to. */
export function widestView(v: Rect): Rect {
  const k = Math.min(1 / v.w, 1 / v.h)
  const w = v.w * k
  const h = v.h * k
  return clampView({ x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h })
}

/** The clip's crop for a view: null when it is the whole source. */
export const viewCrop = (v: Rect): Rect | null => normalizeCrop(clampView(v))
