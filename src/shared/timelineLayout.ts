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

/** Vertical space the panel group may use: what is left under the header after the bottom bands' fixed minimum. */
export function panelSpace(viewH: number, headerH: number, bandsMinH: number): number {
  return Math.max(0, (Number.isFinite(viewH) ? viewH : 0) - headerH - bandsMinH)
}
