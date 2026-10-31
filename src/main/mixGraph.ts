import { dbToGain } from '../shared/montage/audio'
import { activeBands, eqOutputDb, ffmpegBand } from '../shared/montage/eq'
import type { AudioMix } from '../shared/types'

/** The limiter keeps peaks below -1 dBFS (AAC adds a little overshoot of its own). */
export const LIMIT = 0.891

const num = (n: number): string => n.toFixed(6)

/** The master EQ and the gains after the sum: EQ, then EQ output + normalization + master gain, then the limiter. */
export function masterFilters(mix: AudioMix, normalizeDb: number): string[] {
  const out = activeBands(mix.eq).map(ffmpegBand)
  out.push(`volume=${num(dbToGain(mix.master + eqOutputDb(mix.eq) + normalizeDb))}:precision=float`)
  if (mix.limiter) out.push(`alimiter=limit=${LIMIT}:level=0:latency=1:attack=5:release=50`)
  return out
}

/** The integrated loudness from an `ebur128` summary (null when silent). */
export function integratedLufs(log: string): number | null {
  const all = [...log.matchAll(/\bI:\s*(-?inf|-?[\d.]+) LUFS/g)]
  const last = all[all.length - 1]?.[1]
  if (last === undefined || last.endsWith('inf')) return null
  const v = Number(last)
  return Number.isFinite(v) && v > -70 ? v : null
}
