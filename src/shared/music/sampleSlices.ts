/**
 * DAW-D13 checkpoint 1: pure sample slicing, one-shot metadata and tempo reading for the shared sample library.
 * No I/O, no project format change, no audio. Callers pass sample counts at the file's own sample rate.
 *
 * Rules:
 *  - Slice points are interior boundaries strictly inside (0, totalSamples); sorted, unique, capped at MAX_SLICES - 1.
 *  - Onset slicing uses only real analysis onsets (AnalysisData.onsets). No analysis => no onset slices (never invented).
 *  - Tempo is read only from a real analyser result (tempoBpm). Missing or out-of-range values are reported as null.
 *  - Malformed input never throws: it is dropped. Loop detection is not here (needs real analysis; later checkpoint).
 */
import type { AnalysisData } from './analysis'

export const MAX_SLICES = 64
export const MIN_BPM = 20
export const MAX_BPM = 400

export interface SliceRange {
  startSample: number
  endSample: number
}

export interface OneShotMeta extends SliceRange {
  /** A one-shot plays once from its start to its end and never loops. */
  playMode: 'oneShot'
  loop: false
}

const isUsableTotal = (n: number): boolean => Number.isFinite(n) && n > 1

/** Equal slices: `count` slices need `count - 1` interior points. Returns [] when there is nothing to split. */
export function equalSlicePoints(totalSamples: number, count: number): number[] {
  const total = Math.floor(totalSamples)
  if (!isUsableTotal(total) || !Number.isFinite(count)) return []
  const n = Math.min(MAX_SLICES, Math.max(2, Math.round(count)))
  const points = new Set<number>()
  for (let i = 1; i < n; i++) {
    const p = Math.round((i * total) / n)
    if (p > 0 && p < total) points.add(p)
  }
  return [...points].sort((a, b) => a - b)
}

/** Onset slices: the real onsets of an analysis that fall strictly inside the file. [] when there is no analysis. */
export function onsetSlicePoints(data: AnalysisData | null | undefined, totalSamples: number): number[] {
  const total = Math.floor(totalSamples)
  if (!data || !Array.isArray(data.onsets) || !isUsableTotal(total)) return []
  return sanitizeSliceMarkers(data.onsets, total)
}

/** Keeps finite integers strictly inside (0, totalSamples), sorted and unique, at most MAX_SLICES - 1 of them. */
export function sanitizeSliceMarkers(raw: unknown, totalSamples: number): number[] {
  const total = Math.floor(totalSamples)
  if (!Array.isArray(raw) || !isUsableTotal(total)) return []
  const points = new Set<number>()
  for (const v of raw) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    const p = Math.round(v)
    if (p > 0 && p < total) points.add(p)
  }
  return [...points].sort((a, b) => a - b).slice(0, MAX_SLICES - 1)
}

/** Turns interior points into contiguous ranges covering the whole file. Zero-length ranges are dropped. */
export function sliceRanges(points: readonly number[], totalSamples: number): SliceRange[] {
  const total = Math.floor(totalSamples)
  if (!isUsableTotal(total)) return []
  const bounds = [0, ...sanitizeSliceMarkers(points, total), total]
  const out: SliceRange[] = []
  for (let i = 0; i + 1 < bounds.length; i++) {
    if (bounds[i + 1] > bounds[i]) out.push({ startSample: bounds[i], endSample: bounds[i + 1] })
  }
  return out
}

/** A slice as a one-shot: plays once, never loops. */
export function sliceAsOneShot(range: SliceRange): OneShotMeta {
  return { startSample: range.startSample, endSample: range.endSample, playMode: 'oneShot', loop: false }
}

/** Tempo in bpm from a real analyser result, or null when none was made or the value is out of range. */
export function tempoFromAnalysis(data: AnalysisData | null | undefined): number | null {
  const bpm = data?.tempoBpm
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return null
  return bpm >= MIN_BPM && bpm <= MAX_BPM ? bpm : null
}
