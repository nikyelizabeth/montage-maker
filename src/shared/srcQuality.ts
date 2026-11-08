/**
 * Sample-rate conversion quality (ME-6) for decoding sources to the project rate. FFmpeg swr does the conversion.
 * - `highest`: the long-standing default (filter 64 taps, 2^14 phases, cutoff 0.97), meant for export, bounce and freeze.
 * - `fast`: a shorter filter for live preview of many tracks at high project rates.
 * Default is `highest`, so nothing changes unless the setting is chosen.
 */
export type SrcQuality = 'fast' | 'highest'

export const SRC_QUALITIES: readonly SrcQuality[] = ['fast', 'highest']
export const DEFAULT_SRC_QUALITY: SrcQuality = 'highest'

const FILTERS: Record<SrcQuality, { filterSize: number; phaseShift: number; cutoff: number }> = {
  fast: { filterSize: 16, phaseShift: 10, cutoff: 0.9 },
  highest: { filterSize: 64, phaseShift: 14, cutoff: 0.97 }
}

export const isSrcQuality = (v: unknown): v is SrcQuality => v === 'fast' || v === 'highest'

/** The `-af` aresample expression for a quality (an unknown value falls back to the default). */
export function resampleFilter(q: SrcQuality | undefined): string {
  const f = FILTERS[isSrcQuality(q) ? q : DEFAULT_SRC_QUALITY]
  return `aresample=resampler=swr:filter_size=${f.filterSize}:phase_shift=${f.phaseShift}:cutoff=${f.cutoff}`
}
