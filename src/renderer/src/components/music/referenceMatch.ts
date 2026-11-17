/**
 * Reference-track match assist (R12b-reference-match): measure a reference recording and the mix the same way, compare
 * tonal balance, loudness, stereo width and dynamics, and turn the differences into suggested master moves.
 *
 * Everything here is pure and runs on the renderer's control side (never the audio thread). Profiles are session-only:
 * nothing is written to the project, the disk or a cache; only an applied move becomes an ordinary undoable project edit.
 *
 * Units
 *   levels / bands : dBFS of the mean square (a full-scale sine reads -3.01), the same scale as the native master scopes
 *                    (native/audio-service/src/MeterScopes.h), so a file profile and a live capture compare directly.
 *   bands          : 31 ISO 1/3-octave bands, centres 1000 * 2^(n/3), n = -17..13 (20 Hz .. 20 kHz); null = no energy.
 *   lufs           : ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks, 75 % overlap, -70 LUFS absolute and
 *                    -10 LU relative gates), stereo channels weighted 1.0.
 *   sideToMidDb    : side ((L-R)/2) power over mid ((L+R)/2) power in dB; null when either is silent.
 */
import { INSERT_PARAMS, newInsert, type MusicInsert } from '../../../../shared/audioInserts'
import type { MusicCommand } from '../../../../shared/music/model'

export const REF_BAND_COUNT = 31
export const REF_BAND_CENTRES_HZ: readonly number[] = Array.from({ length: REF_BAND_COUNT }, (_, b) => 1000 * 2 ** ((b - 17) / 3))

export type ProfileSource = 'file' | 'live'

export interface ReferenceProfile {
  source: ProfileSource
  /** File name or "Live mix" (display only). */
  name: string
  /** Seconds of audio measured. */
  seconds: number
  lufs: number | null
  /** Sample peak, dBFS. */
  peakDb: number | null
  /** Long-term RMS (mean of the L and R mean squares), dBFS. */
  rmsDb: number | null
  bands: (number | null)[]
  sideToMidDb: number | null
}

const SILENT_MS = 1e-12
const dbOfMs = (ms: number): number | null => (ms > SILENT_MS && Number.isFinite(ms) ? 10 * Math.log10(ms) : null)
const msOfDb = (db: number | null | undefined): number => (typeof db === 'number' && Number.isFinite(db) ? 10 ** (db / 10) : 0)

// ---------------------------------------------------------------------------------------------------------------------
// PCM analysis (a decoded reference file, or a bounced mix)

/** Radix-2 complex FFT in place (n a power of two). */
function fftInPlace(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wr = Math.cos(ang), wi = Math.sin(ang)
    const half = len >> 1
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr
        re[b] = re[a] - xr; im[b] = im[a] - xi
        re[a] += xr; im[a] += xi
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = nr
      }
    }
  }
}

interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

/** BS.1770 K-weighting (pre-filter shelf + RLB high-pass) for any sample rate (the published 48 kHz coefficients re-derived). */
export function kWeighting(fs: number): [Biquad, Biquad] {
  let f0 = 1681.974450955533, q = 0.7071752369554196
  const g = 3.999843853973347
  let k = Math.tan((Math.PI * f0) / fs)
  const vh = 10 ** (g / 20), vb = vh ** 0.4996667741545416
  let a0 = 1 + k / q + k * k
  const shelf: Biquad = {
    b0: (vh + (vb * k) / q + k * k) / a0,
    b1: (2 * (k * k - vh)) / a0,
    b2: (vh - (vb * k) / q + k * k) / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / q + k * k) / a0
  }
  f0 = 38.13547087602444; q = 0.5003270373238773
  k = Math.tan((Math.PI * f0) / fs)
  a0 = 1 + k / q + k * k
  const hp: Biquad = { b0: 1, b1: -2, b2: 1, a1: (2 * (k * k - 1)) / a0, a2: (1 - k / q + k * k) / a0 }
  return [shelf, hp]
}

/**
 * Incremental analyser: feed it slices so a long file can be measured without blocking the UI for seconds. Channels beyond
 * two are ignored; a mono file is measured as both channels.
 */
export class PcmAnalyser {
  readonly fs: number
  private readonly l: Float32Array
  private readonly r: Float32Array
  private readonly n: number
  private readonly hop: number
  private readonly win: Float64Array
  private readonly powerScale: number
  private readonly bandLo: Int32Array
  private readonly bandHi: Int32Array
  private readonly bandPow = new Float64Array(REF_BAND_COUNT)
  private frames = 0
  private nextFft = 0
  // loudness
  private readonly kw: [Biquad, Biquad]
  private readonly kState = new Float64Array(8) // per channel: shelf z1,z2, hp z1,z2
  private readonly step: number
  private sub: number[] = [] // K-weighted sum of squares (L+R) per 100 ms sub-block
  private subAcc = 0
  private subN = 0
  private pos = 0
  private peak = 0
  private sumL = 0
  private sumR = 0
  private sumM = 0
  private sumS = 0

  constructor(channels: readonly Float32Array[], sampleRate: number) {
    if (!(sampleRate >= 8000 && sampleRate <= 384000)) throw new Error('Unsupported sample rate')
    if (channels.length === 0) throw new Error('No audio channels')
    this.fs = sampleRate
    this.l = channels[0]
    this.r = channels.length > 1 ? channels[1] : channels[0]
    let n = 8192
    while (sampleRate / n > (48000 / 8192) * 1.5) n <<= 1
    this.n = n
    this.hop = n / 4
    this.win = new Float64Array(n)
    let w2 = 0
    for (let i = 0; i < n; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
      this.win[i] = w
      w2 += w * w
    }
    this.powerScale = 2 / (n * w2)
    this.bandLo = new Int32Array(REF_BAND_COUNT)
    this.bandHi = new Int32Array(REF_BAND_COUNT)
    const binHz = sampleRate / n
    for (let b = 0; b < REF_BAND_COUNT; b++) {
      const c = REF_BAND_CENTRES_HZ[b], lo = c * 2 ** (-1 / 6), hi = c * 2 ** (1 / 6)
      let k0 = Math.ceil(lo / binHz), k1 = Math.min(Math.ceil(hi / binHz) - 1, n / 2 - 1)
      if (lo >= sampleRate / 2) { k0 = 1; k1 = 0 }
      else if (k1 < k0) k0 = k1 = Math.max(1, Math.min(n / 2 - 1, Math.round(c / binHz)))
      this.bandLo[b] = k0
      this.bandHi[b] = k1
    }
    this.kw = kWeighting(sampleRate)
    this.step = Math.max(1, Math.round(sampleRate * 0.1))
    this.nextFft = n
  }

  get totalFrames(): number {
    return Math.min(this.l.length, this.r.length)
  }

  /** 0..1 */
  get progress(): number {
    const t = this.totalFrames
    return t === 0 ? 1 : this.pos / t
  }

  get done(): boolean {
    return this.pos >= this.totalFrames
  }

  /** Measures up to `maxFrames` more frames. */
  feed(maxFrames: number): void {
    const end = Math.min(this.totalFrames, this.pos + Math.max(1, Math.floor(maxFrames)))
    const { l, r } = this
    const [sh, hp] = this.kw
    const z = this.kState
    for (let i = this.pos; i < end; i++) {
      const lv = l[i], rv = r[i]
      const al = Math.abs(lv), ar = Math.abs(rv)
      if (al > this.peak) this.peak = al
      if (ar > this.peak) this.peak = ar
      this.sumL += lv * lv
      this.sumR += rv * rv
      const m = 0.5 * (lv + rv), s = 0.5 * (lv - rv)
      this.sumM += m * m
      this.sumS += s * s
      // K-weighting, transposed direct form II per channel
      let x = lv
      let y = sh.b0 * x + z[0]; z[0] = sh.b1 * x - sh.a1 * y + z[1]; z[1] = sh.b2 * x - sh.a2 * y
      x = y
      y = hp.b0 * x + z[2]; z[2] = hp.b1 * x - hp.a1 * y + z[3]; z[3] = hp.b2 * x - hp.a2 * y
      let acc = y * y
      x = rv
      y = sh.b0 * x + z[4]; z[4] = sh.b1 * x - sh.a1 * y + z[5]; z[5] = sh.b2 * x - sh.a2 * y
      x = y
      y = hp.b0 * x + z[6]; z[6] = hp.b1 * x - hp.a1 * y + z[7]; z[7] = hp.b2 * x - hp.a2 * y
      acc += y * y
      this.subAcc += acc
      if (++this.subN === this.step) {
        this.sub.push(this.subAcc)
        this.subAcc = 0
        this.subN = 0
      }
      if (i + 1 === this.nextFft) {
        this.spectrumAt(i + 1 - this.n)
        this.nextFft += this.hop
      }
    }
    this.pos = end
    if (this.frames === 0 && this.done && this.totalFrames > 0) this.spectrumShort()
  }

  private spectrumAt(start: number): void {
    const n = this.n
    const re = new Float64Array(n), im = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      const w = this.win[i]
      re[i] = this.l[start + i] * w
      im[i] = this.r[start + i] * w
    }
    this.addSpectrum(re, im)
  }

  /** A file shorter than one FFT: zero-padded single frame (still a fair average of what is there). */
  private spectrumShort(): void {
    const n = this.n, len = this.totalFrames
    const re = new Float64Array(n), im = new Float64Array(n)
    for (let i = 0; i < len; i++) {
      const w = this.win[Math.floor((i * n) / len)]
      re[i] = this.l[i] * w
      im[i] = this.r[i] * w
    }
    this.addSpectrum(re, im, n / len)
  }

  private addSpectrum(re: Float64Array, im: Float64Array, scale = 1): void {
    const n = this.n
    fftInPlace(re, im)
    for (let b = 0; b < REF_BAND_COUNT; b++) {
      let p = 0
      for (let k = this.bandLo[b]; k <= this.bandHi[b]; k++) {
        // L in the real part, R in the imaginary part: split the two spectra
        const zr = re[k], zi = im[k], cr = re[n - k], ci = -im[n - k]
        const lr = 0.5 * (zr + cr), li = 0.5 * (zi + ci)
        const rr = 0.5 * (zi - ci), ri = -0.5 * (zr - cr)
        p += 0.5 * (lr * lr + li * li + rr * rr + ri * ri)
      }
      this.bandPow[b] += p * this.powerScale * scale
    }
    this.frames++
  }

  /** The finished profile (call after `done`). */
  result(name: string): ReferenceProfile {
    const total = this.totalFrames
    const bands = Array.from({ length: REF_BAND_COUNT }, (_, b) =>
      this.bandHi[b] < this.bandLo[b] || this.frames === 0 ? null : dbOfMs(this.bandPow[b] / this.frames)
    )
    const peakDb = this.peak > 0 ? 20 * Math.log10(this.peak) : null
    const rmsDb = total > 0 ? dbOfMs((this.sumL + this.sumR) / (2 * total)) : null
    const m = dbOfMs(this.sumM / Math.max(1, total)), s = dbOfMs(this.sumS / Math.max(1, total))
    return {
      source: 'file',
      name,
      seconds: total / this.fs,
      lufs: integratedLufs(this.sub, this.step),
      peakDb,
      rmsDb,
      bands,
      sideToMidDb: m !== null && s !== null ? s - m : null
    }
  }
}

/** BS.1770-4 gated integrated loudness from 100 ms K-weighted (L+R) sums of squares. */
export function integratedLufs(sub: readonly number[], stepFrames: number): number | null {
  const blocks: number[] = []
  for (let i = 0; i + 4 <= sub.length; i++) blocks.push((sub[i] + sub[i + 1] + sub[i + 2] + sub[i + 3]) / (4 * stepFrames))
  const loud = (ms: number): number => -0.691 + 10 * Math.log10(ms)
  const abs = blocks.filter((z) => z > 0 && loud(z) > -70)
  if (abs.length === 0) return null
  const relGate = loud(abs.reduce((a, z) => a + z, 0) / abs.length) - 10
  const rel = abs.filter((z) => loud(z) > relGate)
  if (rel.length === 0) return null
  return loud(rel.reduce((a, z) => a + z, 0) / rel.length)
}

/** Whole-buffer convenience (tests, short clips). */
export function analysePcm(channels: readonly Float32Array[], sampleRate: number, name = 'Reference'): ReferenceProfile {
  const a = new PcmAnalyser(channels, sampleRate)
  while (!a.done) a.feed(1 << 20)
  return a.result(name)
}

// ---------------------------------------------------------------------------------------------------------------------
// Live mix capture from the master scopes / loudness readings (the engine's own measurement while the mix plays)

export interface LiveCapture {
  readings: number
  bandPow: number[]
  bandHits: number[]
  rmsMs: number
  midMs: number
  sideMs: number
  levelReadings: number
  peak: number | null
  lufs: number | null
  startedAt: number
  lastAt: number
}

export const emptyCapture = (now = 0): LiveCapture => ({
  readings: 0,
  bandPow: new Array<number>(REF_BAND_COUNT).fill(0),
  bandHits: new Array<number>(REF_BAND_COUNT).fill(0),
  rmsMs: 0,
  midMs: 0,
  sideMs: 0,
  levelReadings: 0,
  peak: null,
  lufs: null,
  startedAt: now,
  lastAt: now
})

export interface LiveReadingIn {
  integrated: number | null
  scopes: {
    rmsL: number | null
    rmsR: number | null
    mid: number | null
    side: number | null
    peakL: number | null
    peakR: number | null
    bands: (number | null)[]
  } | null
}

/**
 * Adds one meters event. Silent readings (no RMS on either side: transport stopped, a gap) are skipped so they do not pull
 * the average down. The integrated LUFS is the engine's own gated reading; the newest one wins.
 */
export function addLiveReading(c: LiveCapture, r: LiveReadingIn, now: number): LiveCapture {
  const s = r.scopes
  if (!s || (s.rmsL === null && s.rmsR === null)) return typeof r.integrated === 'number' && Number.isFinite(r.integrated) ? { ...c, lufs: r.integrated } : c
  const bandPow = c.bandPow.slice(), bandHits = c.bandHits.slice()
  for (let b = 0; b < REF_BAND_COUNT; b++) {
    const v = s.bands[b]
    if (typeof v === 'number' && Number.isFinite(v)) {
      bandPow[b] += msOfDb(v)
      bandHits[b] += 1
    }
  }
  const pk = Math.max(s.peakL ?? -Infinity, s.peakR ?? -Infinity)
  return {
    readings: c.readings + 1,
    bandPow,
    bandHits,
    rmsMs: c.rmsMs + 0.5 * (msOfDb(s.rmsL) + msOfDb(s.rmsR)),
    midMs: c.midMs + msOfDb(s.mid),
    sideMs: c.sideMs + msOfDb(s.side),
    levelReadings: c.levelReadings + 1,
    peak: Number.isFinite(pk) ? Math.max(c.peak ?? -Infinity, pk) : c.peak,
    lufs: typeof r.integrated === 'number' && Number.isFinite(r.integrated) ? r.integrated : c.lufs,
    startedAt: c.readings === 0 ? now : c.startedAt,
    lastAt: now
  }
}

/** The capture as a profile; null until at least `minReadings` audible readings were seen. */
export function captureProfile(c: LiveCapture, minReadings = 10): ReferenceProfile | null {
  if (c.readings < minReadings) return null
  const n = c.levelReadings
  const m = dbOfMs(c.midMs / n), s = dbOfMs(c.sideMs / n)
  return {
    source: 'live',
    name: 'Live mix',
    seconds: Math.max(0, (c.lastAt - c.startedAt) / 1000),
    lufs: c.lufs,
    peakDb: c.peak,
    rmsDb: dbOfMs(c.rmsMs / n),
    bands: c.bandPow.map((p, b) => (c.bandHits[b] === 0 ? null : dbOfMs(p / c.bandHits[b]))),
    sideToMidDb: m !== null && s !== null ? s - m : null
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Compare

/** Six tonal regions, one per band of the built-in parametric EQ at its default frequencies (shapes as in the EQ). */
export const TONAL_REGIONS = [
  { id: 'low', label: 'Low end', fromHz: 20, toHz: 100, eqBand: 1, shape: 2, freq: 80, q: 0.7 },
  { id: 'lowmid', label: 'Low mids', fromHz: 125, toHz: 400, eqBand: 2, shape: 1, freq: 250, q: 0.9 },
  { id: 'mid', label: 'Mids', fromHz: 500, toHz: 1600, eqBand: 3, shape: 1, freq: 1000, q: 0.9 },
  { id: 'uppermid', label: 'Upper mids', fromHz: 2000, toHz: 3150, eqBand: 4, shape: 1, freq: 2500, q: 0.9 },
  { id: 'presence', label: 'Presence', fromHz: 4000, toHz: 8000, eqBand: 5, shape: 1, freq: 6000, q: 0.9 },
  { id: 'air', label: 'Air', fromHz: 10000, toHz: 20000, eqBand: 6, shape: 3, freq: 12000, q: 0.7 }
] as const
export type RegionId = (typeof TONAL_REGIONS)[number]['id']

const bandIndex = (hz: number): number => Math.round(17 + 3 * Math.log2(hz / 1000))

export interface RegionDiff {
  id: RegionId
  label: string
  /** Region share of the mix's total (20 Hz..20 kHz) power, dB. */
  mixDb: number | null
  refDb: number | null
  /** ref - mix, dB: positive = the reference has relatively more energy here. null = not comparable. */
  diffDb: number | null
}

export interface ProfileCompare {
  regions: RegionDiff[]
  /** ref - mix integrated LUFS. */
  loudnessDiff: number | null
  /** ref - mix side/mid ratio, dB (positive = the reference is wider). */
  widthDiff: number | null
  /** mix crest - ref crest (peak - RMS), dB (positive = the mix is more dynamic / less limited). */
  crestDiff: number | null
}

function regionShares(bands: readonly (number | null)[]): (number | null)[] {
  let total = 0
  for (const v of bands) total += msOfDb(v)
  return TONAL_REGIONS.map((r) => {
    if (total <= SILENT_MS) return null
    let p = 0, any = false
    for (let b = bandIndex(r.fromHz); b <= bandIndex(r.toHz); b++) {
      const v = bands[b]
      if (typeof v === 'number' && Number.isFinite(v)) { p += msOfDb(v); any = true }
    }
    return any && p > SILENT_MS ? 10 * Math.log10(p / total) : null
  })
}

/** Below this share of total power (dB) a region carries too little to match on (e.g. no air in a lo-fi reference). */
const REGION_FLOOR_DB = -45

export function compareProfiles(mix: ReferenceProfile, ref: ReferenceProfile): ProfileCompare {
  const ms = regionShares(mix.bands), rs = regionShares(ref.bands)
  const regions = TONAL_REGIONS.map((r, i): RegionDiff => {
    const a = ms[i], b = rs[i]
    const ok = a !== null && b !== null && Math.max(a, b) > REGION_FLOOR_DB
    return { id: r.id, label: r.label, mixDb: a, refDb: b, diffDb: ok ? round1(b - a) : null }
  })
  const crest = (p: ReferenceProfile): number | null => (p.peakDb !== null && p.rmsDb !== null ? p.peakDb - p.rmsDb : null)
  const mc = crest(mix), rc = crest(ref)
  return {
    regions,
    loudnessDiff: mix.lufs !== null && ref.lufs !== null ? round1(ref.lufs - mix.lufs) : null,
    widthDiff: mix.sideToMidDb !== null && ref.sideToMidDb !== null ? round1(ref.sideToMidDb - mix.sideToMidDb) : null,
    crestDiff: mc !== null && rc !== null ? round1(mc - rc) : null
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Suggested moves

export type MoveKind = 'eq' | 'gain' | 'width' | 'dynamics'

export interface ReferenceMove {
  id: string
  kind: MoveKind
  /** One line for the list, e.g. "Low end +2.5 dB (low shelf 80 Hz)". */
  label: string
  /** Why, in plain words. */
  detail: string
  /** The change the move makes (dB, or width % for `width`); 0 for advice. */
  amount: number
  /** False = advice only (nothing to apply automatically). */
  applicable: boolean
  region?: RegionId
}

export interface SuggestOptions {
  /** Share of each measured difference to correct, 0..1 (default 0.7: matching fully overshoots on different material). */
  strength?: number
  /** Largest EQ move, dB (default 6). */
  maxEqDb?: number
  /** Smallest difference worth a move, dB (default 1.5). */
  minDiffDb?: number
  /** Ceiling the mix peak may reach after a gain move, dBFS (default -1). */
  ceilingDb?: number
}

const round1 = (v: number): number => Math.round(v * 10) / 10
const roundHalf = (v: number): number => Math.round(v * 2) / 2
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))
const signed = (v: number, digits = 1): string => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(digits)}`

export function suggestMoves(mix: ReferenceProfile, cmp: ProfileCompare, opts: SuggestOptions = {}): ReferenceMove[] {
  const strength = clamp(opts.strength ?? 0.7, 0, 1)
  const maxEq = clamp(opts.maxEqDb ?? 6, 0.5, 12)
  const minDiff = Math.max(0.1, opts.minDiffDb ?? 1.5)
  const ceiling = clamp(opts.ceilingDb ?? -1, -20, 0)
  const moves: ReferenceMove[] = []

  for (const d of cmp.regions) {
    if (d.diffDb === null || Math.abs(d.diffDb) < minDiff) continue
    const r = TONAL_REGIONS.find((x) => x.id === d.id)
    if (!r) continue
    const amount = clamp(roundHalf(d.diffDb * strength), -maxEq, maxEq)
    if (amount === 0) continue
    const shape = r.shape === 2 ? 'low shelf' : r.shape === 3 ? 'high shelf' : 'bell'
    moves.push({
      id: `eq-${r.id}`,
      kind: 'eq',
      region: r.id,
      amount,
      applicable: true,
      label: `${r.label} ${signed(amount)} dB (${shape} ${r.freq >= 1000 ? `${r.freq / 1000} kHz` : `${r.freq} Hz`})`,
      detail: `The reference has ${signed(d.diffDb)} dB ${d.diffDb > 0 ? 'more' : 'less'} ${r.label.toLowerCase()} (${r.fromHz >= 1000 ? `${r.fromHz / 1000} kHz` : `${r.fromHz} Hz`}–${r.toHz >= 1000 ? `${r.toHz / 1000} kHz` : `${r.toHz} Hz`}) relative to its total level.`
    })
  }

  if (cmp.loudnessDiff !== null && Math.abs(cmp.loudnessDiff) >= 1) {
    const want = cmp.loudnessDiff
    if (want < 0) {
      moves.push({ id: 'gain', kind: 'gain', amount: round1(want), applicable: true, label: `Master volume ${signed(want)} dB`, detail: `The mix is ${Math.abs(want).toFixed(1)} LU louder than the reference.` })
    } else {
      const headroom = mix.peakDb === null ? 0 : ceiling - mix.peakDb
      const g = round1(Math.max(0, Math.min(want, headroom)))
      const rest = round1(want - g)
      if (g >= 0.5) {
        moves.push({
          id: 'gain',
          kind: 'gain',
          amount: g,
          applicable: true,
          label: `Master volume ${signed(g)} dB`,
          detail:
            rest >= 0.5
              ? `The reference is ${want.toFixed(1)} LU louder. ${signed(g)} dB keeps peaks under ${ceiling} dBFS; the other ${rest.toFixed(1)} dB needs a limiter on Master.`
              : `The reference is ${want.toFixed(1)} LU louder; peaks stay under ${ceiling} dBFS.`
        })
      } else {
        moves.push({
          id: 'gain',
          kind: 'gain',
          amount: 0,
          applicable: false,
          label: `Louder by ${want.toFixed(1)} dB needs a limiter`,
          detail: `The reference is ${want.toFixed(1)} LU louder but the mix already peaks near ${ceiling} dBFS: add a limiter on Master and raise its input instead of the master volume.`
        })
      }
    }
  }

  if (cmp.widthDiff !== null && Math.abs(cmp.widthDiff) >= 2) {
    const width = clamp(Math.round(100 * 10 ** ((cmp.widthDiff * strength) / 20) / 5) * 5, 50, 150)
    if (width !== 100) {
      moves.push({
        id: 'width',
        kind: 'width',
        amount: width,
        applicable: true,
        label: `Stereo width ${width} % (Utility on Master)`,
        detail: `The reference is ${Math.abs(cmp.widthDiff).toFixed(1)} dB ${cmp.widthDiff > 0 ? 'wider' : 'narrower'} (side against mid). Check mono after widening.`
      })
    }
  }

  if (cmp.crestDiff !== null && Math.abs(cmp.crestDiff) >= 3) {
    const more = cmp.crestDiff > 0
    moves.push({
      id: 'dynamics',
      kind: 'dynamics',
      amount: 0,
      applicable: false,
      label: more ? 'Mix is more dynamic than the reference' : 'Mix is more compressed than the reference',
      detail: more
        ? `Peaks sit ${cmp.crestDiff.toFixed(1)} dB further above the average level than in the reference: a compressor or limiter on Master closes the gap.`
        : `Peaks sit ${Math.abs(cmp.crestDiff).toFixed(1)} dB closer to the average level than in the reference: ease off Master compression or limiting.`
    })
  }
  return moves
}

// ---------------------------------------------------------------------------------------------------------------------
// Apply: one batch of ordinary master commands (one undo step)

export const MATCH_EQ_ID = 'refmatch-eq'
export const MATCH_WIDTH_ID = 'refmatch-width'
export const MATCH_LABEL = 'Reference match'

export interface MasterState {
  gainDb: number
  inserts?: readonly MusicInsert[]
}

const paramIdx = (type: 'parametricEq' | 'utility', key: string): number => INSERT_PARAMS[type].findIndex((p) => p.key === key)

/** Puts `ins` in place of the insert with the same id, or before the first limiter (so the limiter still catches peaks), else last. */
function placeInsert(list: MusicInsert[], ins: MusicInsert): MusicInsert[] {
  const at = list.findIndex((x) => x.id === ins.id)
  if (at >= 0) return list.map((x, i) => (i === at ? ins : x))
  const lim = list.findIndex((x) => x.type === 'limiter')
  if (lim < 0) return [...list, ins]
  return [...list.slice(0, lim), ins, ...list.slice(lim)]
}

/**
 * The commands that apply `moves` (only the applicable ones) to the master: a parametric EQ "refmatch-eq" (re-used and
 * re-set when it is already there, every other band left flat), a Utility "refmatch-width" for width, and the master volume.
 * Returns null when nothing applies.
 */
export function matchCommand(master: MasterState, moves: readonly ReferenceMove[], minGainDb: number, maxGainDb: number): MusicCommand | null {
  const use = moves.filter((m) => m.applicable)
  if (use.length === 0) return null
  let inserts = [...(master.inserts ?? [])]
  const commands: MusicCommand[] = []
  const eq = use.filter((m) => m.kind === 'eq')
  if (eq.length > 0) {
    const ins = newInsert(MATCH_EQ_ID, 'parametricEq')
    const params = INSERT_PARAMS.parametricEq.map((p) => p.def)
    for (const r of TONAL_REGIONS) {
      const m = eq.find((x) => x.region === r.id)
      params[paramIdx('parametricEq', `b${r.eqBand}shape`)] = r.shape
      params[paramIdx('parametricEq', `b${r.eqBand}freq`)] = r.freq
      params[paramIdx('parametricEq', `b${r.eqBand}q`)] = r.q
      params[paramIdx('parametricEq', `b${r.eqBand}gain`)] = m ? m.amount : 0
    }
    inserts = placeInsert(inserts, { ...ins, params })
  }
  const w = use.find((m) => m.kind === 'width')
  if (w) {
    const ins = newInsert(MATCH_WIDTH_ID, 'utility')
    const params = INSERT_PARAMS.utility.map((p) => p.def)
    params[paramIdx('utility', 'width')] = w.amount
    inserts = placeInsert(inserts, { ...ins, params })
  }
  if (eq.length > 0 || w) commands.push({ op: 'setInserts', target: '@master', inserts, label: MATCH_LABEL })
  const g = use.find((m) => m.kind === 'gain')
  if (g) commands.push({ op: 'setMaster', gainDb: clamp(round1(master.gainDb + g.amount), minGainDb, maxGainDb) })
  if (commands.length === 0) return null
  return { op: 'batch', label: MATCH_LABEL, commands }
}
