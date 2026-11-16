import { INSERT_PARAMS, MB_MAX_BANDS, fullParams, mbBandParam, type MusicInsert } from '../../../../../shared/audioInserts'

/**
 * Multiband compressor editor model (native native/audio-service/src/Multiband.h). Pure: which controls apply to the chosen
 * band count, the crossovers the engine actually uses (it keeps them ascending, at least 1.2x apart and below 0.45 x the
 * sample rate), and the per-band settings for the band drawing and its one-line readout.
 */

/** Smallest ratio between two neighbouring crossovers (native mbSplits). */
export const MB_SPLIT_STEP = 1.2

/** Band count 3..5 from the stored value (native mbBands). */
export function mbBandCount(params: readonly number[]): number {
  return Math.min(MB_MAX_BANDS, Math.max(3, Math.round(Math.min(5, Math.max(3, params[0] ?? 3)))))
}

/** The crossover frequencies (Hz) the engine uses at `rate` Hz: bands - 1 of them, mirroring native mbSplits. */
export function mbCrossovers(params: readonly number[], rate = 48000): number[] {
  const splits = mbBandCount(params) - 1
  const top = 0.45 * rate
  const f: number[] = []
  for (let k = 0; k < splits; k++) {
    let v = Math.min(20000, Math.max(20, params[1 + k] ?? 20))
    if (k > 0) v = Math.max(v, f[k - 1]! * MB_SPLIT_STEP)
    f.push(Math.min(v, top / MB_SPLIT_STEP ** (splits - 1 - k)))
  }
  return f
}

/** True when the control `key` has no effect with the insert's band count (crossovers and bands above it). */
export function mbParamUnused(ins: Pick<MusicInsert, 'type' | 'params'>, key: string): boolean {
  if (ins.type !== 'multiband') return false
  const bands = mbBandCount(fullParams('multiband', ins.params))
  const x = /^x(\d)$/.exec(key)
  if (x) return Number(x[1]) > bands - 1
  const b = /^b(\d)/.exec(key)
  return b ? Number(b[1]) > bands : false
}

export interface MbBandView {
  /** 1-based band number. */
  n: number
  /** Edges in Hz (first band from 20 Hz, last to 20 kHz). */
  lo: number
  hi: number
  threshold: number
  ratio: number
  gain: number
}

/** Each used band with its edges and settings, low to high. */
export function mbBandViews(ins: Pick<MusicInsert, 'params'>, rate = 48000): MbBandView[] {
  const p = fullParams('multiband', ins.params)
  const xs = mbCrossovers(p, rate)
  const edges = [20, ...xs, 20000]
  return edges.slice(0, -1).map((lo, i) => {
    const b = mbBandParam(i + 1)
    return { n: i + 1, lo, hi: edges[i + 1]!, threshold: p[b]!, ratio: p[b + 1]!, gain: p[b + 4]! }
  })
}

const hz = (f: number): string => (f >= 1000 ? `${Number((f / 1000).toFixed(f >= 10000 ? 0 : 1))} kHz` : `${Math.round(f)} Hz`)

/** "3 bands: 20 Hz–150 Hz 2:1, 150 Hz–1.5 kHz 2:1, 1.5 kHz–20 kHz off" (ratio 1 = the band is not compressed). */
export function mbReadout(ins: Pick<MusicInsert, 'params'>): string {
  const v = mbBandViews(ins)
  return `${v.length} bands: ${v.map((b) => `${hz(b.lo)}–${hz(b.hi)} ${b.ratio <= 1 ? 'off' : `${Number(b.ratio.toFixed(1))}:1`}`).join(', ')}`
}

/** Look-ahead in ms (a latency the engine reports to plugin delay compensation). */
export function mbLookaheadMs(ins: Pick<MusicInsert, 'params'>): number {
  const i = INSERT_PARAMS.multiband.findIndex((s) => s.key === 'lookahead')
  return fullParams('multiband', ins.params)[i] ?? 0
}
