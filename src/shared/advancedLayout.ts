/**
 * Track sizes of the Advanced view grid (plan 2026-11-03 sections 7.1 and 15 item 4).
 * Pure: derived at render time from the saved sizes, which are never overwritten by the reflow,
 * so docking a panel back restores the layout it had before it left.
 */

export type LayoutRegion = 'left' | 'center' | 'right' | 'bottom'
export type RegionMode = 'docked' | 'rail' | 'strip'

/** A folded or detached region is a 24 px rail. */
export const RAIL = 24
export const SPLIT = 6
export const CENTER_MIN = 240
export const SIDE_MIN = 200
export const BOTTOM_MIN = 90
export const ROW1_MIN = 160
/** Vertical rails need a row at least this tall for their text; shorter rows use horizontal strips. */
export const RAIL_TEXT_MIN = 120
/** Width of a horizontal strip placed in a column (a short row 1). */
export const STRIP_WIDTH = 160
/** Without the centre, a docked side region grows to at most this share of the width. */
export const SIDE_CAP = 0.4

export const SIDE_LIMITS = { left: [240, 900], right: [260, 700] } as const

export interface TrackInput {
  width: number
  height: number
  saved: { left: number; right: number; bottom: number }
  hidden: { left: boolean; right: boolean; bottom: boolean }
  away: { left: boolean; center: boolean; right: boolean; bottom: boolean }
}

export interface Tracks {
  /** left, left splitter, centre, right splitter, right */
  cols: [number, number, number, number, number]
  /** row 1, bottom splitter, bottom */
  rows: [number, number, number]
  mode: Record<LayoutRegion, RegionMode>
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

export function layoutTracks(inp: TrackInput): Tracks {
  const W = Math.max(0, Math.round(inp.width))
  const H = Math.max(0, Math.round(inp.height))
  const rail = {
    left: inp.hidden.left || inp.away.left,
    center: inp.away.center,
    right: inp.hidden.right || inp.away.right,
    bottom: inp.hidden.bottom || inp.away.bottom
  }

  // Rows. A docked bottom keeps its saved height (the top row keeps a minimum); a rail bottom is 24 px.
  const sidesAllRails = rail.left && rail.right && rail.center
  let r1: number
  let split: number
  let bottom: number
  if (rail.bottom) {
    bottom = Math.min(RAIL, H)
    split = 0
    r1 = H - bottom
  } else if (sidesAllRails) {
    // The whole top row is away: it is one thin strip row and the bottom takes the slack.
    r1 = Math.min(RAIL, H)
    split = Math.min(SPLIT, H - r1)
    bottom = H - r1 - split
  } else {
    split = SPLIT
    bottom = clamp(inp.saved.bottom, BOTTOM_MIN, Math.max(BOTTOM_MIN, H - split - ROW1_MIN))
    bottom = Math.min(bottom, Math.max(0, H - split))
    r1 = H - split - bottom
  }

  const mode: Record<LayoutRegion, RegionMode> = { left: 'docked', center: 'docked', right: 'docked', bottom: 'docked' }
  mode.bottom = rail.bottom ? 'strip' : 'docked'

  // Columns.
  if (sidesAllRails && !rail.bottom) {
    // Strips side by side across the thin row.
    const a = Math.floor(W / 3)
    mode.left = mode.center = mode.right = 'strip'
    return { cols: [a, 0, W - 2 * a, 0, a], rows: [r1, split, bottom], mode }
  }
  const vertical = r1 >= RAIL_TEXT_MIN
  const railW = vertical ? RAIL : STRIP_WIDTH
  const railMode: RegionMode = vertical ? 'rail' : 'strip'
  const lim = (r: 'left' | 'right'): number => clamp(inp.saved[r], SIDE_LIMITS[r][0], SIDE_LIMITS[r][1])
  let left = rail.left ? railW : lim('left')
  let right = rail.right ? railW : lim('right')
  const sl = rail.left ? 0 : SPLIT
  const sr = rail.right ? 0 : SPLIT
  if (rail.left) mode.left = railMode
  if (rail.right) mode.right = railMode

  let center: number
  if (!rail.center) {
    // Centre docked: it takes the slack; the sides give way down to their minimum if it would get too small.
    const room = W - sl - sr - CENTER_MIN
    const over = left + right - room
    if (over > 0) {
      const flexL = rail.left ? 0 : left - SIDE_MIN
      const flexR = rail.right ? 0 : right - SIDE_MIN
      const flex = Math.max(0, flexL) + Math.max(0, flexR)
      if (flex > 0) {
        const cut = Math.min(over, flex)
        const cl = Math.round((cut * Math.max(0, flexL)) / flex)
        left -= cl
        right -= cut - cl
      }
    }
    center = W - sl - sr - left - right
  } else {
    // Centre away: the slack is split between the docked sides, each capped at 40 % of the width.
    mode.center = railMode
    const fixed = sl + sr + railW + (rail.left ? left : 0) + (rail.right ? right : 0)
    let slack = W - fixed - (rail.left ? 0 : left) - (rail.right ? 0 : right)
    const docked = (['left', 'right'] as const).filter((r) => !rail[r])
    if (slack > 0 && docked.length > 0) {
      const cap = Math.floor(W * SIDE_CAP)
      const each = Math.floor(slack / docked.length)
      for (const r of docked) {
        const cur = r === 'left' ? left : right
        const grown = Math.min(cur + each, Math.max(cur, cap))
        if (r === 'left') left = grown
        else right = grown
      }
      // Width the caps cannot take stays with the (empty) centre placeholder.
      slack = W - sl - sr - railW - left - right
    }
    center = railW + Math.max(0, slack)
    if (slack < 0) {
      // Too narrow: the docked sides shrink, never below their minimum.
      for (const r of docked) {
        const cur = r === 'left' ? left : right
        const take = Math.min(-slack / docked.length, Math.max(0, cur - SIDE_MIN))
        if (r === 'left') left -= Math.round(take)
        else right -= Math.round(take)
      }
      center = W - sl - sr - left - right
    }
    if (center > railW * 2 || center > STRIP_WIDTH) mode.center = 'strip'
  }
  return { cols: [left, sl, center, sr, right], rows: [r1, split, bottom], mode }
}

/** The CSS grid strings for the tracks. Row 1 and a docked centre are the only flexible tracks. */
export function trackStyle(t: Tracks, centreDocked: boolean): { gridTemplateColumns: string; gridTemplateRows: string } {
  const [l, sl, c, sr, r] = t.cols
  const centre = centreDocked ? 'minmax(0, 1fr)' : `${c}px`
  return {
    gridTemplateColumns: `${l}px ${sl}px ${centre} ${sr}px ${r}px`,
    gridTemplateRows: `minmax(0, 1fr) ${t.rows[1]}px ${t.rows[2]}px`
  }
}
