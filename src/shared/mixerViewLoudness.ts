/**
 * Mixer meter bridge: the loudness block beside the Master strip. Pure display logic on top of the engine's master loudness
 * reading (MT1 `loudness` in the `meters` event: momentary / short-term / integrated LUFS, LRA, true peak per channel; MT2 adds
 * the K-meter RMS in `scopes`). Nothing here touches the audio path, the project or an export, and nothing is invented: a field
 * the engine did not report reads "—".
 */
import type { LoudnessReading } from './audioProtocol'

/** Loudness targets (LUFS integrated) with their usual true-peak ceilings (dBTP). Neutral names only. */
export type LoudnessTargetId = 'streaming' | 'podcast' | 'broadcast'
export interface LoudnessTarget { id: LoudnessTargetId; label: string; lufs: number; ceilingDbtp: number; title: string }
export const LOUDNESS_TARGETS: readonly LoudnessTarget[] = [
  { id: 'streaming', label: '-14 LUFS', lufs: -14, ceilingDbtp: -1, title: 'Music streaming: -14 LUFS integrated, true peak at most -1 dBTP' },
  { id: 'podcast', label: '-16 LUFS', lufs: -16, ceilingDbtp: -1, title: 'Podcasts and spoken word: -16 LUFS integrated, true peak at most -1 dBTP' },
  { id: 'broadcast', label: '-23 LUFS', lufs: -23, ceilingDbtp: -1, title: 'Broadcast (EBU R 128): -23 LUFS integrated, true peak at most -1 dBTP' }
]
export const DEFAULT_LOUDNESS_TARGET: LoudnessTargetId = 'streaming'

export const sanitizeLoudnessTarget = (v: unknown): LoudnessTargetId =>
  LOUDNESS_TARGETS.some((t) => t.id === v) ? (v as LoudnessTargetId) : DEFAULT_LOUDNESS_TARGET
export const loudnessTarget = (id: LoudnessTargetId): LoudnessTarget => LOUDNESS_TARGETS.find((t) => t.id === id) ?? LOUDNESS_TARGETS[0]!

/** Integrated loudness against the target: within ±1 LU is on target. */
export type TargetState = 'none' | 'under' | 'on' | 'over'

export interface LoudnessBridge {
  /** False when no reading is flowing (analysis off, engine not running, or an older service). */
  live: boolean
  momentary: string
  shortTerm: string
  integrated: string
  lra: string
  /** Louder channel's true peak (dBTP). */
  truePeak: string
  /** Integrated minus target in LU, e.g. "+1.2 LU"; "—" without an integrated reading. */
  delta: string
  target: TargetState
  /** True peak above the target's ceiling. */
  truePeakOver: boolean
  /** Bar values (LUFS / dBTP) for the meters; null when not reported. */
  bars: { momentary: number | null; shortTerm: number | null; integrated: number | null; lra: number | null; truePeak: number | null }
}

const DASH = '—'
/** A bridge value without its unit (the narrow card names the unit in its caption): "-12.8", "+0.4", "—". */
export const bridgeNumber = (v: number | null): string => num(v)
const num =(v: number | null, digits = 1): string => (v === null ? DASH : `${v > 0 ? '+' : ''}${v.toFixed(digits)}`)
const unit = (v: number | null, u: string): string => (v === null ? DASH : `${num(v)} ${u}`)
const maxOf = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b))

/** The loudness block's readout for one reading and target. A null reading (or one with the analysis off) shows every field as "—". */
export function loudnessBridge(r: LoudnessReading | null, targetId: LoudnessTargetId): LoudnessBridge {
  const t = loudnessTarget(targetId)
  const reading = r && r.on ? r : null
  const m = reading?.momentary ?? null
  const s = reading?.shortTerm ?? null
  const i = reading?.integrated ?? null
  const lra = reading?.lra ?? null
  const tp = reading ? maxOf(reading.truePeakL, reading.truePeakR) : null
  // Rounded to the shown precision first, so the state always agrees with the displayed delta.
  const d = i === null ? null : Math.round((i - t.lufs) * 10) / 10
  return {
    live: reading !== null,
    momentary: unit(m, 'LUFS'),
    shortTerm: unit(s, 'LUFS'),
    integrated: unit(i, 'LUFS'),
    lra: lra === null ? DASH : `${lra.toFixed(1)} LU`, // a range: never signed
    truePeak: unit(tp, 'dBTP'),
    delta: d === null ? DASH : `${d === 0 ? '±0.0' : num(d)} LU`,
    target: d === null ? 'none' : d > 1 ? 'over' : d < -1 ? 'under' : 'on',
    truePeakOver: tp !== null && tp > t.ceilingDbtp,
    bars: { momentary: m, shortTerm: s, integrated: i, lra, truePeak: tp }
  }
}

/** Short spoken/visible word for the target state. */
export function targetWord(s: TargetState): string {
  return s === 'over' ? 'over target' : s === 'under' ? 'under target' : s === 'on' ? 'on target' : 'no reading yet'
}
