import { TICKS_PER_QUARTER, type TempoMap } from './timebase'
import { getActiveSnapTransients, nearestTransient } from './transients'

/** Snap grids of the arrangement: bar, beat (the signature's beat), 1/8 and 1/16 notes, transients (Labs), or off. */
export const SNAP_GRIDS = ['bar', 'beat', '1/8', '1/16', 'transients', 'off'] as const
export type SnapGrid = (typeof SNAP_GRIDS)[number]

export const isSnapGrid = (v: unknown): v is SnapGrid => typeof v === 'string' && (SNAP_GRIDS as readonly string[]).includes(v)

/** Grids shown in the arrangement snap menu. Transients only when Labs snap-to-transients is on. */
export function visibleSnapGrids(transientsEnabled: boolean): readonly SnapGrid[] {
  return transientsEnabled ? SNAP_GRIDS : SNAP_GRIDS.filter((g) => g !== 'transients')
}

/**
 * Snaps a sample position to the nearest line of `grid` on the tempo map.
 * 'off' returns the position unchanged (never negative).
 * 'transients' snaps to the active shared transient list (see transients.ts); with an empty list it behaves like 'off'.
 * Pass `transients` to override the active list for tests or one-shot calls.
 */
export function snapSample(sample: number, grid: SnapGrid, map: TempoMap, transients?: readonly number[]): number {
  const s = Math.max(0, Math.round(sample))
  switch (grid) {
    case 'off':
      return s
    case 'transients': {
      const list = transients ?? getActiveSnapTransients()
      const hit = nearestTransient(s, list)
      return hit === null ? s : hit
    }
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

/** The previous (-1) or next (+1) beat line strictly beyond `sample` (Left/Right locate); never below 0. */
export function stepBeat(sample: number, dir: -1 | 1, map: TempoMap): number {
  const s = Math.max(0, Math.round(sample))
  const at = map.samplesToBbt(s)
  let den = map.data.sig[0].den
  for (const e of map.data.sig) if (e.bar <= at.bar) den = e.den
  const beat = (4 * TICKS_PER_QUARTER) / den
  const ticks = map.samplesToTicks(s)
  const line = dir > 0 ? Math.floor(ticks / beat) + 1 : Math.ceil(ticks / beat) - 1
  let out = Math.max(0, map.ticksToSamples(Math.max(0, line) * beat))
  // rounding to whole samples can land on the start point; always move
  if (dir > 0 && out <= s) out = s + 1
  if (dir < 0 && out >= s) out = Math.max(0, s - 1)
  return out
}

/** The snapped value nearest to any of `candidates` (e.g. other clips' edges) when within `radius` samples; otherwise the grid value. */
export function snapWithin(
  sample: number,
  grid: SnapGrid,
  map: TempoMap,
  candidates: readonly number[] = [],
  radius = 0,
  transients?: readonly number[]
): number {
  let best = snapSample(sample, grid, map, transients)
  let dist = grid === 'off' || (grid === 'transients' && !(transients ?? getActiveSnapTransients()).length) ? Infinity : Math.abs(best - sample)
  for (const c of candidates) {
    const d = Math.abs(c - sample)
    if (d <= radius && d < dist) {
      best = c
      dist = d
    }
  }
  return best
}
