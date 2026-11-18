/**
 * Musical snap for the beat / onset / downbeat overlays (R14-beats). Pure: no I/O, no clock, no audio thread.
 * The grid is a sorted list of sample positions (detected, or the user's corrected beats); nothing here scores or
 * assembles content, it only moves a position the user is already placing ("Snap to beats", patent checklist E).
 */

export type SnapUnit = 'off' | 'onset' | 'beat' | 'half-bar' | 'bar'

export interface BeatOverlay {
  beats: readonly number[]
  /** Subset of `beats` that start a bar. Empty = unknown (bar snap then falls back to every `beatsPerBar` beats). */
  downbeats: readonly number[]
  onsets: readonly number[]
  beatsPerBar: number
}

/** Nearest value of sorted `list` to `x` (binary search); null for an empty list. */
export function nearestSorted(list: readonly number[], x: number): number | null {
  if (list.length === 0) return null
  let lo = 0
  let hi = list.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (list[mid] < x) lo = mid
    else hi = mid
  }
  return Math.abs(list[lo] - x) <= Math.abs(list[hi] - x) ? list[lo] : list[hi]
}

/** The positions a unit snaps to. */
export function snapTargets(o: BeatOverlay, unit: SnapUnit): readonly number[] {
  if (unit === 'off') return []
  if (unit === 'onset') return o.onsets
  if (unit === 'beat') return o.beats
  const bar = o.downbeats.length > 0 ? o.downbeats : o.beats.filter((_b, i) => i % Math.max(1, o.beatsPerBar) === 0)
  if (unit === 'bar') return bar
  // half-bar: every downbeat plus the beat half a bar after it (odd bar lengths round down).
  const half = Math.floor(o.beatsPerBar / 2)
  if (half < 1) return bar
  const set = new Set<number>(bar)
  for (const d of bar) {
    const i = o.beats.indexOf(d)
    if (i >= 0 && i + half < o.beats.length) set.add(o.beats[i + half])
  }
  return [...set].sort((a, b) => a - b)
}

/**
 * Snaps `sample` to the nearest target of `unit` within `toleranceSamples` (0 or less = always snap to the nearest).
 * Returns `sample` unchanged when snap is off, there is no target, or none is within tolerance.
 */
export function snapSample(o: BeatOverlay, unit: SnapUnit, sample: number, toleranceSamples = 0): number {
  const t = nearestSorted(snapTargets(o, unit), sample)
  if (t === null) return sample
  return toleranceSamples > 0 && Math.abs(t - sample) > toleranceSamples ? sample : t
}

// ---- manual correction (pure edits of the sorted beat list) -----------------------------------------------------------

/** Moves beat `index` to `sample`, clamped between its neighbours so the list stays strictly increasing. */
export function moveBeat(beats: readonly number[], index: number, sample: number): number[] {
  if (!(index >= 0 && index < beats.length) || !Number.isFinite(sample)) return [...beats]
  const lo = index > 0 ? beats[index - 1] + 1 : 0
  const hi = index < beats.length - 1 ? beats[index + 1] - 1 : Number.POSITIVE_INFINITY
  const out = [...beats]
  out[index] = Math.round(Math.min(hi, Math.max(lo, sample)))
  return out
}

/** Adds a beat (a tap or a click on the overlay); a duplicate position is ignored. */
export function addBeat(beats: readonly number[], sample: number): number[] {
  const s = Math.round(sample)
  if (!Number.isFinite(s) || s < 0 || beats.includes(s)) return [...beats]
  return [...beats, s].sort((a, b) => a - b)
}

export function removeBeat(beats: readonly number[], index: number): number[] {
  return beats.filter((_b, i) => i !== index)
}

/** Makes beat `index` the first beat of a bar: returns the downbeats every `beatsPerBar` beats from it, both directions. */
export function setDownbeatAt(beats: readonly number[], index: number, beatsPerBar: number): number[] {
  const bpb = Math.max(1, Math.floor(beatsPerBar))
  if (!(index >= 0 && index < beats.length)) return []
  return beats.filter((_b, i) => (((i - index) % bpb) + bpb) % bpb === 0)
}
