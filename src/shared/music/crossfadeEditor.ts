/**
 * Crossfade editor + zero-crossing snap (Labs, 1.6.13 work-ahead).
 *
 * Control plane only — pure TypeScript, no I/O, never on the audio thread.
 * Plans one undo batch of `setClipFades` for an outgoing/incoming clip pair,
 * including optional `fadeInShape` / `fadeOutShape` on the edge fades.
 * Shape (linear / equal-power) matches the engine fade rule in RtEngine.h.
 *
 * Zero-crossing snap uses caller-provided PCM (already decoded in memory). Peak
 * envelopes alone are not sample-accurate — do not invent crossings from peaks.
 * Protected media stays encrypted in main; this module never sees paths or writes temps.
 */
import type { MusicClip, MusicCommand, MusicSection } from './model'
import { FADE_CURVES, type FadeCurve } from './comping'

/** Labs gate id (must match a future LABS_FLAGS row; default off). */
export const CROSSFADE_EDITOR_LABS_ID = 'labs.crossfadeEditor' as const

/** Same curves as comps / engine (`linear` = equal-gain amp sum; `equalPower` = sin law). */
export const CROSSFADE_SHAPES = FADE_CURVES
export type CrossfadeShape = FadeCurve

export const CROSSFADE_SYMMETRIES = ['symmetric', 'asymmetric'] as const
export type CrossfadeSymmetry = (typeof CROSSFADE_SYMMETRIES)[number]

/** Cap so a corrupt radius cannot scan without bound. */
export const MAX_ZERO_CROSS_RADIUS = 48_000

/** Default crossfade length (~50 ms at 48 kHz). */
export const DEFAULT_CROSSFADE_SAMPLES = 2400

/** Default search window for zero-crossing snap (~5 ms at 48 kHz). */
export const DEFAULT_ZERO_CROSS_RADIUS = 240

/** Sample |amp| at/near a snap that still counts as click-free in tests. */
export const CLICK_FREE_ABS = 1e-3

export interface CrossfadeSettings {
  shape: CrossfadeShape
  symmetry: CrossfadeSymmetry
  /** Symmetric length (samples). Ignored when asymmetric. */
  lengthSamples: number
  /** Asymmetric outgoing fade-out (samples). */
  fadeOutSamples: number
  /** Asymmetric incoming fade-in (samples). */
  fadeInSamples: number
  /** When true and PCM is provided, snap cut/edge candidates to zero crossings. */
  snapToZeroCrossing: boolean
  /** Search ±radius samples around a candidate cut/edge. */
  zeroCrossRadius: number
}

export const DEFAULT_CROSSFADE_SETTINGS: CrossfadeSettings = {
  shape: 'equalPower',
  symmetry: 'symmetric',
  lengthSamples: DEFAULT_CROSSFADE_SAMPLES,
  fadeOutSamples: DEFAULT_CROSSFADE_SAMPLES,
  fadeInSamples: DEFAULT_CROSSFADE_SAMPLES,
  snapToZeroCrossing: true,
  zeroCrossRadius: DEFAULT_ZERO_CROSS_RADIUS
}

export interface CrossfadePairInput {
  outClip: Pick<MusicClip, 'id' | 'start' | 'length' | 'fadeIn' | 'fadeOut' | 'fadeInShape' | 'fadeOutShape'>
  inClip: Pick<MusicClip, 'id' | 'start' | 'length' | 'fadeIn' | 'fadeOut' | 'fadeInShape' | 'fadeOutShape'>
  /**
   * Optional mono PCM covering each clip's source window (clip-local index 0 =
   * first sample of that clip). Used for zero-crossing snap and click-free checks.
   */
  outSamples?: ArrayLike<number> | null
  inSamples?: ArrayLike<number> | null
}

/** Absent / invalid clip shape → linear (engine default). */
export function effectiveFadeShape(v: unknown): CrossfadeShape {
  return v === 'equalPower' ? 'equalPower' : 'linear'
}

export interface CrossfadePlanOk {
  ok: true
  outFadeIn: number
  outFadeOut: number
  inFadeIn: number
  inFadeOut: number
  shape: CrossfadeShape
  overlapSamples: number
  /** Effective crossfade window after clamps (max of the two edge fades). */
  windowSamples: number
  snapped: boolean
}

export interface CrossfadePlanErr {
  ok: false
  reason: string
}

export type CrossfadePlan = CrossfadePlanOk | CrossfadePlanErr

function isInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n)
}

function clampInt(n: number, lo: number, hi: number): number {
  if (n < lo) return lo
  if (n > hi) return hi
  return n
}

export function sanitizeCrossfadeSettings(raw: Partial<CrossfadeSettings> | null | undefined): CrossfadeSettings {
  const d = DEFAULT_CROSSFADE_SETTINGS
  const shape: CrossfadeShape =
    raw?.shape === 'linear' || raw?.shape === 'equalPower' ? raw.shape : d.shape
  const symmetry: CrossfadeSymmetry =
    raw?.symmetry === 'asymmetric' || raw?.symmetry === 'symmetric' ? raw.symmetry : d.symmetry
  const lengthSamples =
    isInt(raw?.lengthSamples) && raw!.lengthSamples! >= 0
      ? Math.min(raw!.lengthSamples!, 48_000_000)
      : d.lengthSamples
  const fadeOutSamples =
    isInt(raw?.fadeOutSamples) && raw!.fadeOutSamples! >= 0
      ? Math.min(raw!.fadeOutSamples!, 48_000_000)
      : d.fadeOutSamples
  const fadeInSamples =
    isInt(raw?.fadeInSamples) && raw!.fadeInSamples! >= 0
      ? Math.min(raw!.fadeInSamples!, 48_000_000)
      : d.fadeInSamples
  const snapToZeroCrossing = raw?.snapToZeroCrossing === true || raw?.snapToZeroCrossing === false
    ? raw.snapToZeroCrossing
    : d.snapToZeroCrossing
  const zeroCrossRadius =
    isInt(raw?.zeroCrossRadius) && raw!.zeroCrossRadius! >= 0
      ? Math.min(raw!.zeroCrossRadius!, MAX_ZERO_CROSS_RADIUS)
      : d.zeroCrossRadius
  return {
    shape,
    symmetry,
    lengthSamples,
    fadeOutSamples,
    fadeInSamples,
    snapToZeroCrossing,
    zeroCrossRadius
  }
}

/**
 * Engine fade weight for progress t in [0, 1]: linear = t; equalPower = sin(t · π/2).
 * Matches RtEngine.h / native clip fade tests.
 */
export function fadeWeight(t: number, shape: CrossfadeShape): number {
  if (!(typeof t === 'number') || !Number.isFinite(t)) return 0
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t
  if (shape === 'equalPower') return Math.sin(x * (Math.PI / 2))
  return x
}

/**
 * Outgoing / incoming gains for progress 0..1 through a crossfade window.
 * Equal-gain (linear): out + in = 1. Equal-power: out² + in² = 1.
 */
export function crossfadeGains(progress: number, shape: CrossfadeShape): { out: number; inn: number } {
  const p = !(typeof progress === 'number') || !Number.isFinite(progress) ? 0 : progress <= 0 ? 0 : progress >= 1 ? 1 : progress
  return { out: fadeWeight(1 - p, shape), inn: fadeWeight(p, shape) }
}

/** Build audition curves (length+1 points, progress 0..1 inclusive). */
export function auditionCurves(
  shape: CrossfadeShape,
  lengthSamples: number
): { out: Float64Array; inn: Float64Array } {
  const n = Math.max(0, Math.floor(lengthSamples))
  const out = new Float64Array(n + 1)
  const inn = new Float64Array(n + 1)
  if (n === 0) {
    out[0] = 1
    inn[0] = 0
    return { out, inn }
  }
  for (let i = 0; i <= n; i++) {
    const g = crossfadeGains(i / n, shape)
    out[i] = g.out
    inn[i] = g.inn
  }
  return { out, inn }
}

function sampleAt(samples: ArrayLike<number>, i: number): number {
  if (i < 0 || i >= samples.length) return 0
  const v = samples[i]
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

/**
 * Nearest zero-crossing within ±radius of `position`.
 * Candidates: |sample| ≤ eps, or the quieter end of a sign-change pair (i−1, i).
 * Prefer smallest distance to `position`, then smaller |amp|, then earlier index.
 * Deterministic: same samples → same result. No allocation of sample buffers.
 */
export function nearestZeroCrossing(
  samples: ArrayLike<number>,
  position: number,
  radius: number,
  eps = CLICK_FREE_ABS
): number | null {
  const len = samples.length
  if (len < 1) return null
  const pos = clampInt(Math.round(position), 0, len - 1)
  const r = clampInt(Math.floor(radius), 0, MAX_ZERO_CROSS_RADIUS)
  let best: number | null = null
  let bestDist = Infinity
  let bestAbs = Infinity
  const lo = Math.max(0, pos - r)
  const hi = Math.min(len - 1, pos + r)
  const consider = (i: number): void => {
    const a = Math.abs(sampleAt(samples, i))
    const d = Math.abs(i - pos)
    if (d < bestDist || (d === bestDist && (a < bestAbs || (a === bestAbs && best !== null && i < best)))) {
      best = i
      bestDist = d
      bestAbs = a
    }
  }
  for (let i = lo; i <= hi; i++) {
    const a = sampleAt(samples, i)
    if (Math.abs(a) <= eps) consider(i)
    if (i > 0) {
      const prev = sampleAt(samples, i - 1)
      const crossed = prev * a <= 0 && (prev !== 0 || a !== 0)
      if (crossed) {
        // Pick the quieter sample of the pair so the snap is click-free.
        consider(Math.abs(prev) <= Math.abs(a) ? i - 1 : i)
      }
    }
  }
  return best
}

/** Snap a cut / region edge sample index; unchanged when no crossing in range. */
export function snapToZeroCrossing(
  samples: ArrayLike<number>,
  position: number,
  radius: number,
  eps = CLICK_FREE_ABS
): number {
  const hit = nearestZeroCrossing(samples, position, radius, eps)
  return hit === null ? Math.max(0, Math.round(position)) : hit
}

/**
 * True when joining at these clip-local indices would not click: both samples are
 * near zero (or a sign-change neighbour). Used by tests for click-free results.
 */
export function isClickFreeJoin(
  outSamples: ArrayLike<number>,
  inSamples: ArrayLike<number>,
  outIndex: number,
  inIndex: number,
  eps = CLICK_FREE_ABS
): boolean {
  const o = sampleAt(outSamples, Math.round(outIndex))
  const inn = sampleAt(inSamples, Math.round(inIndex))
  return Math.abs(o) <= eps && Math.abs(inn) <= eps
}

/** Timeline overlap of two clips in samples (0 when they only abut or are apart). */
export function clipOverlapSamples(
  a: Pick<MusicClip, 'start' | 'length'>,
  b: Pick<MusicClip, 'start' | 'length'>
): number {
  const a0 = a.start
  const a1 = a.start + a.length
  const b0 = b.start
  const b1 = b.start + b.length
  const lo = Math.max(a0, b0)
  const hi = Math.min(a1, b1)
  return Math.max(0, hi - lo)
}

/** True when B starts exactly where A ends (touching, no gap, no overlap). */
export function clipsAbut(
  a: Pick<MusicClip, 'start' | 'length'>,
  b: Pick<MusicClip, 'start' | 'length'>
): boolean {
  return b.start === a.start + a.length
}

function resolveEdgeFades(settings: CrossfadeSettings): { fadeOut: number; fadeIn: number } {
  if (settings.symmetry === 'symmetric') {
    const n = Math.max(0, Math.floor(settings.lengthSamples))
    return { fadeOut: n, fadeIn: n }
  }
  return {
    fadeOut: Math.max(0, Math.floor(settings.fadeOutSamples)),
    fadeIn: Math.max(0, Math.floor(settings.fadeInSamples))
  }
}

/**
 * Plan fades for one outgoing → incoming pair.
 * Overlapping clips: fades clamped to the overlap and each clip length.
 * Abutting clips: butt fades (soft join without pulling clips together).
 * Separated clips: error (nothing to crossfade).
 */
export function planCrossfadeForPair(
  input: CrossfadePairInput,
  settingsIn: Partial<CrossfadeSettings> | null | undefined
): CrossfadePlan {
  const settings = sanitizeCrossfadeSettings(settingsIn)
  const { outClip, inClip } = input
  if (!(outClip.length > 0) || !(inClip.length > 0)) {
    return { ok: false, reason: 'clip length is invalid' }
  }
  if (outClip.id === inClip.id) {
    return { ok: false, reason: 'need two different clips' }
  }

  // Order by timeline so "out" is earlier.
  let earlier = outClip
  let later = inClip
  let earlierSamples = input.outSamples
  let laterSamples = input.inSamples
  if (inClip.start < outClip.start) {
    earlier = inClip
    later = outClip
    earlierSamples = input.inSamples
    laterSamples = input.outSamples
  }

  const overlap = clipOverlapSamples(earlier, later)
  const abut = clipsAbut(earlier, later)
  if (overlap === 0 && !abut) {
    return { ok: false, reason: 'clips do not overlap or abut' }
  }

  let { fadeOut, fadeIn } = resolveEdgeFades(settings)
  if (overlap > 0) {
    fadeOut = Math.min(fadeOut, overlap, earlier.length)
    fadeIn = Math.min(fadeIn, overlap, later.length)
  } else {
    // Butt join: each fade lives inside its own clip.
    fadeOut = Math.min(fadeOut, earlier.length)
    fadeIn = Math.min(fadeIn, later.length)
  }

  // Zero-crossing snap of the join edges (cut / region ends). Lengths stay as
  // planned; the snapped indices are for click-free cut helpers and the wire
  // task that trims to those edges. Here we only record whether a crossing exists.
  let snapped = false
  if (settings.snapToZeroCrossing) {
    const outEdge = Math.max(0, earlier.length - 1)
    const inEdge = 0
    if (earlierSamples && earlierSamples.length > 0) {
      snapped = nearestZeroCrossing(earlierSamples, outEdge, settings.zeroCrossRadius) !== null || snapped
    }
    if (laterSamples && laterSamples.length > 0) {
      snapped = nearestZeroCrossing(laterSamples, inEdge, settings.zeroCrossRadius) !== null || snapped
    }
  }

  // Preserve the non-edge fades on each clip.
  const outFadeIn = Math.min(earlier.fadeIn, earlier.length - fadeOut)
  const inFadeOut = Math.min(later.fadeOut, later.length - fadeIn)

  return {
    ok: true,
    outFadeIn: Math.max(0, outFadeIn),
    outFadeOut: Math.max(0, fadeOut),
    inFadeIn: Math.max(0, fadeIn),
    inFadeOut: Math.max(0, inFadeOut),
    shape: settings.shape,
    overlapSamples: overlap,
    windowSamples: Math.max(fadeOut, fadeIn),
    snapped
  }
}

export function planChangesPair(
  plan: CrossfadePlanOk,
  outClip: Pick<MusicClip, 'fadeIn' | 'fadeOut' | 'fadeInShape' | 'fadeOutShape'>,
  inClip: Pick<MusicClip, 'fadeIn' | 'fadeOut' | 'fadeInShape' | 'fadeOutShape'>
): boolean {
  return (
    plan.outFadeIn !== outClip.fadeIn ||
    plan.outFadeOut !== outClip.fadeOut ||
    plan.inFadeIn !== inClip.fadeIn ||
    plan.inFadeOut !== inClip.fadeOut ||
    effectiveFadeShape(outClip.fadeOutShape) !== plan.shape ||
    effectiveFadeShape(inClip.fadeInShape) !== plan.shape
  )
}

/**
 * One undo batch: setClipFades on both clips, including edge fade shapes so
 * equal-power / equal-gain survives save → graph mapping. Null when nothing
 * would change.
 */
export function planCrossfadeCommand(
  input: CrossfadePairInput,
  settings: Partial<CrossfadeSettings>
): MusicCommand | null {
  const plan = planCrossfadeForPair(input, settings)
  if (!plan.ok) return null

  // Re-resolve chronological order for command ids.
  let earlier = input.outClip
  let later = input.inClip
  if (input.inClip.start < input.outClip.start) {
    earlier = input.inClip
    later = input.outClip
  }
  if (!planChangesPair(plan, earlier, later)) return null

  const commands: MusicCommand[] = [
    {
      op: 'setClipFades',
      id: earlier.id,
      fadeIn: plan.outFadeIn,
      fadeOut: plan.outFadeOut,
      fadeOutShape: plan.shape
    },
    {
      op: 'setClipFades',
      id: later.id,
      fadeIn: plan.inFadeIn,
      fadeOut: plan.inFadeOut,
      fadeInShape: plan.shape
    }
  ]
  return { op: 'batch', label: 'Edit crossfade', commands }
}

/** Resolve two clip ids on the same audio track (order does not matter). */
export function resolveCrossfadePair(
  section: MusicSection,
  clipIdA: string,
  clipIdB: string
): CrossfadePairInput | null {
  for (const track of section.tracks) {
    if (track.type !== 'audio' || !track.clips) continue
    let a: MusicClip | undefined
    let b: MusicClip | undefined
    for (const c of track.clips) {
      if (c.id === clipIdA) a = c
      if (c.id === clipIdB) b = c
    }
    if (a && b) {
      const outClip = a.start <= b.start ? a : b
      const inClip = a.start <= b.start ? b : a
      return { outClip, inClip }
    }
  }
  return null
}
