/**
 * Image Studio filter set (IMG-filters, G9-IMG-1; dark behind `imageStudio`). Pure CPU maths over RGBA8: no I/O, no Electron.
 * Five families (blur, sharpen, noise, distort, render) kept as an additive, ordered `filters` list on the quick-edit stack, so
 * the original is never touched and a saved stack round-trips as plain JSON. Each filter is declared in VOR (`vor/imageFilterOps.ts`
 * is generated from this table), never a second effects system. The grade and the colour looks stay in `imageQuickEdit`.
 *
 * Resolution independence: every size parameter is a ratio of the shorter side, so a 1600 px preview and the full-size export agree
 * within the documented tolerance (see `IMAGE_FILTER_TOLERANCE`). Noise is the one exception by design: it is per-pixel, so its grain
 * is finer on a bigger picture (zero-mean, same strength); it is seeded and deterministic for a given size.
 * Memory: neighbourhood filters hold up to three transient copies of the picture; the export gate adds `IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL` when any is active.
 */
import { IMAGE_SLICE_PIXELS } from './imageBudget'

export const IMAGE_FILTERS_VERSION = 1 as const
export const MAX_IMAGE_FILTERS = 16

export type ImageFilterFamily = 'blur' | 'sharpen' | 'noise' | 'distort' | 'render'
export const IMAGE_FILTER_FAMILIES: readonly ImageFilterFamily[] = ['blur', 'sharpen', 'noise', 'distort', 'render']
export const IMAGE_FILTER_FAMILY_LABEL: Record<ImageFilterFamily, string> = { blur: 'Blur', sharpen: 'Sharpen', noise: 'Noise', distort: 'Distort', render: 'Render' }

export interface ImageFilterParamDef { id: string; label: string; min: number; max: number; default: number; step: number }
export interface ImageFilterDef {
  family: ImageFilterFamily
  label: string
  params: readonly ImageFilterParamDef[]
  /** Pixels of the neighbourhood (halo) the filter reads, as a ratio of the shorter side at the maximum setting (0 = per-pixel). */
  halo: number
}

const p = (id: string, label: string, min: number, max: number, def: number, step = 0.01): ImageFilterParamDef => ({ id, label, min, max, default: def, step })

export const IMAGE_FILTERS = {
  gaussianBlur: { family: 'blur', label: 'Gaussian blur', halo: 0.05, params: [p('radius', 'Radius', 0, 1, 0.2)] },
  motionBlur: { family: 'blur', label: 'Motion blur', halo: 0.05, params: [p('length', 'Length', 0, 1, 0.3), p('angle', 'Angle', -180, 180, 0, 1)] },
  unsharpMask: { family: 'sharpen', label: 'Unsharp mask', halo: 0.02, params: [p('amount', 'Amount', 0, 1, 0.5), p('radius', 'Radius', 0, 1, 0.25)] },
  addNoise: { family: 'noise', label: 'Add noise', halo: 0, params: [p('amount', 'Amount', 0, 1, 0.2), p('seed', 'Seed', 0, 9999, 1, 1)] },
  reduceNoise: { family: 'noise', label: 'Reduce noise', halo: 0.002, params: [p('strength', 'Strength', 0, 1, 0.5)] },
  pinch: { family: 'distort', label: 'Pinch / bulge', halo: 0, params: [p('amount', 'Amount', -1, 1, 0.4)] },
  swirl: { family: 'distort', label: 'Swirl', halo: 0, params: [p('amount', 'Amount', -1, 1, 0.4)] },
  ripple: { family: 'distort', label: 'Ripple', halo: 0.03, params: [p('amount', 'Amount', 0, 1, 0.4), p('size', 'Wave size', 0, 1, 0.5)] },
  vignette: { family: 'render', label: 'Vignette', halo: 0, params: [p('amount', 'Amount', 0, 1, 0.5), p('size', 'Size', 0, 1, 0.5)] },
  border: { family: 'render', label: 'Border', halo: 0, params: [p('width', 'Width', 0, 1, 0.3), p('shade', 'Shade (black to white)', 0, 1, 1)] }
} as const satisfies Record<string, ImageFilterDef>

export type ImageFilterName = keyof typeof IMAGE_FILTERS
export const IMAGE_FILTER_NAMES = Object.keys(IMAGE_FILTERS) as ImageFilterName[]

/** Preview-vs-export agreement for deterministic filters (everything but addNoise): mean absolute difference, 0..255 scale. */
export const IMAGE_FILTER_TOLERANCE = { meanAbsDiff: 4 } as const

export interface ImageFilterEntry {
  /** Stable id inside the stack (for undo and list keys). */
  id: string
  name: ImageFilterName
  enabled: boolean
  params: Record<string, number>
}

export const defaultFilterParams = (name: ImageFilterName): Record<string, number> =>
  Object.fromEntries(IMAGE_FILTERS[name].params.map((d) => [d.id, d.default]))

export const newImageFilter = (name: ImageFilterName, id: string): ImageFilterEntry => ({ id, name, enabled: true, params: defaultFilterParams(name) })

const num = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/** Hostile-input reader: unknown names are dropped, params clamped, the list capped. Absent/empty = undefined. */
export function cleanImageFilters(raw: unknown): ImageFilterEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: ImageFilterEntry[] = []
  const seen = new Set<string>()
  for (const r of raw) {
    if (out.length >= MAX_IMAGE_FILTERS) break
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (typeof o.name !== 'string' || !Object.prototype.hasOwnProperty.call(IMAGE_FILTERS, o.name)) continue
    const name = o.name as ImageFilterName
    let id = typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 40 ? o.id : `f${out.length + 1}`
    while (seen.has(id)) id += '_'
    seen.add(id)
    const given = (o.params && typeof o.params === 'object' ? o.params : {}) as Record<string, unknown>
    const params: Record<string, number> = {}
    for (const d of IMAGE_FILTERS[name].params) params[d.id] = num(given[d.id], d.min, d.max, d.default)
    out.push({ id, name, enabled: o.enabled !== false, params })
  }
  return out.length > 0 ? out : undefined
}

/** An entry changes nothing at its neutral setting (so it can be skipped). */
export function filterIsNeutral(e: ImageFilterEntry): boolean {
  const q = e.params
  switch (e.name) {
    case 'gaussianBlur': return q.radius! <= 0
    case 'motionBlur': return q.length! <= 0
    case 'unsharpMask': return q.amount! <= 0
    case 'addNoise': return q.amount! <= 0
    case 'reduceNoise': return q.strength! <= 0
    case 'pinch': case 'swirl': case 'ripple': return q.amount! === 0
    case 'vignette': return q.amount! <= 0
    case 'border': return q.width! <= 0
  }
}

export const imageFiltersActive = (f: readonly ImageFilterEntry[] | undefined): boolean => !!f && f.some((e) => e.enabled && !filterIsNeutral(e))

// ---------------------------------------------------------------------------------------------------------------------------------
// Maths. All in place on RGBA8; alpha is carried through unchanged except where a geometric filter moves pixels (alpha moves with them).

const clamp8 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0)
const tick = (): Promise<void> => new Promise((r) => setImmediate(r))
const bandRows = (w: number): number => Math.max(1, Math.floor(IMAGE_SLICE_PIXELS / Math.max(1, w)))

/** Radius in pixels from a 0..1 ratio: `maxFrac` of the shorter side at 1. */
const px = (ratio: number, w: number, h: number, maxFrac: number): number => ratio * maxFrac * Math.min(w, h)

/** One horizontal box pass over rows y0..y1 (clamped edges), running sum so cost is independent of the radius. */
function boxH(src: Uint8Array, dst: Uint8Array, w: number, r: number, y0: number, y1: number): void {
  const inv = 1 / (2 * r + 1)
  for (let y = y0; y < y1; y++) {
    const row = y * w * 4
    for (let c = 0; c < 4; c++) {
      let sum = 0
      for (let k = -r; k <= r; k++) sum += src[row + Math.min(w - 1, Math.max(0, k)) * 4 + c]!
      for (let x = 0; x < w; x++) {
        dst[row + x * 4 + c] = (sum * inv + 0.5) | 0
        const add = Math.min(w - 1, x + r + 1), sub = Math.max(0, x - r)
        sum += src[row + add * 4 + c]! - src[row + sub * 4 + c]!
      }
    }
  }
}

/** One vertical box pass over rows y0..y1: a running column sum that is primed at y0, so bands are independent. */
function boxV(src: Uint8Array, dst: Uint8Array, w: number, h: number, r: number, y0: number, y1: number): void {
  const inv = 1 / (2 * r + 1)
  const acc = new Float64Array(w * 4)
  for (let k = -r; k <= r; k++) {
    const row = Math.min(h - 1, Math.max(0, y0 + k)) * w * 4
    for (let i = 0; i < w * 4; i++) acc[i]! += src[row + i]!
  }
  for (let y = y0; y < y1; y++) {
    const o = y * w * 4
    for (let i = 0; i < w * 4; i++) dst[o + i] = (acc[i]! * inv + 0.5) | 0
    const add = Math.min(h - 1, y + r + 1) * w * 4, sub = Math.max(0, y - r) * w * 4
    for (let i = 0; i < w * 4; i++) acc[i]! += src[add + i]! - src[sub + i]!
  }
}

/** Gaussian by three box passes each way. `sigma` in pixels. Result written back into `data`. */
async function gaussian(data: Uint8Array, w: number, h: number, sigma: number): Promise<void> {
  if (sigma < 0.3) return
  const width = Math.sqrt((12 * sigma * sigma) / 3 + 1)
  const r = Math.max(1, Math.round((width - 1) / 2))
  const tmp = new Uint8Array(data.length)
  const rows = bandRows(w)
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y += rows) { boxH(data, tmp, w, r, y, Math.min(h, y + rows)); await tick() }
    for (let y = 0; y < h; y += rows) { boxV(tmp, data, w, h, r, y, Math.min(h, y + rows)); await tick() }
  }
}

async function gaussianBlur(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  await gaussian(d, w, h, px(q.radius!, w, h, 0.05) * 0.5)
}

async function motionBlur(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const len = px(q.length!, w, h, 0.1)
  if (len < 1) return
  const half = len / 2
  const steps = Math.min(41, Math.max(3, Math.round(len) | 1))
  const a = (q.angle! * Math.PI) / 180
  const dx = Math.cos(a), dy = Math.sin(a)
  const src = new Uint8Array(d)
  const rows = bandRows(w)
  for (let y0 = 0; y0 < h; y0 += rows) {
    for (let y = y0; y < Math.min(h, y0 + rows); y++) {
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, al = 0
        for (let s = 0; s < steps; s++) {
          const t = (s / (steps - 1) - 0.5) * 2 * half
          const sx = Math.min(w - 1, Math.max(0, Math.round(x + dx * t)))
          const sy = Math.min(h - 1, Math.max(0, Math.round(y + dy * t)))
          const o = (sy * w + sx) * 4
          r += src[o]!; g += src[o + 1]!; b += src[o + 2]!; al += src[o + 3]!
        }
        const o = (y * w + x) * 4
        d[o] = (r / steps + 0.5) | 0; d[o + 1] = (g / steps + 0.5) | 0; d[o + 2] = (b / steps + 0.5) | 0; d[o + 3] = (al / steps + 0.5) | 0
      }
    }
    await tick()
  }
}

async function unsharpMask(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const blurred = new Uint8Array(d)
  await gaussian(blurred, w, h, Math.max(0.5, px(q.radius!, w, h, 0.02)))
  const gain = q.amount! * 3
  const rows = bandRows(w)
  for (let y0 = 0; y0 < h; y0 += rows) {
    const end = Math.min(h, y0 + rows) * w * 4
    for (let o = y0 * w * 4; o < end; o += 4) {
      d[o] = clamp8(d[o]! + gain * (d[o]! - blurred[o]!))
      d[o + 1] = clamp8(d[o + 1]! + gain * (d[o + 1]! - blurred[o + 1]!))
      d[o + 2] = clamp8(d[o + 2]! + gain * (d[o + 2]! - blurred[o + 2]!))
    }
    await tick()
  }
}

/** Integer hash of (x, y, seed) to 0..1: position based, so bands and slices never change the result. */
function hash01(x: number, y: number, seed: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed + 1, 2246822519)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  n ^= n >>> 16
  return (n >>> 0) / 4294967296
}

async function addNoise(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const amp = q.amount! * 80
  const seed = Math.round(q.seed!)
  const rows = bandRows(w)
  for (let y0 = 0; y0 < h; y0 += rows) {
    for (let y = y0; y < Math.min(h, y0 + rows); y++) {
      for (let x = 0; x < w; x++) {
        // Sum of two uniforms: a triangular, zero-mean value in -1..1 (mono, so it reads as grain not colour speckle).
        const n = (hash01(x, y, seed) + hash01(x, y, seed + 7919) - 1) * amp
        const o = (y * w + x) * 4
        d[o] = clamp8(d[o]! + n); d[o + 1] = clamp8(d[o + 1]! + n); d[o + 2] = clamp8(d[o + 2]! + n)
      }
    }
    await tick()
  }
}

async function reduceNoise(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const src = new Uint8Array(d)
  const s = q.strength!
  const win = new Uint8Array(9)
  const rows = bandRows(w)
  for (let y0 = 0; y0 < h; y0 += rows) {
    for (let y = y0; y < Math.min(h, y0 + rows); y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4
        for (let c = 0; c < 3; c++) {
          let n = 0
          for (let j = -1; j <= 1; j++) {
            const yy = Math.min(h - 1, Math.max(0, y + j))
            for (let i = -1; i <= 1; i++) win[n++] = src[(yy * w + Math.min(w - 1, Math.max(0, x + i))) * 4 + c]!
          }
          // insertion sort of 9 values; the median keeps edges, the blend keeps the original detail at low strength
          for (let a = 1; a < 9; a++) { const v = win[a]!; let b = a - 1; while (b >= 0 && win[b]! > v) { win[b + 1] = win[b]!; b-- } win[b + 1] = v }
          d[o + c] = clamp8(src[o + c]! * (1 - s) + win[4]! * s)
        }
      }
    }
    await tick()
  }
}

/** Inverse-mapped geometric filter: `map` gives the source position for the output pixel (normalised to the radius). Bilinear, clamped. */
async function remap(d: Uint8Array, w: number, h: number, map: (x: number, y: number) => [number, number]): Promise<void> {
  const src = new Uint8Array(d)
  const rows = bandRows(w)
  for (let y0 = 0; y0 < h; y0 += rows) {
    for (let y = y0; y < Math.min(h, y0 + rows); y++) {
      for (let x = 0; x < w; x++) {
        const [sx0, sy0] = map(x, y)
        const sx = Math.min(w - 1, Math.max(0, sx0)), sy = Math.min(h - 1, Math.max(0, sy0))
        const x0 = sx | 0, y0i = sy | 0, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0i + 1)
        const fx = sx - x0, fy = sy - y0i
        const o = (y * w + x) * 4
        const a = (y0i * w + x0) * 4, b = (y0i * w + x1) * 4, c = (y1 * w + x0) * 4, e = (y1 * w + x1) * 4
        for (let k = 0; k < 4; k++) {
          const top = src[a + k]! * (1 - fx) + src[b + k]! * fx
          const bot = src[c + k]! * (1 - fx) + src[e + k]! * fx
          d[o + k] = (top * (1 - fy) + bot * fy + 0.5) | 0
        }
      }
    }
    await tick()
  }
}

async function pinch(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const a = q.amount!
  const e = a >= 0 ? 1 + a : 1 / (1 - a)
  const cx = (w - 1) / 2, cy = (h - 1) / 2, R = Math.min(w, h) / 2
  await remap(d, w, h, (x, y) => {
    const dx = (x - cx) / R, dy = (y - cy) / R
    const r = Math.hypot(dx, dy)
    if (r >= 1 || r === 0) return [x, y]
    const k = Math.pow(r, e) / r
    return [cx + dx * k * R, cy + dy * k * R]
  })
}

async function swirl(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const a = q.amount! * Math.PI * 2
  const cx = (w - 1) / 2, cy = (h - 1) / 2, R = Math.min(w, h) / 2
  await remap(d, w, h, (x, y) => {
    const dx = (x - cx) / R, dy = (y - cy) / R
    const r = Math.hypot(dx, dy)
    if (r >= 1) return [x, y]
    const t = a * (1 - r) * (1 - r)
    const cs = Math.cos(t), sn = Math.sin(t)
    return [cx + (dx * cs - dy * sn) * R, cy + (dx * sn + dy * cs) * R]
  })
}

async function ripple(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const short = Math.min(w, h)
  const amp = q.amount! * 0.03 * short
  const len = (0.04 + q.size! * 0.2) * short
  const k = (Math.PI * 2) / len
  await remap(d, w, h, (x, y) => [x + amp * Math.sin(y * k), y + amp * Math.sin(x * k)])
}

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

async function vignette(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const cx = (w - 1) / 2, cy = (h - 1) / 2
  const corner = Math.hypot(cx, cy) || 1
  const start = q.size! * 0.8
  const rows = bandRows(w)
  for (let y0 = 0; y0 < h; y0 += rows) {
    for (let y = y0; y < Math.min(h, y0 + rows); y++) {
      for (let x = 0; x < w; x++) {
        const t = smooth(start, 1, Math.hypot(x - cx, y - cy) / corner)
        const m = 1 - q.amount! * t
        const o = (y * w + x) * 4
        d[o] = clamp8(d[o]! * m); d[o + 1] = clamp8(d[o + 1]! * m); d[o + 2] = clamp8(d[o + 2]! * m)
      }
    }
    await tick()
  }
}

async function border(d: Uint8Array, w: number, h: number, q: Record<string, number>): Promise<void> {
  const t = Math.min(Math.floor(Math.min(w, h) / 2), Math.round(px(q.width!, w, h, 0.1)))
  if (t <= 0) return
  const v = clamp8(q.shade! * 255)
  for (let y = 0; y < h; y++) {
    const edgeRow = y < t || y >= h - t
    for (let x = 0; x < w; x++) {
      if (!edgeRow && x >= t && x < w - t) { x = w - t - 1; continue }
      const o = (y * w + x) * 4
      d[o] = v; d[o + 1] = v; d[o + 2] = v
    }
    if (y % 64 === 0) await tick()
  }
}

type Impl = (d: Uint8Array, w: number, h: number, q: Record<string, number>) => Promise<void>
const IMPLS: Record<ImageFilterName, Impl> = { gaussianBlur, motionBlur, unsharpMask, addNoise, reduceNoise, pinch, swirl, ripple, vignette, border }

/** Applies the enabled filters in order, in place, yielding to the event loop between bands. Width/height are of `rgba`. */
export async function applyImageFilters(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, filters: readonly ImageFilterEntry[] | undefined): Promise<void> {
  const list = cleanImageFilters(filters)
  if (!list || width < 1 || height < 1 || rgba.length < width * height * 4) return
  // Uint8ClampedArray and Uint8Array share a buffer layout; the maths below only needs byte access.
  const d = rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength)
  for (const e of list) {
    if (!e.enabled || filterIsNeutral(e)) continue
    await IMPLS[e.name](d, width, height, e.params)
  }
}
