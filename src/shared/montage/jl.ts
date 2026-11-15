/**
 * J and L cuts (CE-jl-cuts): a clip's own sound starts earlier than (J, `audioIn`) or ends later than
 * (L, `audioOut`) its picture. Offsets are output seconds, optional per clip, and always clamped to the
 * source handles. `audioEvents` (audio.ts) is the single place they enter, so the preview and the export
 * mix play the same events. Pure: no I/O.
 */
import type { ClipInstance } from './model'
import { clipAudible, clipSpeed } from './speed'

/** Project `requires` feature: an older build opens such a file but will not save over it. */
export const JL_FEATURE = 'core-edit-jl'

/** Offsets below this are treated as 0 (about 1/10 of a sample at 48 kHz is far below hearing; 1 ms keeps data tidy). */
export const JL_EPS = 0.001
/** Hard cap on one offset, seconds (a handle limit usually applies first). */
export const JL_MAX = 30

export interface JLChange {
  /** Seconds the sound leads the picture (J). Omit to keep, 0 to clear. */
  audioIn?: number
  /** Seconds the sound trails the picture (L). Omit to keep, 0 to clear. */
  audioOut?: number
}

export interface JLLimits {
  /** Largest J, seconds (the source seconds before the clip's `in`, as output time). */
  maxIn: number
  /** Largest L, seconds; Infinity when the media length is unknown. */
  maxOut: number
}

/** The clip's current offsets (never negative, tiny ones read as 0). */
export function jlOf(c: Pick<ClipInstance, 'audioIn' | 'audioOut'>): { audioIn: number; audioOut: number } {
  const norm = (v: number | undefined): number => (typeof v === 'number' && Number.isFinite(v) && v > JL_EPS ? Math.min(v, JL_MAX) : 0)
  return { audioIn: norm(c.audioIn), audioOut: norm(c.audioOut) }
}

export const hasJL = (c: Pick<ClipInstance, 'audioIn' | 'audioOut'>): boolean => {
  const o = jlOf(c)
  return o.audioIn > 0 || o.audioOut > 0
}

/** Why a clip cannot have a J/L cut (null: it can). `natural` is the source length when known. */
export function jlRefusal(c: ClipInstance, hasSound: boolean): string | null {
  if (!c.sourceId) return 'A black filler has no sound.'
  if (!hasSound) return 'This clip has no sound of its own.'
  if (c.reverse || c.freeze) return 'A reversed or frozen clip is silent.'
  if (c.muteAudio) return 'The clip’s sound is off.'
  return null
}

/**
 * Room for the sound to extend. `play` is the clip's played output length (duration minus hold).
 * J: source seconds before `in`, divided by speed. L: source seconds after the used stretch, divided by speed.
 */
export function jlLimits(c: ClipInstance, natural: number | null): JLLimits {
  const rate = clipSpeed(c)
  const inn = c.in ?? 0
  const play = Math.max(0, c.duration - c.hold)
  const maxIn = Math.min(JL_MAX, Math.max(0, inn / rate))
  const after = natural && natural > 0 ? Math.max(0, natural - (inn + play * rate)) / rate : Infinity
  return { maxIn, maxOut: Math.min(JL_MAX, after) }
}

const clampTo = (v: number, max: number): number => {
  const x = Math.min(Math.max(0, v), max)
  return x > JL_EPS ? Math.round(x * 1000) / 1000 : 0
}

/**
 * `jl.set` / `jl.clear`: sets the offsets (clamped to the handles; 0 or tiny removes the field, so a
 * project that does not use J/L stays byte-identical). Returns the offsets actually stored.
 * Call `settleEdits` after, like other clip edits.
 */
export function setClipJL(c: ClipInstance, ch: JLChange, natural: number | null): { audioIn: number; audioOut: number } {
  const lim = jlLimits(c, natural)
  const cur = jlOf(c)
  const nextIn = ch.audioIn === undefined ? Math.min(cur.audioIn, lim.maxIn) : clampTo(ch.audioIn, lim.maxIn)
  const nextOut = ch.audioOut === undefined ? Math.min(cur.audioOut, lim.maxOut) : clampTo(ch.audioOut, lim.maxOut)
  if (nextIn > JL_EPS) c.audioIn = nextIn
  else delete c.audioIn
  if (nextOut > JL_EPS) c.audioOut = nextOut
  else delete c.audioOut
  return { audioIn: c.audioIn ?? 0, audioOut: c.audioOut ?? 0 }
}

/** `jl.clear`: removes both offsets (picture and sound realign). */
export function clearClipJL(c: ClipInstance): boolean {
  const had = c.audioIn !== undefined || c.audioOut !== undefined
  delete c.audioIn
  delete c.audioOut
  return had
}

/** The offsets that actually apply when the clip plays (silent clips: none). */
export function effectiveJL(c: ClipInstance, natural: number | null): { audioIn: number; audioOut: number } {
  if (!clipAudible(c)) return { audioIn: 0, audioOut: 0 }
  const lim = jlLimits(c, natural)
  const cur = jlOf(c)
  return { audioIn: Math.min(cur.audioIn, lim.maxIn), audioOut: Math.min(cur.audioOut, lim.maxOut) }
}
