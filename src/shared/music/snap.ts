import { TICKS_PER_QUARTER, type TempoMap } from './timebase'

/** Snap grids of the arrangement: bar, beat (the signature's beat), 1/8 and 1/16 notes, or off. */
export const SNAP_GRIDS = ['bar', 'beat', '1/8', '1/16', 'off'] as const
export type SnapGrid = (typeof SNAP_GRIDS)[number]

export const isSnapGrid = (v: unknown): v is SnapGrid => typeof v === 'string' && (SNAP_GRIDS as readonly string[]).includes(v)

/** Snaps a sample position to the nearest line of `grid` on the tempo map; 'off' returns the position unchanged (never negative). */
export function snapSample(sample: number, grid: SnapGrid, map: TempoMap): number {
  const s = Math.max(0, Math.round(sample))
  switch (grid) {
    case 'off':
      return s
    case 'bar':
      return map.quantize(s, 'bar')
    case 'beat': {
      const at = map.samplesToBbt(s)
      let den = map.data.sig[0].den
      for (const e of map.data.sig) if (e.bar <= at.bar) den = e.den
      return map.quantize(s, (4 * TICKS_PER_QUARTER) / den)
    }
    case '1/8':
      return map.quantize(s, 240)
    case '1/16':
      return map.quantize(s, 120)
  }
}

/** The snapped value nearest to any of `candidates` (e.g. other clips' edges) when within `radius` samples; otherwise the grid value. */
export function snapWithin(sample: number, grid: SnapGrid, map: TempoMap, candidates: readonly number[] = [], radius = 0): number {
  let best = snapSample(sample, grid, map)
  let dist = grid === 'off' ? Infinity : Math.abs(best - sample)
  for (const c of candidates) {
    const d = Math.abs(c - sample)
    if (d <= radius && d < dist) {
      best = c
      dist = d
    }
  }
  return best
}
