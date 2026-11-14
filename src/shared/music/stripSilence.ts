/**
 * Strip / detect silence (Labs, 1.6.13 work-ahead): split audio clips at silent
 * regions using already-decoded waveform peaks (and optional analysis RMS).
 *
 * Control plane only — pure TypeScript, no I/O, never on the audio thread.
 * Non-destructive: plans remove + addClip commands as one undo batch; source
 * media is unchanged. Protected peaks stay encrypted in main — this module only
 * sees in-memory peak arrays / analysis values.
 *
 * Labs flag registration (`LABS_FLAGS`) and arrangement mount are a later wire task.
 */
import type { AnalysisData } from './analysis'
import type { MusicClip, MusicCommand, MusicSection, NewClip } from './model'

/** Labs gate id (must match a future LABS_FLAGS row; default off). */
export const STRIP_SILENCE_LABS_ID = 'labs.stripSilence' as const

/** Cap so a corrupt peak buffer cannot allocate without bound. */
export const MAX_STRIP_REGIONS = 10_000

/** Default threshold (−40 dBFS) as linear peak magnitude 0..1. */
export const DEFAULT_THRESHOLD_DB = -40

/** Default minimum silent run (~100 ms at 48 kHz). */
export const DEFAULT_MIN_SILENCE_SAMPLES = 4800

/** Default pad kept around each sounding region (~10 ms at 48 kHz). */
export const DEFAULT_PAD_SAMPLES = 480

/** Default edge fade on each kept segment (~5 ms at 48 kHz). */
export const DEFAULT_FADE_SAMPLES = 240

export interface StripSilenceSettings {
  /** Blocks quieter than this (dBFS) count as silent. */
  thresholdDb: number
  /** Silent run must be at least this long (samples) to split/remove. */
  minSilenceSamples: number
  /** Keep this many samples before each sounding region. */
  prePadSamples: number
  /** Keep this many samples after each sounding region. */
  postPadSamples: number
  /** Fade in/out on each kept segment (samples; clamped to half length). */
  fadeSamples: number
}

export const DEFAULT_STRIP_SETTINGS: StripSilenceSettings = {
  thresholdDb: DEFAULT_THRESHOLD_DB,
  minSilenceSamples: DEFAULT_MIN_SILENCE_SAMPLES,
  prePadSamples: DEFAULT_PAD_SAMPLES,
  postPadSamples: DEFAULT_PAD_SAMPLES,
  fadeSamples: DEFAULT_FADE_SAMPLES
}

/** One kept sounding segment in clip-local samples [0, clip.length). */
export interface SoundingRegion {
  /** Offset into the clip (timeline-relative to clip.start). */
  offset: number
  length: number
  fadeIn: number
  fadeOut: number
}

export interface StripSilencePlanOk {
  ok: true
  /** Kept regions after pad + fade. Empty only when the whole clip is silent. */
  regions: SoundingRegion[]
  /** Samples that would be removed (clip.length − sum of region lengths). */
  removedSamples: number
}

export interface StripSilencePlanErr {
  ok: false
  reason: string
}

export type StripSilencePlan = StripSilencePlanOk | StripSilencePlanErr

export interface ClipPeaksInput {
  clip: Pick<MusicClip, 'id' | 'media' | 'sourceStart' | 'length' | 'start' | 'anchor' | 'gainDb' | 'fadeIn' | 'fadeOut'>
  trackId: string
  /** int16 Lmin/Lmax/Rmin/Rmax per blockFrames (project or source rate — same as ClipWave). */
  peaks: Int16Array | ArrayLike<number>
  blockFrames: number
  /** Optional hop RMS (dBFS) from AnalysisData; used when peaks are empty. */
  analysis?: Pick<AnalysisData, 'rms' | 'hopSize' | 'sampleRate'> | null
}

function isInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n)
}

function clampInt(n: number, lo: number, hi: number): number {
  if (n < lo) return lo
  if (n > hi) return hi
  return n
}

/** Linear magnitude 0..1 for a dBFS threshold. */
export function thresholdDbToLinear(db: number): number {
  if (!(typeof db === 'number') || !Number.isFinite(db)) return 0
  return Math.pow(10, db / 20)
}

export function sanitizeStripSettings(raw: Partial<StripSilenceSettings> | null | undefined): StripSilenceSettings {
  const d = DEFAULT_STRIP_SETTINGS
  const thresholdDb =
    typeof raw?.thresholdDb === 'number' && Number.isFinite(raw.thresholdDb)
      ? clampInt(Math.round(raw.thresholdDb), -96, 0)
      : d.thresholdDb
  const minSilenceSamples =
    isInt(raw?.minSilenceSamples) && raw!.minSilenceSamples! >= 1
      ? Math.min(raw!.minSilenceSamples!, 48_000_000)
      : d.minSilenceSamples
  const prePadSamples =
    isInt(raw?.prePadSamples) && raw!.prePadSamples! >= 0
      ? Math.min(raw!.prePadSamples!, 48_000_000)
      : d.prePadSamples
  const postPadSamples =
    isInt(raw?.postPadSamples) && raw!.postPadSamples! >= 0
      ? Math.min(raw!.postPadSamples!, 48_000_000)
      : d.postPadSamples
  const fadeSamples =
    isInt(raw?.fadeSamples) && raw!.fadeSamples! >= 0
      ? Math.min(raw!.fadeSamples!, 48_000_000)
      : d.fadeSamples
  return { thresholdDb, minSilenceSamples, prePadSamples, postPadSamples, fadeSamples }
}

/**
 * Per-block peak magnitude 0..1 from arrangement waveform peaks (int16 ×4).
 * Deterministic: same peaks → same magnitudes.
 */
export function peakMagnitudes(peaks: Int16Array | ArrayLike<number>, blockFrames: number): Float64Array {
  const bf = Math.floor(blockFrames)
  if (!(bf > 0) || peaks.length < 4) return new Float64Array(0)
  const blocks = Math.floor(peaks.length / 4)
  const mag = new Float64Array(blocks)
  for (let b = 0; b < blocks; b++) {
    const i = b * 4
    const a = Math.abs(peaks[i]!)
    const b1 = Math.abs(peaks[i + 1]!)
    const c = Math.abs(peaks[i + 2]!)
    const d = Math.abs(peaks[i + 3]!)
    mag[b] = Math.max(a, b1, c, d) / 32767
  }
  return mag
}

/**
 * Optional fallback: analysis RMS (dBFS) → linear magnitude per hop, mapped as
 * hopSize-sample "blocks". Empty / invalid → [].
 */
export function rmsMagnitudes(analysis: Pick<AnalysisData, 'rms' | 'hopSize'> | null | undefined): {
  mag: Float64Array
  blockFrames: number
} {
  if (!analysis || !Array.isArray(analysis.rms) || analysis.rms.length < 1) {
    return { mag: new Float64Array(0), blockFrames: 0 }
  }
  const hop = Math.floor(analysis.hopSize)
  if (!(hop > 0)) return { mag: new Float64Array(0), blockFrames: 0 }
  const n = Math.min(analysis.rms.length, MAX_STRIP_REGIONS * 4)
  const mag = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const db = analysis.rms[i]!
    mag[i] = typeof db === 'number' && Number.isFinite(db) ? thresholdDbToLinear(db) : 0
  }
  return { mag, blockFrames: hop }
}

interface SampleRange {
  start: number
  end: number
}

/**
 * Find silent sample ranges inside [0, length) from block magnitudes.
 * Only runs at least minSilenceSamples long are returned.
 */
export function detectSilentRanges(
  mag: ArrayLike<number>,
  blockFrames: number,
  lengthSamples: number,
  thresholdLinear: number,
  minSilenceSamples: number
): SampleRange[] {
  const bf = Math.floor(blockFrames)
  const len = Math.floor(lengthSamples)
  if (!(bf > 0) || !(len > 0) || mag.length < 1) return []
  const thr = Math.max(0, thresholdLinear)
  const minSil = Math.max(1, Math.floor(minSilenceSamples))
  const out: SampleRange[] = []
  let runStart = -1
  const blocks = mag.length
  for (let b = 0; b <= blocks; b++) {
    const silent = b < blocks && mag[b]! < thr
    if (silent && runStart < 0) runStart = b
    if ((!silent || b === blocks) && runStart >= 0) {
      const start = runStart * bf
      const end = Math.min(len, b * bf)
      if (end - start >= minSil) out.push({ start, end })
      runStart = -1
      if (out.length >= MAX_STRIP_REGIONS) break
    }
  }
  return out
}

/** Invert silent ranges inside [0, length) into sounding ranges. */
export function soundingRangesFromSilence(silent: readonly SampleRange[], lengthSamples: number): SampleRange[] {
  const len = Math.floor(lengthSamples)
  if (!(len > 0)) return []
  const sorted = [...silent].sort((a, b) => a.start - b.start)
  const out: SampleRange[] = []
  let cursor = 0
  for (const s of sorted) {
    const a = Math.max(0, Math.min(len, s.start))
    const b = Math.max(a, Math.min(len, s.end))
    if (a > cursor) out.push({ start: cursor, end: a })
    cursor = Math.max(cursor, b)
    if (out.length >= MAX_STRIP_REGIONS) return out
  }
  if (cursor < len && out.length < MAX_STRIP_REGIONS) out.push({ start: cursor, end: len })
  return out
}

/** Expand sounding ranges by pad, clamp to [0, length), merge overlaps. */
export function applyPadAndMerge(
  ranges: readonly SampleRange[],
  lengthSamples: number,
  prePad: number,
  postPad: number
): SampleRange[] {
  const len = Math.floor(lengthSamples)
  if (!(len > 0) || ranges.length === 0) return []
  const pre = Math.max(0, Math.floor(prePad))
  const post = Math.max(0, Math.floor(postPad))
  const expanded = ranges
    .map((r) => ({
      start: Math.max(0, r.start - pre),
      end: Math.min(len, r.end + post)
    }))
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start)
  if (!expanded.length) return []
  const merged: SampleRange[] = [{ ...expanded[0]! }]
  for (let i = 1; i < expanded.length; i++) {
    const cur = expanded[i]!
    const last = merged[merged.length - 1]!
    if (cur.start <= last.end) {
      last.end = Math.max(last.end, cur.end)
    } else {
      merged.push({ ...cur })
      if (merged.length >= MAX_STRIP_REGIONS) break
    }
  }
  return merged
}

function fadesForLength(length: number, fadeSamples: number): { fadeIn: number; fadeOut: number } {
  const fade = Math.max(0, Math.floor(fadeSamples))
  if (!(length > 0) || fade <= 0) return { fadeIn: 0, fadeOut: 0 }
  const half = Math.floor(length / 2)
  const f = Math.min(fade, half)
  return { fadeIn: f, fadeOut: f }
}

/**
 * Plan strip-silence for one clip from peaks (preferred) or analysis RMS.
 * Returns the original single region when nothing qualifies to remove.
 */
export function planStripSilenceForClip(
  clipLength: number,
  peaks: Int16Array | ArrayLike<number>,
  blockFrames: number,
  settingsIn: Partial<StripSilenceSettings> | null | undefined,
  analysis?: Pick<AnalysisData, 'rms' | 'hopSize'> | null
): StripSilencePlan {
  const length = Math.floor(clipLength)
  if (!(length > 0)) return { ok: false, reason: 'clip length is invalid' }
  const settings = sanitizeStripSettings(settingsIn)
  const thr = thresholdDbToLinear(settings.thresholdDb)

  let mag = peakMagnitudes(peaks, blockFrames)
  let bf = Math.floor(blockFrames)
  if (mag.length < 1 || !(bf > 0)) {
    const rms = rmsMagnitudes(analysis)
    mag = rms.mag
    bf = rms.blockFrames
  }
  if (mag.length < 1 || !(bf > 0)) {
    return { ok: false, reason: 'no peak or analysis data' }
  }

  // Magnitudes are indexed from source sample 0; callers pass peaks covering the
  // clip's source window starting at sourceStart — treat mag[0] as clip offset 0.
  const silent = detectSilentRanges(mag, bf, length, thr, settings.minSilenceSamples)
  const sounding = soundingRangesFromSilence(silent, length)
  if (sounding.length === 0) {
    return { ok: true, regions: [], removedSamples: length }
  }
  const padded = applyPadAndMerge(sounding, length, settings.prePadSamples, settings.postPadSamples)
  const regions: SoundingRegion[] = []
  let kept = 0
  for (const r of padded) {
    const len = r.end - r.start
    if (len < 1) continue
    const fades = fadesForLength(len, settings.fadeSamples)
    regions.push({ offset: r.start, length: len, fadeIn: fades.fadeIn, fadeOut: fades.fadeOut })
    kept += len
    if (regions.length >= MAX_STRIP_REGIONS) break
  }
  return { ok: true, regions, removedSamples: Math.max(0, length - kept) }
}

/**
 * True when the plan would change the clip (remove silence or replace with
 * multiple segments / different fades). Whole-clip keep with zero fades change → false.
 */
export function planChangesClip(
  plan: StripSilencePlanOk,
  clip: Pick<MusicClip, 'length' | 'fadeIn' | 'fadeOut'>
): boolean {
  if (plan.regions.length === 0) return plan.removedSamples > 0
  if (plan.regions.length > 1) return true
  if (plan.removedSamples > 0) return true
  const r = plan.regions[0]!
  if (r.offset !== 0 || r.length !== clip.length) return true
  return r.fadeIn !== clip.fadeIn || r.fadeOut !== clip.fadeOut
}

export interface StripPreviewRow {
  clipId: string
  trackId: string
  regionCount: number
  removedSamples: number
  reason?: string
}

/** Live preview rows for the dialog (no project mutation). */
export function previewStripSilence(inputs: readonly ClipPeaksInput[], settings: Partial<StripSilenceSettings>): StripPreviewRow[] {
  const out: StripPreviewRow[] = []
  for (const input of inputs) {
    const plan = planStripSilenceForClip(input.clip.length, input.peaks, input.blockFrames, settings, input.analysis)
    if (!plan.ok) {
      out.push({ clipId: input.clip.id, trackId: input.trackId, regionCount: 0, removedSamples: 0, reason: plan.reason })
      continue
    }
    out.push({
      clipId: input.clip.id,
      trackId: input.trackId,
      regionCount: plan.regions.length,
      removedSamples: plan.removedSamples
    })
  }
  return out
}

/**
 * Build one undo batch: for each clip that changes, remove the original and
 * add kept segments (same media, trimmed source window, new fades).
 * Clips with no usable data or no change are skipped. Entirely silent clips
 * are removed. Returns null when nothing would change.
 */
export function planStripSilenceCommand(
  inputs: readonly ClipPeaksInput[],
  settings: Partial<StripSilenceSettings>,
  newId: () => string
): MusicCommand | null {
  const commands: MusicCommand[] = []
  for (const input of inputs) {
    const plan = planStripSilenceForClip(input.clip.length, input.peaks, input.blockFrames, settings, input.analysis)
    if (!plan.ok) continue
    if (!planChangesClip(plan, input.clip)) continue
    commands.push({ op: 'removeClip', id: input.clip.id })
    for (const region of plan.regions) {
      const clip: NewClip = {
        id: newId(),
        media: { kind: input.clip.media.kind, id: input.clip.media.id },
        sourceStart: input.clip.sourceStart + region.offset,
        length: region.length,
        start: input.clip.start + region.offset,
        anchor: input.clip.anchor,
        gainDb: input.clip.gainDb,
        fadeIn: region.fadeIn,
        fadeOut: region.fadeOut
      }
      commands.push({ op: 'addClip', trackId: input.trackId, clip })
    }
  }
  if (commands.length === 0) return null
  if (commands.length === 1) return commands[0]!
  return { op: 'batch', label: 'Strip silence', commands }
}

/** Resolve selected clip ids to track + clip (audio only). */
export function resolveAudioClips(
  section: MusicSection,
  clipIds: readonly string[]
): Array<{ trackId: string; clip: MusicClip }> {
  const wanted = new Set(clipIds)
  const out: Array<{ trackId: string; clip: MusicClip }> = []
  for (const track of section.tracks) {
    if (track.type !== 'audio' || !track.clips) continue
    for (const clip of track.clips) {
      if (!wanted.has(clip.id)) continue
      out.push({ trackId: track.id, clip })
    }
  }
  return out
}
