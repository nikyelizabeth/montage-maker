/** Preview sizing: the stage is resized (never CSS-transformed) so hit testing keeps working. */

export const ZOOM_MIN = 0.1
export const ZOOM_MAX = 4
/** Hard cap on the stage's longest side, so extreme projects at 400% stay a sane canvas box. */
export const STAGE_MAX_PX = 8000

export interface Size {
  w: number
  h: number
}

/** Largest k such that outW*k <= cw and outH*k <= ch. */
export function fitScale(container: Size, outW: number, outH: number): number {
  if (!(outW > 0) || !(outH > 0)) return 1
  const cw = Math.max(0, container.w)
  const ch = Math.max(0, container.h)
  return Math.min(cw / outW, ch / outH)
}

/**
 * Stage size in CSS pixels. zoom null = fit inside the container; a number is the scale relative
 * to the output size (1 = natural output size), clamped to ZOOM_MIN..ZOOM_MAX and STAGE_MAX_PX.
 */
export function stageSize(container: Size, outW: number, outH: number, zoom: number | null): Size {
  if (!(outW > 0) || !(outH > 0)) return { w: 1, h: 1 }
  let k = zoom == null ? fitScale(container, outW, outH) : Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom))
  k = Math.min(k, STAGE_MAX_PX / Math.max(outW, outH))
  // Floor when fitting so rounding never overflows the container; never below 1 px.
  const px = (v: number): number => (zoom == null ? Math.floor(v + 1e-6) : Math.round(v))
  const w = Math.max(1, px(outW * k))
  const h = Math.max(1, px(outH * k))
  return { w, h }
}

/** The scale shown in the readout: stage width over output width. */
export function effectiveScale(stage: Size, outW: number): number {
  return outW > 0 ? stage.w / outW : 1
}

/** Next zoom step in or out from the current effective scale (null result = back to fit is up to the caller). */
export function stepZoom(current: number, dir: 1 | -1): number {
  const next = dir > 0 ? current * 1.25 : current / 1.25
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(next * 100) / 100))
}

/** Zoom-out lands within this fraction above the Fit scale (or below it) = snap to Fit. */
export const FIT_SNAP = 0.06

/**
 * stepZoom that snaps to Fit: a zoom-out step that lands at or below fit*(1+FIT_SNAP) returns null (Fit).
 * Zooming in from below Fit goes to Fit first if the step would reach or cross it.
 */
export function stepZoomSnap(current: number, dir: 1 | -1, fit: number): number | null {
  const next = stepZoom(current, dir)
  if (!(fit > 0)) return next
  if (dir < 0 && next <= fit * (1 + FIT_SNAP)) return current <= fit * (1 + 1e-3) ? next : null
  if (dir > 0 && current < fit && next >= fit * (1 - FIT_SNAP)) return null
  return next
}
