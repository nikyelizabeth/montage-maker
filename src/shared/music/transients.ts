/**
 * Transient (onset) detection and shared analysis cache for arrangement snap-to-transients.
 * Pure TypeScript: no I/O, no audio thread. Prefer AnalysisData.onsets when present; otherwise
 * detect from waveform peak blocks (int16 Lmin/Lmax/Rmin/Rmax per blockFrames).
 *
 * The active timeline list is what snapSample('transients') reads; callers refresh it when the
 * selection or peaks change. Protected media peaks stay encrypted in main — this module only
 * sees already-decoded peak arrays in memory.
 */
import type { AnalysisData } from './analysis'

/** Labs id (1.6.13 work-ahead; default off). */
export const SNAP_TO_TRANSIENTS_LABS_ID = 'labs.snapToTransients'

/** Cap so a corrupt peak buffer cannot allocate without bound. */
export const MAX_TRANSIENTS = 100_000

/** Default minimum gap between detected peaks (~50 ms at 48 kHz). */
export const DEFAULT_MIN_GAP_SAMPLES = 2400

/** Shared cache: media/analysis key → source-rate sample positions (sorted, unique). */
const sourceCache = new Map<string, number[]>()

/** Active timeline sample positions used by snapSample when grid is 'transients'. */
let activeTimeline: readonly number[] = []

export function transientCacheKey(mediaKey: string, blockFrames: number): string {
  return `${mediaKey}|bf${Math.max(0, Math.floor(blockFrames))}`
}

export function clearTransientCache(): void {
  sourceCache.clear()
  activeTimeline = []
}

export function storeSourceTransients(key: string, samples: readonly number[]): void {
  sourceCache.set(key, sanitizeSamples(samples))
}

export function getSourceTransients(key: string): readonly number[] | undefined {
  return sourceCache.get(key)
}

/** Timeline positions Arrangement snap reads (project sample rate). */
export function getActiveSnapTransients(): readonly number[] {
  return activeTimeline
}

export function setActiveSnapTransients(samples: readonly number[]): void {
  activeTimeline = sanitizeSamples(samples)
}

/** Prefer real analysis onsets; never invent when the analysis has none. */
export function detectTransientsFromAnalysis(data: Pick<AnalysisData, 'onsets'> | null | undefined): number[] {
  if (!data || !Array.isArray(data.onsets)) return []
  return sanitizeSamples(data.onsets)
}

/**
 * Peak-flux onset pick from arrangement waveform peaks (int16 ×4 per block).
 * Deterministic: same peaks → same sample list. Empty / short input → [].
 */
export function detectTransientsFromPeaks(
  peaks: Int16Array | ArrayLike<number>,
  blockFrames: number,
  opts?: { minGapSamples?: number; sensitivity?: number }
): number[] {
  const bf = Math.floor(blockFrames)
  if (!(bf > 0) || peaks.length < 8) return []
  const blocks = Math.floor(peaks.length / 4)
  if (blocks < 2) return []

  const mag = new Float64Array(blocks)
  for (let b = 0; b < blocks; b++) {
    const i = b * 4
    const a = Math.abs(peaks[i]!)
    const b1 = Math.abs(peaks[i + 1]!)
    const c = Math.abs(peaks[i + 2]!)
    const d = Math.abs(peaks[i + 3]!)
    mag[b] = Math.max(a, b1, c, d) / 32767
  }

  const flux = new Float64Array(blocks)
  let sum = 0
  let sumSq = 0
  for (let b = 1; b < blocks; b++) {
    const f = Math.max(0, mag[b]! - mag[b - 1]!)
    flux[b] = f
    sum += f
    sumSq += f * f
  }
  const n = blocks - 1
  const mean = sum / n
  const variance = Math.max(0, sumSq / n - mean * mean)
  const std = Math.sqrt(variance)
  const sens = opts?.sensitivity ?? 1.5
  const threshold = mean + sens * std
  const minGap = Math.max(1, Math.floor(opts?.minGapSamples ?? DEFAULT_MIN_GAP_SAMPLES))
  const minGapBlocks = Math.max(1, Math.ceil(minGap / bf))

  const out: number[] = []
  let lastBlock = -minGapBlocks
  for (let b = 1; b < blocks - 1; b++) {
    const f = flux[b]!
    if (f < threshold) continue
    if (f < flux[b - 1]! || f < flux[b + 1]!) continue
    if (b - lastBlock < minGapBlocks) continue
    out.push(b * bf)
    lastBlock = b
    if (out.length >= MAX_TRANSIENTS) break
  }
  return out
}

/**
 * Map source-rate transient samples into project timeline positions for one clip.
 * Only markers that fall inside the clip's source window are kept.
 */
export function clipTransientTimelineSamples(
  clip: { start: number; sourceStart: number; length: number },
  sourceTransients: readonly number[]
): number[] {
  const start = Math.max(0, Math.round(clip.start))
  const src0 = Math.max(0, Math.round(clip.sourceStart))
  const len = Math.max(0, Math.round(clip.length))
  const src1 = src0 + len
  const out: number[] = []
  for (const s of sourceTransients) {
    if (!Number.isFinite(s)) continue
    const p = Math.round(s)
    if (p < src0 || p >= src1) continue
    out.push(start + (p - src0))
  }
  return sanitizeSamples(out)
}

/** Nearest transient sample; null when the list is empty. */
export function nearestTransient(sample: number, transients: readonly number[]): number | null {
  if (!transients.length) return null
  const s = Math.max(0, Math.round(sample))
  let best = transients[0]!
  let dist = Math.abs(best - s)
  for (let i = 1; i < transients.length; i++) {
    const t = transients[i]!
    const d = Math.abs(t - s)
    if (d < dist) {
      best = t
      dist = d
    }
  }
  return best
}

function sanitizeSamples(raw: readonly number[]): number[] {
  const set = new Set<number>()
  for (const v of raw) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    const p = Math.round(v)
    if (p < 0) continue
    set.add(p)
    if (set.size >= MAX_TRANSIENTS) break
  }
  return [...set].sort((a, b) => a - b)
}
