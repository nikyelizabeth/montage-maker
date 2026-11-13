/**
 * Magnitude response of the built-in parametric EQ (insert type `parametricEq`) for its editor curve. Pure: no UI, no IO.
 * Uses the same filter design as the engine (native/audio-service/src/BuiltinEq.h + Bq in Dsp.h): RBJ cookbook bell / shelf /
 * notch biquads, Butterworth high-/low-pass of order slope/6 (a first-order stage for odd orders), and the same frequency
 * clamp (10 Hz .. 0.45 x sample rate). The curve shows the settled response; the engine's 20 ms parameter glides are not drawn.
 *
 * Parameter layout (INSERT_PARAMS.parametricEq): band b = 0..5 at 4b: shape (0 off, 1 bell, 2 low shelf, 3 high shelf,
 * 4 notch), frequency Hz, gain dB, Q; 24 high-pass slope dB/oct, 25 high-pass Hz, 26 low-pass slope, 27 low-pass Hz,
 * 28 output gain dB. All results in dB.
 */
import { PEQ_BANDS, PEQ_SLOPES } from '../audioInserts'

/** Normalised biquad (a0 = 1). */
export interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

const TAU = 6.283185307179586
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
const w0 = (f: number, rate: number): number => (TAU * clamp(f, 10, 0.45 * rate)) / rate
const norm = (B0: number, B1: number, B2: number, A0: number, A1: number, A2: number): Biquad => ({ b0: B0 / A0, b1: B1 / A0, b2: B2 / A0, a1: A1 / A0, a2: A2 / A0 })

export function peakCoefs(f: number, gDb: number, q: number, rate: number): Biquad {
  const A = 10 ** (gDb / 40), w = w0(f, rate), c = Math.cos(w), al = Math.sin(w) / (2 * Math.max(q, 0.05))
  return norm(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A)
}
export function lowShelfCoefs(f: number, gDb: number, q: number, rate: number): Biquad {
  const A = 10 ** (gDb / 40), w = w0(f, rate), c = Math.cos(w), al = Math.sin(w) / (2 * Math.max(q, 0.05)), s = 2 * Math.sqrt(A) * al
  return norm(A * (A + 1 - (A - 1) * c + s), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - s), A + 1 + (A - 1) * c + s, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - s)
}
export function highShelfCoefs(f: number, gDb: number, q: number, rate: number): Biquad {
  const A = 10 ** (gDb / 40), w = w0(f, rate), c = Math.cos(w), al = Math.sin(w) / (2 * Math.max(q, 0.05)), s = 2 * Math.sqrt(A) * al
  return norm(A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s), A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s)
}
export function notchCoefs(f: number, q: number, rate: number): Biquad {
  const w = w0(f, rate), c = Math.cos(w), al = Math.sin(w) / (2 * Math.max(q, 0.05))
  return norm(1, -2 * c, 1, 1 + al, -2 * c, 1 - al)
}

/** Magnitude in dB of a biquad at `f` Hz. */
export function biquadDb(bq: Biquad, f: number, rate: number): number {
  const w = (TAU * f) / rate
  const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w)
  const nr = bq.b0 + bq.b1 * c1 + bq.b2 * c2, ni = -bq.b1 * s1 - bq.b2 * s2
  const dr = 1 + bq.a1 * c1 + bq.a2 * c2, di = -bq.a1 * s1 - bq.a2 * s2
  return 10 * Math.log10((nr * nr + ni * ni) / Math.max(1e-300, dr * dr + di * di))
}

/** Nearest allowed slope (dB/oct), like the engine's peqSlope. */
export function peqSlope(v: number): number {
  let best = 0
  for (const a of PEQ_SLOPES) if (Math.abs(v - a) < Math.abs(v - best)) best = a
  return best
}

/** The stages of a Butterworth high-/low-pass of `slope` dB/oct at `fc` (empty when off). */
export function passStages(high: boolean, slope: number, fc: number, rate: number): Biquad[] {
  const order = peqSlope(slope) / 6
  if (order === 0) return []
  const odd = order % 2 === 1
  const out: Biquad[] = []
  if (odd) {
    const K = Math.tan(0.5 * w0(fc, rate))
    out.push(high ? norm(1, -1, 0, 1 + K, K - 1, 0) : norm(K, K, 0, 1 + K, K - 1, 0))
  }
  for (let i = 0; i < Math.floor(order / 2); i++) {
    const phi = odd ? ((i + 1) * Math.PI) / order : ((2 * i + 1) * Math.PI) / (2 * order)
    const q = 1 / (2 * Math.cos(phi))
    const w = w0(fc, rate), c = Math.cos(w), al = Math.sin(w) / (2 * q)
    out.push(high ? norm((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al) : norm((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al))
  }
  return out
}

export interface PeqBand { shape: number; freq: number; gain: number; q: number }

/** Band `b` (0..5) of a full parametricEq parameter list. */
export function peqBand(params: readonly number[], b: number): PeqBand {
  return { shape: Math.round(clamp(params[4 * b] ?? 0, 0, 4)), freq: clamp(params[4 * b + 1] ?? 1000, 20, 20000), gain: clamp(params[4 * b + 2] ?? 0, -24, 24), q: clamp(params[4 * b + 3] ?? 1, 0.1, 18) }
}

/** The band's biquad, or null when the band is off. */
export function bandCoefs(band: PeqBand, rate: number): Biquad | null {
  switch (band.shape) {
    case 1: return peakCoefs(band.freq, band.gain, band.q, rate)
    case 2: return lowShelfCoefs(band.freq, band.gain, band.q, rate)
    case 3: return highShelfCoefs(band.freq, band.gain, band.q, rate)
    case 4: return notchCoefs(band.freq, band.q, rate)
    default: return null
  }
}

/** Response in dB of one band at `f` (0 when off). */
export const bandDb = (band: PeqBand, f: number, rate: number): number => {
  const bq = bandCoefs(band, rate)
  return bq ? biquadDb(bq, f, rate) : 0
}

/** Total response in dB of a parametricEq parameter list at `f` Hz: bands + high-pass + low-pass + output gain. */
export function peqResponseDb(params: readonly number[], f: number, rate: number): number {
  let db = clamp(params[28] ?? 0, -24, 24)
  for (let b = 0; b < PEQ_BANDS; b++) db += bandDb(peqBand(params, b), f, rate)
  for (const st of passStages(true, params[24] ?? 0, clamp(params[25] ?? 30, 10, 22000), rate)) db += biquadDb(st, f, rate)
  for (const st of passStages(false, params[26] ?? 0, clamp(params[27] ?? 18000, 10, 22000), rate)) db += biquadDb(st, f, rate)
  return db
}

/** `n` frequencies spaced evenly on a log scale from `lo` to `hi` Hz (the editor's x axis). */
export function logFreqs(n: number, lo = 20, hi = 20000): number[] {
  const k = Math.max(2, Math.floor(n))
  return Array.from({ length: k }, (_, i) => lo * (hi / lo) ** (i / (k - 1)))
}
