/**
 * DAW-D13 checkpoint 1: pure sample slicing, one-shot metadata and tempo reading for the shared sample library.
 * No I/O, no project format change, no audio. Callers pass sample counts at the file's own sample rate.
 *
 * Rules:
 *  - Slice points are interior boundaries strictly inside (0, totalSamples); sorted, unique, capped at MAX_SLICES - 1.
 *  - Onset slicing uses only real analysis onsets (AnalysisData.onsets). No analysis => no onset slices (never invented).
 *  - Tempo is read only from a real analyser result (tempoBpm). Missing or out-of-range values are reported as null.
 *  - Malformed input never throws: it is dropped.
 *  - Loop detection (DAW-D13c cp2) is `findLoop`: a pure, deterministic finder over a mono signal. It is an analyser of its own
 *    (`LOOP_ANALYSER`). `analyseAndStoreLoop` stores a found loop under `loop` v1 (private location for protected media);
 *    `storedLoop` reads it back. No cache I/O is wired to the renderer yet, so the UI shows no loop control.
 */
import { analysisCacheKey, analysisStorage, validateAnalysisData, type AnalysisData, type AnalysisRef } from './analysis'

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

/** DAW-D13b3: a slice range as seconds in the file (audition seeks to `startSec`, stops at `endSec`). Null for an unusable range or rate. */
export function sliceAuditionWindow(range: SliceRange, fileRate: number): { startSec: number; endSec: number } | null {
  if (!Number.isFinite(fileRate) || fileRate <= 0) return null
  if (!Number.isFinite(range.startSample) || !Number.isFinite(range.endSample) || range.startSample < 0 || range.endSample <= range.startSample) return null
  return { startSec: range.startSample / fileRate, endSec: range.endSample / fileRate }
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

/** Shown in place of a key until a key analyser exists (DAW-D13c: keys are not computed yet, so none is ever guessed). */
export const KEY_NOT_ANALYSED = 'Key: not analysed'

/** The BPM label: only from a value `tempoFromAnalysis` returned. Anything else reads "BPM: not analysed". */
export function bpmLabel(bpm: number | null): string {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm < MIN_BPM || bpm > MAX_BPM) return 'BPM: not analysed'
  return `${Math.round(bpm * 10) / 10} BPM`
}

/** The loop analyser: its own id and version, so its results never mix with other analysers' in the cache. */
export const LOOP_ANALYSER = { id: 'loop', version: 1 } as const
/** A loop shorter than this is not reported (a click or a flutter is not a loop). */
export const LOOP_MIN_SECONDS = 0.05
/** Similarity needed (1 = identical). Below this there is no loop. */
export const LOOP_MIN_SCORE = 0.98
const LOOP_WINDOW = 4096
const LOOP_MAX_CROSSINGS = 512

export interface LoopRegion {
  startSample: number
  endSample: number
  /** 1 minus the normalised squared error between the two ends (1 = identical). */
  score: number
}

/**
 * Finds a stretch of a mono signal that repeats itself: the loop starts at an upward zero crossing and ends at a later upward
 * crossing whose following samples match the start. Silence, noise and short stretches give null. Deterministic: the same
 * samples always give the same result. Non-finite samples count as silence.
 */
export function findLoop(x: ArrayLike<number>, sampleRate: number): LoopRegion | null {
  const len = x.length
  if (!(Number.isFinite(sampleRate) && sampleRate > 0) || !(len >= 2)) return null
  const at = (i: number): number => {
    const v = x[i]
    return typeof v === 'number' && Number.isFinite(v) ? v : 0
  }
  let peak = 0
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(at(i)))
  if (peak < 1e-4) return null
  const crossings: number[] = []
  for (let i = 1; i < len && crossings.length <= LOOP_MAX_CROSSINGS; i++) {
    if (at(i - 1) < 0 && at(i) >= 0) crossings.push(i)
  }
  if (crossings.length < 2) return null
  const s0 = crossings[0]!
  const minLen = Math.max(1, Math.round(LOOP_MIN_SECONDS * sampleRate))
  let best: LoopRegion | null = null
  for (let k = 1; k < crossings.length; k++) {
    const s1 = crossings[k]!
    const span = s1 - s0
    if (span < minLen) continue
    const w = Math.min(span, LOOP_WINDOW)
    if (s1 + w > len) break
    let err = 0
    let energy = 0
    for (let i = 0; i < w; i++) {
      const a = at(s0 + i)
      const b = at(s1 + i)
      err += (a - b) * (a - b)
      energy += a * a + b * b
    }
    if (!(energy > 0)) continue
    const score = 1 - err / energy
    if (score < LOOP_MIN_SCORE) continue
    const longer = best !== null && Math.abs(score - best.score) <= 1e-9 && span > best.endSample - best.startSample
    if (best === null || score > best.score + 1e-9 || longer) best = { startSample: s0, endSample: s1, score }
  }
  return best
}

/**
 * Loop points are analysed at the engine rate but a zone keeps them at the file's own rate: scale, keep start < end, null when
 * the result would be empty or a rate is invalid.
 */
export function loopAtFileRate(loop: Pick<LoopRegion, 'startSample' | 'endSample'>, analysedRate: number, fileRate: number): { loopStartSample: number; loopEndSample: number } | null {
  if (!(analysedRate > 0 && fileRate > 0 && Number.isFinite(analysedRate) && Number.isFinite(fileRate))) return null
  const loopStartSample = Math.round((loop.startSample * fileRate) / analysedRate)
  const loopEndSample = Math.round((loop.endSample * fileRate) / analysedRate)
  return loopStartSample >= 0 && loopEndSample > loopStartSample ? { loopStartSample, loopEndSample } : null
}

/** Where analyses live (see `analysisStorage`): protected media only in `private`, never in the shared cache. */
export interface AnalysisCaches {
  shared: Map<string, AnalysisData>
  private: Map<string, AnalysisData>
}
export type LoopKeyRef = Pick<AnalysisRef, 'contentHash' | 'protected' | 'sampleRate'>
/** Always the current loop analyser: an entry written by another analyser version has another key and is never read. */
const loopKey = (r: LoopKeyRef): string => analysisCacheKey({ contentHash: r.contentHash, analyser: LOOP_ANALYSER, hopSize: 1 })

/**
 * Runs `findLoop` and stores the result under `loop` v1 (key from `analysisCacheKey`, location from `analysisStorage`).
 * A silent or loop-free file stores nothing. Returns the stored region or null.
 */
export function analyseAndStoreLoop(caches: AnalysisCaches, ref: LoopKeyRef, samples: ArrayLike<number>): LoopRegion | null {
  const found = findLoop(samples, ref.sampleRate)
  if (!found) return null
  const data: AnalysisData = { sampleRate: ref.sampleRate, hopSize: 1, loop: { startSample: found.startSample, endSample: found.endSample, score: found.score } }
  validateAnalysisData(data)
  caches[analysisStorage(ref)].set(loopKey(ref), data)
  return found
}

/** The stored loop for this content, or null: nothing stored, an entry from another analyser version, or invalid data. The UI shows a loop control only for a non-null result. */
export function storedLoop(caches: AnalysisCaches, ref: LoopKeyRef): LoopRegion | null {
  const raw = caches[analysisStorage(ref)].get(loopKey(ref))
  if (!raw) return null
  try {
    const d = validateAnalysisData(raw)
    return d.loop ? { ...d.loop } : null
  } catch {
    return null
  }
}
