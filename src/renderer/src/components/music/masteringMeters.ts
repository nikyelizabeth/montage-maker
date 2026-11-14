/**
 * Live master meter readings for the mastering panel (R12b-master-ui).
 * Peak comes from every meters event; loudness only while the engine tap is on
 * (no mock values — empty when absent).
 */
import type { LoudnessReading } from '../../../../shared/audioProtocol'
import { sanitizeLoudness } from '../../../../shared/audioProtocol'

export interface MasteringMeterSnapshot {
  /** Linear peak 0..1 from the engine outputPeak. */
  outputPeak: number
  /** Peak in dBFS; -Infinity when silent. */
  peakDb: number
  /** Sanitised loudness object when the tap is on; otherwise null. */
  loudness: LoudnessReading | null
}

export const EMPTY_MASTERING_METERS: MasteringMeterSnapshot = {
  outputPeak: 0,
  peakDb: -Infinity,
  loudness: null
}

export function peakToDb(peak: number): number {
  return peak > 0.00001 ? 20 * Math.log10(peak) : -Infinity
}

/** Pulls only real fields from a meters payload; never invents LUFS. */
export function masteringMetersFromEvent(m: unknown): MasteringMeterSnapshot {
  if (typeof m !== 'object' || m === null) return EMPTY_MASTERING_METERS
  const o = m as Record<string, unknown>
  const peak = typeof o['outputPeak'] === 'number' && Number.isFinite(o['outputPeak']) ? Math.max(0, o['outputPeak']) : 0
  return {
    outputPeak: peak,
    peakDb: peakToDb(peak),
    loudness: sanitizeLoudness(o['loudness'])
  }
}

export function formatPeakDb(db: number): string {
  if (db === -Infinity || !Number.isFinite(db)) return '−∞ dB'
  return `${db.toFixed(1)} dB`
}

export function formatLufs(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  return `${v.toFixed(1)} LUFS`
}
