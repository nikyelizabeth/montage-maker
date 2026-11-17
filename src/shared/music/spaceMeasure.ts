/**
 * Acoustic Space Designer, measurement maths (FEATURE-acoustic-space-designer cp1). Pure and Electron-free.
 *
 * A room is measured by playing an exponential sine sweep (Farina) out of the interface and recording a microphone. The
 * recording is the sweep convolved with the room (plus the interface's round-trip latency); dividing its spectrum by the
 * sweep's spectrum gives the room's impulse response. Harmonic distortion of the speaker lands at negative time with an
 * exponential sweep, so it wraps to the end of the circular result and is cut off when the IR is taken from the start.
 *
 * Runs offline on the main/control side (never on the audio thread). The audio service plays the same sweep: its native
 * generator mirrors `sweepSample` exactly (double maths, stored as float) so the division uses the signal that was played.
 */

export interface SweepSpec {
  /** Lowest frequency, Hz (10..1000). */
  startHz: number
  /** Highest frequency, Hz (startHz*2 .. 0.48 * sampleRate). */
  endHz: number
  /** Sweep length in seconds (1..30). */
  seconds: number
  /** Engine sample rate, Hz (8000..192000). */
  sampleRate: number
  /** Peak level of the sweep, linear 0..1 (default 0.5 = -6 dBFS). */
  level?: number
}

/** Fade length at each end of the sweep, seconds (keeps the speaker from clicking). */
export const SWEEP_FADE_SECONDS = 0.01
export const SWEEP_DEFAULTS = { startHz: 20, endHz: 20000, seconds: 6, level: 0.5 } as const

/** Why a sweep spec cannot be played (null: fine). Untrusted input (IPC/settings) goes through this first. */
export function sweepSpecProblem(s: SweepSpec): string | null {
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  if (!num(s.sampleRate) || s.sampleRate < 8000 || s.sampleRate > 192000) return 'sample rate out of range'
  if (!num(s.seconds) || s.seconds < 1 || s.seconds > 30) return 'sweep length must be 1 to 30 seconds'
  if (!num(s.startHz) || s.startHz < 10 || s.startHz > 1000) return 'start frequency must be 10 to 1000 Hz'
  if (!num(s.endHz) || s.endHz < s.startHz * 2 || s.endHz > 0.48 * s.sampleRate) return 'end frequency out of range for this sample rate'
  if (s.level !== undefined && (!num(s.level) || s.level <= 0 || s.level > 1)) return 'level must be above 0 and at most 1'
  return null
}

export const sweepFrames = (s: SweepSpec): number => Math.round(s.seconds * s.sampleRate)

/**
 * Sample `i` of the sweep (the native generator uses this exact formula): x(t) = level * fade(t) * sin(2π f1 L (e^{t/L} − 1)),
 * L = T / ln(f2/f1), with half-cosine fades of SWEEP_FADE_SECONDS at both ends.
 */
export function sweepSample(s: SweepSpec, i: number, frames = sweepFrames(s)): number {
  const t = i / s.sampleRate
  const T = frames / s.sampleRate
  const L = T / Math.log(s.endHz / s.startHz)
  const phase = 2 * Math.PI * s.startHz * L * (Math.exp(t / L) - 1)
  const fadeN = Math.max(1, Math.round(SWEEP_FADE_SECONDS * s.sampleRate))
  let g = 1
  if (i < fadeN) g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeN)
  else if (i >= frames - fadeN) g = 0.5 - 0.5 * Math.cos((Math.PI * (frames - 1 - i)) / fadeN)
  return (s.level ?? SWEEP_DEFAULTS.level) * g * Math.sin(phase)
}

/** The whole sweep, as the audio service plays it (float32). */
export function makeSweep(s: SweepSpec): Float32Array {
  const n = sweepFrames(s)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = sweepSample(s, i, n)
  return out
}

// ---- FFT (radix 2, in place, double) -----------------------------------------------------------------------------------

const nextPow2 = (n: number): number => {
  let p = 1
  while (p < n) p *= 2
  return p
}

function fft(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      let x = re[i]!; re[i] = re[j]!; re[j] = x
      x = im[i]!; im[i] = im[j]!; im[j] = x
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2
    const ang = ((inverse ? 2 : -2) * Math.PI) / size
    const wr0 = Math.cos(ang), wi0 = Math.sin(ang)
    for (let s = 0; s < n; s += size) {
      let wr = 1, wi = 0
      for (let k = 0; k < half; k++) {
        const a = s + k, b = a + half
        const tr = re[b]! * wr - im[b]! * wi
        const ti = re[b]! * wi + im[b]! * wr
        re[b] = re[a]! - tr; im[b] = im[a]! - ti
        re[a] = re[a]! + tr; im[a] = im[a]! + ti
        const nwr = wr * wr0 - wi * wi0
        wi = wr * wi0 + wi * wr0
        wr = nwr
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] = re[i]! / n; im[i] = im[i]! / n }
}

/** Linear convolution (FFT); used by tests to build synthetic rooms and by the editor's preview. */
export function convolve(a: ArrayLike<number>, b: ArrayLike<number>): Float32Array {
  const len = a.length + b.length - 1
  const n = nextPow2(len)
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n)
  for (let i = 0; i < a.length; i++) ar[i] = a[i]!
  for (let i = 0; i < b.length; i++) br[i] = b[i]!
  fft(ar, ai, false); fft(br, bi, false)
  for (let k = 0; k < n; k++) {
    const r = ar[k]! * br[k]! - ai[k]! * bi[k]!
    ai[k] = ar[k]! * bi[k]! + ai[k]! * br[k]!
    ar[k] = r
  }
  fft(ar, ai, true)
  const out = new Float32Array(len)
  for (let i = 0; i < len; i++) out[i] = ar[i]!
  return out
}

/**
 * Regularisation of the spectral division, relative to the sweep's peak power (-60 dB). An exponential sweep's power falls
 * 3 dB per octave (about 30 dB from 20 Hz to 20 kHz), so -60 dB stays well below every band the sweep covers.
 */
export const DECONV_EPSILON = 1e-6

/**
 * The room's impulse response from a recording of the sweep: H = Y·X* / (|X|² + ε·max|X|²), `irFrames` long from time 0
 * (time 0 = the moment the sweep started playing, so the interface latency is still in front of the direct sound; see
 * `onsetFrame`). The regularisation keeps the bands the sweep did not cover from amplifying noise.
 */
export function deconvolve(sweep: ArrayLike<number>, recorded: ArrayLike<number>, irFrames: number): Float32Array {
  const n = nextPow2(sweep.length + recorded.length)
  const xr = new Float64Array(n), xi = new Float64Array(n), yr = new Float64Array(n), yi = new Float64Array(n)
  for (let i = 0; i < sweep.length; i++) xr[i] = sweep[i]!
  for (let i = 0; i < recorded.length; i++) yr[i] = recorded[i]!
  fft(xr, xi, false); fft(yr, yi, false)
  let maxP = 0
  for (let k = 0; k < n; k++) maxP = Math.max(maxP, xr[k]! * xr[k]! + xi[k]! * xi[k]!)
  const eps = DECONV_EPSILON * maxP
  for (let k = 0; k < n; k++) {
    const p = xr[k]! * xr[k]! + xi[k]! * xi[k]! + eps
    const r = (yr[k]! * xr[k]! + yi[k]! * xi[k]!) / p
    const im = (yi[k]! * xr[k]! - yr[k]! * xi[k]!) / p
    yr[k] = r; yi[k] = im
  }
  fft(yr, yi, true)
  const len = Math.max(0, Math.min(irFrames, n))
  const out = new Float32Array(len)
  for (let i = 0; i < len; i++) out[i] = yr[i]!
  return out
}

/**
 * First frame whose level reaches `thresholdDb` below the IR's peak (the direct sound), or -1 for a silent IR. Measured IRs
 * start with the round-trip latency; trimming to `onsetFrame - preRoll` removes it.
 */
export function onsetFrame(ir: ArrayLike<number>, thresholdDb = -20): number {
  let peak = 0
  for (let i = 0; i < ir.length; i++) peak = Math.max(peak, Math.abs(ir[i]!))
  if (!(peak > 0)) return -1
  const th = peak * Math.pow(10, thresholdDb / 20)
  for (let i = 0; i < ir.length; i++) if (Math.abs(ir[i]!) >= th) return i
  return -1
}

/** Peak level of a recording in dBFS (-Infinity for silence); the wizard's level check uses it. */
export function peakDb(x: ArrayLike<number>): number {
  let p = 0
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]!))
  return p > 0 ? 20 * Math.log10(p) : -Infinity
}

export type LevelVerdict = 'none' | 'low' | 'ok' | 'clipping'

/** Level check of the recorded sweep: under -50 dBFS nothing came back, under -30 too quiet, at/above -0.5 clipped. */
export function levelVerdict(db: number): LevelVerdict {
  if (!(db > -50)) return 'none'
  if (db < -30) return 'low'
  if (db >= -0.5) return 'clipping'
  return 'ok'
}
