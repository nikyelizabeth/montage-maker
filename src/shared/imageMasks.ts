/**
 * Image Studio masks (IMG-masks, dark behind `imageStudio`). Pure: no I/O, no Electron.
 * Selections (rectangle, ellipse, lasso/polygon), painted masks, linear and radial gradients are combined (add / subtract /
 * intersect / invert, feather) into one 0..1 coverage and used to restrict a LOCAL colour adjustment. Stored as additive JSON next
 * to the picture (the quick-edit stack); the original file is never written.
 * No second mask implementation: shape coverage is `montage/maskOps.maskCoverageAt` (the 1.6.22 vector masks) and the grade is the
 * shared `colour/bake.applyGradeRgba8` (same lerp as `montage/adjustmentLayers.applyAdjustmentRgba8`, with a per-pixel coverage map
 * instead of a shape list). Still masks only: no video/temporal masks. AI subject/sky masks are deferred.
 */
import { applyGradeRgba8 } from './colour/bake'
import { IDENTITY_ADJUSTMENTS, identityGrade, isIdentityAdjustments, type GradeAdjustments } from './colour/gradeSpec'
import { pressureAt } from './imageBrush'
import { cleanMask, maskCoverageAt, MAX_MASK_POINTS, type VectorMask } from './montage/maskOps'

export const IMAGE_MASK_FEATURE = 'image-masks'
export const MAX_LOCAL_ADJUSTMENTS = 8
export const MAX_MASK_PARTS = 8
export const MAX_STROKES = 64
export const MAX_STROKE_POINTS = 256
/** A painted mask is rasterised at most this many pixels on the long side, then sampled (bounded memory for any picture size). */
export const PAINT_RASTER_MAX = 1024

export type MaskCombine = 'add' | 'subtract' | 'intersect'
export const MASK_COMBINES: readonly MaskCombine[] = ['add', 'subtract', 'intersect']

export interface PaintStroke {
  /** Normalised 0..1 of the picture. */
  points: { x: number; y: number; /** Pen pressure 0..1 (IMG-brushes); absent = full. */ p?: number }[]
  /** Brush radius as a fraction of the picture's longer side. */
  radius: number
  /** 0 = very soft edge .. 1 = hard. */
  hardness: number
  /** True removes paint (eraser). */
  erase?: boolean
  /** IMG-brushes, all optional (absent = the 1.7.3 look): ceiling of the stroke, per-stamp build-up, stamp spacing (x radius). */
  opacity?: number
  flow?: number
  spacing?: number
}

export type ImageMaskSource =
  | { kind: 'shape'; shape: VectorMask }
  | { kind: 'linear'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'radial'; cx: number; cy: number; rx: number; ry: number; feather: number }
  | { kind: 'paint'; strokes: PaintStroke[] }

export interface ImageMaskPart {
  id: string
  combine: MaskCombine
  invert?: boolean
  /** 0..1 strength of this part; default 1. */
  opacity?: number
  source: ImageMaskSource
}

/** A local adjustment: the shared grade adjustments applied only where the combined mask covers the picture. */
export interface LocalAdjustment {
  id: string
  name?: string
  parts: ImageMaskPart[]
  /** Flip the combined mask (select the rest of the picture). */
  invert?: boolean
  adjust: GradeAdjustments
  /** 0..1, default 1. */
  opacity?: number
}

const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const num = (v: unknown, lo: number, hi: number, fb: number): number => (finite(v) ? Math.min(hi, Math.max(lo, v)) : fb)
const cleanId = (raw: unknown, fb: string): string => (typeof raw === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : fb)

function cleanStroke(raw: unknown): PaintStroke | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const pts: PaintStroke['points'] = []
  for (const p of Array.isArray(o.points) ? o.points : []) {
    if (pts.length >= MAX_STROKE_POINTS) break
    if (p && typeof p === 'object' && finite((p as { x?: unknown }).x) && finite((p as { y?: unknown }).y)) {
      const pr = (p as { p?: unknown }).p
      pts.push({ x: clamp01((p as { x: number }).x), y: clamp01((p as { y: number }).y), ...(finite(pr) ? { p: num(pr, 0.05, 1, 1) } : {}) })
    }
  }
  if (pts.length < 1) return null
  const s: PaintStroke = { points: pts, radius: num(o.radius, 0.002, 0.5, 0.03), hardness: num(o.hardness, 0, 1, 0.5) }
  if (o.erase === true) s.erase = true
  if (finite(o.opacity) && o.opacity < 1) s.opacity = num(o.opacity, 0.05, 1, 1)
  if (finite(o.flow) && o.flow < 1) s.flow = num(o.flow, 0.05, 1, 1)
  if (finite(o.spacing)) s.spacing = num(o.spacing, 0.05, 1, 0.25)
  return s
}

function cleanSource(raw: unknown): ImageMaskSource | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.kind === 'shape') {
    const shape = cleanMask(o.shape)
    return shape && shape.shape !== 'bezier' ? { kind: 'shape', shape } : null
  }
  if (o.kind === 'linear') {
    const s = { x0: num(o.x0, 0, 1, 0.5), y0: num(o.y0, 0, 1, 0), x1: num(o.x1, 0, 1, 0.5), y1: num(o.y1, 0, 1, 1) }
    return s.x0 === s.x1 && s.y0 === s.y1 ? null : { kind: 'linear', ...s }
  }
  if (o.kind === 'radial') {
    return { kind: 'radial', cx: num(o.cx, 0, 1, 0.5), cy: num(o.cy, 0, 1, 0.5), rx: num(o.rx, 0.01, 1, 0.3), ry: num(o.ry, 0.01, 1, 0.3), feather: num(o.feather, 0, 1, 0.5) }
  }
  if (o.kind === 'paint') {
    const strokes: PaintStroke[] = []
    for (const r of Array.isArray(o.strokes) ? o.strokes : []) {
      if (strokes.length >= MAX_STROKES) break
      const s = cleanStroke(r)
      if (s) strokes.push(s)
    }
    return strokes.length ? { kind: 'paint', strokes } : null
  }
  return null
}

function cleanPart(raw: unknown, index: number): ImageMaskPart | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const source = cleanSource(o.source)
  if (!source) return null
  const part: ImageMaskPart = { id: cleanId(o.id, `p${index}`), combine: (MASK_COMBINES as readonly unknown[]).includes(o.combine) ? (o.combine as MaskCombine) : 'add', source }
  if (o.invert === true) part.invert = true
  const op = num(o.opacity, 0, 1, 1)
  if (op !== 1) part.opacity = op
  return part
}

/** Hostile-input reader for the local adjustment list; unusable entries are dropped, values clamped, counts bounded. */
export function cleanLocalAdjustments(raw: unknown): LocalAdjustment[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: LocalAdjustment[] = []
  for (let i = 0; i < raw.length && out.length < MAX_LOCAL_ADJUSTMENTS; i++) {
    const o = raw[i]
    if (!o || typeof o !== 'object') continue
    const r = o as Record<string, unknown>
    const parts: ImageMaskPart[] = []
    for (const p of Array.isArray(r.parts) ? r.parts : []) {
      if (parts.length >= MAX_MASK_PARTS) break
      const c = cleanPart(p, parts.length)
      if (c) parts.push(c)
    }
    if (!parts.length) continue
    const adj = (r.adjust && typeof r.adjust === 'object' ? r.adjust : {}) as Record<string, unknown>
    const adjust = { ...IDENTITY_ADJUSTMENTS }
    for (const k of Object.keys(IDENTITY_ADJUSTMENTS) as (keyof GradeAdjustments)[]) adjust[k] = num(adj[k], k === 'exposure' ? -5 : -1, k === 'exposure' ? 5 : 1, 0)
    const la: LocalAdjustment = { id: cleanId(r.id, `l${out.length}`), parts, adjust }
    if (typeof r.name === 'string' && r.name.trim()) la.name = r.name.trim().slice(0, 40)
    if (r.invert === true) la.invert = true
    const op = num(r.opacity, 0, 1, 1)
    if (op !== 1) la.opacity = op
    out.push(la)
  }
  return out.length ? out : undefined
}

export const localAdjustmentActive = (l: LocalAdjustment): boolean => !isIdentityAdjustments(l.adjust) && (l.opacity ?? 1) > 0
export const localAdjustmentsActive = (list: LocalAdjustment[] | undefined): boolean => !!list && list.some(localAdjustmentActive)

/** Decimate a freehand lasso to at most `max` points (even stride, ends kept) so it fits the polygon mask limit. */
export function simplifyLasso(points: { x: number; y: number }[], max = MAX_MASK_POINTS): { x: number; y: number }[] {
  if (points.length <= max) return points.slice()
  const out: { x: number; y: number }[] = []
  for (let i = 0; i < max; i++) out.push(points[Math.round((i * (points.length - 1)) / (max - 1))]!)
  return out
}

/** Rasterised paint (0..255 coverage), long side <= PAINT_RASTER_MAX; sampled by normalised coordinates. */
export interface PaintRaster { w: number; h: number; data: Uint8Array }

/** Paint size for a picture: keeps the aspect ratio, long side bounded. */
export function paintRasterSize(w: number, h: number): { w: number; h: number } {
  const k = Math.min(1, PAINT_RASTER_MAX / Math.max(1, w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

/** Stamp the strokes (in order; eraser removes) into a bounded raster. Pure, deterministic. */
export function rasterizePaint(strokes: PaintStroke[], picW: number, picH: number): PaintRaster {
  const { w, h } = paintRasterSize(picW, picH)
  const data = new Uint8Array(w * h)
  const long = Math.max(w, h)
  let acc: Uint8Array | null = null
  for (const s of strokes) {
    const baseR = Math.max(1, s.radius * long)
    const flow = s.flow ?? 1
    const cap = Math.round((s.opacity ?? 1) * 255)
    // A stroke with flow/opacity builds up in its own buffer (capped at its opacity), then joins the paint; plain strokes stamp directly.
    const layered = flow < 1 || cap < 255
    if (layered) { if (!acc) acc = new Uint8Array(w * h); else acc.fill(0) }
    const stamp = (cx: number, cy: number, pr: number): void => {
      const r = Math.max(1, baseR * pr)
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r))
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r))
      const inner = r * s.hardness
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
          if (d > r) continue
          const k = d <= inner ? 1 : (r - d) / Math.max(1e-6, r - inner)
          const i = y * w + x
          if (!layered) {
            const v = Math.round(k * 255)
            data[i] = s.erase ? Math.max(0, data[i]! - v) : Math.max(data[i]!, v)
          } else {
            const cur = acc![i]!
            acc![i] = Math.min(cap, Math.round(cur + (255 - cur) * k * flow))
          }
        }
      }
    }
    const spacing = s.spacing ?? 0.25
    const pts = s.points
    let px = pts[0]!.x * w, py = pts[0]!.y * h, pp = pressureAt(pts[0]!)
    stamp(px, py, pp)
    for (let i = 1; i < pts.length; i++) {
      const qx = pts[i]!.x * w, qy = pts[i]!.y * h, qp = pressureAt(pts[i]!)
      const len = Math.hypot(qx - px, qy - py)
      const step = Math.max(0.5, baseR * Math.min(pp, qp) * spacing)
      const n = Math.max(1, Math.ceil(len / step))
      for (let j = 1; j <= n; j++) stamp(px + ((qx - px) * j) / n, py + ((qy - py) * j) / n, pp + ((qp - pp) * j) / n)
      px = qx; py = qy; pp = qp
    }
    if (layered) {
      for (let i = 0; i < data.length; i++) {
        const v = acc![i]!
        if (v) data[i] = s.erase ? Math.max(0, data[i]! - v) : Math.max(data[i]!, v)
      }
    }
  }
  return { w, h, data }
}

function samplePaint(r: PaintRaster, nx: number, ny: number): number {
  const x = Math.min(r.w - 1, Math.max(0, Math.floor(nx * r.w)))
  const y = Math.min(r.h - 1, Math.max(0, Math.floor(ny * r.h)))
  return r.data[y * r.w + x]! / 255
}

/** A part with its paint rasterised once; coverage is then a cheap per-pixel call. */
interface PreparedPart { part: ImageMaskPart; paint?: PaintRaster }

function partCoverage(p: PreparedPart, nx: number, ny: number): number {
  const s = p.part.source
  let k: number
  if (s.kind === 'shape') k = maskCoverageAt(nx, ny, { ...s.shape, invert: false, opacity: 1, garbage: false })
  else if (s.kind === 'paint') k = samplePaint(p.paint!, nx, ny)
  else if (s.kind === 'linear') {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0
    k = clamp01(1 - ((nx - s.x0) * dx + (ny - s.y0) * dy) / (dx * dx + dy * dy))
  } else {
    const d = Math.hypot((nx - s.cx) / s.rx, (ny - s.cy) / s.ry)
    const inner = 1 - s.feather
    k = d <= inner ? 1 : d >= 1 ? 0 : (1 - d) / Math.max(1e-6, 1 - inner)
  }
  if (p.part.invert) k = 1 - k
  return k * (p.part.opacity ?? 1)
}

/** Combine parts in order into one coverage at a point: add = max, subtract = x(1-k), intersect = min; then optional invert. */
function combinedAt(parts: PreparedPart[], invert: boolean, nx: number, ny: number): number {
  let c = parts[0]!.part.combine === 'intersect' ? 1 : 0
  for (const p of parts) {
    const k = partCoverage(p, nx, ny)
    c = p.part.combine === 'subtract' ? c * (1 - k) : p.part.combine === 'intersect' ? Math.min(c, k) : Math.max(c, k)
  }
  return invert ? 1 - c : c
}

/** Prepare a local adjustment for repeated row-band rendering (paint rasterised once for a `w` x `h` picture). */
export function prepareLocalAdjustment(l: LocalAdjustment, w: number, h: number): (nx: number, ny: number) => number {
  const parts = l.parts.map((part): PreparedPart => (part.source.kind === 'paint' ? { part, paint: rasterizePaint(part.source.strokes, w, h) } : { part }))
  const inv = l.invert === true
  return (nx, ny) => clamp01(combinedAt(parts, inv, nx, ny))
}

/** 8-bit coverage map (w*h) of one local adjustment's combined mask (for tests and the on-canvas overlay). */
export function localMaskGray(l: LocalAdjustment, w: number, h: number): Uint8Array {
  const at = prepareLocalAdjustment(l, w, h)
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = Math.round(at((x + 0.5) / w, (y + 0.5) / h) * 255)
  return out
}

/** A renderer for the local adjustments of a `w` x `h` picture: `rows(rgba, y0, y1)` edits rows [y0, y1) in place (alpha untouched). */
export function localAdjustmentRenderer(list: LocalAdjustment[] | undefined, w: number, h: number): (rgba: Uint8ClampedArray | Uint8Array, y0: number, y1: number) => void {
  const active = (list ?? []).filter(localAdjustmentActive).map((l) => ({
    at: prepareLocalAdjustment(l, w, h),
    op: l.opacity ?? 1,
    grade: { ...identityGrade(), adjustments: l.adjust }
  }))
  return (rgba, y0, y1) => {
    if (!active.length || w <= 0 || y1 <= y0) return
    const band = rgba.subarray(y0 * w * 4, y1 * w * 4)
    for (const a of active) {
      const graded = new Uint8ClampedArray(band.length)
      applyGradeRgba8(band, a.grade, 1, graded)
      for (let y = y0; y < y1; y++) {
        const ny = (y + 0.5) / h
        for (let x = 0; x < w; x++) {
          const keep = a.op * a.at((x + 0.5) / w, ny)
          if (keep <= 0) continue
          const i = ((y - y0) * w + x) * 4
          for (let c = 0; c < 3; c++) band[i + c] = keep >= 1 ? graded[i + c]! : Math.round(band[i + c]! * (1 - keep) + graded[i + c]! * keep)
        }
      }
    }
  }
}

/** Whole-buffer convenience (tests, small previews). Large pictures go through `localAdjustmentRenderer` in row bands. */
export function applyLocalAdjustmentsRgba8(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, list: LocalAdjustment[] | undefined): void {
  localAdjustmentRenderer(list, w, h)(rgba, 0, h)
}

/** Starter local adjustment. A painted one has no starter: it exists once its first stroke does (an empty paint source is dropped on clean). */
export function defaultLocalAdjustment(kind: 'rect' | 'ellipse' | 'linear' | 'radial', id = 'l0'): LocalAdjustment {
  const source: ImageMaskSource =
    kind === 'rect' ? { kind: 'shape', shape: { id: 's0', shape: 'rect', x: 0.2, y: 0.2, w: 0.6, h: 0.6, feather: 0.05 } }
    : kind === 'ellipse' ? { kind: 'shape', shape: { id: 's0', shape: 'ellipse', x: 0.2, y: 0.2, w: 0.6, h: 0.6, feather: 0.05 } }
    : kind === 'linear' ? { kind: 'linear', x0: 0.5, y0: 0, x1: 0.5, y1: 0.6 }
    : { kind: 'radial', cx: 0.5, cy: 0.5, rx: 0.3, ry: 0.3, feather: 0.5 }
  return { id, parts: [{ id: 'p0', combine: 'add', source }], adjust: { ...IDENTITY_ADJUSTMENTS } }
}
