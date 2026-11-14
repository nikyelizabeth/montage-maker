/**
 * Clip time-stretch and pitch shift (DAW-E9): the settings, their validation and the proportional fade/envelope scaling.
 * Split out of `clipStretch.ts` (no behaviour change) so that `model.ts` can validate a stored `clip.stretch` without this
 * module importing the music model back: that created a dependency cycle (`model.ts` <-> `clipStretch.ts`). Everything here is
 * re-exported by `clipStretch.ts`, so other importers are unchanged. See `clipStretch.ts` for the full description.
 */
import { isFiniteNum, isMusicId, isObj, isSample } from './check'
import { MAX_RATIO, MAX_SEMITONES, MIN_RATIO, STRETCH_QUALITIES, type StretchQuality, type TimeMapPoint } from './stretchDsp'
import { isNeutralTune, tuneProblem, type PitchTune } from './pitchCorrect'

/** The tune settings when they do something (amount above 0), otherwise undefined: stored and keyed only when active. */
export const activeTune = (t: PitchTune | undefined): PitchTune | undefined => (t && !isNeutralTune(t) ? { scale: t.scale, key: t.key, amount: t.amount, speed: t.speed } : undefined)

/** Longest original range that is stretched (the work is done in memory; nothing is written in plain form for protected profiles). */
export const MAX_STRETCH_INPUT_SECONDS = 300
export const MAX_WARP_MARKERS = 64

export interface WarpMarker { src: number; dst: number }

export interface StretchSettings {
  ratio: number
  semitones: number
  quality: StretchQuality
  /** Interior markers: `src` samples into the base range sit at `dst` samples into the stretched clip. */
  warp?: WarpMarker[]
  /** Basic pitch correction (DAW-E10), applied to the original range before the stretch. Absent or amount 0: none. */
  tune?: PitchTune
}

export interface ClipStretch extends StretchSettings {
  /** `media` has the shape of the music model's `MediaRef`. */
  base: { media: { kind: 'project' | 'library' | 'music'; id: string }; sourceStart: number; length: number }
  key: string
  [unknown: string]: unknown
}

export const NEUTRAL_STRETCH: StretchSettings = { ratio: 1, semitones: 0, quality: 'normal' }

export const isNeutral = (s: StretchSettings): boolean => s.ratio === 1 && s.semitones === 0 && !(s.warp && s.warp.length > 0) && !activeTune(s.tune)

/** Output length in samples of a base range stretched by `ratio`. */
export const stretchedLength = (baseLength: number, ratio: number): number => Math.max(1, Math.round(baseLength * ratio))

/** The full time map from the base range to the stretched clip: {0,0}, the markers, {baseLength, outputLength}. */
export function stretchMap(baseLength: number, s: StretchSettings): TimeMapPoint[] {
  return [{ src: 0, dst: 0 }, ...(s.warp ?? []).map((m) => ({ src: m.src, dst: m.dst })), { src: baseLength, dst: stretchedLength(baseLength, s.ratio) }]
}

/** Reason why the settings cannot be used on a base range of `baseLength` samples, or null. */
export function settingsProblem(s: unknown, baseLength: number): string | null {
  if (!isObj(s)) return 'stretch settings are missing'
  if (!isFiniteNum(s.ratio, MIN_RATIO, MAX_RATIO)) return `stretch must be between ${MIN_RATIO}x and ${MAX_RATIO}x`
  if (!isFiniteNum(s.semitones, -MAX_SEMITONES, MAX_SEMITONES)) return `pitch must be within ±${MAX_SEMITONES} semitones`
  if (!(STRETCH_QUALITIES as readonly unknown[]).includes(s.quality)) return 'unknown stretch quality'
  if (s.warp !== undefined) {
    if (!Array.isArray(s.warp) || s.warp.length > MAX_WARP_MARKERS) return `up to ${MAX_WARP_MARKERS} warp markers`
    if (!s.warp.every((m) => isObj(m) && isSample(m.src) && isSample(m.dst))) return 'bad warp marker'
  }
  if (s.tune !== undefined) {
    const tp = tuneProblem(s.tune)
    if (tp) return tp
  }
  const map = stretchMap(baseLength, s as unknown as StretchSettings)
  for (let i = 1; i < map.length; i++) {
    const a = map[i - 1]!
    const b = map[i]!
    if (b.src <= a.src || b.dst <= a.dst) return 'warp markers must be inside the clip and in order'
    const r = (b.dst - a.dst) / (b.src - a.src)
    if (r < MIN_RATIO - 1e-9 || r > MAX_RATIO + 1e-9) return `a warp segment would stretch outside ${MIN_RATIO}x to ${MAX_RATIO}x`
  }
  return null
}

/** Reason why a stored `clip.stretch` is invalid, or null (unknown keys are allowed and kept). */
export function clipStretchProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'stretch is not an object'
  const b = raw.base
  if (!isObj(b) || !isObj(b.media) || (b.media.kind !== 'project' && b.media.kind !== 'library' && b.media.kind !== 'music') || !isMusicId(b.media.id)) return 'stretch base media is invalid'
  if (!isSample(b.sourceStart) || !isSample(b.length) || b.length < 1) return 'stretch base range is invalid'
  if (typeof raw.key !== 'string' || !/^[0-9a-f]{16,64}$/.test(raw.key)) return 'stretch key is invalid'
  return settingsProblem(raw, b.length)
}

/** Fades and envelope of a clip whose length changes from `from` to `to` samples (proportional, still valid). */
export function scaleClipShape(clip: { length: number; fadeIn: number; fadeOut: number; gainEnv?: unknown }, to: number): { fadeIn: number; fadeOut: number; gainEnv?: Array<{ at: number; db: number }> } {
  const from = clip.length
  const f = to / from
  const fadeIn = Math.min(to, Math.round(clip.fadeIn * f))
  const fadeOut = Math.min(to - fadeIn, Math.round(clip.fadeOut * f))
  const raw = clip.gainEnv as unknown
  const readable = Array.isArray(raw) && raw.every((p) => isObj(p) && isSample(p.at))
  // A hand-edited (unreadable) envelope is kept untouched rather than dropped (same rule as trim).
  const env = readable ? (raw as Array<{ at: number; db: number }>).map((p) => ({ at: Math.min(to, Math.round(p.at * f)), db: p.db })) : raw
  return { fadeIn, fadeOut, ...(env !== undefined ? { gainEnv: env as Array<{ at: number; db: number }> } : {}) }
}
