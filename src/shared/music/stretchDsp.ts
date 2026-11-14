/**
 * Time-stretch and pitch shift DSP (DAW-E9). Pure and Electron-free: works on Float32 channel arrays, no I/O.
 *
 * Backend contract (planning/roadmap/DECISION-2026-11-06-licensing-split.md section 3): ONE interface (`StretchBackend`),
 * backends are chosen by id at build/run time and project data never names a backend (a clip stores ratio, semitones,
 * quality and warp markers only). The shipped default is `mirage`, our own implementation (no third-party code):
 *  - draft:  WSOLA, ~21 ms frames, small search (fast, fine for speech and single voices).
 *  - normal: WSOLA, ~43 ms frames, wide search (good for most material).
 *  - high:   phase vocoder with identity phase locking, ~85 ms frames (polyphonic material; smears sharp transients a little).
 * Formant preservation is NOT offered by this backend (`formantPreserving: false`); the UI says so.
 * `signalsmith` (MIT) and `rubberband` (GPL / commercial licence) are reserved slots; they are not bundled (see
 * docs/spec/time-stretch-comparison.md).
 *
 * Pitch shift = stretch by p = 2^(semitones/12) along the time map, then resample by p, so the output length is EXACTLY the map's
 * end. Work is split into steps (`StretchJob.step`) so a caller can yield between them and never block an event loop for long.
 * Deterministic: the same input and settings always give the same output (no randomness, no time-dependent state).
 */

export const STRETCH_QUALITIES = ['draft', 'normal', 'high'] as const
export type StretchQuality = (typeof STRETCH_QUALITIES)[number]

/** One point of a time map: `src` samples into the input sit at `dst` samples into the output. */
export interface TimeMapPoint { src: number; dst: number }

export interface StretchInput {
  /** One array per channel, all the same length (the input length is the map's last `src`). */
  channels: Float32Array[]
  /** Strictly increasing in both `src` and `dst`, from {0,0} to {inputLength, outputLength}. */
  map: TimeMapPoint[]
  semitones: number
  quality: StretchQuality
  sampleRate: number
}

export interface StretchJob {
  /** Output length in samples (= the map's last `dst`). */
  readonly length: number
  /** Does up to about `budget` output samples of work; true once everything is done. */
  step(budget: number): boolean
  /** The output channels (valid once `step` returned true). */
  result(): Float32Array[]
}

export interface StretchBackend {
  id: string
  label: string
  licence: string
  /** False: no formant preservation in any mode. */
  formantPreserving: boolean
  create(input: StretchInput): StretchJob
}

/** Stretch ratio limits (output length / input length), per segment of the map. */
export const MIN_RATIO = 0.25
export const MAX_RATIO = 4
export const MAX_SEMITONES = 24

/** Throws with a reason when the input cannot be stretched (bad map, ratio out of range, channel lengths differ). */
export function checkStretchInput(x: StretchInput): void {
  const m = x.map
  if (!Array.isArray(m) || m.length < 2) throw new Error('The time map needs a start and an end.')
  if (m[0]!.src !== 0 || m[0]!.dst !== 0) throw new Error('The time map must start at zero.')
  for (let i = 1; i < m.length; i++) {
    const a = m[i - 1]!
    const b = m[i]!
    if (!Number.isSafeInteger(b.src) || !Number.isSafeInteger(b.dst) || b.src <= a.src || b.dst <= a.dst) throw new Error('The time map must increase.')
    const r = (b.dst - a.dst) / (b.src - a.src)
    if (r < MIN_RATIO - 1e-9 || r > MAX_RATIO + 1e-9) throw new Error(`A stretch segment is outside ${MIN_RATIO}x to ${MAX_RATIO}x.`)
  }
  const len = m[m.length - 1]!.src
  if (x.channels.length < 1 || x.channels.some((c) => c.length !== len)) throw new Error('The audio does not match the time map.')
  if (typeof x.semitones !== 'number' || !Number.isFinite(x.semitones) || Math.abs(x.semitones) > MAX_SEMITONES) throw new Error(`Pitch must be within ±${MAX_SEMITONES} semitones.`)
  if (!(STRETCH_QUALITIES as readonly string[]).includes(x.quality)) throw new Error('Unknown stretch quality.')
}

/** Input position (fractional samples) for output position `d`, along a map scaled in `dst` by `scale`. Monotonic queries are O(1). */
class MapReader {
  private seg = 0
  private readonly map: TimeMapPoint[]
  private readonly scale: number
  constructor(map: TimeMapPoint[], scale: number) {
    this.map = map
    this.scale = scale
  }
  at(d: number): number {
    const m = this.map
    const x = d / this.scale
    if (x <= 0) return x * (m[1]!.src / m[1]!.dst)
    const last = m.length - 1
    if (x >= m[last]!.dst) {
      const a = m[last - 1]!
      const b = m[last]!
      return b.src + (x - b.dst) * ((b.src - a.src) / (b.dst - a.dst))
    }
    while (this.seg > 0 && x < m[this.seg]!.dst) this.seg--
    while (this.seg < last - 1 && x >= m[this.seg + 1]!.dst) this.seg++
    const a = m[this.seg]!
    const b = m[this.seg + 1]!
    return a.src + ((x - a.dst) * (b.src - a.src)) / (b.dst - a.dst)
  }
}

const pow2Near = (v: number): number => 2 ** Math.round(Math.log2(Math.max(64, v)))

function hann(n: number): Float32Array {
  const w = new Float32Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  return w
}

/** A stage that writes `out` (channels x length) step by step. */
interface Stage { step(budget: number): boolean; out: Float32Array[] }

// ---- WSOLA ------------------------------------------------------------------------------------------------------------

function wsola(ch: Float32Array[], reader: MapReader, length: number, frame: number, search: number, decim: number): Stage {
  const n = frame
  const hop = n / 2
  const w = hann(n)
  const len = ch[0]!.length
  const nch = ch.length
  // Mono guide (all channels use the SAME splice points, so the stereo image stays) and its decimated copy for the coarse search.
  const g = new Float32Array(len)
  for (const c of ch) for (let i = 0; i < len; i++) g[i]! += c[i]! / nch
  const gd = new Float32Array(Math.ceil(len / decim))
  for (let i = 0; i < gd.length; i++) {
    let s = 0
    const e = Math.min(len, (i + 1) * decim)
    for (let j = i * decim; j < e; j++) s += g[j]!
    gd[i] = s / decim
  }
  const out = ch.map(() => new Float32Array(length))
  const wsum = new Float32Array(length)
  const half = n / 2
  let k = 0
  let prev = 0
  const corr = (a: number, b: number, count: number, sig: Float32Array): number => {
    let s = 0
    for (let i = 0; i < count; i++) {
      const ia = a + i
      const ib = b + i
      if (ia < 0 || ib < 0 || ia >= sig.length || ib >= sig.length) continue
      s += sig[ia]! * sig[ib]!
    }
    return s
  }
  let finished = false
  const finish = (): void => {
    for (let i = 0; i < length; i++) {
      const s = wsum[i]!
      if (s > 1e-6) for (const o of out) o[i] = o[i]! / s
    }
    finished = true
  }
  return {
    out,
    step(budget) {
      if (finished) return true
      let done = 0
      while (done < budget) {
        const centre = k * hop
        const os = centre - half
        if (os >= length) { finish(); return true }
        const nominal = Math.round(reader.at(centre)) - half
        let chosen = nominal
        if (k > 0) {
          const natural = prev + hop
          // Coarse search on the decimated guide, then refine at full rate around the best coarse offset.
          const cnt = Math.max(1, Math.floor(half / decim))
          const nd = Math.floor(natural / decim)
          const base = Math.floor(nominal / decim)
          const r = Math.floor(search / decim)
          let best = corr(base, nd, cnt, gd)
          let bestD = 0
          for (let d = 1; d <= r; d++) {
            for (const sd of [d, -d]) {
              const c = corr(base + sd, nd, cnt, gd)
              if (c > best) { best = c; bestD = sd }
            }
          }
          const coarse = nominal + bestD * decim
          let fine = coarse
          let fb = corr(coarse, natural, half, g)
          for (let d = 1; d <= decim; d++) {
            for (const sd of [d, -d]) {
              const c = corr(coarse + sd, natural, half, g)
              if (c > fb) { fb = c; fine = coarse + sd }
            }
          }
          chosen = fine
        }
        for (let i = 0; i < n; i++) {
          const o = os + i
          if (o < 0 || o >= length) continue
          const src = chosen + i
          const wi = w[i]!
          wsum[o]! += wi
          if (src < 0 || src >= len) continue
          for (let c = 0; c < nch; c++) out[c]![o]! += wi * ch[c]![src]!
        }
        prev = chosen
        k++
        done += hop
      }
      return false
    }
  }
}

// ---- phase vocoder ----------------------------------------------------------------------------------------------------

function fftTables(n: number): { rev: Uint32Array; cos: Float64Array; sin: Float64Array } {
  const bits = Math.log2(n)
  const rev = new Uint32Array(n)
  for (let i = 0; i < n; i++) {
    let r = 0
    for (let b = 0; b < bits; b++) r = (r << 1) | ((i >> b) & 1)
    rev[i] = r
  }
  const cos = new Float64Array(n / 2)
  const sin = new Float64Array(n / 2)
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n)
    sin[i] = Math.sin((2 * Math.PI * i) / n)
  }
  return { rev, cos, sin }
}

/** In-place radix-2 FFT; `inverse` uses the conjugate twiddles and does NOT divide by n. */
function fft(re: Float64Array, im: Float64Array, t: ReturnType<typeof fftTables>, inverse: boolean): void {
  const n = re.length
  for (let i = 0; i < n; i++) {
    const j = t.rev[i]!
    if (j > i) {
      let x = re[i]!; re[i] = re[j]!; re[j] = x
      x = im[i]!; im[i] = im[j]!; im[j] = x
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const halfSize = size / 2
    const step = n / size
    for (let s = 0; s < n; s += size) {
      for (let j = 0; j < halfSize; j++) {
        const wr = t.cos[j * step]!
        const wi = inverse ? t.sin[j * step]! : -t.sin[j * step]!
        const a = s + j
        const b = a + halfSize
        const tr = re[b]! * wr - im[b]! * wi
        const ti = re[b]! * wi + im[b]! * wr
        re[b] = re[a]! - tr
        im[b] = im[a]! - ti
        re[a]! += tr
        im[a]! += ti
      }
    }
  }
}

const TWO_PI = 2 * Math.PI
const princarg = (p: number): number => p - TWO_PI * Math.round(p / TWO_PI)

function vocoder(ch: Float32Array[], reader: MapReader, length: number, frame: number): Stage {
  const n = frame
  const hs = n / 4
  const half = n / 2
  const bins = half + 1
  const w = hann(n)
  const t = fftTables(n)
  const len = ch[0]!.length
  const out = ch.map(() => new Float32Array(length))
  const w2 = new Float32Array(length)
  const state = ch.map(() => ({ prevPhase: new Float64Array(bins), synth: new Float64Array(bins) }))
  const re = new Float64Array(n)
  const im = new Float64Array(n)
  const mag = new Float64Array(bins)
  const ph = new Float64Array(bins)
  const peakOf = new Int32Array(bins)
  let k = 0
  let prevA = 0
  let finished = false
  const finish = (): void => {
    for (let i = 0; i < length; i++) {
      const s = w2[i]!
      if (s > 1e-6) for (const o of out) o[i] = o[i]! / s
    }
    finished = true
  }
  return {
    out,
    step(budget) {
      if (finished) return true
      let done = 0
      while (done < budget) {
        const centre = k * hs
        const os = centre - half
        if (os >= length) { finish(); return true }
        const a = Math.round(reader.at(centre))
        const ha = a - prevA
        const fresh = k === 0 || ha <= 0
        for (let c = 0; c < ch.length; c++) {
          const x = ch[c]!
          const st = state[c]!
          // Windowed frame, rotated so the phase reference is the frame centre.
          for (let i = 0; i < n; i++) {
            const src = a - half + i
            re[(i + half) % n] = src >= 0 && src < len ? x[src]! * w[i]! : 0
            im[i] = 0
          }
          fft(re, im, t, false)
          for (let j = 0; j < bins; j++) {
            mag[j] = Math.hypot(re[j]!, im[j]!)
            ph[j] = Math.atan2(im[j]!, re[j]!)
          }
          if (fresh) {
            for (let j = 0; j < bins; j++) st.synth[j] = ph[j]!
          } else {
            // Identity phase locking (Laroche & Dolson): peaks advance by their own frequency, other bins keep their phase offset to the peak.
            const peaks: number[] = []
            for (let j = 0; j < bins; j++) {
              const l = j > 0 ? mag[j - 1]! : -1
              const r = j < bins - 1 ? mag[j + 1]! : -1
              if (mag[j]! > l && mag[j]! >= r) peaks.push(j)
            }
            if (peaks.length === 0) peaks.push(0)
            let pi = 0
            for (let j = 0; j < bins; j++) {
              while (pi < peaks.length - 1 && Math.abs(peaks[pi + 1]! - j) < Math.abs(peaks[pi]! - j)) pi++
              peakOf[j] = peaks[pi]!
            }
            for (const p of peaks) {
              const omega = (TWO_PI * p) / n
              const dphi = princarg(ph[p]! - st.prevPhase[p]! - omega * ha)
              st.synth[p] = st.synth[p]! + (omega + dphi / ha) * hs
            }
            for (let j = 0; j < bins; j++) {
              const p = peakOf[j]!
              if (p !== j) st.synth[j] = st.synth[p]! + (ph[j]! - ph[p]!)
            }
          }
          for (let j = 0; j < bins; j++) st.prevPhase[j] = ph[j]!
          for (let j = 0; j < bins; j++) {
            const s = st.synth[j]! % TWO_PI
            st.synth[j] = s
            re[j] = mag[j]! * Math.cos(s)
            im[j] = mag[j]! * Math.sin(s)
          }
          im[0] = 0
          im[half] = 0
          for (let j = 1; j < half; j++) {
            re[n - j] = re[j]!
            im[n - j] = -im[j]!
          }
          fft(re, im, t, true)
          const o = out[c]!
          for (let i = 0; i < n; i++) {
            const at = os + i
            if (at < 0 || at >= length) continue
            o[at]! += (re[(i + half) % n]! / n) * w[i]!
          }
        }
        for (let i = 0; i < n; i++) {
          const at = os + i
          if (at >= 0 && at < length) w2[at]! += w[i]! * w[i]!
        }
        prevA = a
        k++
        done += hs * ch.length
      }
      return false
    }
  }
}

// ---- resampling -------------------------------------------------------------------------------------------------------

const KERNEL_STEPS = 512

/** Windowed-sinc (Blackman) kernel table over [0, zeros] zero crossings, KERNEL_STEPS points per crossing. */
function sincTable(zeros: number): Float32Array {
  const size = zeros * KERNEL_STEPS + 2
  const tab = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const x = i / KERNEL_STEPS
    if (x >= zeros) { tab[i] = 0; continue }
    const s = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)
    const u = 0.5 + (0.5 * x) / zeros // Blackman window over [-zeros, zeros], centred at 0.5
    const win = 0.42 - 0.5 * Math.cos(TWO_PI * u) + 0.08 * Math.cos(2 * TWO_PI * u)
    tab[i] = s * win
  }
  return tab
}

/** out[i] = input read at i * rate (rate > 1 = higher pitch). `zeros` 0 = linear interpolation. */
function resample(input: Float32Array[], length: number, rate: number, zeros: number): Stage {
  const out = input.map(() => new Float32Array(length))
  const len = input[0]!.length
  const fc = Math.min(1, 1 / rate) // cutoff (anti-aliasing when reading faster)
  const tab = zeros > 0 ? sincTable(zeros) : null
  const reach = zeros > 0 ? Math.ceil(zeros / fc) : 1
  let i = 0
  return {
    out,
    step(budget) {
      const end = Math.min(length, i + Math.max(1, Math.floor(budget)))
      for (; i < end; i++) {
        const pos = i * rate
        const base = Math.floor(pos)
        for (let c = 0; c < input.length; c++) {
          const x = input[c]!
          if (!tab) {
            const f = pos - base
            const a = base < len ? x[base]! : 0
            const b = base + 1 < len ? x[base + 1]! : 0
            out[c]![i] = a + (b - a) * f
            continue
          }
          let s = 0
          for (let j = base - reach + 1; j <= base + reach; j++) {
            if (j < 0 || j >= len) continue
            const d = Math.abs(pos - j) * fc * KERNEL_STEPS
            const ti = Math.floor(d)
            if (ti >= tab.length - 1) continue
            const f = d - ti
            s += x[j]! * (tab[ti]! + (tab[ti + 1]! - tab[ti]!) * f)
          }
          out[c]![i] = s * fc
        }
      }
      return i >= length
    }
  }
}

// ---- the mirage backend -------------------------------------------------------------------------------------------------

interface ModeSettings { kind: 'wsola' | 'pv'; frameSeconds: number; searchFraction: number; decim: number; sincZeros: number }
const MODES: Record<StretchQuality, ModeSettings> = {
  draft: { kind: 'wsola', frameSeconds: 0.021, searchFraction: 0.25, decim: 8, sincZeros: 0 },
  normal: { kind: 'wsola', frameSeconds: 0.043, searchFraction: 0.5, decim: 4, sincZeros: 8 },
  high: { kind: 'pv', frameSeconds: 0.085, searchFraction: 0, decim: 1, sincZeros: 16 }
}

function createMirageJob(input: StretchInput): StretchJob {
  checkStretchInput(input)
  const map = input.map
  const length = map[map.length - 1]!.dst
  const rate = 2 ** (input.semitones / 12)
  const shift = Math.abs(input.semitones) > 1e-9
  const m = MODES[input.quality]
  const frame = pow2Near(input.sampleRate * m.frameSeconds)
  // Stretch along the map scaled by `rate` (longer for higher pitch), then resample back to `length`.
  const interLength = shift ? Math.ceil(length * rate) + 2 : length
  const reader = new MapReader(map, shift ? rate : 1)
  const s1 = m.kind === 'wsola' ? wsola(input.channels, reader, interLength, frame, Math.round(frame * m.searchFraction), m.decim) : vocoder(input.channels, reader, interLength, frame)
  let s2: Stage | null = null
  let done = false
  return {
    length,
    step(budget) {
      if (done) return true
      if (!s1.step(budget)) return false
      if (!shift) { done = true; return true }
      s2 ??= resample(s1.out, length, rate, m.sincZeros)
      done = s2.step(budget)
      return done
    },
    result() {
      if (!done) throw new Error('The stretch is not finished.')
      return shift ? s2!.out : s1.out
    }
  }
}

export const MIRAGE_BACKEND: StretchBackend = {
  id: 'mirage',
  label: 'Montage Mirage stretch',
  licence: 'own code (proprietary, no third-party DSP)',
  formantPreserving: false,
  create: createMirageJob
}

/** Reserved backend ids (not bundled). Project data never names a backend; this list only documents the slots. */
export const RESERVED_BACKENDS = [
  { id: 'signalsmith', licence: 'MIT', status: 'measured (npm signalsmith-stretch 1.3.2, DAW-E9b): not better than mirage-high on polyphonic/speech, not bundled' },
  { id: 'rubberband', licence: 'GPL v2+ or commercial licence', status: 'slot only: never bundled without a commercial licence' }
] as const

const backends = new Map<string, StretchBackend>([[MIRAGE_BACKEND.id, MIRAGE_BACKEND]])

export function registerStretchBackend(b: StretchBackend): void {
  backends.set(b.id, b)
}

/** The backend to use: `id` when registered, otherwise the default. */
export function stretchBackend(id?: string): StretchBackend {
  return (id && backends.get(id)) || MIRAGE_BACKEND
}

/** Runs a job to the end in one go (tests, small inputs). */
export function runStretch(input: StretchInput, backend: StretchBackend = MIRAGE_BACKEND): Float32Array[] {
  const job = backend.create(input)
  while (!job.step(1 << 16)) { /* keep going */ }
  return job.result()
}

/** CPU cost of each quality mode, as shown in the UI (measured numbers: docs/spec/time-stretch-comparison.md). */
export const QUALITY_INFO: Record<StretchQuality, { label: string; cost: string }> = {
  draft: { label: 'Draft', cost: 'Low CPU' },
  normal: { label: 'Normal', cost: 'Medium CPU' },
  high: { label: 'High', cost: 'High CPU' }
}
