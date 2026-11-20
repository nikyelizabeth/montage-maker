/**
 * Pure picture-scope samplers (COLOUR-C2). Display-referred Rec.709/sRGB 8-bit RGBA in,
 * analysis buffers out. Never touches disk, caches, or export pixels — scopes are display-only.
 */

/** Rec.709 luma from 0–255 channel values → 0–255. */
export function luma709(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Skin-tone line angle on a Rec.709 Cb–Cr vectorscope (degrees from +Cb / east, CCW).
 * Matches the conventional ~123° I-line used on broadcast monitors (not a vendor brand).
 */
export const SKIN_TONE_DEG = 123

export type ScopeFrame = {
  width: number
  height: number
  /** RGBA8 length width*height*4 */
  data: Uint8ClampedArray | Uint8Array
}

export type HistogramBins = {
  luma: Uint32Array
  r: Uint32Array
  g: Uint32Array
  b: Uint32Array
  bins: number
}

/** Build 0..bins-1 histograms (default 256). */
export function buildHistogram(frame: ScopeFrame, bins = 256): HistogramBins {
  const n = Math.max(2, Math.min(1024, bins | 0))
  const luma = new Uint32Array(n)
  const r = new Uint32Array(n)
  const g = new Uint32Array(n)
  const b = new Uint32Array(n)
  const { width: w, height: h, data } = frame
  const scale = (n - 1) / 255
  const bin = (v: number): number => Math.min(n - 1, Math.max(0, Math.round(v * scale)))
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const rv = data[i] ?? 0
      const gv = data[i + 1] ?? 0
      const bv = data[i + 2] ?? 0
      r[bin(rv)]!++
      g[bin(gv)]!++
      b[bin(bv)]!++
      luma[bin(luma709(rv, gv, bv))]!++
    }
  }
  return { luma, r, g, b, bins: n }
}

export type WaveformMode = 'luma' | 'parade'

/**
 * Waveform / RGB parade accumulation: columns × vertical level bins.
 * Returns a flat Float32Array of length cols * levels (row-major: level major within column for luma;
 * for parade, three side-by-side column bands).
 */
export function buildWaveform(
  frame: ScopeFrame,
  cols: number,
  levels: number,
  mode: WaveformMode = 'luma'
): { cols: number; levels: number; bands: number; data: Float32Array } {
  const c = Math.max(8, Math.min(1024, cols | 0))
  const lv = Math.max(8, Math.min(1024, levels | 0))
  const bands = mode === 'parade' ? 3 : 1
  const out = new Float32Array(c * lv * bands)
  const { width: w, height: h, data } = frame
  if (w < 1 || h < 1) return { cols: c, levels: lv, bands, data: out }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const rv = data[i] ?? 0
      const gv = data[i + 1] ?? 0
      const bv = data[i + 2] ?? 0
      const col = Math.min(c - 1, ((x / w) * c) | 0)
      if (mode === 'luma') {
        const yv = luma709(rv, gv, bv)
        const row = Math.min(lv - 1, ((yv / 255) * lv) | 0)
        out[col * lv + row]!++
      } else {
        const vals = [rv, gv, bv]
        for (let band = 0; band < 3; band++) {
          const row = Math.min(lv - 1, ((vals[band]! / 255) * lv) | 0)
          out[(band * c + col) * lv + row]!++
        }
      }
    }
  }
  return { cols: c, levels: lv, bands, data: out }
}

export type VectorscopeMap = {
  size: number
  /** size*size intensity (center = 0 chroma) */
  data: Float32Array
  /** Skin-tone line endpoints in pixel space (from center). */
  skin: { x0: number; y0: number; x1: number; y1: number }
}

/**
 * Rec.709 Cb/Cr vectorscope (normalized roughly to ±0.5 → plot radius).
 * Skin-tone line drawn at {@link SKIN_TONE_DEG}.
 */
export function buildVectorscope(frame: ScopeFrame, size = 128): VectorscopeMap {
  const s = Math.max(32, Math.min(512, size | 0))
  const data = new Float32Array(s * s)
  const { width: w, height: h, data: px } = frame
  const cx = (s - 1) / 2
  const cy = (s - 1) / 2
  const radius = Math.min(cx, cy) * 0.92

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = (px[i] ?? 0) / 255
      const g = (px[i + 1] ?? 0) / 255
      const b = (px[i + 2] ?? 0) / 255
      const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
      // Rec.709 Cb/Cr (BT.709), scaled into ±0.5-ish for plot
      const cb = (b - Y) / 1.8556
      const cr = (r - Y) / 1.5748
      const pxX = Math.round(cx + cb * 2 * radius)
      const pxY = Math.round(cy - cr * 2 * radius) // Cr up
      if (pxX < 0 || pxY < 0 || pxX >= s || pxY >= s) continue
      data[pxY * s + pxX]!++
    }
  }

  const rad = (SKIN_TONE_DEG * Math.PI) / 180
  // Angle from +Cb (east): skin line through centre
  const skin = {
    x0: cx - Math.cos(rad) * radius,
    y0: cy + Math.sin(rad) * radius,
    x1: cx + Math.cos(rad) * radius,
    y1: cy - Math.sin(rad) * radius
  }
  return { size: s, data, skin }
}

/** Peak bin index for a histogram channel (for tests / harness). */
export function peakBin(bins: Uint32Array): number {
  let best = 0
  let idx = 0
  for (let i = 0; i < bins.length; i++) {
    const v = bins[i]!
    if (v > best) {
      best = v
      idx = i
    }
  }
  return idx
}

/** Mean luma 0–255 of a frame. */
export function meanLuma(frame: ScopeFrame): number {
  const { width: w, height: h, data } = frame
  if (w < 1 || h < 1) return 0
  let sum = 0
  let n = 0
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    sum += luma709(data[o] ?? 0, data[o + 1] ?? 0, data[o + 2] ?? 0)
    n++
  }
  return n ? sum / n : 0
}

/** Solid RGB frame helper for tests. */
export function solidFrame(w: number, h: number, r: number, g: number, b: number, a = 255): ScopeFrame {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    data[o] = r
    data[o + 1] = g
    data[o + 2] = b
    data[o + 3] = a
  }
  return { width: w, height: h, data }
}

/** Horizontal luma ramp 0→255 (left→right), green channel only so luma tracks x. */
export function lumaRampFrame(w: number, h: number): ScopeFrame {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.round((x / Math.max(1, w - 1)) * 255)
      const o = (y * w + x) * 4
      // Approximate equal RGB so luma ≈ v
      data[o] = v
      data[o + 1] = v
      data[o + 2] = v
      data[o + 3] = 255
    }
  }
  return { width: w, height: h, data }
}
