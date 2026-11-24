/**
 * POST-spectral: spectral repair (see docs/spec/audio-post-spectral.md). Offline, CPU, proprietary-safe: our own radix-2 FFT and a
 * Hann-window STFT (75% overlap, weighted overlap-add), no third-party DSP library.
 *
 * A repair is a RECIPE on a clip: a list of time/frequency regions (in source samples and Hz) plus the SHA-256 of the source the recipe
 * was made against. The source file is never modified; applying a recipe produces a new buffer (the caller renders it as an offline job in
 * the main process and seals any temp for protected projects). If the source hash changes the recipe is reported stale, never applied
 * silently. This module has no I/O and no imports (model.ts imports it to validate the optional section field), so it cannot touch
 * keys, disk or the audio thread.
 *
 * Region modes: `attenuate` lowers the magnitude inside the region by `amountDb` (0..96, hum bands and tonal noise); `fill` replaces the
 * magnitude with the median of the same bins just before and after the region (clicks, short transients), keeping the original phase.
 */

export class SpectralRepairError extends Error {}

export const SPECTRAL_CAPS = { regions: 256, recipes: 512, maxFftSize: 8192, minFftSize: 256 } as const
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const HASH_RE = /^[0-9a-f]{64}$/
const MAX_POS = 2 ** 53 - 1
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= MAX_POS

export type SpectralMode = 'attenuate' | 'fill'
/** `t0..t1` are samples from the start of the SOURCE; `f0..f1` are Hz. */
export interface SpectralRegion {
  id: string
  t0: number
  t1: number
  f0: number
  f1: number
  mode: SpectralMode
  /** attenuate only: how far to lower the region, dB (0..96). */
  amountDb: number
  [unknown: string]: unknown
}
export interface SpectralRecipe {
  id: string
  trackId: string
  clipId: string
  /** SHA-256 (lowercase hex) of the source the regions were made against. */
  sourceHash: string
  /** Engine version that made the recipe; a newer engine keeps old recipes readable. */
  engine: 1
  regions: SpectralRegion[]
  [unknown: string]: unknown
}
export interface SpectralSection {
  recipes: SpectralRecipe[]
  [unknown: string]: unknown
}

function parseRegion(raw: unknown, ownerId: string): SpectralRegion {
  if (!isObj(raw)) throw new SpectralRepairError(`Spectral recipe ${ownerId}: a region must be an object.`)
  const { id, t0, t1, f0, f1, mode, amountDb } = raw
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new SpectralRepairError(`Spectral recipe ${ownerId}: region id must be 1..64 letters, digits, - or _.`)
  if (!isPos(t0) || !isPos(t1) || t1 <= t0) throw new SpectralRepairError(`Spectral region ${id}: the end must be after the start (whole samples).`)
  const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 384000
  if (!finite(f0) || !finite(f1) || f1 <= f0) throw new SpectralRepairError(`Spectral region ${id}: the top frequency must be above the bottom one.`)
  if (mode !== 'attenuate' && mode !== 'fill') throw new SpectralRepairError(`Spectral region ${id}: mode must be attenuate or fill.`)
  if (typeof amountDb !== 'number' || !Number.isFinite(amountDb) || amountDb < 0 || amountDb > 96) throw new SpectralRepairError(`Spectral region ${id}: amount must be 0 to 96 dB.`)
  return { ...raw, id, t0, t1, f0, f1, mode, amountDb }
}

/** Validates untrusted data (project file, IPC). Unknown fields are kept. Throws `SpectralRepairError` with a reason. */
export function parseSpectral(value: unknown): SpectralSection {
  if (!isObj(value)) throw new SpectralRepairError('Spectral repair: expected an object.')
  const { recipes } = value
  if (!Array.isArray(recipes) || recipes.length > SPECTRAL_CAPS.recipes) throw new SpectralRepairError(`Spectral repair: expected a list of at most ${SPECTRAL_CAPS.recipes} recipes.`)
  const ids = new Set<string>()
  const clips = new Set<string>()
  const out: SpectralRecipe[] = []
  for (const raw of recipes as unknown[]) {
    if (!isObj(raw)) throw new SpectralRepairError('Spectral recipe: expected an object.')
    const { id, trackId, clipId, sourceHash, engine, regions } = raw
    if (typeof id !== 'string' || !ID_RE.test(id) || ids.has(id)) throw new SpectralRepairError('Spectral recipe: id must be 1..64 letters, digits, - or _, and unique.')
    if (typeof trackId !== 'string' || !ID_RE.test(trackId) || typeof clipId !== 'string' || !ID_RE.test(clipId)) throw new SpectralRepairError(`Spectral recipe ${id}: track and clip ids are not valid.`)
    if (clips.has(`${trackId}/${clipId}`)) throw new SpectralRepairError(`Spectral recipe ${id}: that clip already has a recipe; add regions to it instead.`)
    if (typeof sourceHash !== 'string' || !HASH_RE.test(sourceHash)) throw new SpectralRepairError(`Spectral recipe ${id}: the source hash must be 64 lowercase hex characters.`)
    if (engine !== 1) throw new SpectralRepairError(`Spectral recipe ${id}: unknown engine version.`)
    if (!Array.isArray(regions) || regions.length === 0 || regions.length > SPECTRAL_CAPS.regions) throw new SpectralRepairError(`Spectral recipe ${id}: expected 1 to ${SPECTRAL_CAPS.regions} regions.`)
    const rids = new Set<string>()
    const parsed = (regions as unknown[]).map((r) => {
      const region = parseRegion(r, id)
      if (rids.has(region.id)) throw new SpectralRepairError(`Spectral recipe ${id}: region ids must be unique.`)
      rids.add(region.id)
      return region
    })
    ids.add(id)
    clips.add(`${trackId}/${clipId}`)
    out.push({ ...raw, id, trackId, clipId, sourceHash, engine: 1, regions: parsed })
  }
  return { ...value, recipes: out }
}

export const isEmptySpectral = (s: SpectralSection): boolean => s.recipes.length === 0 && Object.keys(s).length <= 1

/** A recipe is only applied to the exact source it was made for. */
export const recipeIsStale = (recipe: SpectralRecipe, currentSourceHash: string): boolean => recipe.sourceHash !== currentSourceHash

// ---------------------------------------------------------------------------------------------------------------------------
// DSP (pure, offline)
// ---------------------------------------------------------------------------------------------------------------------------

/** In-place iterative radix-2 FFT; `inverse` also scales by 1/n. Length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length
  if (n < 2 || (n & (n - 1)) !== 0 || im.length !== n) throw new SpectralRepairError('FFT size must be a power of two.')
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
    const ang = ((inverse ? 2 : -2) * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < len / 2; k++) {
        const a = i + k
        const b = a + len / 2
        const xr = re[b] * cr - im[b] * ci
        const xi = re[b] * ci + im[b] * cr
        re[b] = re[a] - xr; im[b] = im[a] - xi
        re[a] += xr; im[a] += xi
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = nr
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n }
}

const checkFftSize = (size: number): void => {
  if (!Number.isInteger(size) || size < SPECTRAL_CAPS.minFftSize || size > SPECTRAL_CAPS.maxFftSize || (size & (size - 1)) !== 0) throw new SpectralRepairError(`FFT size must be a power of two from ${SPECTRAL_CAPS.minFftSize} to ${SPECTRAL_CAPS.maxFftSize}.`)
}
const hann = (n: number): Float64Array => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))

export interface Spectrogram {
  fftSize: number
  hop: number
  frames: number
  bins: number
  /** Magnitude in dB re full scale, frames * bins, frame-major. Held in RAM only; clear it on lock. */
  db: Float32Array
}

/** Magnitude spectrogram for display (RAM only). Window start of frame f is `f * hop`. */
export function spectrogram(samples: Float32Array, fftSize = 2048): Spectrogram {
  checkFftSize(fftSize)
  const hop = fftSize / 4
  const frames = samples.length < fftSize ? 0 : Math.floor((samples.length - fftSize) / hop) + 1
  const bins = fftSize / 2 + 1
  const db = new Float32Array(frames * bins)
  const win = hann(fftSize)
  const re = new Float64Array(fftSize)
  const im = new Float64Array(fftSize)
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < fftSize; i++) { re[i] = samples[f * hop + i] * win[i]; im[i] = 0 }
    fft(re, im)
    for (let k = 0; k < bins; k++) db[f * bins + k] = 20 * Math.log10(Math.max(1e-9, (2 * Math.hypot(re[k], im[k])) / fftSize))
  }
  return { fftSize, hop, frames, bins, db }
}

const binOf = (hz: number, rate: number, fftSize: number): number => Math.round((hz * fftSize) / rate)

/**
 * Applies a recipe's regions to mono samples and returns a NEW buffer (input untouched). Same length as the input. Frames that touch no
 * region pass through unchanged (analysis and synthesis windows are the same Hann, divided by the summed window energy), so audio outside the
 * regions is reproduced within float rounding.
 */
export function applyRegions(samples: Float32Array, sampleRate: number, regions: readonly SpectralRegion[], fftSize = 2048): Float32Array {
  checkFftSize(fftSize)
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 384000) throw new SpectralRepairError('Sample rate is out of range.')
  const out = Float32Array.from(samples)
  if (regions.length === 0 || samples.length < fftSize) return out
  const hop = fftSize / 4
  const bins = fftSize / 2 + 1
  const win = hann(fftSize)
  const frames = Math.floor((samples.length - fftSize) / hop) + 1
  const acc = new Float64Array(samples.length)
  const covered = new Uint8Array(samples.length)
  const re = new Float64Array(fftSize)
  const im = new Float64Array(fftSize)
  const mag = new Float64Array(bins)
  const spec = (f: number): { re: Float64Array; im: Float64Array } => {
    const r = new Float64Array(fftSize)
    const m = new Float64Array(fftSize)
    for (let i = 0; i < fftSize; i++) r[i] = samples[f * hop + i] * win[i]
    fft(r, m)
    return { re: r, im: m }
  }
  for (let f = 0; f < frames; f++) {
    const w0 = f * hop
    const w1 = w0 + fftSize
    const hit = regions.filter((r) => r.t0 < w1 && r.t1 > w0)
    if (hit.length === 0) continue
    for (let i = 0; i < fftSize; i++) { re[i] = samples[w0 + i] * win[i]; im[i] = 0 }
    fft(re, im)
    for (let k = 0; k < bins; k++) mag[k] = Math.hypot(re[k], im[k])
    const gain = new Float64Array(bins).fill(1)
    for (const r of hit) {
      const lo = Math.max(0, binOf(r.f0, sampleRate, fftSize))
      const hi = Math.min(bins - 1, binOf(r.f1, sampleRate, fftSize))
      if (r.mode === 'attenuate') {
        const g = 10 ** (-r.amountDb / 20)
        for (let k = lo; k <= hi; k++) gain[k] = Math.min(gain[k], g)
      } else {
        const before = f > 0 ? spec(Math.max(0, Math.floor((r.t0 - fftSize) / hop))) : null
        const afterF = Math.min(frames - 1, Math.ceil(r.t1 / hop))
        const after = spec(afterF)
        for (let k = lo; k <= hi; k++) {
          const ref = [before ? Math.hypot(before.re[k], before.im[k]) : null, Math.hypot(after.re[k], after.im[k])].filter((x): x is number => x !== null)
          const target = ref.length === 2 ? Math.min(ref[0], ref[1]) : ref[0]
          if (mag[k] > target) gain[k] = Math.min(gain[k], target / Math.max(mag[k], 1e-12))
        }
      }
    }
    for (let k = 0; k < bins; k++) {
      re[k] *= gain[k]; im[k] *= gain[k]
      if (k > 0 && k < fftSize / 2) { re[fftSize - k] = re[k]; im[fftSize - k] = -im[k] }
    }
    fft(re, im, true)
    for (let i = 0; i < fftSize; i++) { acc[w0 + i] += re[i] * win[i]; covered[w0 + i] = 1 }
  }
  // Replace only the samples a touched frame reached with a full 4-frame overlap. The audio outside the regions' frames is the
  // original: blend at the edges by recomputing the untouched share of the overlap-add (original contributes where frames were skipped).
  const share = new Float64Array(samples.length)
  const wsum = new Float64Array(samples.length)
  for (let f = 0; f < frames; f++) {
    const w0 = f * hop
    const w1 = w0 + fftSize
    const touched = regions.some((r) => r.t0 < w1 && r.t1 > w0)
    for (let i = 0; i < fftSize; i++) {
      wsum[w0 + i] += win[i] * win[i]
      if (!touched) share[w0 + i] += samples[w0 + i] * win[i] * win[i]
    }
  }
  for (let i = 0; i < samples.length; i++) {
    if (covered[i] && wsum[i] > 1e-6) out[i] = (acc[i] + share[i]) / wsum[i]
  }
  return out
}

/** Applies a clip's recipe only when the source hash matches; a stale recipe is refused with a reason. */
export function applyRecipe(recipe: SpectralRecipe, currentSourceHash: string, samples: Float32Array, sampleRate: number, fftSize = 2048): Float32Array {
  if (recipeIsStale(recipe, currentSourceHash)) throw new SpectralRepairError('The source audio has changed since this repair was made, so it was not applied. Make the repair again.')
  return applyRegions(samples, sampleRate, recipe.regions, fftSize)
}

/** Time/frequency rectangle -> region from display units (seconds, Hz); clamps and snaps to whole samples. */
export function regionFromSelection(id: string, startSec: number, endSec: number, fLow: number, fHigh: number, sampleRate: number, mode: SpectralMode, amountDb = 24): SpectralRegion {
  const a = Math.max(0, Math.round(Math.min(startSec, endSec) * sampleRate))
  const b = Math.max(a + 1, Math.round(Math.max(startSec, endSec) * sampleRate))
  const lo = Math.max(0, Math.min(fLow, fHigh))
  const hi = Math.min(sampleRate / 2, Math.max(fLow, fHigh))
  return { id, t0: a, t1: b, f0: lo, f1: Math.max(hi, lo + 1), mode, amountDb }
}
