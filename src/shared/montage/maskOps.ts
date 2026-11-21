/**
 * Shared vector-mask family (LAY-masks / X2).
 *
 * Rectangle, ellipse, freehand polygon and cubic Bezier on clip / panel / overlay.
 * Feather, invert, opacity; garbage mattes are the same shapes with `garbage: true`
 * (subtractive). Distinct from panel-exclusion `overlayMask` / `OverlayMask` holes on
 * whole-frame overlays — never conflate the two.
 *
 * Preview applies coverage in ImageData; export uses FFmpeg `geq` for rect/ellipse and
 * alphamerge of a drawn gray mask for polygon/Bezier (same coverage function). K1 props
 * `maskX|Y|W|H|Feather|Opacity` animate the primary (first) mask via existing curves.
 */
import type { Arrangement } from './model'
import type { Timeline } from '../timeline'
import { filterPath } from '../jpeg2000'
import { sampleKeys, type KeyframeMap } from './keyframes'

/** Project `requires` when any clip / overlay / panel stores an active vector mask. */
export const VECTOR_MASK_FEATURE = 'vector-masks'

export type MaskShapeKind = 'rect' | 'ellipse' | 'polygon' | 'bezier'

/** Normalised point in 0..1 of the item box. Bezier segments may carry cubic controls. */
export interface MaskPoint {
  x: number
  y: number
  /** Incoming control (bezier); defaults to the point itself when omitted. */
  c1x?: number
  c1y?: number
  /** Outgoing control (bezier). */
  c2x?: number
  c2y?: number
}

/**
 * One shape mask. Coordinates are fractions of the item's box (clip panel cell, panel, or
 * overlay box). Absent optional fields use defaults on clean / sample.
 */
export interface VectorMask {
  id: string
  shape: MaskShapeKind
  /** Top-left + size for rect/ellipse (0..1). Ignored for polygon/bezier. */
  x?: number
  y?: number
  w?: number
  h?: number
  /** Closed path for polygon/bezier (at least 3 points). */
  points?: MaskPoint[]
  /** Soft edge width as a fraction of the shorter box side; 0 = hard. */
  feather?: number
  /** Flip keep/drop. */
  invert?: boolean
  /** 0..1 strength of this mask's contribution; default 1. */
  opacity?: number
  /**
   * Garbage matte: subtract this shape from coverage (same family as additive masks).
   * Distinct from clip `overlayMask` panel-exclusion holes.
   */
  garbage?: boolean
}

export interface MaskParams {
  x: number
  y: number
  w: number
  h: number
  feather: number
  invert: boolean
  opacity: number
  garbage: boolean
}

export const DEFAULT_MASK_BOX = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } as const
export const DEFAULT_MASK_FEATHER = 0
export const DEFAULT_MASK_OPACITY = 1
export const MAX_MASKS = 16
export const MAX_MASK_POINTS = 64
/** Bound for oplayer `masksJson` (assistant / undo). */
export const MASKS_JSON_MAX = 16_384

declare module '../timeline' {
  interface Clip {
    /** Copied from ClipInstance for export/preview parity (LAY-masks). */
    masks?: VectorMask[]
  }
  interface Lane {
    /** Copied from ScenePanel for export (LAY-masks). */
    masks?: VectorMask[]
  }
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n))
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))
const n4 = (v: number): string => (Math.round(v * 1e4) / 1e4).toFixed(4)
const SHAPES: readonly MaskShapeKind[] = ['rect', 'ellipse', 'polygon', 'bezier']

function cleanPoint(raw: unknown): MaskPoint | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o.x !== 'number' || !Number.isFinite(o.x) || typeof o.y !== 'number' || !Number.isFinite(o.y)) return null
  const p: MaskPoint = { x: clamp01(o.x), y: clamp01(o.y) }
  if (typeof o.c1x === 'number' && Number.isFinite(o.c1x) && typeof o.c1y === 'number' && Number.isFinite(o.c1y)) {
    p.c1x = clamp(o.c1x, -1, 2)
    p.c1y = clamp(o.c1y, -1, 2)
  }
  if (typeof o.c2x === 'number' && Number.isFinite(o.c2x) && typeof o.c2y === 'number' && Number.isFinite(o.c2y)) {
    p.c2x = clamp(o.c2x, -1, 2)
    p.c2y = clamp(o.c2y, -1, 2)
  }
  return p
}

function cleanId(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw)) return raw
  return fallback
}

/** Normalise one mask; returns null when invalid / empty path. */
export function cleanMask(raw: unknown, index = 0): VectorMask | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const shape = o.shape as MaskShapeKind
  if (!SHAPES.includes(shape)) return null
  const id = cleanId(o.id, `m${index}`)
  const feather = typeof o.feather === 'number' && Number.isFinite(o.feather) ? clamp01(o.feather) : DEFAULT_MASK_FEATHER
  const opacity = typeof o.opacity === 'number' && Number.isFinite(o.opacity) ? clamp01(o.opacity) : DEFAULT_MASK_OPACITY
  const invert = o.invert === true
  const garbage = o.garbage === true
  if (shape === 'rect' || shape === 'ellipse') {
    const x = typeof o.x === 'number' && Number.isFinite(o.x) ? clamp(o.x, -1, 2) : DEFAULT_MASK_BOX.x
    const y = typeof o.y === 'number' && Number.isFinite(o.y) ? clamp(o.y, -1, 2) : DEFAULT_MASK_BOX.y
    const w = typeof o.w === 'number' && Number.isFinite(o.w) ? clamp(o.w, 0.01, 2) : DEFAULT_MASK_BOX.w
    const h = typeof o.h === 'number' && Number.isFinite(o.h) ? clamp(o.h, 0.01, 2) : DEFAULT_MASK_BOX.h
    const out: VectorMask = { id, shape, x, y, w, h }
    if (feather !== DEFAULT_MASK_FEATHER) out.feather = feather
    if (opacity !== DEFAULT_MASK_OPACITY) out.opacity = opacity
    if (invert) out.invert = true
    if (garbage) out.garbage = true
    return out
  }
  const ptsRaw = Array.isArray(o.points) ? o.points : []
  const points: MaskPoint[] = []
  for (const p of ptsRaw) {
    if (points.length >= MAX_MASK_POINTS) break
    const c = cleanPoint(p)
    if (c) points.push(c)
  }
  if (points.length < 3) return null
  const out: VectorMask = { id, shape, points }
  if (feather !== DEFAULT_MASK_FEATHER) out.feather = feather
  if (opacity !== DEFAULT_MASK_OPACITY) out.opacity = opacity
  if (invert) out.invert = true
  if (garbage) out.garbage = true
  return out
}

/** Clean a mask list; empty / invalid → undefined (old projects stay unchanged). */
export function cleanMasks(raw: unknown): VectorMask[] | undefined {
  if (!Array.isArray(raw) || !raw.length) return undefined
  const out: VectorMask[] = []
  const seen = new Set<string>()
  for (let i = 0; i < raw.length && out.length < MAX_MASKS; i++) {
    const m = cleanMask(raw[i], i)
    if (!m || seen.has(m.id)) continue
    seen.add(m.id)
    out.push(m)
  }
  return out.length ? out : undefined
}

export function setMasks(host: { masks?: VectorMask[] }, raw: VectorMask[] | null | undefined): void {
  const cleaned = raw == null ? undefined : cleanMasks(raw)
  if (cleaned) host.masks = cleaned
  else delete host.masks
}

export function masksActive(list: VectorMask[] | null | undefined): boolean {
  return !!list && list.length > 0
}

export function maskParamsOf(m: VectorMask): MaskParams {
  return {
    x: typeof m.x === 'number' ? m.x : DEFAULT_MASK_BOX.x,
    y: typeof m.y === 'number' ? m.y : DEFAULT_MASK_BOX.y,
    w: typeof m.w === 'number' ? m.w : DEFAULT_MASK_BOX.w,
    h: typeof m.h === 'number' ? m.h : DEFAULT_MASK_BOX.h,
    feather: typeof m.feather === 'number' ? clamp01(m.feather) : DEFAULT_MASK_FEATHER,
    invert: m.invert === true,
    opacity: typeof m.opacity === 'number' ? clamp01(m.opacity) : DEFAULT_MASK_OPACITY,
    garbage: m.garbage === true
  }
}

/** Apply primary-mask K1 samples onto a copy of the first mask (static list otherwise). */
export function samplePrimaryMask(
  list: VectorMask[] | null | undefined,
  kf?: Partial<Record<'maskX' | 'maskY' | 'maskW' | 'maskH' | 'maskFeather' | 'maskOpacity', number>>
): VectorMask[] | undefined {
  if (!masksActive(list)) return undefined
  const out = list!.map((m) => ({ ...m, points: m.points?.map((p) => ({ ...p })) }))
  const primary = out[0]!
  if (kf) {
    if (kf.maskX !== undefined) primary.x = kf.maskX
    if (kf.maskY !== undefined) primary.y = kf.maskY
    if (kf.maskW !== undefined) primary.w = Math.max(0.01, kf.maskW)
    if (kf.maskH !== undefined) primary.h = Math.max(0.01, kf.maskH)
    if (kf.maskFeather !== undefined) primary.feather = clamp01(kf.maskFeather)
    if (kf.maskOpacity !== undefined) primary.opacity = clamp01(kf.maskOpacity)
  }
  return out
}

/** The mask list with its primary mask's keyframes sampled at clip-local time `tSec` (shared by preview and export). */
export function sampleMasksAt(list: VectorMask[] | null | undefined, kf: KeyframeMap | undefined, tSec: number): VectorMask[] | undefined {
  if (!masksActive(list)) return undefined
  const p = list![0]!
  const mkf: NonNullable<Parameters<typeof samplePrimaryMask>[1]> = {}
  if (kf?.maskX?.length) mkf.maskX = sampleKeys(kf.maskX, tSec, p.x ?? 0.1)
  if (kf?.maskY?.length) mkf.maskY = sampleKeys(kf.maskY, tSec, p.y ?? 0.1)
  if (kf?.maskW?.length) mkf.maskW = sampleKeys(kf.maskW, tSec, p.w ?? 0.8)
  if (kf?.maskH?.length) mkf.maskH = sampleKeys(kf.maskH, tSec, p.h ?? 0.8)
  if (kf?.maskFeather?.length) mkf.maskFeather = sampleKeys(kf.maskFeather, tSec, p.feather ?? 0)
  if (kf?.maskOpacity?.length) mkf.maskOpacity = sampleKeys(kf.maskOpacity, tSec, p.opacity ?? 1)
  return samplePrimaryMask(list, Object.keys(mkf).length ? mkf : undefined)
}

/** True when any of the six mask keyframe tracks has keys. */
export function hasMaskKeyframes(kf: unknown): boolean {
  return hasMaskKeys(kf)
}

function pointInPoly(px: number, py: number, pts: MaskPoint[]): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i]!.x
    const yi = pts[i]!.y
    const xj = pts[j]!.x
    const yj = pts[j]!.y
    const hit = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi
    if (hit) inside = !inside
  }
  return inside
}

/** Flatten cubic Bezier path to a polyline for coverage (closed). */
function bezierPolyline(pts: MaskPoint[], steps = 8): MaskPoint[] {
  if (pts.length < 2) return pts
  const out: MaskPoint[] = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % n]!
    const c1x = a.c2x ?? a.x
    const c1y = a.c2y ?? a.y
    const c2x = b.c1x ?? b.x
    const c2y = b.c1y ?? b.y
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const u = 1 - t
      const x = u * u * u * a.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * b.x
      const y = u * u * u * a.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * b.y
      out.push({ x, y })
    }
  }
  return out
}

function distToRect(nx: number, ny: number, p: MaskParams): number {
  const cx = p.x + p.w / 2
  const cy = p.y + p.h / 2
  const hx = p.w / 2
  const hy = p.h / 2
  const dx = Math.abs(nx - cx) - hx
  const dy = Math.abs(ny - cy) - hy
  const ox = Math.max(dx, 0)
  const oy = Math.max(dy, 0)
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(dx, dy), 0)
}

function distToEllipse(nx: number, ny: number, p: MaskParams): number {
  const cx = p.x + p.w / 2
  const cy = p.y + p.h / 2
  const rx = Math.max(1e-6, p.w / 2)
  const ry = Math.max(1e-6, p.h / 2)
  const qx = (nx - cx) / rx
  const qy = (ny - cy) / ry
  return Math.sqrt(qx * qx + qy * qy) - 1
}

function softFromDist(d: number, feather: number): number {
  if (feather <= 1e-6) return d <= 0 ? 1 : 0
  // d < 0 inside; feather is normalised fraction of unit box diagonal-ish (0..1 → soft band).
  const band = Math.max(1e-4, feather)
  if (d <= -band) return 1
  if (d >= band) return 0
  return 1 - (d + band) / (2 * band)
}

/** Coverage 0..1 for one mask at normalised (nx, ny). */
export function maskCoverageAt(nx: number, ny: number, m: VectorMask): number {
  const p = maskParamsOf(m)
  let keep: number
  if (m.shape === 'rect') {
    keep = softFromDist(distToRect(nx, ny, p), p.feather)
  } else if (m.shape === 'ellipse') {
    keep = softFromDist(distToEllipse(nx, ny, p), p.feather)
  } else {
    const pts = m.shape === 'bezier' ? bezierPolyline(m.points ?? []) : (m.points ?? [])
    const inside = pts.length >= 3 && pointInPoly(nx, ny, pts)
    keep = inside ? 1 : 0
    if (p.feather > 0 && pts.length >= 3) {
      // Cheap feather: soften by distance to bbox of points when near edge of bbox.
      let minX = 1
      let minY = 1
      let maxX = 0
      let maxY = 0
      for (const q of pts) {
        minX = Math.min(minX, q.x)
        minY = Math.min(minY, q.y)
        maxX = Math.max(maxX, q.x)
        maxY = Math.max(maxY, q.y)
      }
      const box: MaskParams = { ...p, x: minX, y: minY, w: Math.max(0.01, maxX - minX), h: Math.max(0.01, maxY - minY) }
      const edge = softFromDist(distToRect(nx, ny, box), p.feather)
      keep = inside ? Math.max(keep * edge, edge * 0.5) : keep * (1 - edge)
      keep = clamp01(keep)
    }
  }
  if (p.invert) keep = 1 - keep
  return keep * p.opacity
}

/**
 * Combine a stack into one coverage. Additive masks multiply onto a full plate; garbage
 * mattes multiply by (1 - coverage). Empty stack → 1 (no change).
 */
export function stackCoverageAt(nx: number, ny: number, list: VectorMask[]): number {
  let c = 1
  let sawAdditive = false
  for (const m of list) {
    const k = maskCoverageAt(nx, ny, m)
    if (m.garbage) {
      c *= 1 - k
    } else {
      if (!sawAdditive) {
        c = k
        sawAdditive = true
      } else {
        c = Math.max(c, k)
      }
    }
  }
  return clamp01(c)
}

/** Multiply each pixel's alpha by stack coverage (in-place RGBA8). */
export function applyMasksRgba(data: Uint8ClampedArray | Uint8Array, w: number, h: number, list: VectorMask[] | null | undefined): void {
  if (!masksActive(list) || w <= 0 || h <= 0) return
  const masks = list!
  for (let y = 0; y < h; y++) {
    const ny = (y + 0.5) / h
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5) / w
      const keep = stackCoverageAt(nx, ny, masks)
      const i = (y * w + x) * 4
      data[i + 3] = Math.round(data[i + 3]! * keep)
    }
  }
}

/** Gray 8-bit coverage map (w*h) for alphamerge / tests. */
export function drawMaskGray(w: number, h: number, list: VectorMask[] | null | undefined): Uint8Array {
  const out = new Uint8Array(w * h)
  if (!masksActive(list) || w <= 0 || h <= 0) {
    out.fill(255)
    return out
  }
  const masks = list!
  for (let y = 0; y < h; y++) {
    const ny = (y + 0.5) / h
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5) / w
      out[y * w + x] = Math.round(stackCoverageAt(nx, ny, masks) * 255)
    }
  }
  return out
}

function geqAlphaExpr(m: VectorMask): string | null {
  if (m.shape !== 'rect' && m.shape !== 'ellipse') return null
  const p = maskParamsOf(m)
  // Normalised X/Y in geq: X/W, Y/H
  const feather = Math.max(1e-4, p.feather)
  let inside: string
  if (m.shape === 'rect') {
    const x0 = n4(p.x)
    const y0 = n4(p.y)
    const x1 = n4(p.x + p.w)
    const y1 = n4(p.y + p.h)
    // Hard rect when feather ~ 0 via between; soft uses smoothstep on edges (approx).
    if (p.feather <= 1e-6) {
      inside = `between(X/W,${x0},${x1})*between(Y/H,${y0},${y1})`
    } else {
      const f = n4(feather)
      inside = `clip((X/W-${x0})/${f},0,1)*clip((${x1}-X/W)/${f},0,1)*clip((Y/H-${y0})/${f},0,1)*clip((${y1}-Y/H)/${f},0,1)`
    }
  } else {
    const cx = n4(p.x + p.w / 2)
    const cy = n4(p.y + p.h / 2)
    const rx = n4(Math.max(1e-4, p.w / 2))
    const ry = n4(Math.max(1e-4, p.h / 2))
    const f = n4(Math.max(1e-4, p.feather))
    // Radial distance in ellipse space; soft band around 1.
    inside = `clip((1+${f}-sqrt(pow((X/W-${cx})/${rx},2)+pow((Y/H-${cy})/${ry},2)))/(2*${f}),0,1)`
  }
  let expr = inside
  if (p.invert) expr = `(1-(${expr}))`
  if (p.opacity < 1) expr = `((${expr})*${n4(p.opacity)})`
  return expr
}

/**
 * True when every mask can be expressed as an FFmpeg geq (rect/ellipse only).
 * Polygon/Bezier need a drawn gray mask + alphamerge (same `drawMaskGray` as preview).
 */
export function masksGeQCapable(list: VectorMask[] | null | undefined): boolean {
  return !!list && list.length > 0 && list.every((m) => m.shape === 'rect' || m.shape === 'ellipse')
}

/**
 * FFmpeg filter chain (no leading comma) for rect/ellipse stacks.
 * Returns '' when off or when polygon/Bezier require drawn alphamerge.
 * EN-8: soft edges may differ by a few levels vs canvas softstep.
 */
export function ffMasks(list: VectorMask[] | null | undefined): string {
  if (!masksActive(list) || !masksGeQCapable(list)) return ''
  // Union of additive keep factors, then * (1-k) for each garbage matte; finally * original alpha.
  let keep = '1'
  let add = false
  for (const m of list!) {
    const e = geqAlphaExpr(m)
    if (!e) return ''
    if (m.garbage) keep = `((${keep})*(1-(${e})))`
    else if (!add) {
      keep = `(${e})`
      add = true
    } else keep = `((${keep})+(${e})-(${keep})*(${e}))`
  }
  return `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(${keep})'`
}

export function ffMasksSuffix(list: VectorMask[] | null | undefined): string {
  const body = ffMasks(list)
  return body ? `,${body}` : ''
}

/** Longest side of a drawn export mask; FFmpeg scales it to the picture (soft edges stay smooth). */
const DRAWN_MASK_MAX = 1280

/** Pixel size the gray mask PNG is drawn at for a w x h picture (aspect kept, capped). */
export function drawnMaskSize(w: number, h: number): { w: number; h: number } {
  const k = Math.min(1, DRAWN_MASK_MAX / Math.max(1, w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

/** Stable key of a drawn mask (geometry + size): names the PNG so identical masks share one file. */
export function drawnMaskKey(list: VectorMask[] | null | undefined, w: number, h: number): string {
  const d = drawnMaskSize(w, h)
  return `${d.w}x${d.h}|${masksCachePart(list)}`
}

/**
 * Filter chain (no leading comma) multiplying the picture's alpha by a drawn gray mask (`file`, a PNG of
 * `drawMaskGray`), for polygon/Bezier stacks. Contains `;` sub-chains, so it must sit inside a filter_complex
 * graph; `tag` keeps its pad labels unique. Geometry only: the PNG never holds media.
 */
export function ffDrawnMaskSteps(file: string, w: number, h: number, tag: string, seqFps?: number): string {
  const l = (s: string): string => `[mk${tag}${s}]`
  // A `%05d` file is a per-frame PNG sequence (animated mask values), read at the export frame rate.
  const src = seqFps ? `movie=filename=${filterPath(file)}:f=image2:format_opts=framerate=${seqFps}` : `movie=filename=${filterPath(file)}`
  return [
    `format=yuva420p,split${l('a')}${l('b')}`,
    `${l('b')}alphaextract${l('c')}`,
    `${src},format=gray,scale=${w}:${h}${l('d')}`,
    `${l('c')}${l('d')}blend=all_mode=multiply${l('e')}`,
    `${l('a')}${l('e')}alphamerge`
  ].join(';')
}

/** True when the stack needs the drawn-mask route (any polygon/Bezier). */
export function masksNeedDrawn(list: VectorMask[] | null | undefined): boolean {
  return masksActive(list) && !masksGeQCapable(list)
}

/** Cache / segment key fragment. */
export function masksCachePart(list: VectorMask[] | null | undefined): string {
  if (!masksActive(list)) return ''
  return list!
    .map((m) => {
      const p = maskParamsOf(m)
      const base = `${m.shape}:${m.id}:${n4(p.x)},${n4(p.y)},${n4(p.w)},${n4(p.h)},${n4(p.feather)},${n4(p.opacity)},${p.invert ? 1 : 0},${p.garbage ? 1 : 0}`
      if (m.points?.length) {
        return `${base}:p${m.points.map((q) => `${n4(q.x)},${n4(q.y)}`).join(';')}`
      }
      return base
    })
    .join('|')
}

export function arrangementUsesVectorMasks(a: Arrangement): boolean {
  if (a.layers?.some((l) => masksActive(l.masks))) return true
  return a.scenes.some((s) =>
    s.panels.some((pn) => masksActive(pn.masks) || pn.clips.some((c) => masksActive(c.masks)))
  )
}

export const MASK_EXPORT_NOTICE_SHAPE =
  'Polygon and Bezier masks show in the preview but are not applied in the exported video.'
export const MASK_EXPORT_NOTICE_KEYFRAMED =
  'Animated mask values on layers are not played yet: the preview and the export both hold the mask at its stored values. Clip and panel masks animate in both.'

const MASK_KF_KEYS = ['maskX', 'maskY', 'maskW', 'maskH', 'maskFeather', 'maskOpacity'] as const

function hasMaskKeys(kf: unknown): boolean {
  if (!kf || typeof kf !== 'object') return false
  const m = kf as Record<string, unknown>
  return MASK_KF_KEYS.some((k) => Array.isArray(m[k]) && (m[k] as unknown[]).length > 0)
}

/** Which preview/export differences apply to one mask holder (never silent: Inspector + export both say so). */
export function maskExportGaps(
  list: VectorMask[] | null | undefined,
  kf?: unknown
): { shape: boolean; keyframed: boolean } {
  if (!masksActive(list)) return { shape: false, keyframed: false }
  // Polygon/Bezier are exported as a drawn gray mask (alphamerge) since FIX-REVIEW-1.6.22-ml-export, so `shape` stays
  // false; the field and notice stay for any future gap. Animated values are still held at their stored values.
  return { shape: false, keyframed: hasMaskKeys(kf) }
}

/** User-visible export warnings for every mask holder in the arrangement (deduplicated, stable order). */
export function arrangementMaskExportNotices(a: Arrangement): string[] {
  let shape = false
  let keyed = false
  const see = (list: VectorMask[] | undefined, kf: unknown): void => {
    const g = maskExportGaps(list, kf)
    shape ||= g.shape
    keyed ||= g.keyframed
  }
  for (const l of a.layers ?? []) see(l.masks, (l as { kf?: unknown }).kf)
  for (const s of a.scenes)
    for (const pn of s.panels) {
      // Panel and clip masks export per frame (ensureMaskSequence, same sample as the preview): no gap to warn about.
      see(pn.masks, undefined)
      for (const c of pn.clips) see(c.masks, undefined)
    }
  return [...(shape ? [MASK_EXPORT_NOTICE_SHAPE] : []), ...(keyed ? [MASK_EXPORT_NOTICE_KEYFRAMED] : [])]
}

/** Copy clip/panel masks from arrangement onto timeline (after sceneTimeline). */
export function attachMasksToTimeline(a: Arrangement, sceneIndex: number, timeline: Timeline): void {
  const scene = a.scenes[sceneIndex]
  if (!scene) return
  for (const panel of scene.panels) {
    const lane = timeline.lanes.find((l) => l.panel === panel.index)
    if (!lane) continue
    const src = panel.mirrorOf === null ? panel : (scene.panels.find((q) => q.index === panel.mirrorOf) ?? panel)
    const panelMasks = cleanMasks(src.masks)
    if (panelMasks) lane.masks = panelMasks
    else delete lane.masks
    const n = Math.min(lane.clips.length, src.clips.length)
    for (let i = 0; i < n; i++) {
      const cm = cleanMasks(src.clips[i]!.masks)
      if (cm) lane.clips[i]!.masks = cm
      else delete lane.clips[i]!.masks
    }
  }
}

/** Default rect mask for Inspector "add". */
export function defaultRectMask(id = 'm0'): VectorMask {
  return { id, shape: 'rect', ...DEFAULT_MASK_BOX }
}

export function defaultEllipseMask(id = 'm0'): VectorMask {
  return { id, shape: 'ellipse', ...DEFAULT_MASK_BOX }
}

export function defaultPolygonMask(id = 'm0'): VectorMask {
  return {
    id,
    shape: 'polygon',
    points: [
      { x: 0.5, y: 0.1 },
      { x: 0.9, y: 0.9 },
      { x: 0.1, y: 0.9 }
    ]
  }
}

export function defaultBezierMask(id = 'm0'): VectorMask {
  return {
    id,
    shape: 'bezier',
    points: [
      { x: 0.5, y: 0.15, c2x: 0.75, c2y: 0.15 },
      { x: 0.85, y: 0.5, c1x: 0.85, c1y: 0.25, c2x: 0.85, c2y: 0.75 },
      { x: 0.5, y: 0.85, c1x: 0.75, c1y: 0.85, c2x: 0.25, c2y: 0.85 },
      { x: 0.15, y: 0.5, c1x: 0.15, c1y: 0.75, c2x: 0.15, c2y: 0.25 }
    ]
  }
}
