/**
 * Clip ingest sync — pure logic (no fs, no electron, no network). Contract: planning/reports/IX-contract.md (IN-sync).
 * Aligns dual-system recorder audio to camera clips by source timecode, BWF/iXML metadata, or waveform correlation.
 * NOT the Music LTC/MTC machine link (`timecodeSync.*`). Ambiguity is reported, never resolved by picking the first.
 */
import { timecodeToFrames, type Fps } from '../music/timebase'

export interface SyncSource {
  id: string
  name: string
  reel?: string | null
  /** Start timecode label (HH:MM:SS:FF / ;FF) or null when the file has none. */
  startTc?: string | null
  dropFrame?: boolean
  fps?: Fps
  durationSec: number
  /** BWF bext time reference (samples since midnight) + rate, and iXML scene/take/tape when present. */
  bwf?: { timeReferenceSamples: number; sampleRate: number; scene?: string; take?: string; tape?: string } | null
}

export type SyncMethod = 'timecode' | 'bwf' | 'waveform'
export type SyncStatus = 'matched' | 'missing' | 'ambiguous' | 'mismatch'

export interface SyncResult {
  status: SyncStatus
  method: SyncMethod
  videoId: string
  audioId: string | null
  /** Seconds to ADD to the recorder audio's start so it lines up with the video (positive = audio starts later). */
  offsetSec: number | null
  /** 0..1 (waveform: peak sharpness; TC/BWF: 1 when exact). */
  confidence: number
  detail: string
  /** Competing candidates when ambiguous. */
  candidates?: string[]
}

const result = (r: Partial<SyncResult> & Pick<SyncResult, 'status' | 'method' | 'videoId' | 'detail'>): SyncResult => ({
  audioId: null, offsetSec: null, confidence: 0, ...r
})

function tcSeconds(s: SyncSource): number | null {
  if (!s.startTc || !s.fps) return null
  try {
    const frames = timecodeToFrames(s.startTc, s.fps, !!s.dropFrame)
    return (frames * s.fps.den) / s.fps.num
  } catch {
    return null
  }
}

function bwfSeconds(s: SyncSource): number | null {
  const b = s.bwf
  if (!b || !(b.sampleRate > 0) || !Number.isFinite(b.timeReferenceSamples) || b.timeReferenceSamples < 0) return null
  return b.timeReferenceSamples / b.sampleRate
}

const norm = (v?: string | null): string => (v ?? '').trim().toLowerCase()

/** Time (seconds since midnight) at which a source starts, per the method. */
function startOf(s: SyncSource, method: 'timecode' | 'bwf'): number | null {
  return method === 'timecode' ? tcSeconds(s) : bwfSeconds(s)
}

/**
 * Match one video clip to recorder files by absolute start time (source timecode or BWF time reference).
 * Candidates must overlap the video's time span. Zero -> missing; several (duplicate reels, same-name takes) -> ambiguous
 * unless iXML scene/take or reel narrows it to exactly one; never "first wins".
 */
export function matchByStartTime(video: SyncSource, recorders: SyncSource[], method: 'timecode' | 'bwf', toleranceSec = 0.5): SyncResult {
  const v = startOf(video, method)
  if (v === null) return result({ status: 'missing', method, videoId: video.id, detail: `The video clip has no ${method === 'bwf' ? 'BWF time reference' : 'start timecode'}.` })
  const overlapping = recorders.filter((r) => {
    const rs = startOf(r, method)
    if (rs === null) return false
    return rs < v + video.durationSec + toleranceSec && rs + r.durationSec > v - toleranceSec
  })
  if (!overlapping.length) {
    const any = recorders.some((r) => startOf(r, method) !== null)
    return result({
      status: any ? 'mismatch' : 'missing', method, videoId: video.id,
      detail: any ? 'No recorder file covers this clip\'s time span.' : `No recorder file carries ${method === 'bwf' ? 'a BWF time reference' : 'a start timecode'}.`
    })
  }
  let pool = overlapping
  if (pool.length > 1) {
    const reel = norm(video.reel)
    const byReel = reel ? pool.filter((r) => norm(r.reel) === reel || norm(r.bwf?.tape) === reel) : []
    if (byReel.length === 1) pool = byReel
    else if (video.bwf?.scene || video.bwf?.take) {
      const sc = norm(video.bwf.scene), tk = norm(video.bwf.take)
      const byTake = pool.filter((r) => norm(r.bwf?.scene) === sc && norm(r.bwf?.take) === tk)
      if (byTake.length === 1) pool = byTake
    }
  }
  if (pool.length > 1) {
    return result({
      status: 'ambiguous', method, videoId: video.id, candidates: pool.map((r) => r.id),
      detail: `${pool.length} recorder files overlap this clip (${pool.map((r) => r.name).join(', ')}); refusing to pick one.`
    })
  }
  const r = pool[0]!
  // BWF scene/take present on both sides and different = a different take that merely overlaps in time.
  if (method === 'bwf' && video.bwf?.take && r.bwf?.take && norm(video.bwf.take) !== norm(r.bwf.take)) {
    return result({ status: 'mismatch', method, videoId: video.id, audioId: r.id, detail: `Take differs (video ${video.bwf.take}, recorder ${r.bwf.take}).` })
  }
  const rs = startOf(r, method)!
  return result({
    status: 'matched', method, videoId: video.id, audioId: r.id, offsetSec: rs - v, confidence: 1,
    detail: `Aligned by ${method === 'bwf' ? 'BWF time reference' : 'source timecode'}.`
  })
}

export interface CorrelationResult { lagSamples: number; peak: number; secondPeak: number; ratio: number }

/** Mean-removed, unit-energy copy decimated by `step` (box average); keeps correlation cost bounded. */
function prepare(x: ArrayLike<number>, step: number): Float64Array {
  const n = Math.floor(x.length / step)
  const o = new Float64Array(n)
  let mean = 0
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let k = 0; k < step; k++) s += Math.abs(x[i * step + k] ?? 0)
    o[i] = s / step
    mean += o[i]!
  }
  mean /= n || 1
  let e = 0
  for (let i = 0; i < n; i++) { o[i] = o[i]! - mean; e += o[i]! * o[i]! }
  const norm = Math.sqrt(e) || 1
  for (let i = 0; i < n; i++) o[i] = o[i]! / norm
  return o
}

/**
 * Normalised cross-correlation of two mono signals (envelope, decimated). Positive lag = `b` is a delayed copy of `a`
 * (b's content appears `lag` samples later than in a). Searches |lag| <= maxLagSec.
 */
export function correlateWaveforms(a: ArrayLike<number>, b: ArrayLike<number>, sampleRate: number, maxLagSec: number, step = 32): CorrelationResult | null {
  const A = prepare(a, step), B = prepare(b, step)
  if (A.length < 8 || B.length < 8) return null
  const maxLag = Math.min(Math.ceil((maxLagSec * sampleRate) / step), Math.max(A.length, B.length) - 1)
  const scores = new Float64Array(2 * maxLag + 1)
  let bestI = 0
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let s = 0
    // b[i] aligns with a[i - lag]
    const lo = Math.max(0, lag), hi = Math.min(B.length, A.length + lag)
    for (let i = lo; i < hi; i++) s += B[i]! * A[i - lag]!
    scores[lag + maxLag] = s
    if (s > scores[bestI]!) bestI = lag + maxLag
  }
  const peak = scores[bestI]!
  // Main lobe = walk down from the peak to the first local minimum each side; the rival is the best score beyond it.
  let lo = bestI, hi = bestI
  while (lo > 0 && scores[lo - 1]! <= scores[lo]!) lo--
  while (hi < scores.length - 1 && scores[hi + 1]! <= scores[hi]!) hi++
  let second = -Infinity
  for (let i = 0; i < scores.length; i++) if ((i < lo || i > hi) && scores[i]! > second) second = scores[i]!
  if (!Number.isFinite(second)) second = 0
  return { lagSamples: (bestI - maxLag) * step, peak, secondPeak: second, ratio: peak > 0 ? second / peak : 1 }
}

export const WAVEFORM_MIN_PEAK = 0.3
export const WAVEFORM_MAX_RIVAL_RATIO = 0.8

/** Turn a correlation into a result, refusing weak or ambiguous peaks. */
export function judgeWaveform(video: SyncSource, audio: SyncSource, c: CorrelationResult | null, sampleRate: number): SyncResult {
  const base = { method: 'waveform' as const, videoId: video.id, audioId: audio.id }
  if (!c) return result({ ...base, status: 'missing', detail: 'Not enough audio to compare.' })
  if (c.peak < WAVEFORM_MIN_PEAK) return result({ ...base, status: 'mismatch', confidence: Math.max(0, c.peak), detail: 'The recorder audio does not resemble the camera audio.' })
  if (c.ratio > WAVEFORM_MAX_RIVAL_RATIO) {
    return result({ ...base, status: 'ambiguous', confidence: Math.max(0, 1 - c.ratio), detail: 'Several alignments score almost equally (repetitive sound); refusing to guess.' })
  }
  return result({ ...base, status: 'matched', offsetSec: c.lagSamples / sampleRate, confidence: Math.min(1, Math.max(0, 1 - c.ratio)), detail: 'Aligned by waveform correlation.' })
}

export function summariseSync(results: SyncResult[]): string {
  const lines = ['Clip sync report']
  for (const r of results) {
    const off = r.offsetSec === null ? '' : ` offset ${r.offsetSec.toFixed(4)} s`
    lines.push(`${r.videoId} -> ${r.audioId ?? '(none)'}: ${r.status} via ${r.method}${off} — ${r.detail}`)
  }
  return lines.join('\n') + '\n'
}
