/**
 * Music Video studio assists, wave 1 (roadmap ADDENDUM-COMBINED-MUSIC-VIDEO CM-1, CM-2, CM-7). Pure: no window, no IPC,
 * no project writes; the overlay view (`components/musicVideo/MusicVideoAssists.tsx`) feeds it data it already has.
 *
 * Every time here is in seconds on the Music Video clock (the shared Combined axis: music sample / sampleRate, video
 * program time), so the curve, ghost markers and coverage strip line up with the clips and the playhead.
 *
 *  - CM-1 `energyCurve`: song energy from the waveform peaks the arrangement already loaded (no new analysis, no IPC).
 *  - CM-2 `suggestCuts`: ghost cut markers on section changes and strong hits, snapped to the beat grid, minus the
 *    cuts that already exist and the ones the user dismissed; `density` controls how many.
 *  - CM-7 `sectionCoverage`: per section, how much of it has real footage; the uncovered spans are "Needs footage" gaps.
 */
import type { Arrangement } from '../../../../shared/montage/model'

/** Waveform peaks as served by the peak cache: 4 int16 per block (min L, max L, min R, max R), `blockFrames` samples each. */
export interface PeakData {
  blockFrames: number
  data: Int16Array
}

/** One song clip placed on the timeline (all in samples at `sampleRate`), with its source's peaks. */
export interface EnergyClip {
  start: number
  length: number
  sourceStart: number
  gainDb: number
  peaks: PeakData
}

/** Default energy resolution: 4 values per second (enough for a curve behind clips, cheap to draw). */
export const ENERGY_BIN_SEC = 0.25

/**
 * Song energy per bin of `binSec` seconds from 0 to `duration`, normalised so the loudest bin is 1 (0..1; all zero for
 * silence). A bin's value is the mean peak amplitude of each clip playing there (gain applied), summed across clips,
 * then lightly smoothed (3-bin moving average) so single transients do not dominate the curve.
 */
export function energyCurve(clips: readonly EnergyClip[], sampleRate: number, duration: number, binSec = ENERGY_BIN_SEC): Float32Array {
  const bins = sampleRate > 0 && duration > 0 && binSec > 0 ? Math.min(200_000, Math.ceil(duration / binSec)) : 0
  const raw = new Float64Array(bins)
  const sum = new Float64Array(bins)
  const cnt = new Uint32Array(bins)
  for (const c of clips) {
    sum.fill(0)
    cnt.fill(0)
    const bf = c.peaks.blockFrames
    const blocks = Math.floor(c.peaks.data.length / 4)
    if (!(bf > 0) || !(c.length > 0) || !blocks) continue
    const g = Math.pow(10, (Number.isFinite(c.gainDb) ? c.gainDb : 0) / 20)
    const first = Math.max(0, Math.floor(c.sourceStart / bf))
    const last = Math.min(blocks, Math.ceil((c.sourceStart + c.length) / bf))
    for (let b = first; b < last; b++) {
      const t = (c.start + b * bf - c.sourceStart) / sampleRate
      const bin = Math.floor(t / binSec)
      if (bin < 0 || bin >= bins) continue
      const i = b * 4
      const d = c.peaks.data
      const amp = Math.max(Math.abs(d[i]!), Math.abs(d[i + 1]!), Math.abs(d[i + 2]!), Math.abs(d[i + 3]!)) / 32767
      sum[bin] += amp * g
      cnt[bin] += 1
    }
    // This clip's mean level per bin, added to the song total (clips playing together add up).
    for (let b = 0; b < bins; b++) if (cnt[b]) raw[b] += sum[b]! / cnt[b]!
  }
  const out = new Float32Array(bins)
  let max = 0
  for (let b = 0; b < bins; b++) {
    const v = (raw[Math.max(0, b - 1)]! + raw[b]! + raw[Math.min(bins - 1, b + 1)]!) / 3
    out[b] = v
    if (v > max) max = v
  }
  if (max > 0) for (let b = 0; b < bins; b++) out[b] = out[b]! / max
  return out
}

// ---- sections and coverage -----------------------------------------------------------------------------------------

export interface SongSection {
  name: string
  from: number
  to: number
}

/** Visible picture spans in program seconds: real footage only (black fillers, hidden or transparent panels and mirrors do not count). */
export function footageSpans(a: Pick<Arrangement, 'scenes'>): Array<[number, number]> {
  const spans: Array<[number, number]> = []
  for (const s of a.scenes ?? []) {
    const end = s.start + s.duration
    for (const p of s.panels ?? []) {
      if (p.hidden || p.mirrorOf !== null || p.opacity === 0) continue
      for (const c of p.clips ?? []) {
        if (!c.sourceId) continue
        const from = Math.max(s.start, s.start + c.start - p.offset)
        const to = Math.min(end, s.start + c.start - p.offset + c.duration)
        if (to > from + 1e-6) spans.push([from, to])
      }
    }
  }
  return mergeSpans(spans)
}

/** Sorted, non-overlapping union of `[from, to)` spans. */
export function mergeSpans(spans: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const sorted = spans
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .map(([a, b]): [number, number] => [a, b])
    .sort((x, y) => x[0] - y[0])
  const out: Array<[number, number]> = []
  for (const s of sorted) {
    const last = out[out.length - 1]
    if (last && s[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], s[1])
    else out.push([s[0], s[1]])
  }
  return out
}

/** Every existing cut point in program seconds: each clip start and end on a shown panel, and each scene boundary. */
export function existingCuts(a: Pick<Arrangement, 'scenes'>): number[] {
  const cuts = new Set<number>()
  const key = (t: number): number => Math.round(t * 1000) / 1000
  for (const s of a.scenes ?? []) {
    cuts.add(key(s.start))
    cuts.add(key(s.start + s.duration))
    for (const p of s.panels ?? []) {
      if (p.hidden || p.mirrorOf !== null) continue
      for (const c of p.clips ?? []) {
        const from = s.start + c.start - p.offset
        if (from > s.start && from < s.start + s.duration) cuts.add(key(from))
        const to = from + c.duration
        if (to > s.start && to < s.start + s.duration) cuts.add(key(to))
      }
    }
  }
  return [...cuts].sort((x, y) => x - y)
}

export interface SectionCoverage extends SongSection {
  /** Share of the section with real footage, 0..1. */
  covered: number
  /** Uncovered spans inside the section ("Needs footage"), each at least `minGap` long. */
  gaps: Array<[number, number]>
}

/** Gaps shorter than this (seconds) are rounding between clips, not missing footage. */
export const MIN_GAP_SEC = 0.25

/** CM-7: coverage of each song section by the footage spans. A section of zero length is skipped. */
export function sectionCoverage(sections: readonly SongSection[], footage: ReadonlyArray<readonly [number, number]>, minGap = MIN_GAP_SEC): SectionCoverage[] {
  const spans = mergeSpans(footage)
  const out: SectionCoverage[] = []
  for (const sec of sections) {
    const len = sec.to - sec.from
    if (!(len > 0)) continue
    let have = 0
    const gaps: Array<[number, number]> = []
    let cursor = sec.from
    for (const [a, b] of spans) {
      if (b <= sec.from || a >= sec.to) continue
      const from = Math.max(a, sec.from)
      const to = Math.min(b, sec.to)
      if (from - cursor >= minGap) gaps.push([cursor, from])
      have += to - from
      cursor = Math.max(cursor, to)
    }
    if (sec.to - cursor >= minGap) gaps.push([cursor, sec.to])
    out.push({ ...sec, covered: Math.max(0, Math.min(1, have / len)), gaps })
  }
  return out
}

/** Overall coverage of all sections together (0..1); 1 when there is nothing to cover. */
export function totalCoverage(cov: readonly SectionCoverage[]): number {
  let len = 0
  let have = 0
  for (const c of cov) {
    len += c.to - c.from
    have += c.covered * (c.to - c.from)
  }
  return len > 0 ? have / len : 1
}

// ---- suggested cuts ------------------------------------------------------------------------------------------------

export type CutDensity = 'low' | 'medium' | 'high'
export const CUT_DENSITIES: readonly CutDensity[] = ['low', 'medium', 'high']

export type SuggestionReason = 'section' | 'hit'
export interface SuggestedCut {
  /** Program seconds (on a beat when a beat grid is known). */
  t: number
  reason: SuggestionReason
  /** Bar number (1-based) when a beat grid is known. */
  bar?: number
  /** Strength used for ranking, 0..1 (section changes are 1). */
  strength: number
}

/** Minimum energy rise (0..1 scale) over the previous half second for a hit, per density. */
const HIT_RISE: Record<CutDensity, number> = { low: 0.3, medium: 0.18, high: 0.1 }
/** Minimum distance between two suggestions in beats, per density (2 bars, 1 bar, 1 beat in 4/4). */
const MIN_BEATS_APART: Record<CutDensity, number> = { low: 8, medium: 4, high: 1 }

export interface SuggestInput {
  duration: number
  sections: readonly SongSection[]
  /** Song energy from `energyCurve` (may be empty: then only section changes are suggested). */
  energy: ArrayLike<number>
  energyBinSec?: number
  /** Beat times in seconds (may be empty: hits are then not snapped). */
  beats: readonly number[]
  /** Beats per bar, for `bar`. */
  beatsPerBar: number
  existing: readonly number[]
  dismissed: ReadonlySet<string>
  density: CutDensity
}

/** Stable key of a suggestion time (millisecond rounding) for the dismissed set. */
export const suggestionKey = (t: number): string => (Math.round(t * 1000) / 1000).toFixed(3)

/**
 * CM-2: ghost cut markers, sorted by time. Section starts always qualify; hits are beats (or energy bins without a grid)
 * where the energy rises by at least the density's threshold. Candidates near an existing cut (within half a beat, or
 * 0.2 s) and dismissed ones are dropped; the rest keep at least the density's beat spacing, stronger first.
 */
export function suggestCuts(i: SuggestInput): SuggestedCut[] {
  const bin = i.energyBinSec ?? ENERGY_BIN_SEC
  const beatLen = i.beats.length > 1 ? (i.beats[i.beats.length - 1]! - i.beats[0]!) / (i.beats.length - 1) : 0.5
  const near = Math.max(0.2, beatLen / 2)
  // Guards itself like detectHits: a bad meter (0, negative, NaN) never gives Infinity/NaN bar numbers (REVIEW-1.6.15 L7).
  const per = Number.isFinite(i.beatsPerBar) ? Math.max(1, i.beatsPerBar) : 4
  const snap = (t: number): { t: number; idx: number } => {
    if (!i.beats.length) return { t, idx: -1 }
    let lo = 0
    let hi = i.beats.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (i.beats[mid]! < t) lo = mid + 1
      else hi = mid
    }
    const idx = lo > 0 && Math.abs(i.beats[lo - 1]! - t) <= Math.abs(i.beats[lo]! - t) ? lo - 1 : lo
    return { t: i.beats[idx]!, idx }
  }
  const cands: SuggestedCut[] = []
  for (const s of i.sections) {
    if (s.from > 1e-6 && s.from < i.duration) {
      const { t, idx } = snap(s.from)
      cands.push({ t: Math.abs(t - s.from) <= near ? t : s.from, reason: 'section', strength: 1, ...(idx >= 0 ? { bar: Math.floor(idx / per) + 1 } : {}) })
    }
  }
  const lookBack = Math.max(1, Math.round(0.5 / bin))
  const rise = (t: number): number => {
    const b = Math.floor(t / bin)
    const now = Math.max(i.energy[b] ?? 0, i.energy[b + 1] ?? 0)
    let before = 0
    for (let k = 1; k <= lookBack; k++) before += i.energy[b - k] ?? 0
    return now - before / lookBack
  }
  const points = i.beats.length ? i.beats.map((t, idx) => ({ t, idx })) : Array.from({ length: i.energy.length }, (_, b) => ({ t: b * bin, idx: -1 }))
  for (const p of points) {
    if (p.t <= 1e-6 || p.t >= i.duration) continue
    const r = rise(p.t)
    if (r >= HIT_RISE[i.density]) cands.push({ t: p.t, reason: 'hit', strength: Math.min(1, r), ...(p.idx >= 0 ? { bar: Math.floor(p.idx / per) + 1 } : {}) })
  }
  const nearExisting = (t: number): boolean => i.existing.some((e) => Math.abs(e - t) < near)
  const minApart = MIN_BEATS_APART[i.density] * beatLen - 1e-6
  const chosen: SuggestedCut[] = []
  for (const c of [...cands].sort((a, b) => b.strength - a.strength || a.t - b.t)) {
    if (nearExisting(c.t) || i.dismissed.has(suggestionKey(c.t))) continue
    if (chosen.some((k) => Math.abs(k.t - c.t) < minApart)) continue
    chosen.push(c)
  }
  return chosen.sort((a, b) => a.t - b.t)
}

/** Beat times in seconds from `first` up to `duration` for a constant beat length (seconds per beat). */
export function beatTimes(secondsPerBeat: number, duration: number, first = 0, cap = 20_000): number[] {
  const out: number[] = []
  if (!(secondsPerBeat > 0) || !(duration > 0)) return out
  for (let t = first; t < duration && out.length < cap; t += secondsPerBeat) out.push(Math.round(t * 1e6) / 1e6)
  return out
}

/** The next suggestion after `t` (strictly later), or the first one; null when there are none. */
export function nextSuggestion(list: readonly SuggestedCut[], t: number | null): SuggestedCut | null {
  if (!list.length) return null
  if (t === null) return list[0]!
  return list.find((s) => s.t > t + 1e-6) ?? list[0]!
}
