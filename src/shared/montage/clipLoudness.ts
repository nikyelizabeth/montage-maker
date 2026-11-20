/**
 * Per-clip loudness normalize and noise gate (CE-clip-normalize).
 *
 * ## Clip offline audio chain order (preview and export share this list)
 *
 * Export (`src/main/mix.ts` `eventChain`, used by `render.ts` → `mixAudio`):
 * 1. asetpts=PTS-STARTPTS
 * 2. aresample=48000
 * 3. aformat=fltp stereo
 * 4. atempo… (clip speed; pitch kept)
 * 5. atrim to event length
 * 6. **agate** (optional clip noise gate) ← this module
 * 7. EQ bands (clip, then panel/track)
 * 8. volume=linear gain (clip.gain + EQ output + panel/track/group)
 * 9. volume envelope (clip volume keyframes)
 * 10. afade in/out (joins, end fade)
 * 11. adelay to place on the timeline
 * Then: amix (no normalize) → master EQ → master volume (+ mix-level LUFS normalize) → optional alimiter → encode.
 *
 * Preview (`src/renderer/src/preview/audio.ts`): MediaElement (rate = speed) → optional gate
 * (envelope → gain node graph, see `previewGatePlan`) → EQ biquads → GainNode (event gain × fades × kf)
 * → channel bus → groups → master EQ → master gain (+ mix normalize) → limiter → monitor.
 *
 * Mix-level loudness (Mixer › Normalize) still uses FFmpeg `ebur128` on the summed mix
 * (`measureMix` / `normalizeGain` in `audio.ts`). Per-clip normalize reuses that same gain formula
 * on a one-clip measurement of the trimmed source, then writes `ClipInstance.gain` (non-destructive).
 */
import type { Arrangement, ClipInstance } from './model'

/** Largest boost normalization applies to a quiet mix (dB). */
export const MAX_NORMALIZE_BOOST = 20

/** The one gain normalization applies, in dB (rounded so the preview and the export use the same number). */
export function normalizeGain(lufs: number | null, target: number): number {
  if (lufs === null) return 0
  return Math.round(Math.max(-40, Math.min(MAX_NORMALIZE_BOOST, target - lufs)) * 100) / 100
}

/** Project `requires` when any clip stores a noise gate (older builds would ignore it and sound louder). */
export const CLIP_LOUDNESS_FEATURE = 'core-edit-clip-loudness'

/** Targets offered in the clip inspector (same LUFS set as Mixer `LOUDNESS_TARGETS` in audio.ts). */
export const CLIP_LOUDNESS_TARGETS: readonly { lufs: number; label: string }[] = [
  { lufs: -14, label: '-14 LUFS (streaming sites)' },
  { lufs: -16, label: '-16 LUFS (podcasts, mobile)' },
  { lufs: -23, label: '-23 LUFS (broadcast)' }
]

/** Measured integrated LUFS of the clip's source window, and the target used to write `gain`. */
export interface ClipLoudness {
  /** Integrated LUFS of the trimmed source (before clip gain / EQ / gate). */
  measured: number
  /** Target LUFS the stored `gain` was computed for. */
  target: number
}

/** One-click noise gate on the clip's own sound (offline path only; RT engine unchanged). */
export interface ClipGate {
  /** Open threshold in dBFS (signal above this passes). Default −40. */
  thresholdDb: number
  /** Attack time in milliseconds. */
  attackMs: number
  /** Release time in milliseconds. */
  releaseMs: number
  /**
   * Reserved (dark): hold time before release. FFmpeg 9.0.2 `agate` has no hold option, so it is
   * NOT applied in export or preview and not shown in the UI. Kept only so a value stored by an
   * earlier dev build is not dropped from the project.
   */
  holdMs?: number
}

export const DEFAULT_CLIP_GATE: ClipGate = {
  thresholdDb: -40,
  attackMs: 20,
  releaseMs: 250
}

/**
 * Gate shape shared by export (`agate`) and preview: below the threshold the signal is pulled down
 * steeply (ratio) but never by more than `GATE_RANGE_DB`.
 */
export const GATE_RATIO = 20
export const GATE_RANGE_DB = -24

/** Ordered stage names for the null test (preview descriptor vs export). */
export const CLIP_OFFLINE_CHAIN: readonly string[] = [
  'asetpts',
  'aresample',
  'aformat',
  'atempo',
  'atrim',
  'agate',
  'eq',
  'volume',
  'volumeEnvelope',
  'afade',
  'adelay'
] as const

/** Same clamp/round as mix-level normalize so preview and export share one number. */
export function clipNormalizeGain(measured: number | null, target: number): number {
  return normalizeGain(measured, target)
}


/** Linear amplitude 0..1 for FFmpeg `agate` threshold from dBFS. */
export function gateThresholdLinear(thresholdDb: number): number {
  if (!(thresholdDb > -120)) return 0
  return Math.min(1, Math.pow(10, thresholdDb / 20))
}

/** Clamp / clean a raw gate; null/undefined / empty → undefined (field absent). */
export function cleanClipGate(raw: Partial<ClipGate> | null | undefined): ClipGate | undefined {
  if (!raw) return undefined
  const thresholdDb = clamp(raw.thresholdDb ?? DEFAULT_CLIP_GATE.thresholdDb, -80, 0)
  const attackMs = clamp(raw.attackMs ?? DEFAULT_CLIP_GATE.attackMs, 0.1, 2000)
  const releaseMs = clamp(raw.releaseMs ?? DEFAULT_CLIP_GATE.releaseMs, 1, 5000)
  const out: ClipGate = { thresholdDb, attackMs, releaseMs }
  // Reserved field: preserved when present, never applied (see ClipGate.holdMs).
  if (raw.holdMs !== undefined) out.holdMs = clamp(raw.holdMs, 0, 5000)
  return out
}

/**
 * FFmpeg `agate` filter string for one clip event (same params preview reads from `AudioEvent.gate`).
 * Emits only options FFmpeg 9.0.2 `agate` has (libavfilter/af_agate.c): no `hold`.
 */
export function ffmpegGateFilter(g: ClipGate): string {
  const t = gateThresholdLinear(g.thresholdDb)
  const range = Math.pow(10, GATE_RANGE_DB / 20)
  return `agate=threshold=${t.toFixed(6)}:ratio=${GATE_RATIO}:range=${range.toFixed(6)}:attack=${Math.max(0.01, g.attackMs).toFixed(3)}:release=${Math.max(0.01, g.releaseMs).toFixed(3)}:detection=rms:link=average`
}

/**
 * Preview gate (REVIEW-1.6.17 M4): a real gate built from Web Audio nodes, same threshold / range /
 * attack / release as the export `agate`:
 *   input × preGain → square (WaveShaper) → envelope (1-pole, release τ) → step at `stepAt`
 *   (closed = `closedGain` = GATE_RANGE_DB, open = 1) → smoother (1-pole, attack τ) → VCA gain.
 * A loud signal pushes the power envelope over the threshold within a few ms; after it stops the
 * envelope decays with the release time, then the gain falls to the range within about the attack.
 * Not sample-identical to agate (soft knee, ratio), but it opens and closes at the same level.
 */
export interface PreviewGatePlan {
  /** Gain before squaring: the threshold amplitude lands at 0.25 (so low thresholds stay precise). */
  preGain: number
  /** Power after preGain + square at the threshold (0.0625). */
  stepAt: number
  closedGain: number
  /** 1-pole coefficients `a` (y = (1−a)·x + a·y₋₁) for the envelope and the gain smoother. */
  envA: number
  smoothA: number
}

export function previewGatePlan(g: ClipGate, sampleRate: number): PreviewGatePlan {
  const thr = Math.max(1e-6, gateThresholdLinear(g.thresholdDb))
  const pole = (ms: number): number => Math.exp(-1 / (Math.max(0.01, ms) / 1000 * sampleRate))
  return {
    preGain: 0.25 / thr,
    stepAt: 0.0625,
    closedGain: Math.pow(10, GATE_RANGE_DB / 20),
    envA: pole(g.releaseMs),
    smoothA: pole(g.attackMs)
  }
}

/** Reference run of the preview gate graph on mono samples (tests; the preview uses the node graph). */
export function simulatePreviewGate(samples: Float32Array, g: ClipGate, sampleRate: number): Float32Array {
  const p = previewGatePlan(g, sampleRate)
  const out = new Float32Array(samples.length)
  let env = 0
  let gain = p.closedGain
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]! * p.preGain))
    env = (1 - p.envA) * x * x + p.envA * env
    const target = env >= p.stepAt ? 1 : p.closedGain
    gain = (1 - p.smoothA) * target + p.smoothA * gain
    out[i] = samples[i]! * gain
  }
  return out
}

/**
 * Writes normalize result onto the clip: stores measured + target, sets `gain` to the rounded dB
 * that brings measured to target (0 removes the gain field). Source media is never rewritten.
 */
export function applyClipNormalize(c: ClipInstance, measured: number | null, target: number): number {
  const gain = clipNormalizeGain(measured, target)
  if (measured === null) {
    delete c.loudness
  } else {
    c.loudness = { measured: round1(measured), target: round1(target) }
  }
  if (gain) c.gain = Math.max(-60, Math.min(24, gain))
  else delete c.gain
  return gain
}

/**
 * What a loudness measurement of this clip depends on (identity, source window, speed, direction,
 * sound). Normalize compares it before and after its await and skips a clip whose key changed.
 */
export function clipMeasureKey(c: ClipInstance): string {
  return [c.id, c.sourceId ?? '', c.in ?? 0, c.duration, c.hold, c.speed ?? 1, c.reverse ? 1 : 0, c.freeze ? 1 : 0, c.muteAudio ? 1 : 0, c.disabled ? 1 : 0].join('|')
}

/**
 * The part of the clip gain the user set by hand (0 when none). A gain written by an earlier
 * Normalize (matching the stored measurement) is not manual. Normalize REPLACES this gain (the
 * measurement is taken before clip gain, so keeping it would miss the target); Undo restores it.
 */
export function manualClipGain(c: ClipInstance): number {
  const g = c.gain ?? 0
  if (!g) return 0
  if (c.loudness && g === Math.max(-60, Math.min(24, clipNormalizeGain(c.loudness.measured, c.loudness.target)))) return 0
  return g
}

/** Clears a stored measurement (trim / slip / duration / speed change → re-measure on next Normalize). */
export function clearClipLoudness(c: ClipInstance): void {
  delete c.loudness
}

/** Sets or removes the clip noise gate. */
export function setClipGate(c: ClipInstance, gate: Partial<ClipGate> | null | undefined): void {
  const g = cleanClipGate(gate)
  if (g) c.gate = g
  else delete c.gate
}

/**
 * True when any clip uses a noise gate (an older build would ignore it and sound different).
 * Stored loudness metadata alone does not count: it is harmless to older builds, which already
 * play the written `gain` (REVIEW-1.6.17 L1).
 */
export function arrangementUsesClipLoudness(a: Arrangement): boolean {
  return a.scenes.some((s) => s.panels.some((p) => p.clips.some((c) => !!c.gate)))
}

/**
 * Stages present for one offline event after atrim (shared by the export filter builder and the
 * preview==export null test). Gate is listed only when params are set.
 */
export function clipPostTrimStages(e: {
  gate?: ClipGate
  eq?: unknown[]
  gain: number
  kfDb?: unknown[]
  fades?: unknown[]
}): string[] {
  const out: string[] = []
  if (e.gate) out.push('agate')
  if (e.eq && e.eq.length) out.push('eq')
  out.push('volume')
  if (e.kfDb && e.kfDb.length) out.push('volumeEnvelope')
  if (e.fades && e.fades.length) out.push('afade')
  out.push('adelay')
  return out
}

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo
  return Math.max(lo, Math.min(hi, n))
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}
