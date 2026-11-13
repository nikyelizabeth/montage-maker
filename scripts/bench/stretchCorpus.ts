/**
 * Objective time-stretch / pitch-shift quality corpus (DAW-E9b). Synthetic only, no recorded or copyrighted audio.
 *
 * Every corpus signal is defined analytically, so an IDEAL reference exists for each condition:
 *  - speech:     formant-shaped pulse train (f0 140 Hz, harmonics weighted by resonances at 700 / 1220 / 2600 Hz) with a 4 Hz
 *                syllable envelope. Stretch reference = same voice, envelope slowed by the ratio. Pitch reference = every
 *                harmonic times 2^(st/12) (no formant preservation, which is what both measured backends were asked for).
 *  - polyphonic: C major chord (C4 E4 G4) of band-limited saw waves. Stretch reference = same chord at the target length;
 *                pitch reference = chord transposed.
 *  - transients: synthetic drum, one hit (noise burst + 80 Hz body) every 250 ms. Stretch reference = hits at the stretched
 *                times with the SAME hit shape (an ideal stretcher keeps attacks sharp); pitch reference = each hit played
 *                2^(st/12) faster at the original times.
 * Metrics (all on the mono signal, 48 kHz):
 *  - LSD: log-spectral distance in dB, STFT 2048 / hop 512 Hann, bins 50 Hz to 12 kHz, -80 dB floor (lower is better).
 *  - SC: spectral convergence ||(|Y| - |X|)|| / ||X|| over the same STFT (lower is better, 0 = identical magnitudes).
 *  - pitch: largest error in cents of the expected partials (speech f0 harmonics 1-3, chord roots) from a 64k FFT with
 *           parabolic peak interpolation over the middle of the output; not defined for the drum.
 *  - attack: share of each hit's energy inside its first 10 ms, output vs reference (100 % = as sharp as the ideal hit).
 *  - CPU: wall time of one single-threaded run, and output seconds per CPU second (x real time).
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { StretchBackend, StretchQuality } from '../../src/shared/music/stretchDsp'

export const SR = 48000
export type SignalKind = 'speech' | 'polyphonic' | 'transients'
export const SIGNALS: SignalKind[] = ['speech', 'polyphonic', 'transients']

export interface Condition { id: string; ratio: number; semitones: number }
export const CONDITIONS: Condition[] = [
  { id: '0.5x', ratio: 0.5, semitones: 0 },
  { id: '0.8x', ratio: 0.8, semitones: 0 },
  { id: '1.25x', ratio: 1.25, semitones: 0 },
  { id: '2x', ratio: 2, semitones: 0 },
  { id: '+12 st', ratio: 1, semitones: 12 },
  { id: '-12 st', ratio: 1, semitones: -12 }
]

const TWO_PI = 2 * Math.PI
const SPEECH_F0 = 140
const FORMANTS = [[700, 110, 1], [1220, 120, 0.5], [2600, 160, 0.25]] as const
const CHORD = [261.63, 329.63, 392.0]
const HIT_EVERY = 0.25

function formantGain(f: number): number {
  let g = 0
  for (const [fc, bw, a] of FORMANTS) g += a / (1 + ((f - fc) / bw) ** 2)
  return g
}

/** Additive synthesis of partials `{ f, a }` with amplitude envelope `env(t)`. */
function additive(n: number, partials: { f: number; a: number }[], env: (t: number) => number): Float32Array {
  const x = new Float32Array(n)
  for (const { f, a } of partials) {
    if (f >= SR / 2 - 200) continue
    const w = (TWO_PI * f) / SR
    // Recurrence oscillator: cheap and exact enough for a few seconds.
    let s1 = 0
    let s0 = Math.sin(w)
    const k = 2 * Math.cos(w)
    x[1]! += a * s0
    for (let i = 2; i < n; i++) {
      const s = k * s0 - s1
      s1 = s0
      s0 = s
      x[i]! += a * s
    }
  }
  for (let i = 0; i < n; i++) x[i] = x[i]! * env(i / SR)
  return x
}

function speech(n: number, timeScale: number, pitch: number): Float32Array {
  const partials: { f: number; a: number }[] = []
  for (let h = 1; h * SPEECH_F0 < 9000; h++) partials.push({ f: h * SPEECH_F0 * pitch, a: 0.12 * formantGain(h * SPEECH_F0) })
  return additive(n, partials, (t) => 0.55 + 0.45 * Math.sin(TWO_PI * 4 * (t / timeScale)))
}

function chord(n: number, pitch: number): Float32Array {
  const partials: { f: number; a: number }[] = []
  // Band limit on the ORIGINAL partial frequency, so a transposed reference has exactly the transposed partials.
  for (const f0 of CHORD) for (let h = 1; h * f0 < 10000; h++) partials.push({ f: h * f0 * pitch, a: 0.12 / h })
  return additive(n, partials, () => 1)
}

/** One drum hit, `speed` > 1 plays it faster (pitch reference). */
function hit(speed: number): Float32Array {
  const n = Math.round(0.2 * SR)
  const out = new Float32Array(n)
  let seed = 12345
  for (let i = 0; i < n; i++) {
    const t = (i * speed) / SR
    seed = (seed * 1103515245 + 12345) >>> 0
    const noise = ((seed >>> 8) / 0x800000 - 1) * Math.exp(-t / 0.006)
    const body = Math.sin(TWO_PI * 80 * t) * Math.exp(-t / 0.06)
    out[i] = 0.5 * noise + 0.6 * body
  }
  return out
}

function drums(n: number, timeScale: number, speed: number): Float32Array {
  const x = new Float32Array(n)
  const h = hit(speed)
  for (let t = 0.02 * timeScale; Math.round(t * SR) < n; t += HIT_EVERY * timeScale) {
    const at = Math.round(t * SR)
    for (let i = 0; i < h.length && at + i < n; i++) x[at + i]! += h[i]!
  }
  return x
}

/** The corpus signal of `kind`, `seconds` long, rendered at time scale `timeScale` and pitch factor `pitch`. */
export function corpusSignal(kind: SignalKind, seconds: number, timeScale = 1, pitch = 1): Float32Array {
  const n = Math.round(seconds * timeScale * SR)
  if (kind === 'speech') return speech(n, timeScale, pitch)
  if (kind === 'polyphonic') return chord(n, pitch)
  return drums(n, timeScale, pitch)
}

/** Onset times (s) of the drum hits in a signal at `timeScale`. */
export function hitTimes(seconds: number, timeScale: number): number[] {
  const out: number[] = []
  for (let t = 0.02 * timeScale; t < seconds * timeScale - 0.06; t += HIT_EVERY * timeScale) out.push(t)
  return out
}

// ---- STFT ---------------------------------------------------------------------------------------------------------------

function fftInPlace(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      let t = re[i]!; re[i] = re[j]!; re[j] = t
      t = im[i]!; im[i] = im[j]!; im[j] = t
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const ang = -TWO_PI / size
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    for (let s = 0; s < n; s += size) {
      let cr = 1
      let ci = 0
      for (let j = 0; j < size / 2; j++) {
        const a = s + j
        const b = a + size / 2
        const tr = re[b]! * cr - im[b]! * ci
        const ti = re[b]! * ci + im[b]! * cr
        re[b] = re[a]! - tr
        im[b] = im[a]! - ti
        re[a]! += tr
        im[a]! += ti
        const ncr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = ncr
      }
    }
  }
}

const FRAME = 2048
const HOP = 512
const LO_BIN = Math.ceil((50 * FRAME) / SR)
const HI_BIN = Math.floor((12000 * FRAME) / SR)

function stft(x: Float32Array, frames: number): Float64Array[] {
  const win = new Float64Array(FRAME)
  for (let i = 0; i < FRAME; i++) win[i] = 0.5 - 0.5 * Math.cos((TWO_PI * i) / FRAME)
  const out: Float64Array[] = []
  const re = new Float64Array(FRAME)
  const im = new Float64Array(FRAME)
  for (let f = 0; f < frames; f++) {
    const at = f * HOP
    for (let i = 0; i < FRAME; i++) { const j = at + i; re[i] = j < x.length ? x[j]! * win[i]! : 0; im[i] = 0 }
    fftInPlace(re, im)
    const mag = new Float64Array(HI_BIN - LO_BIN + 1)
    for (let b = LO_BIN; b <= HI_BIN; b++) mag[b - LO_BIN] = Math.hypot(re[b]!, im[b]!)
    out.push(mag)
  }
  return out
}

/** LSD (dB) and spectral convergence of `y` against reference `x` over their common length (edges trimmed by one frame). */
export function spectralDistance(y: Float32Array, x: Float32Array): { lsd: number; sc: number } {
  const len = Math.min(x.length, y.length)
  const frames = Math.max(1, Math.floor((len - FRAME) / HOP) - 2)
  const X = stft(x.subarray(HOP * 2), frames)
  const Y = stft(y.subarray(HOP * 2), frames)
  let peak = 1e-12
  for (const f of X) for (const v of f) peak = Math.max(peak, v)
  const floor = peak * 1e-4
  let lsd = 0
  let num = 0
  let den = 0
  for (let f = 0; f < frames; f++) {
    let s = 0
    const xf = X[f]!
    const yf = Y[f]!
    for (let b = 0; b < xf.length; b++) {
      const d = 20 * Math.log10(Math.max(floor, yf[b]!) / Math.max(floor, xf[b]!))
      s += d * d
      num += (yf[b]! - xf[b]!) ** 2
      den += xf[b]! ** 2
    }
    lsd += Math.sqrt(s / xf.length)
  }
  return { lsd: lsd / frames, sc: Math.sqrt(num / Math.max(den, 1e-20)) }
}

/** Frequency of the strongest peak near `expect` Hz (±60 cents) in the middle of `x`, by 64k FFT + parabolic interpolation. */
export function peakNear(x: Float32Array, expect: number): number {
  const N = 65536
  const re = new Float64Array(N)
  const im = new Float64Array(N)
  const start = Math.max(0, Math.floor(x.length / 2 - N / 2))
  const n = Math.min(N, x.length - start)
  for (let i = 0; i < n; i++) re[i] = x[start + i]! * (0.5 - 0.5 * Math.cos((TWO_PI * i) / n))
  fftInPlace(re, im)
  const mag = (b: number): number => Math.log(Math.hypot(re[b]!, im[b]!) + 1e-12)
  const lo = Math.floor((expect * 2 ** (-60 / 1200) * N) / SR)
  const hi = Math.ceil((expect * 2 ** (60 / 1200) * N) / SR)
  let best = lo
  for (let b = lo; b <= hi; b++) if (mag(b) > mag(best)) best = b
  const a = mag(best - 1)
  const b0 = mag(best)
  const c = mag(best + 1)
  const den = a - 2 * b0 + c
  const off = den === 0 ? 0 : (0.5 * (a - c)) / den
  return ((best + off) * SR) / N
}

const cents = (f: number, ref: number): number => 1200 * Math.log2(f / ref)

/** Largest pitch error (cents) of the expected partials; null for the drum. */
export function pitchError(kind: SignalKind, y: Float32Array, pitch: number): number | null {
  const expected = kind === 'speech' ? [1, 2, 3].map((h) => h * SPEECH_F0 * pitch) : kind === 'polyphonic' ? CHORD.map((f) => f * pitch) : []
  if (expected.length === 0) return null
  let worst = 0
  for (const f of expected) { const e = cents(peakNear(y, f), f); if (Math.abs(e) > Math.abs(worst)) worst = e }
  return worst
}

/** Time offset (ms) of `y` against `ref` from the cross-correlation of their energy envelopes (1/3 ms resolution, ±100 ms). */
export function offsetMs(y: Float32Array, ref: Float32Array): number {
  const D = 16
  const env = (x: Float32Array): Float64Array => {
    const e = new Float64Array(Math.floor(x.length / D))
    for (let i = 0; i < e.length; i++) { let s = 0; for (let j = 0; j < D; j++) s += x[i * D + j]! ** 2; e[i] = s }
    let m = 0
    for (const v of e) m += v / e.length
    for (let i = 0; i < e.length; i++) e[i] = e[i]! - m
    return e
  }
  const a = env(y)
  const b = env(ref)
  const n = Math.min(a.length, b.length)
  const maxLag = Math.round((0.1 * SR) / D)
  let best = 0
  let bestV = -Infinity
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let s = 0
    for (let i = Math.max(0, -lag); i < n && i + lag < n; i++) s += a[i + lag]! * b[i]!
    if (s > bestV) { bestV = s; best = lag }
  }
  return (best * D * 1000) / SR
}

/** Mean share of each hit's energy in its first 10 ms (window -2 ms .. +60 ms). */
export function attackShare(y: Float32Array, onsets: number[]): number {
  let total = 0
  for (const t of onsets) {
    const at = Math.round(t * SR)
    let early = 0
    let all = 0
    for (let i = at - Math.round(0.002 * SR); i < at + Math.round(0.06 * SR); i++) {
      if (i < 0 || i >= y.length) continue
      const e = y[i]! * y[i]!
      all += e
      if (i < at + Math.round(0.01 * SR)) early += e
    }
    total += all > 0 ? early / all : 0
  }
  return onsets.length ? total / onsets.length : 0
}

// ---- bench ----------------------------------------------------------------------------------------------------------------

export interface BenchRow {
  backend: string
  signal: SignalKind
  condition: string
  ms: number
  realtime: number
  lsd: number
  sc: number
  pitchCents: number | null
  attackPct: number | null
  /** Drum only: timing offset of the output against the reference (negative = early). */
  offsetMs: number | null
}

export interface BenchEntry { name: string; backend: StretchBackend; quality: StretchQuality }

/** Stretch one corpus signal with one backend under one condition and score it against the ideal reference. */
export function measure(e: BenchEntry, kind: SignalKind, c: Condition, seconds: number, wavDir?: string): BenchRow {
  const input = corpusSignal(kind, seconds)
  const len = input.length
  const outLen = Math.round(len * c.ratio)
  const pitch = 2 ** (c.semitones / 12)
  const job = e.backend.create({ channels: [input], map: [{ src: 0, dst: 0 }, { src: len, dst: outLen }], semitones: c.semitones, quality: e.quality, sampleRate: SR })
  const t0 = performance.now()
  while (!job.step(1 << 16)) { /* run to the end */ }
  const ms = performance.now() - t0
  const y = job.result()[0]!
  const ref = corpusSignal(kind, seconds, c.ratio, pitch)
  const { lsd, sc } = spectralDistance(y, ref)
  let attackPct: number | null = null
  let off: number | null = null
  if (kind === 'transients') {
    const on = hitTimes(seconds, c.ratio)
    attackPct = (100 * attackShare(y, on)) / Math.max(1e-9, attackShare(ref, on))
    off = offsetMs(y, ref)
  }
  if (wavDir) {
    const tag = `${kind}-${c.id.replace(/[^0-9a-z.+-]/gi, '')}`
    writeWav(join(wavDir, `${tag}-${e.name}.wav`), y)
    writeWav(join(wavDir, `${tag}-reference.wav`), ref)
  }
  return { backend: e.name, signal: kind, condition: c.id, ms, realtime: outLen / SR / (ms / 1000), lsd, sc, pitchCents: pitchError(kind, y, pitch), attackPct, offsetMs: off }
}

/** 16-bit mono WAV (comparison files for listening; written under %TEMP%, never committed). */
export function writeWav(path: string, x: Float32Array): void {
  const n = x.length
  const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i]!)) * 32767), 44 + i * 2)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, buf)
}

const fmt = (v: number | null, d: number): string => (v === null ? '—' : v.toFixed(d))

/** Markdown table of bench rows. */
export function formatTable(rows: BenchRow[]): string {
  const head = '| Signal | Condition | Backend | CPU ms | x real time | LSD dB | SC | Pitch err (cents) | Attack kept % | Offset ms |\n|---|---|---|---|---|---|---|---|---|---|'
  return [head, ...rows.map((r) => `| ${r.signal} | ${r.condition} | ${r.backend} | ${r.ms.toFixed(0)} | ${r.realtime.toFixed(0)} | ${r.lsd.toFixed(2)} | ${r.sc.toFixed(3)} | ${fmt(r.pitchCents, 1)} | ${fmt(r.attackPct, 0)} | ${fmt(r.offsetMs, 1)} |`)].join('\n')
}

/** Mean LSD / SC / CPU per backend and signal (summary table). */
export function summarize(rows: BenchRow[]): string {
  const keys = [...new Set(rows.map((r) => `${r.backend}|${r.signal}`))]
  const head = '| Backend | Signal | mean LSD dB | mean SC | worst pitch err (cents) | mean attack kept % | total CPU ms |\n|---|---|---|---|---|---|---|'
  const lines = keys.map((k) => {
    const [b, s] = k.split('|')
    const rs = rows.filter((r) => r.backend === b && r.signal === s)
    const mean = (f: (r: BenchRow) => number): number => rs.reduce((a, r) => a + f(r), 0) / rs.length
    const pe = rs.map((r) => r.pitchCents).filter((v): v is number => v !== null)
    const at = rs.map((r) => r.attackPct).filter((v): v is number => v !== null)
    const worst = pe.length ? pe.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0) : null
    return `| ${b} | ${s} | ${mean((r) => r.lsd).toFixed(2)} | ${mean((r) => r.sc).toFixed(3)} | ${fmt(worst, 1)} | ${at.length ? (at.reduce((a, v) => a + v, 0) / at.length).toFixed(0) : '—'} | ${rs.reduce((a, r) => a + r.ms, 0).toFixed(0)} |`
  })
  return [head, ...lines].join('\n')
}
