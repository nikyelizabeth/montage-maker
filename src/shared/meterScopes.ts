/**
 * Mastering scopes of the master output (native MeterScopes.h), carried as `loudness.scopes` while the loudness tap is on.
 * All analysis runs off the real-time thread in the audio service; this module only validates and converts the reading.
 *
 * Units: levels are dBFS of the RMS a sine of that amplitude has (a full-scale sine reads -3.01); `null` = silence.
 *   rmsL/rmsR/mid/side : flat RMS over a 600 ms window (the K-meter base: K-n reading = rms + n).
 *   vuL/vuR            : VU-style average, 99 % of the steady value after 300 ms.
 *   peakL/peakR        : sample peak (dBFS) since the previous reading.
 *   correlation        : -1..+1 (300 ms weighting), null when either channel is silent; correlationMin since reset.
 *   balance            : -1 (left only) .. +1 (right only), null when silent.
 *   bands              : 31 ISO 1/3-octave bands, 20 Hz .. 20 kHz (see SCOPE_BAND_CENTRES_HZ), dBFS, null = no energy
 *                        or above Nyquist.
 *   gonio              : (side, mid) pairs, oldest first, linear -1..+1 at full scale.
 */

export const SCOPE_BAND_COUNT = 31

/** Exact band centres in Hz: 1000 * 2^(n/3), n = -17..13. */
export const SCOPE_BAND_CENTRES_HZ: readonly number[] = Array.from({ length: SCOPE_BAND_COUNT }, (_, b) => 1000 * 2 ** ((b - 17) / 3))

export interface ScopesReading {
  rmsL: number | null
  rmsR: number | null
  mid: number | null
  side: number | null
  vuL: number | null
  vuR: number | null
  peakL: number | null
  peakR: number | null
  correlation: number | null
  correlationMin: number | null
  balance: number | null
  bands: (number | null)[]
  /** Flat list of side, mid pairs. */
  gonio: number[]
}

const LEVEL_KEYS = ['rmsL', 'rmsR', 'mid', 'side', 'vuL', 'vuR', 'peakL', 'peakR'] as const
const UNIT_KEYS = ['correlation', 'correlationMin', 'balance'] as const
const MAX_GONIO_VALUES = 2 * 1024

/** Validates a `scopes` object; anything malformed gives null (never throws). */
export function sanitizeScopes(v: unknown): ScopesReading | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const num = (x: unknown, lo: number, hi: number): number | null | undefined => {
    if (x === null || x === undefined) return null
    return typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : undefined
  }
  const out: Record<string, unknown> = {}
  for (const k of LEVEL_KEYS) {
    const x = num(o[k], -400, 100)
    if (x === undefined) return null
    out[k] = x
  }
  for (const k of UNIT_KEYS) {
    const x = num(o[k], -1, 1)
    if (x === undefined) return null
    out[k] = x
  }
  const bands = o['bands']
  if (!Array.isArray(bands) || bands.length !== SCOPE_BAND_COUNT) return null
  const cleanBands: (number | null)[] = []
  for (const b of bands) {
    const x = num(b, -400, 100)
    if (x === undefined) return null
    cleanBands.push(x)
  }
  out['bands'] = cleanBands
  const gonio = o['gonio']
  if (!Array.isArray(gonio) || gonio.length % 2 !== 0 || gonio.length > MAX_GONIO_VALUES) return null
  const cleanGonio: number[] = []
  for (const g of gonio) {
    // null = a non-finite sample reached the master (the output guard normally prevents it): drawn at the centre
    const x = num(g, -16, 16)
    if (x === undefined) return null
    cleanGonio.push(x ?? 0)
  }
  out['gonio'] = cleanGonio
  return out as unknown as ScopesReading
}

export type KScale = 12 | 14 | 20

/** K-system reading (K units, 0 = the scale's reference level) from a flat RMS in dBFS; null stays null. */
export function kMeterValue(rmsDb: number | null, scale: KScale): number | null {
  return rmsDb === null ? null : rmsDb + scale
}

/** Human label for a correlation value: "no signal", "out of phase" (< 0), "wide" (< 0.5) or "mono-safe". */
export function correlationLabel(c: number | null): 'no signal' | 'out of phase' | 'wide' | 'mono-safe' {
  if (c === null) return 'no signal'
  if (c < 0) return 'out of phase'
  if (c < 0.5) return 'wide'
  return 'mono-safe'
}

/** Short band label: "20", "1k", "1.25k", "20k" (nominal ISO names). */
export function bandLabel(b: number): string {
  const nominal = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]
  const hz = nominal[b]
  if (hz === undefined) return ''
  return hz >= 1000 ? `${hz / 1000}k` : `${hz}`
}
