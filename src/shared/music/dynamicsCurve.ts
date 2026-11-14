/**
 * Static curves and readouts of the built-in dynamics and time effects for their editors (pure, no IO). The dynamics maths
 * is the gain computer of native/audio-service/src/Dsp.h (Fx::comp, Fx::gate, Fx::limit) without the attack/release
 * smoothing: input and output levels are in dBFS (true peak = dBTP for the limiter in true-peak mode).
 */
import { INSERT_PARAMS, fullParams, noteBeats, type InsertType } from '../audioInserts'

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** Compressor output level (dB) for a steady input level `inDb`: hard ratio above the knee, quadratic soft knee (Dsp.h comp). */
export function compressorOutDb(thresholdDb: number, ratio: number, kneeDb: number, inDb: number): number {
  const thr = clamp(thresholdDb, -60, 0), r = clamp(ratio, 1, 100), knee = clamp(kneeDb, 0, 24)
  const over = inDb - thr
  if (2 * over < -knee) return inDb
  if (knee > 0 && 2 * Math.abs(over) <= knee) return inDb + ((1 / r - 1) * (over + knee / 2) ** 2) / (2 * knee)
  return thr + over / r
}

/**
 * Gate / expander output level (dB) once the gate has closed: open above the threshold (unity), below it the level falls by
 * (ratio - 1) dB per dB under the threshold, never more than `range` (Dsp.h gate). Hold and hysteresis only change WHEN it
 * closes, not this curve.
 */
export function gateOutDb(thresholdDb: number, ratio: number, rangeDb: number, inDb: number): number {
  const thr = clamp(thresholdDb, -90, 0), r = clamp(ratio, 1, 100), range = clamp(rangeDb, -90, 0)
  if (inDb > thr) return inDb
  return inDb + Math.max(range, (inDb - thr) * (r - 1))
}

/** Limiter output level (dB): input gain, then nothing passes the ceiling (dBFS, or dBTP in true-peak mode). */
export function limiterOutDb(ceilingDb: number, inputDb: number, inDb: number): number {
  return Math.min(inDb + clamp(inputDb, -12, 24), clamp(ceilingDb, -24, 0))
}

/** Types that have a transfer curve. */
export type DynamicsType = Extract<InsertType, 'compressor' | 'gate' | 'limiter'>
export const isDynamics = (t: InsertType): t is DynamicsType => t === 'compressor' || t === 'gate' || t === 'limiter'

const idx = (t: InsertType, key: string): number => INSERT_PARAMS[t].findIndex((p) => p.key === key)

/** Output level (dB) of one dynamics insert for an input level (dB), from its parameter list (short lists get the defaults). */
export function transferDb(type: DynamicsType, params: readonly number[], inDb: number): number {
  const p = fullParams(type, [...params])
  const v = (k: string): number => p[idx(type, k)]
  if (type === 'compressor') return compressorOutDb(v('threshold'), v('ratio'), v('knee'), inDb) + clamp(v('makeup'), -24, 24)
  if (type === 'gate') return gateOutDb(v('threshold'), v('ratio'), v('range'), inDb)
  return limiterOutDb(v('ceiling'), v('input'), inDb)
}

/** `n` evenly spaced input levels from `fromDb` to `toDb` with their output levels, for drawing. */
export function transferCurve(type: DynamicsType, params: readonly number[], fromDb = -60, toDb = 0, n = 121): { inDb: number; outDb: number }[] {
  const out: { inDb: number; outDb: number }[] = []
  for (let i = 0; i < n; i++) {
    const inDb = fromDb + ((toDb - fromDb) * i) / (n - 1)
    out.push({ inDb, outDb: transferDb(type, params, inDb) })
  }
  return out
}

/** Length in ms of a note value (NOTE_VALUE_STEPS index) at `bpm` quarter notes per minute; null for no usable tempo. */
export function noteMs(note: number, bpm: number | null | undefined): number | null {
  if (!bpm || !Number.isFinite(bpm) || bpm <= 0) return null
  return (noteBeats(note) * 60000) / bpm
}

/**
 * Reverb decay drawing: level (dB, 0 = start of the tail) over time in seconds. Silent until the pre-delay, then a straight
 * line falling 60 dB over the decay time (RT60). Null below 0.2 s: the tail length then follows Size (no fixed RT60).
 */
export function reverbEnvelope(predelayMs: number, decayS: number): { t: number; db: number }[] | null {
  if (!(decayS >= 0.2)) return null
  const pre = clamp(predelayMs, 0, 200) / 1000
  return [{ t: 0, db: -60 }, { t: pre, db: -60 }, { t: pre, db: 0 }, { t: pre + decayS, db: -60 }]
}
