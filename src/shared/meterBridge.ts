/**
 * Mixer meter-bridge options: what each strip meter shows (peak / RMS / VU / K-system), how fast it falls (ballistics), how
 * long the peak hold stays, and where it is tapped (post-fader, or pre-fader when the engine reports it).
 * Pure display logic on top of the per-track reports (trackMeters.ts, about 10 per second); nothing here touches the audio path
 * and nothing changes the project or an export. Stored per profile as a view preference.
 */

export type MeterMode = 'peakRms' | 'peak' | 'rms' | 'vu' | 'k20' | 'k14' | 'k12'
export type MeterBallistics = 'fast' | 'medium' | 'slow'
export type MeterHold = 'off' | '1.5s' | '3s' | 'infinite'
export type MeterTapPoint = 'post' | 'pre'

export interface MeterBridgeOptions {
  mode: MeterMode
  ballistics: MeterBallistics
  hold: MeterHold
  tap: MeterTapPoint
}

export const DEFAULT_METER_BRIDGE: MeterBridgeOptions = { mode: 'peakRms', ballistics: 'medium', hold: '1.5s', tap: 'post' }

export const METER_MODES: readonly { id: MeterMode; label: string; title: string }[] = [
  { id: 'peakRms', label: 'Peak + RMS', title: 'Sample peak bars for left and right, plus the RMS of the louder channel' },
  { id: 'peak', label: 'Peak', title: 'Sample peak bars only (dBFS)' },
  { id: 'rms', label: 'RMS', title: 'RMS bar only (dBFS), the average level' },
  { id: 'vu', label: 'VU', title: 'VU-style average: rises to 99 % in 300 ms; 0 VU = -18 dBFS RMS' },
  { id: 'k20', label: 'K-20', title: 'K-system meter for wide dynamic range (film, classical): 0 = -20 dBFS RMS' },
  { id: 'k14', label: 'K-14', title: 'K-system meter for most pop and rock mixes: 0 = -14 dBFS RMS' },
  { id: 'k12', label: 'K-12', title: 'K-system meter for broadcast: 0 = -12 dBFS RMS' }
]

export const METER_BALLISTICS: readonly { id: MeterBallistics; label: string; title: string }[] = [
  { id: 'fast', label: 'Fast', title: 'Bars fall 40 dB per second' },
  { id: 'medium', label: 'Medium', title: 'Bars fall 20 dB per second' },
  { id: 'slow', label: 'Slow', title: 'Bars fall 8 dB per second' }
]

export const METER_HOLDS: readonly { id: MeterHold; label: string; title: string }[] = [
  { id: 'off', label: 'Off', title: 'No peak hold line' },
  { id: '1.5s', label: '1.5 s', title: 'Peak hold line stays 1.5 seconds' },
  { id: '3s', label: '3 s', title: 'Peak hold line stays 3 seconds' },
  { id: 'infinite', label: 'Until reset', title: 'Peak hold line stays until the clip indicator is clicked' }
]

/** Fall rate in dB per second for each ballistics setting (attack is always instant: a new peak shows at once). */
export const RELEASE_DB_PER_SEC: Record<MeterBallistics, number> = { fast: 40, medium: 20, slow: 8 }
export const HOLD_MS: Record<MeterHold, number> = { off: 0, '1.5s': 1500, '3s': 3000, infinite: Number.POSITIVE_INFINITY }

/** 0 VU in dBFS RMS (EBU R68 alignment). */
export const VU_REFERENCE_DBFS = -18
/** VU time constant (s): a single pole reaching 99 % of a step after 300 ms. */
export const VU_TAU_S = 0.3 / Math.log(100)

const pick = <T extends string>(v: unknown, list: readonly { id: T }[], fallback: T): T =>
  typeof v === 'string' && list.some((x) => x.id === v) ? (v as T) : fallback

/** Validates stored options; unknown values fall back to the defaults. `pre` is refused unless the engine reports it. */
export function sanitizeMeterBridge(v: unknown, preAvailable = false): MeterBridgeOptions {
  const o = typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  return {
    mode: pick(o['mode'], METER_MODES, DEFAULT_METER_BRIDGE.mode),
    ballistics: pick(o['ballistics'], METER_BALLISTICS, DEFAULT_METER_BRIDGE.ballistics),
    hold: pick(o['hold'], METER_HOLDS, DEFAULT_METER_BRIDGE.hold),
    tap: o['tap'] === 'pre' && preAvailable ? 'pre' : 'post'
  }
}

/** dBFS levels a strip meters: peak per channel and RMS of the louder channel. */
export interface TapLevels { peakDbL: number; peakDbR: number; rmsDb: number }

/**
 * The levels for the chosen tap point. `pre` uses the pre-fader levels of the report; a report without them (older service, or
 * none yet) falls back to post-fader so the strip never shows an invented level.
 */
export function tapLevel(lv: TapLevels & { pre: TapLevels | null }, tap: MeterTapPoint): TapLevels {
  const src = tap === 'pre' && lv.pre ? lv.pre : lv
  return { peakDbL: src.peakDbL, peakDbR: src.peakDbR, rmsDb: src.rmsDb }
}

/** Which bars a strip shows for a mode. */
export function meterBars(mode: MeterMode): { peak: boolean; average: 'rms' | 'vu' | 'k' | null } {
  switch (mode) {
    case 'peakRms': return { peak: true, average: 'rms' }
    case 'peak': return { peak: true, average: null }
    case 'rms': return { peak: false, average: 'rms' }
    case 'vu': return { peak: false, average: 'vu' }
    default: return { peak: false, average: 'k' }
  }
}

/** K offset of a K mode (0 for the others). */
export function kOffset(mode: MeterMode): number {
  return mode === 'k20' ? 20 : mode === 'k14' ? 14 : mode === 'k12' ? 12 : 0
}

/**
 * Displayed level after ballistics: instant attack, linear fall in dB at the chosen rate. `dtMs` = time since the previous
 * displayed value. -Infinity (silence) falls like any other level until it passes the floor.
 */
export function releaseLevel(prevDb: number, nextDb: number, dtMs: number, ballistics: MeterBallistics, floorDb = -90): number {
  if (nextDb >= prevDb || !Number.isFinite(prevDb)) return nextDb
  const fallen = prevDb - (Math.max(0, dtMs) / 1000) * RELEASE_DB_PER_SEC[ballistics]
  const out = Math.max(nextDb, fallen)
  return out <= floorDb ? nextDb : out
}

/**
 * VU-style average from successive RMS reports: single pole on the linear RMS amplitude with VU_TAU_S. Each report holds the
 * RMS of the `dtMs` since the previous one, so the pole is advanced by that time. Returns dBFS (sine RMS).
 */
export function vuLevel(prevDb: number, rmsDb: number, dtMs: number): number {
  const prev = Number.isFinite(prevDb) ? 10 ** (prevDb / 20) : 0
  const x = Number.isFinite(rmsDb) ? 10 ** (rmsDb / 20) : 0
  const a = 1 - Math.exp(-Math.max(0, dtMs) / 1000 / VU_TAU_S)
  const v = prev + a * (x - prev)
  return v > 1e-5 ? 20 * Math.log10(v) : Number.NEGATIVE_INFINITY
}

/** Peak hold under the chosen hold time: a new maximum restarts it; after the hold it drops to the current level. */
export function holdLevel(prev: { db: number; at: number }, levelDb: number, now: number, hold: MeterHold): { db: number; at: number } {
  if (hold === 'off') return { db: Number.NEGATIVE_INFINITY, at: now }
  if (levelDb >= prev.db) return { db: levelDb, at: now }
  if (now - prev.at <= HOLD_MS[hold]) return prev
  return { db: levelDb, at: now }
}

/** Numeric readout for the strip: dBFS for peak/RMS, VU units, or K units. */
export function meterReadout(mode: MeterMode, db: number): string {
  if (!Number.isFinite(db)) return mode === 'vu' ? '-inf VU' : kOffset(mode) ? `-inf ${modeLabel(mode)}` : '-inf dB'
  if (mode === 'vu') return `${fmt(db - VU_REFERENCE_DBFS)} VU`
  const k = kOffset(mode)
  if (k) return `${fmt(db + k)} ${modeLabel(mode)}`
  return `${fmt(db)} dB`
}

const fmt = (x: number): string => `${x > 0 ? '+' : ''}${x.toFixed(1)}`
const modeLabel = (m: MeterMode): string => METER_MODES.find((x) => x.id === m)?.label ?? ''
