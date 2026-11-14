/**
 * Basic monophonic pitch correction (DAW-E10). Pure and Electron-free: Float32 channel arrays in, Float32 channel arrays out.
 *
 * Steps: (1) YIN pitch detection on the mono mix, one value per hop; (2) every voiced frame is snapped to the nearest note of
 * the chosen scale (chromatic, major or minor in a key); (3) `amount` (0-100 %) scales the correction and `speed` (0-100)
 * smooths it over time (100 = instant, 0 = slow glide); (4) the correction curve is cut into segments of nearly constant
 * correction and every segment is shifted by the DAW-E9 processor (`runStretch`, identity time map, semitones = the correction),
 * then the segments are joined with short crossfades. A segment whose correction is below half a cent is copied untouched, so
 * amount 0 returns the input unchanged. The source is never modified (all work on copies).
 *
 * Limits (stated in the UI and help): monophonic voices and instruments only; no formant preservation (the E9 backend reports
 * `formantPreserving: false`, so the control is not offered); unvoiced and silent parts are not corrected.
 */
import { runStretch, MAX_SEMITONES, type StretchBackend, type StretchQuality, MIRAGE_BACKEND } from './stretchDsp'

export const TUNE_SCALES = ['chromatic', 'major', 'minor'] as const
export type TuneScale = (typeof TUNE_SCALES)[number]

export interface PitchTune {
  scale: TuneScale
  /** Tonic as a pitch class 0 (C) .. 11 (B); ignored for chromatic. */
  key: number
  /** 0-100 %. */
  amount: number
  /** 0-100: 100 snaps instantly, 0 glides slowly. */
  speed: number
}

export const NEUTRAL_TUNE: PitchTune = { scale: 'chromatic', key: 0, amount: 0, speed: 100 }

const SCALE_STEPS: Record<TuneScale, readonly number[]> = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10]
}

export const PITCH_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const

/** Reason why the settings cannot be used, or null. */
export function tuneProblem(t: unknown): string | null {
  if (typeof t !== 'object' || t === null) return 'pitch correction settings are missing'
  const o = t as Record<string, unknown>
  if (!(TUNE_SCALES as readonly unknown[]).includes(o.scale)) return 'unknown scale'
  if (typeof o.key !== 'number' || !Number.isInteger(o.key) || o.key < 0 || o.key > 11) return 'key must be 0 to 11'
  if (typeof o.amount !== 'number' || !Number.isFinite(o.amount) || o.amount < 0 || o.amount > 100) return 'amount must be 0 to 100 %'
  if (typeof o.speed !== 'number' || !Number.isFinite(o.speed) || o.speed < 0 || o.speed > 100) return 'speed must be 0 to 100'
  return null
}

export const isNeutralTune = (t: PitchTune | undefined): boolean => !t || t.amount === 0

/** Nearest note (fractional MIDI note number, an integer value) of the scale for a MIDI pitch. */
export function snapMidi(midi: number, scale: TuneScale, key: number): number {
  const steps = SCALE_STEPS[scale]
  const base = Math.floor(midi / 12) * 12
  let best = Infinity
  let bestD = Infinity
  for (let oct = -12; oct <= 12; oct += 12) {
    for (const s of steps) {
      const n = base + oct + ((s + key) % 12)
      const d = Math.abs(n - midi)
      if (d < bestD) { bestD = d; best = n }
    }
  }
  return best
}

export const hzToMidi = (hz: number): number => 69 + 12 * Math.log2(hz / 440)

export interface PitchTrack {
  hop: number
  /** Hz per hop frame; 0 where unvoiced or silent. */
  f0: Float64Array
}

const MIN_HZ = 70
const MAX_HZ = 1000
const YIN_THRESHOLD = 0.12

/** YIN pitch track of a mono signal: one value per `hop` samples. */
export function detectPitch(mono: Float32Array, sampleRate: number): PitchTrack {
  const hop = Math.max(128, Math.round(sampleRate * 0.0107)) // ~10 ms
  const win = Math.round(sampleRate * 0.04) // 40 ms analysis window
  const maxLag = Math.min(Math.floor(sampleRate / MIN_HZ), win)
  const minLag = Math.max(2, Math.floor(sampleRate / MAX_HZ))
  const frames = Math.max(0, Math.floor((mono.length - win - maxLag) / hop) + 1)
  const f0 = new Float64Array(Math.max(1, Math.ceil(mono.length / hop)))
  const d = new Float64Array(maxLag + 1)
  const cmnd = new Float64Array(maxLag + 1)
  for (let f = 0; f < frames; f++) {
    const at = f * hop
    let energy = 0
    for (let i = 0; i < win; i++) energy += mono[at + i]! * mono[at + i]!
    if (energy / win < 1e-6) continue // silent
    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0
      for (let i = 0; i < win; i++) {
        const diff = mono[at + i]! - mono[at + i + tau]!
        sum += diff * diff
      }
      d[tau] = sum
    }
    cmnd[0] = 1
    let running = 0
    for (let tau = 1; tau <= maxLag; tau++) {
      running += d[tau]!
      cmnd[tau] = running === 0 ? 1 : (d[tau]! * tau) / running
    }
    let tau = -1
    for (let t = minLag; t < maxLag; t++) {
      if (cmnd[t]! < YIN_THRESHOLD) {
        while (t + 1 < maxLag && cmnd[t + 1]! < cmnd[t]!) t++
        tau = t
        break
      }
    }
    if (tau < 0) continue // no clear pitch
    // Parabolic interpolation around the minimum.
    const a = cmnd[tau - 1]!
    const b = cmnd[tau]!
    const c = cmnd[tau + 1] ?? b
    const denom = a - 2 * b + c
    const refined = denom !== 0 ? tau + (a - c) / (2 * denom) : tau
    // Frame f covers samples [at, at + win + tau): its centre is the best time stamp for the value.
    const centre = Math.min(f0.length - 1, Math.floor((at + win / 2) / hop))
    f0[centre] = sampleRate / refined
  }
  // Fill the single-hop gaps left by the centre offset: copy a neighbour when both sides agree it is voiced.
  for (let i = 1; i + 1 < f0.length; i++) if (f0[i] === 0 && f0[i - 1]! > 0 && f0[i + 1]! > 0) f0[i] = (f0[i - 1]! + f0[i + 1]!) / 2
  return { hop, f0 }
}

/** Correction in semitones per hop frame (voiced frames follow the snap; gaps hold the last value). */
export function correctionCurve(track: PitchTrack, sampleRate: number, tune: PitchTune): Float64Array {
  const out = new Float64Array(track.f0.length)
  const amount = tune.amount / 100
  // Smoothing: speed 100 = no smoothing, 0 = ~400 ms time constant.
  const tau = ((100 - tune.speed) / 100) * 0.4
  const alpha = tau === 0 ? 1 : 1 - Math.exp(-(track.hop / sampleRate) / tau)
  let state = 0
  let started = false
  for (let i = 0; i < out.length; i++) {
    const hz = track.f0[i]!
    if (hz > 0) {
      const midi = hzToMidi(hz)
      const goal = (snapMidi(midi, tune.scale, tune.key) - midi) * amount
      state = started ? state + alpha * (goal - state) : goal
      started = true
    }
    out[i] = Math.max(-MAX_SEMITONES, Math.min(MAX_SEMITONES, state))
  }
  return out
}

export interface TuneSegment { start: number; end: number; semitones: number }

const MAX_STEP_CENTS = 6
const MIN_SEGMENT_HOPS = 4

/** Cuts the correction curve into runs whose correction stays within a few cents of the run's mean (min length a few hops). */
export function tuneSegments(curve: Float64Array, hop: number, length: number): TuneSegment[] {
  const segs: TuneSegment[] = []
  let i = 0
  while (i < curve.length) {
    let j = i + 1
    let sum = curve[i]!
    let lo = curve[i]!
    let hi = curve[i]!
    while (j < curve.length) {
      const v = curve[j]!
      const nlo = Math.min(lo, v)
      const nhi = Math.max(hi, v)
      if ((nhi - nlo) * 100 > MAX_STEP_CENTS && j - i >= MIN_SEGMENT_HOPS) break
      if ((nhi - nlo) * 100 > MAX_STEP_CENTS * 3) break
      lo = nlo
      hi = nhi
      sum += v
      j++
    }
    segs.push({ start: i * hop, end: Math.min(length, j * hop), semitones: sum / (j - i) })
    i = j
  }
  // Merge segments shorter than a few hops into the previous one (keeps the shifter working on usable lengths).
  const merged: TuneSegment[] = []
  for (const s of segs) {
    const last = merged[merged.length - 1]
    if (last && s.end - s.start < MIN_SEGMENT_HOPS * hop) last.end = s.end
    else merged.push({ ...s })
  }
  if (merged.length > 0) merged[merged.length - 1]!.end = length
  return merged
}

export interface TuneOptions {
  sampleRate: number
  quality?: StretchQuality
  backend?: StretchBackend
  /** Called between segments so a caller can yield; return false to cancel (the result is then null). */
  tick?: () => boolean | Promise<boolean>
}

const XFADE = 480
const CONTEXT = 4096

/** Pitch-corrects the channels (new arrays; the input is never touched). Output length equals the input length. */
export async function pitchCorrect(channels: readonly Float32Array[], tune: PitchTune, opts: TuneOptions): Promise<Float32Array[] | null> {
  const bad = tuneProblem(tune)
  if (bad) throw new Error(`Pitch correction: ${bad}.`)
  const len = channels[0]?.length ?? 0
  const copy = channels.map((c) => new Float32Array(c))
  if (len === 0 || isNeutralTune(tune)) return copy
  const mono = new Float32Array(len)
  for (const c of channels) for (let i = 0; i < len; i++) mono[i]! += c[i]! / channels.length
  const track = detectPitch(mono, opts.sampleRate)
  const segs = tuneSegments(correctionCurve(track, opts.sampleRate, tune), track.hop, len)
  const out = channels.map(() => new Float32Array(len))
  const backend = opts.backend ?? MIRAGE_BACKEND
  for (let si = 0; si < segs.length; si++) {
    const s = segs[si]!
    if (opts.tick && !(await opts.tick())) return null
    const first = si === 0
    const last = si === segs.length - 1
    const a = s.start
    const b = s.end
    if (b <= a) continue
    // Each piece covers [a, b + XFADE): it fades in over its first XFADE samples and out over the next piece's first XFADE.
    const lo = a
    const hi = last ? b : Math.min(len, b + XFADE)
    let piece: Float32Array[]
    if (Math.abs(s.semitones) < 0.005) {
      piece = copy.map((c) => c.subarray(lo, hi))
    } else {
      const from = Math.max(0, lo - CONTEXT)
      const to = Math.min(len, hi + CONTEXT)
      const n = to - from
      const shifted = runStretch(
        { channels: copy.map((c) => c.slice(from, to)), map: [{ src: 0, dst: 0 }, { src: n, dst: n }], semitones: s.semitones, quality: opts.quality ?? 'draft', sampleRate: opts.sampleRate },
        backend
      )
      piece = shifted.map((c) => c.subarray(lo - from, hi - from))
    }
    for (let ch = 0; ch < out.length; ch++) {
      const dst = out[ch]!
      const src = piece[ch]!
      for (let i = lo; i < hi; i++) {
        let w = 1
        if (!first && i < a + XFADE) w = (i - a + 0.5) / XFADE
        if (!last && i >= b) w = Math.min(w, 1 - (i - b + 0.5) / XFADE)
        dst[i]! += src[i - lo]! * w
      }
    }
  }
  return out
}
