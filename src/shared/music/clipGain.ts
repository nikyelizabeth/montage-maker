/**
 * Clip gain + pre-insert envelope (1.6.13 Clip Gain Lane work-ahead).
 *
 * Control plane only — pure TypeScript, no I/O, never on the audio thread.
 * Playing / offline level before inserts is:
 *   scalar(gainDb) * envelope(k) * fade(k)
 * matching native `RtEngine.h` (`clipGain * envelopeGain * fadeGain`). Envelope
 * points live on the clip (`gainEnv`); they are clip-relative so they move with
 * the clip on the timeline; trim/split re-base via `sliceEnvelope`.
 *
 * Curve between envelope points is linear in *linear* gain (MX-3 / native). No
 * other segment shapes until a native hook lands — report that for lane A.
 *
 * Labs `labs.clipGainLane` gates the dedicated Clip Gain Lane UI. The existing
 * waveform overlay editor (MX-3b) stays always-on. LABS_FLAGS registration and
 * Arrangement mount are a later wire task.
 */
import {
  ENV_MAX_DB,
  MAX_ENV_POINTS,
  checkEnvelope,
  envelopeGainAt,
  envelopeToGraph,
  readEnvelope,
  sliceEnvelope,
  type EnvPoint
} from './clipEnvelope'
import type { MusicClip, MusicCommand } from './model'

/** Labs gate id (must match a future LABS_FLAGS row; default off). */
export const CLIP_GAIN_LANE_LABS_ID = 'labs.clipGainLane' as const

/** Envelope segment shape that matches the native mixer today. */
export const CLIP_GAIN_CURVES = ['linear'] as const
export type ClipGainCurve = (typeof CLIP_GAIN_CURVES)[number]

/** Same floor as model MIN_GAIN_DB (kept local to avoid import cycles). */
export const CLIP_GAIN_MIN_DB = -96
/** Scalar clip gain ceiling in the music model (+24 dB). */
export const CLIP_GAIN_MAX_DB = 24
/** Envelope point ceiling (+12 dB / linear 4), same as ENV_MAX_DB. */
export const CLIP_GAIN_ENV_MAX_DB = ENV_MAX_DB

export { MAX_ENV_POINTS, checkEnvelope, envelopeGainAt, envelopeToGraph, readEnvelope, sliceEnvelope }
export type { EnvPoint }

/** Undo label for one envelope gesture (matches music model). */
export const EDIT_CLIP_GAIN_ENVELOPE_LABEL = 'Edit clip gain envelope'
/** Undo label for scalar clip gain. */
export const CHANGE_CLIP_GAIN_LABEL = 'Change clip gain'

export type FadeShape = 'linear' | 'equalPower'

export interface ClipGainFields {
  length: number
  gainDb: number
  fadeIn: number
  fadeOut: number
  fadeInShape?: FadeShape
  fadeOutShape?: FadeShape
  gainEnv?: readonly EnvPoint[] | unknown
}

const HALF_PI = Math.PI / 2

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20)
}

export function linearToDb(g: number): number {
  if (g <= 0) return CLIP_GAIN_MIN_DB
  return Math.min(CLIP_GAIN_ENV_MAX_DB, Math.max(CLIP_GAIN_MIN_DB, 20 * Math.log10(g)))
}

export function isClipGainCurve(v: unknown): v is ClipGainCurve {
  return v === 'linear'
}

/** Effective fade shape; absent / unknown → linear (engine default). */
export function effectiveFadeShape(v: unknown): FadeShape {
  return v === 'equalPower' ? 'equalPower' : 'linear'
}

/**
 * Fade multiplier at clip-local sample `k` (0 = first). Matches `fadeGain` in
 * RtEngine.h: linear or sin(w·π/2) equal-power; first fade-in / last fade-out frame is 0.
 */
export function fadeGainAt(
  k: number,
  length: number,
  fadeIn: number,
  fadeOut: number,
  fadeInShape: FadeShape = 'linear',
  fadeOutShape: FadeShape = 'linear'
): number {
  if (!Number.isFinite(k) || !Number.isFinite(length) || length <= 0) return 1
  let g = 1
  if (fadeIn > 0 && k < fadeIn) {
    const w = k / fadeIn
    g *= fadeInShape === 'equalPower' ? Math.sin(w * HALF_PI) : w
  }
  const j = length - 1 - k
  if (fadeOut > 0 && j < fadeOut) {
    const w = j / fadeOut
    g *= fadeOutShape === 'equalPower' ? Math.sin(w * HALF_PI) : w
  }
  return g
}

/**
 * Pre-insert linear gain at clip-local sample `k` (scalar × envelope × fades).
 * Units: linear amplitude 0..∞ (engine clamps per-clip env to 0..4).
 */
export function clipPreInsertGainAt(clip: ClipGainFields, k: number): number {
  const scalar = dbToLinear(clip.gainDb)
  const env = readEnvelope(clip.gainEnv, clip.length)
  const envG = env ? envelopeGainAt(env, k) : 1
  const fadeG = fadeGainAt(
    k,
    clip.length,
    clip.fadeIn,
    clip.fadeOut,
    effectiveFadeShape(clip.fadeInShape),
    effectiveFadeShape(clip.fadeOutShape)
  )
  return scalar * envG * fadeG
}

/**
 * Offline parity bake: multiply mono (or interleaved) samples by the same
 * pre-insert gain the engine applies. Does not touch disk; caller supplies PCM.
 * Returns a new Float32Array (never mutates `samples`).
 */
export function bakeClipGainSamples(
  samples: ArrayLike<number>,
  clip: ClipGainFields,
  channels = 1
): Float32Array {
  const ch = Math.max(1, Math.floor(channels))
  const frames = Math.floor(samples.length / ch)
  const out = new Float32Array(frames * ch)
  const len = clip.length
  for (let f = 0; f < frames; f++) {
    const k = len > 1 ? Math.min(len - 1, f) : 0
    const g = clipPreInsertGainAt(clip, k)
    const base = f * ch
    for (let c = 0; c < ch; c++) out[base + c] = (samples[base + c] ?? 0) * g
  }
  return out
}

/** Envelope after trim/split of [from, to) — clip-relative so it stays with the kept audio. */
export function envelopeForMovedRange(
  points: readonly EnvPoint[] | undefined,
  from: number,
  to: number
): EnvPoint[] | undefined {
  return sliceEnvelope(points, from, to)
}

/** One undo: set or clear the clip gain envelope. */
export function planSetClipEnvelope(clipId: string, points: EnvPoint[] | null): MusicCommand {
  return { op: 'setClipEnvelope', id: clipId, points }
}

/** One undo: set scalar clip gain (dB). */
export function planSetClipGain(clipId: string, gainDb: number): MusicCommand {
  return { op: 'setClipGain', id: clipId, gainDb }
}

/** True when `clip` can host an editable envelope (audio clip with positive length). */
export function clipSupportsGainEnvelope(clip: Pick<MusicClip, 'length'> | null | undefined): boolean {
  return !!clip && Number.isSafeInteger(clip.length) && clip.length > 0
}
