/**
 * "Detect tempo" and "Key & chords" (NF-6). Pure: no I/O, no clock, no audio thread. Runs offline in a job on decoded mono
 * samples; the result goes to the analysis caches (`musicAnalysisStore.ts`), never to the real-time thread.
 *
 * Only the published forms allowed by the patent checklist (section E) are built here, written from the papers:
 * - Tempo and beats: half-wave-rectified spectral flux of log-compressed magnitudes as the onset strength (Masri 1996;
 *   Duxbury, Sandler & Davies 2002), autocorrelation of that envelope summed over a comb of lag multiples (Brown 1993;
 *   Scheirer 1998) with a broad log-tempo preference around 120 bpm, then pulse-train phase alignment (Goto & Muraoka
 *   1994 / Scheirer 1998 style) and a least-squares fit of the period through the aligned peaks.
 * - Key: pitch-class profile / chroma (Fujishima 1999) from spectral peaks, correlated with the 24 rotated
 *   Krumhansl-Schmuckler key profiles (Krumhansl 1990).
 * - Chords: one chroma per beat matched against binary triad and seventh templates (Fujishima 1999) by cosine similarity.
 * No polyphonic note tracking; nothing here edits pitch.
 *
 * Positions are integer sample positions at the input rate. Confidences are 0..1 (1 = clear, 0 = no evidence).
 */

/** Analyser id and version for the cache key: a new version never reads an older result. */
export const MUSIC_ANALYSER = { id: 'key-chords-tempo', version: 1 } as const

/** Detect range in bpm. A tempo outside it is reported as its half or double (the usual octave ambiguity). */
export const DETECT_MIN_BPM = 60
export const DETECT_MAX_BPM = 200
/** Longest input analysed in one pass (10 minutes); a longer file is refused rather than held in memory. */
export const MUSIC_MAX_SECONDS = 600

export const PITCH_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
export type KeyMode = 'major' | 'minor'
export const CHORD_QUALITIES = ['maj', 'min', '7', 'maj7', 'min7'] as const
export type ChordQuality = (typeof CHORD_QUALITIES)[number]

export interface TempoResult {
  bpm: number
  confidence: number
  /** Sorted sample positions of the beat grid inside the analysed audio. */
  beats: number[]
}
export interface KeyResult {
  /** Pitch class of the tonic, 0 = C .. 11 = B. */
  tonic: number
  mode: KeyMode
  confidence: number
}
export interface ChordSegment {
  startSample: number
  endSample: number
  /** Pitch class of the root (0 = C), or null for "no chord" (silence or no clear match). */
  root: number | null
  quality: ChordQuality | null
  confidence: number
}
export interface MusicDetection {
  sampleRate: number
  tempo: TempoResult | null
  key: KeyResult | null
  chords: ChordSegment[]
  /** R14-beats: onsets and bar downbeats (absent on results made before it). */
  structure?: BeatStructure
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : Number.isFinite(v) ? v : 0)

export const keyName = (k: Pick<KeyResult, 'tonic' | 'mode'>): string => `${PITCH_NAMES[k.tonic]} ${k.mode}`
export function chordName(c: Pick<ChordSegment, 'root' | 'quality'>): string {
  if (c.root === null || c.quality === null) return 'N'
  const suffix: Record<ChordQuality, string> = { maj: '', min: 'm', '7': '7', maj7: 'maj7', min7: 'm7' }
  return PITCH_NAMES[c.root] + suffix[c.quality]
}

// ---- FFT (iterative radix-2, written from the textbook Cooley-Tukey algorithm) -----------------------------------

interface FftPlan { n: number; cos: Float64Array; sin: Float64Array; rev: Uint32Array; win: Float64Array }
const plans = new Map<number, FftPlan>()
function plan(n: number): FftPlan {
  const had = plans.get(n)
  if (had) return had
  const bits = Math.round(Math.log2(n))
  const rev = new Uint32Array(n)
  for (let i = 0; i < n; i++) {
    let r = 0
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
    rev[i] = r
  }
  const cos = new Float64Array(n / 2)
  const sin = new Float64Array(n / 2)
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n)
    sin[i] = -Math.sin((2 * Math.PI * i) / n)
  }
  const win = new Float64Array(n)
  for (let i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  const p = { n, cos, sin, rev, win }
  plans.set(n, p)
  return p
}

/** In-place complex FFT of length `p.n` (a power of two). */
function fft(p: FftPlan, re: Float64Array, im: Float64Array): void {
  const n = p.n
  for (let i = 0; i < n; i++) {
    const j = p.rev[i]
    if (j > i) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const step = n / size
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = p.cos[k * step]
        const wi = p.sin[k * step]
        const a = start + k
        const b = a + half
        const xr = re[b] * wr - im[b] * wi
        const xi = re[b] * wi + im[b] * wr
        re[b] = re[a] - xr; im[b] = im[a] - xi
        re[a] += xr; im[a] += xi
      }
    }
  }
}

/**
 * Hann-windowed magnitude spectra of `x`, frame `t` centred on sample `t * hop` (zero padded at both ends). Calls `each`
 * with the magnitudes of bins 0..n/2; the array is reused between calls.
 */
function stft(x: Float32Array, n: number, hop: number, each: (t: number, mag: Float64Array) => void): number {
  const p = plan(n)
  const re = new Float64Array(n)
  const im = new Float64Array(n)
  const mag = new Float64Array(n / 2 + 1)
  const frames = Math.ceil(x.length / hop)
  for (let t = 0; t < frames; t++) {
    const from = t * hop - n / 2
    for (let i = 0; i < n; i++) {
      const s = from + i
      re[i] = s >= 0 && s < x.length ? x[s] * p.win[i] : 0
      im[i] = 0
    }
    fft(p, re, im)
    for (let k = 0; k <= n / 2; k++) mag[k] = Math.hypot(re[k], im[k])
    each(t, mag)
  }
  return frames
}

/** Averages blocks of `factor` samples (a box low-pass then decimation) to an analysis rate near 22 kHz. */
function decimate(samples: ArrayLike<number>, sampleRate: number): { x: Float32Array; factor: number; rate: number } {
  const factor = Math.max(1, Math.floor(sampleRate / 22050))
  const n = Math.floor(samples.length / factor)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let j = 0; j < factor; j++) {
      const v = samples[i * factor + j]
      s += Number.isFinite(v) ? v : 0
    }
    x[i] = s / factor
  }
  return { x, factor, rate: sampleRate / factor }
}

// ---- tempo and beats -------------------------------------------------------------------------------------------------

const ONSET_N = 1024
const ONSET_HOP = 256
const ONSET_LEAD_HOPS = 1

/** Onset strength per frame: half-wave-rectified flux of log(1 + 100|X|), minus a 0.5 s moving mean, rectified, max 1. */
function onsetEnvelope(x: Float32Array, rate: number): Float64Array {
  let prev: Float64Array | null = null
  const raw: number[] = []
  stft(x, ONSET_N, ONSET_HOP, (_t, mag) => {
    const cur = new Float64Array(mag.length)
    let flux = 0
    for (let k = 1; k < mag.length; k++) {
      cur[k] = Math.log1p(100 * mag[k])
      if (prev) {
        const d = cur[k] - prev[k]
        if (d > 0) flux += d
      }
    }
    raw.push(prev ? flux : 0)
    prev = cur
  })
  const fr = rate / ONSET_HOP
  const w = Math.max(1, Math.round(fr * 0.25))
  const out = new Float64Array(raw.length)
  let max = 0
  for (let t = 0; t < raw.length; t++) {
    let s = 0
    let c = 0
    for (let j = Math.max(0, t - w); j <= Math.min(raw.length - 1, t + w); j++) { s += raw[j]; c++ }
    const v = raw[t] - s / c
    out[t] = v > 0 ? v : 0
    if (out[t] > max) max = out[t]
  }
  if (max > 0) for (let t = 0; t < out.length; t++) out[t] /= max
  return out
}

function at(a: Float64Array, pos: number): number {
  const i = Math.floor(pos)
  if (i < 0 || i + 1 >= a.length) return i >= 0 && i < a.length ? a[i] : 0
  const f = pos - i
  return a[i] * (1 - f) + a[i + 1] * f
}

/** Broad preference for tempi near 120 bpm (log-Gaussian, one octave wide); breaks the half/double tie. */
const tempoPrior = (bpm: number): number => Math.exp(-0.5 * (Math.log2(bpm / 120) / 1.0) ** 2)

/**
 * Tempo and beat grid from the onset envelope `nov` (frame rate `fr`). Null when there are no onsets or no periodicity.
 * Returned positions are in envelope frames (fractional).
 */
function tempoFromEnvelope(nov: Float64Array, fr: number): { period: number; phase: number; count: number; confidence: number } | null {
  const T = nov.length
  let energy = 0
  for (let t = 0; t < T; t++) energy += nov[t] * nov[t]
  if (energy <= 0) return null
  const lagOf = (bpm: number): number => (60 * fr) / bpm
  const maxLag = Math.min(T - 1, Math.ceil(4 * lagOf(DETECT_MIN_BPM)) + 2)
  if (maxLag < lagOf(DETECT_MAX_BPM) * 2) return null
  const acf = new Float64Array(maxLag + 1)
  for (let L = 0; L <= maxLag; L++) {
    let s = 0
    for (let t = 0; t + L < T; t++) s += nov[t] * nov[t + L]
    acf[L] = s / energy
  }
  const comb = (bpm: number): number => {
    const L = lagOf(bpm)
    let s = 0
    for (let k = 1; k <= 4; k++) s += at(acf, k * L)
    return s * tempoPrior(bpm)
  }
  let best = DETECT_MIN_BPM
  let bestScore = -1
  const scores: number[] = []
  for (let bpm = DETECT_MIN_BPM; bpm <= DETECT_MAX_BPM + 1e-9; bpm += 0.1) {
    const s = comb(bpm)
    scores.push(s)
    if (s > bestScore) { bestScore = s; best = bpm }
  }
  for (let bpm = best - 0.1; bpm <= best + 0.1; bpm += 0.005) {
    const s = comb(bpm)
    if (s > bestScore) { bestScore = s; best = bpm }
  }
  if (!(bestScore > 0)) return null
  const sorted = [...scores].sort((a, b) => a - b)
  const median = sorted[sorted.length >> 1]
  let period = lagOf(best)

  // Pulse-train phase alignment: the phase whose comb of impulses collects the most onset strength.
  const phaseOf = (P: number): number => {
    let bestPhase = 0
    let bestSum = -1
    for (let ph = 0; ph < P; ph += 0.5) {
      let s = 0
      for (let p = ph; p < T; p += P) s += at(nov, p)
      if (s > bestSum) { bestSum = s; bestPhase = ph }
    }
    return bestPhase
  }
  let phase = phaseOf(period)

  // Refine: snap each grid beat to the strongest nearby peak (parabolic), then fit position = phase + k * period.
  const radius = Math.max(1, Math.floor(period / 6))
  const ks: number[] = []
  const ps: number[] = []
  for (let k = 0; phase + k * period < T; k++) {
    const c = Math.round(phase + k * period)
    let m = -1
    let mi = c
    for (let j = c - radius; j <= c + radius; j++) if (j > 0 && j < T - 1 && nov[j] > m) { m = nov[j]; mi = j }
    if (m < 0.1) continue
    const a = nov[mi - 1], b = nov[mi], d = nov[mi + 1]
    const den = a - 2 * b + d
    ks.push(k)
    ps.push(mi + (den < 0 ? (0.5 * (a - d)) / den : 0))
  }
  if (ks.length >= 4) {
    const n = ks.length
    const mk = ks.reduce((s, v) => s + v, 0) / n
    const mp = ps.reduce((s, v) => s + v, 0) / n
    let num = 0
    let den = 0
    for (let i = 0; i < n; i++) { num += (ks[i] - mk) * (ps[i] - mp); den += (ks[i] - mk) ** 2 }
    const fit = den > 0 ? num / den : period
    if (Math.abs(fit / period - 1) < 0.03) {
      period = fit
      phase = mp - fit * mk
      while (phase - period >= 0) phase -= period
      while (phase < 0) phase += period
    }
  }
  const count = Math.floor((T - 1 - phase) / period) + 1
  // Periodicity contrast: autocorrelation at one and two periods above the mean over all candidate lags (0 = no more
  // than chance, 1 = every onset repeats exactly), times the share of grid beats that found an onset.
  let base = 0
  let nBase = 0
  for (let L = Math.floor(lagOf(DETECT_MAX_BPM)); L <= maxLag; L++) { base += acf[L]; nBase++ }
  base /= Math.max(1, nBase)
  const peak = (at(acf, period) + at(acf, 2 * period)) / 2
  const confidence = clamp01((peak - base) / Math.max(1e-9, 1 - base)) * clamp01(ks.length / Math.max(1, count)) * (bestScore > median ? 1 : 0)
  return { period, phase, count, confidence }
}

export function detectTempo(samples: ArrayLike<number>, sampleRate: number): TempoResult | null {
  checkInput(samples, sampleRate)
  const { x, factor, rate } = decimate(samples, sampleRate)
  return tempoFrom(onsetEnvelope(x, rate), rate, factor, samples.length)
}

function tempoFrom(nov: Float64Array, rate: number, factor: number, length: number): TempoResult | null {
  const fr = rate / ONSET_HOP
  const t = tempoFromEnvelope(nov, fr)
  if (!t) return null
  // The flux of frame t peaks about one hop before the onset itself (the window centred on t already holds most of the
  // attack), measured on the click fixtures at both analysis rates; shift by that hop.
  const toSample = (frame: number): number => Math.round((frame + ONSET_LEAD_HOPS) * ONSET_HOP * factor)
  const beats: number[] = []
  for (let k = 0; k < t.count; k++) {
    const s = toSample(t.phase + k * t.period)
    if (s >= 0 && s < length && (beats.length === 0 || s > beats[beats.length - 1])) beats.push(s)
  }
  const bpm = Math.round(((60 * fr) / t.period) * 100) / 100
  if (!(bpm >= DETECT_MIN_BPM / 1.05 && bpm <= DETECT_MAX_BPM * 1.05)) return null
  return { bpm, confidence: Math.round(t.confidence * 1000) / 1000, beats }
}

// ---- onsets and downbeats (R14-beats) -----------------------------------------------------------------------------------

export interface BeatStructure {
  /** Sorted onset sample positions (peaks of the same onset strength the tempo uses). */
  onsets: number[]
  /** Beats per bar the downbeats were computed for. */
  beatsPerBar: number
  /** Sorted sample positions of every bar's first beat (a subset of the tempo beats). Empty without a tempo. */
  downbeats: number[]
  /** 0..1: how much stronger the chosen downbeat phase is than the average phase. 0 = no preference. */
  downbeatConfidence: number
}

/** Local maxima of the onset strength above `threshold`, at least `minGapFrames` apart (the stronger one wins). */
function pickOnsetPeaks(nov: Float64Array, threshold: number, minGapFrames: number): number[] {
  const out: number[] = []
  for (let t = 1; t < nov.length - 1; t++) {
    const v = nov[t]
    if (v < threshold || v < nov[t - 1] || v <= nov[t + 1]) continue
    const last = out.length ? out[out.length - 1] : -1
    if (last >= 0 && t - last < minGapFrames) {
      if (v > nov[last]) out[out.length - 1] = t
      continue
    }
    out.push(t)
  }
  return out
}

/**
 * Onsets and bar downbeats of mono `samples`. Downbeats group the detected `beats` in `beatsPerBar` and pick the phase
 * whose beats carry the largest mean onset strength (an accent on beat 1; no timbre or harmony model). `beats` come
 * from `detectTempo`, or are the user's corrected grid; with none, only onsets are returned.
 */
export function detectBeatStructure(samples: ArrayLike<number>, sampleRate: number, beats: readonly number[] | null, beatsPerBar = 4): BeatStructure {
  checkInput(samples, sampleRate)
  const bpb = Math.max(1, Math.min(16, Math.floor(beatsPerBar)))
  const { x, factor, rate } = decimate(samples, sampleRate)
  const nov = onsetEnvelope(x, rate)
  const fr = rate / ONSET_HOP
  const toSample = (frame: number): number => Math.round((frame + ONSET_LEAD_HOPS) * ONSET_HOP * factor)
  const onsets = pickOnsetPeaks(nov, 0.15, Math.max(1, Math.round(fr * 0.05))).map(toSample).filter((s) => s >= 0 && s < samples.length)
  const none = { onsets, beatsPerBar: bpb, downbeats: [] as number[], downbeatConfidence: 0 }
  if (!beats || beats.length < bpb) return none
  const strength = (s: number): number => {
    const c = Math.round(s / (ONSET_HOP * factor)) - ONSET_LEAD_HOPS
    let m = 0
    for (let j = c - 2; j <= c + 2; j++) if (j >= 0 && j < nov.length && nov[j] > m) m = nov[j]
    return m
  }
  const sum = new Array<number>(bpb).fill(0)
  const cnt = new Array<number>(bpb).fill(0)
  beats.forEach((b, i) => { sum[i % bpb] += strength(b); cnt[i % bpb]++ })
  const mean = sum.map((s, i) => (cnt[i] ? s / cnt[i] : 0))
  let phase = 0
  for (let i = 1; i < bpb; i++) if (mean[i] > mean[phase] + 1e-9) phase = i
  const avg = mean.reduce((a, b) => a + b, 0) / bpb
  const downbeatConfidence = bpb === 1 || !(mean[phase] > 0) ? 0 : clamp01((mean[phase] - avg) / mean[phase])
  const downbeats = beats.filter((_b, i) => i % bpb === phase)
  return { onsets, beatsPerBar: bpb, downbeats, downbeatConfidence: Math.round(downbeatConfidence * 1000) / 1000 }
}

// ---- chroma, key and chords -------------------------------------------------------------------------------------------

const CHROMA_N = 4096
const CHROMA_HOP = 2048
const CHROMA_FMIN = 65
const CHROMA_FMAX = 2100

/** Chroma per frame (12 values each): magnitude of every spectral peak in 65..2100 Hz added to its nearest pitch class. */
function chromaFrames(x: Float32Array, rate: number): Float64Array[] {
  const out: Float64Array[] = []
  const kMin = Math.max(2, Math.floor((CHROMA_FMIN * CHROMA_N) / rate))
  const kMax = Math.min(CHROMA_N / 2 - 1, Math.ceil((CHROMA_FMAX * CHROMA_N) / rate))
  stft(x, CHROMA_N, CHROMA_HOP, (_t, mag) => {
    const c = new Float64Array(12)
    let peak = 0
    for (let k = kMin; k <= kMax; k++) if (mag[k] > peak) peak = mag[k]
    const floor = peak * 0.01
    for (let k = kMin; k <= kMax; k++) {
      const m = mag[k]
      if (m <= floor || m <= mag[k - 1] || m < mag[k + 1]) continue
      const a = mag[k - 1], d = mag[k + 1]
      const den = a - 2 * m + d
      const kk = k + (den < 0 ? (0.5 * (a - d)) / den : 0)
      const f = (kk * rate) / CHROMA_N
      const midi = 69 + 12 * Math.log2(f / 440)
      const pc = ((Math.round(midi) % 12) + 12) % 12
      c[pc] += m
    }
    out.push(c)
  })
  return out
}

/** Krumhansl & Kessler probe-tone profiles as published in Krumhansl (1990), index 0 = tonic. */
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

function pearson(a: ArrayLike<number>, b: (i: number) => number): number {
  let ma = 0, mb = 0
  for (let i = 0; i < 12; i++) { ma += a[i]; mb += b(i) }
  ma /= 12; mb /= 12
  let num = 0, da = 0, db = 0
  for (let i = 0; i < 12; i++) {
    const x = a[i] - ma, y = b(i) - mb
    num += x * y; da += x * x; db += y * y
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0
}

/** Key from a 12-bin chroma: the best of the 24 rotated profiles. Confidence = correlation x margin over the runner-up. */
export function keyFromChroma(chroma: ArrayLike<number>): KeyResult | null {
  let total = 0
  for (let i = 0; i < 12; i++) total += chroma[i]
  if (!(total > 0)) return null
  const scored: { tonic: number; mode: KeyMode; r: number }[] = []
  for (let tonic = 0; tonic < 12; tonic++) {
    scored.push({ tonic, mode: 'major', r: pearson(chroma, (i) => KS_MAJOR[(i - tonic + 12) % 12]) })
    scored.push({ tonic, mode: 'minor', r: pearson(chroma, (i) => KS_MINOR[(i - tonic + 12) % 12]) })
  }
  scored.sort((a, b) => b.r - a.r)
  const [first, second] = scored
  const confidence = clamp01(first.r) * clamp01((first.r - second.r) / 0.1)
  return { tonic: first.tonic, mode: first.mode, confidence: Math.round(confidence * 1000) / 1000 }
}

const TEMPLATE_STEPS: Record<ChordQuality, number[]> = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10] }
/** Seventh templates must beat a triad clearly: a triad's partials (e.g. a 3rd harmonic) should not read as a seventh. */
const SEVENTH_BIAS = 0.96

/** Best binary template for a 12-bin chroma by cosine similarity; null root when there is nothing to match. */
export function chordFromChroma(c: ArrayLike<number>): { root: number | null; quality: ChordQuality | null; score: number } {
  let norm = 0
  for (let i = 0; i < 12; i++) norm += c[i] * c[i]
  if (!(norm > 0)) return { root: null, quality: null, score: 0 }
  norm = Math.sqrt(norm)
  let best = { root: null as number | null, quality: null as ChordQuality | null, score: 0 }
  for (const q of CHORD_QUALITIES) {
    const steps = TEMPLATE_STEPS[q]
    for (let root = 0; root < 12; root++) {
      let dot = 0
      for (const s of steps) dot += c[(root + s) % 12]
      let score = dot / (norm * Math.sqrt(steps.length))
      if (steps.length > 3) score *= SEVENTH_BIAS
      if (score > best.score) best = { root, quality: q, score }
    }
  }
  return best
}

/** Below this cosine a segment is "no chord". */
const CHORD_MIN_SCORE = 0.6
/** Segment energy below this share of the loudest segment's is silence ("no chord"). */
const CHORD_MIN_ENERGY = 0.02

/**
 * Chords per beat (or per half second without a beat grid), adjacent equal chords merged. `bounds` are sample positions
 * at `sampleRate`; `frames` are chroma frames at `CHROMA_HOP * factor` samples apart.
 */
function chordsFrom(frames: Float64Array[], factor: number, length: number, sampleRate: number, beats: number[] | null): ChordSegment[] {
  const step = CHROMA_HOP * factor
  let bounds: number[]
  if (beats && beats.length >= 2) {
    bounds = [0, ...beats.filter((b) => b > 0), length]
  } else {
    bounds = []
    const half = Math.max(1, Math.round(sampleRate / 2))
    for (let s = 0; s < length; s += half) bounds.push(s)
    bounds.push(length)
  }
  const segs: { start: number; end: number; chroma: Float64Array; energy: number }[] = []
  for (let i = 0; i + 1 < bounds.length; i++) {
    const start = bounds[i], end = bounds[i + 1]
    if (end <= start) continue
    const c = new Float64Array(12)
    const from = Math.max(0, Math.ceil(start / step))
    const to = Math.min(frames.length - 1, Math.ceil(end / step) - 1)
    for (let t = from; t <= to; t++) for (let p = 0; p < 12; p++) c[p] += frames[t][p]
    let e = 0
    for (let p = 0; p < 12; p++) e += c[p]
    segs.push({ start, end, chroma: c, energy: to >= from ? e / (to - from + 1) : 0 })
  }
  const maxEnergy = segs.reduce((m, s) => Math.max(m, s.energy), 0)
  const out: (ChordSegment & { n: number; sum: number })[] = []
  for (const s of segs) {
    const m = s.energy > maxEnergy * CHORD_MIN_ENERGY ? chordFromChroma(s.chroma) : { root: null, quality: null, score: 0 }
    const none = m.score < CHORD_MIN_SCORE
    const root = none ? null : m.root
    const quality = none ? null : m.quality
    const prev = out[out.length - 1]
    if (prev && prev.root === root && prev.quality === quality) {
      prev.endSample = s.end
      prev.n++
      prev.sum += m.score
    } else out.push({ startSample: s.start, endSample: s.end, root, quality, confidence: 0, n: 1, sum: m.score })
  }
  return out.map(({ n, sum, ...seg }) => ({ ...seg, confidence: seg.root === null ? 0 : Math.round(clamp01(sum / n) * 1000) / 1000 }))
}

export function detectKey(samples: ArrayLike<number>, sampleRate: number): KeyResult | null {
  checkInput(samples, sampleRate)
  const { x, rate } = decimate(samples, sampleRate)
  return keyFromChroma(sumChroma(chromaFrames(x, rate)))
}

function sumChroma(frames: Float64Array[]): Float64Array {
  const c = new Float64Array(12)
  for (const f of frames) for (let p = 0; p < 12; p++) c[p] += f[p]
  return c
}

function checkInput(samples: ArrayLike<number>, sampleRate: number): void {
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 384000) throw new Error('sample rate is not supported')
  if (samples.length > MUSIC_MAX_SECONDS * sampleRate) throw new Error(`This file is too long to analyse (limit ${MUSIC_MAX_SECONDS / 60} minutes).`)
}

/** Tempo, beats, key and chords of mono `samples` (values in -1..1). Same input, same output. */
export function detectMusic(samples: ArrayLike<number>, sampleRate: number): MusicDetection {
  checkInput(samples, sampleRate)
  const { x, factor, rate } = decimate(samples, sampleRate)
  const tempo = tempoFrom(onsetEnvelope(x, rate), rate, factor, samples.length)
  const frames = chromaFrames(x, rate)
  const key = keyFromChroma(sumChroma(frames))
  const chords = chordsFrom(frames, factor, samples.length, sampleRate, tempo && tempo.confidence > 0.05 ? tempo.beats : null)
  const structure = detectBeatStructure(samples, sampleRate, tempo && tempo.confidence > 0.05 ? tempo.beats : null)
  return { sampleRate, tempo, key, chords, structure }
}
