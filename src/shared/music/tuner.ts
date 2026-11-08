// Chromatic tuner pitch detection (MU-7). Pure: YIN (de Cheveigne and Kawahara 2002) on one block of mono samples.
// Runs on the analysis side (never on the audio callback). Live input blocks are never persisted by this module.
export interface PitchResult {
  hz: number
  /** MIDI note number of the nearest equal-tempered note (A4 = 69 at `a4` Hz). */
  midi: number
  /** Distance from that note, -50..+50. */
  cents: number
  name: string
  /** 0..1, higher is a cleaner periodic signal. */
  confidence: number
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
export const noteName = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`

export function describePitch(hz: number, a4 = 440): { midi: number; cents: number; name: string } {
  const exact = 69 + 12 * Math.log2(hz / a4)
  const midi = Math.round(exact)
  return { midi, cents: (exact - midi) * 100, name: noteName(midi) }
}

export interface DetectOptions { minHz?: number; maxHz?: number; a4?: number; threshold?: number; minRms?: number }

/** Returns null for silence, noise or an unpitched block. A block of at least 4 periods of the lowest wanted pitch is needed. */
export function detectPitch(x: ArrayLike<number>, sr: number, o: DetectOptions = {}): PitchResult | null {
  const minHz = o.minHz ?? 50, maxHz = o.maxHz ?? 1600, threshold = o.threshold ?? 0.15, minRms = o.minRms ?? 0.003
  const n = x.length
  const tauMax = Math.min(Math.floor(sr / minHz), (n >> 1) - 1)
  const tauMin = Math.max(2, Math.floor(sr / maxHz))
  if (!(sr > 0) || tauMax <= tauMin + 2) return null
  let e = 0
  for (let i = 0; i < n; i++) { const v = x[i]; if (!Number.isFinite(v)) return null; e += v * v }
  if (Math.sqrt(e / n) < minRms) return null
  const w = n - tauMax
  const d = new Float64Array(tauMax + 1)
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0
    for (let i = 0; i < w; i++) { const diff = x[i] - x[i + tau]; sum += diff * diff }
    d[tau] = sum
  }
  // cumulative mean normalised difference
  const cm = new Float64Array(tauMax + 1)
  cm[0] = 1
  let run = 0
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run > 0 ? (d[tau] * tau) / run : 1 }
  let best = -1
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cm[tau] < threshold) {
      while (tau + 1 <= tauMax && cm[tau + 1] < cm[tau]) tau++
      best = tau
      break
    }
  }
  if (best < 0) return null
  // parabolic interpolation
  let t = best
  if (best > 1 && best < tauMax) {
    const a = cm[best - 1], b = cm[best], c = cm[best + 1]
    const den = a - 2 * b + c
    if (den !== 0) t = best + (a - c) / (2 * den)
  }
  const hz = sr / t
  const p = describePitch(hz, o.a4 ?? 440)
  return { hz, ...p, confidence: Math.max(0, Math.min(1, 1 - cm[best])) }
}
