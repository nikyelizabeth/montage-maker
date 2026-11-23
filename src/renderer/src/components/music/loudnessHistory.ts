/**
 * MIX-v3-meters-loudness (Mixer V3.2 Top-30 item 14; boards MixerV3.png, MixerV3-mastering.png): master loudness history.
 *
 * Pure model plus a small renderer-side store. The history is the engine's own short-term loudness (3 s, LUFS) taken from the
 * `meters` events the loudness analysis already sends (MT1/MT2; `music.masteringScopes`). It is sampled at most once per
 * SAMPLE_MS and keeps the last HISTORY_POINTS samples (two minutes). Nothing is invented: a reading with the analysis off, or
 * without a short-term value, adds no point. View state only, memory only: never in the project, never changes the sound.
 */
import { sanitizeLoudness, type LoudnessReading } from '../../../../shared/audioProtocol'

export const SAMPLE_MS = 1000
export const HISTORY_POINTS = 120
/** Sparkline range (LUFS): quieter values sit on the floor, louder values on the ceiling. */
export const SPARK_FLOOR = -36
export const SPARK_CEIL = 0

export interface LoudnessPoint { at: number; lufs: number }
export interface LoudnessHistory { points: readonly LoudnessPoint[]; /** Latest reading (any, even without a point). */ last: LoudnessReading | null }

export const EMPTY_HISTORY: LoudnessHistory = { points: [], last: null }

/**
 * Adds one engine reading. A reading whose analysis is off, or without a short-term value, only updates `last`. A new analysis
 * run (integrated back to null after a value, i.e. the meter was reset) starts a fresh history.
 */
export function pushLoudness(h: LoudnessHistory, r: LoudnessReading | null, at: number): LoudnessHistory {
  const restarted = r !== null && r.on && r.integrated === null && h.last?.on === true && h.last.integrated !== null
  const base = restarted ? [] : h.points
  if (r === null || !r.on || r.shortTerm === null || !Number.isFinite(r.shortTerm)) {
    return restarted ? { points: base, last: r } : r === h.last ? h : { points: base, last: r }
  }
  const prev = base[base.length - 1]
  if (prev && at - prev.at < SAMPLE_MS && at >= prev.at) return { points: base, last: r }
  const next = [...base, { at, lufs: r.shortTerm }]
  return { points: next.length > HISTORY_POINTS ? next.slice(next.length - HISTORY_POINTS) : next, last: r }
}

/** SVG polyline points for a sparkline of `w` × `h`; newest point at the right edge, one slot per sample. "" with < 2 points. */
export function sparkPoints(points: readonly LoudnessPoint[], w: number, h: number): string {
  if (points.length < 2) return ''
  const step = w / (HISTORY_POINTS - 1)
  const x0 = w - step * (points.length - 1)
  const y = (v: number): number => {
    const c = Math.max(SPARK_FLOOR, Math.min(SPARK_CEIL, v))
    return h - ((c - SPARK_FLOOR) / (SPARK_CEIL - SPARK_FLOOR)) * h
  }
  return points.map((p, i) => `${(x0 + i * step).toFixed(1)},${y(p.lufs).toFixed(1)}`).join(' ')
}

// ---- store (one per renderer; subscribes to the engine meters only while someone draws the history) ----

type MetersSource = (cb: (m: unknown) => void) => () => void

let history: LoudnessHistory = EMPTY_HISTORY
const subs = new Set<() => void>()
let stopSource: (() => void) | null = null
let source: MetersSource | null = null
let now: () => number = () => Date.now()

function emit(): void {
  for (const f of subs) f()
}

/** Where readings come from (the app wires `onAudioMeters`; tests pass their own source and clock). */
export function setLoudnessSource(s: MetersSource, clock?: () => number): void {
  stopSource?.()
  stopSource = null
  source = s
  if (clock) now = clock
  if (subs.size > 0) start()
}

function start(): void {
  if (stopSource || !source) return
  stopSource = source((m) => {
    const o = typeof m === 'object' && m !== null ? (m as Record<string, unknown>) : {}
    const next = pushLoudness(history, sanitizeLoudness(o['loudness']), now())
    if (next === history) return
    history = next
    emit()
  })
}

export function subscribeLoudnessHistory(f: () => void): () => void {
  subs.add(f)
  start()
  return () => {
    subs.delete(f)
    if (subs.size === 0) {
      stopSource?.()
      stopSource = null
    }
  }
}

export const loudnessHistoryNow = (): LoudnessHistory => history

/** Clears the drawn history (view only; the engine's integrated loudness is reset by the analysis itself). */
export function clearLoudnessHistory(): void {
  history = { points: [], last: history.last }
  emit()
}
