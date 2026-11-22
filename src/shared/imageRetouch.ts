/**
 * Image Studio retouch tools (IMG-retouch, IS-2; dark behind `imageStudio`). Pure CPU maths over RGBA8: no I/O, no Electron.
 * Clone, heal, spot heal, dodge, burn, blur, sharpen and smudge are strokes kept as an additive, ordered `retouch` list on the
 * quick-edit stack, so the original is never touched, every stroke is removable (undo) and a saved stack round-trips as plain JSON.
 * Strokes use the shared brush engine: coverage comes from `rasterizePaint` (radius, hardness, pen pressure), so a retouch brush
 * feels like the mask brush. Coordinates are 0..1 of the turned + cropped picture and the radius is a fraction of the longer side,
 * so the 1600 px preview and the full-size export agree within `IMAGE_RETOUCH_TOLERANCE`.
 *
 * Declared deferred (90-DEFERRED): liquify, face-aware retouch, generative removal, warps.
 * Spot heal picks its source itself (best of 8 neighbouring offsets by comparing the ring around the spot): deterministic for a
 * given picture size; preview and export may choose a different neighbour on very detailed pictures (documented tolerance).
 * Memory: one transient region per stroke (the stroke's bounding box, at most the picture); the export gate adds
 * `IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL` when any stroke is active.
 */
import { MAX_STROKE_POINTS, rasterizePaint, type PaintRaster } from './imageMasks'
import { pressureAt } from './imageBrush'

export const IMAGE_RETOUCH_VERSION = 1 as const
export const IMAGE_RETOUCH_FEATURE = 'image-retouch'
export const MAX_RETOUCH_OPS = 32

export type RetouchTool = 'clone' | 'heal' | 'spotHeal' | 'dodge' | 'burn' | 'blur' | 'sharpen' | 'smudge'
export const RETOUCH_TOOLS: readonly RetouchTool[] = ['clone', 'heal', 'spotHeal', 'dodge', 'burn', 'blur', 'sharpen', 'smudge']
export const RETOUCH_TOOL_LABEL: Record<RetouchTool, string> = {
  clone: 'Clone', heal: 'Heal', spotHeal: 'Spot heal', dodge: 'Dodge (lighten)', burn: 'Burn (darken)', blur: 'Blur', sharpen: 'Sharpen', smudge: 'Smudge'
}
/** Tools that need a source point the user sets (Alt-click in the picture). Spot heal finds its own. */
export const RETOUCH_NEEDS_SOURCE: readonly RetouchTool[] = ['clone', 'heal']

export type RetouchRange = 'shadows' | 'midtones' | 'highlights'
export const RETOUCH_RANGES: readonly RetouchRange[] = ['shadows', 'midtones', 'highlights']

/** Preview-vs-export agreement (mean absolute difference, 0..255 scale). */
export const IMAGE_RETOUCH_TOLERANCE = { meanAbsDiff: 4 } as const

export interface RetouchOp {
  /** Stable id inside the stack (list keys, removal). */
  id: string
  tool: RetouchTool
  enabled: boolean
  /** Normalised 0..1 of the turned + cropped picture; `p` is pen pressure. */
  points: { x: number; y: number; p?: number }[]
  /** Brush radius as a fraction of the picture's longer side. */
  radius: number
  /** 0 soft .. 1 hard. */
  hardness: number
  /** 0..1 amount of the effect. */
  strength: number
  /** Clone/heal: where to read from, as an offset in 0..1 picture units (source minus destination). */
  source?: { dx: number; dy: number }
  /** Dodge/burn: which tones it works on (default midtones). */
  range?: RetouchRange
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const num = (v: unknown, lo: number, hi: number, fb: number): number => (finite(v) ? Math.min(hi, Math.max(lo, v)) : fb)

/** Hostile-input reader: unknown tools and empty strokes are dropped, numbers clamped, the list capped. Absent/empty = undefined. */
export function cleanRetouch(raw: unknown): RetouchOp[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: RetouchOp[] = []
  const seen = new Set<string>()
  for (const r of raw) {
    if (out.length >= MAX_RETOUCH_OPS) break
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (!(RETOUCH_TOOLS as readonly unknown[]).includes(o.tool)) continue
    const tool = o.tool as RetouchTool
    const points: RetouchOp['points'] = []
    for (const p of Array.isArray(o.points) ? o.points : []) {
      if (points.length >= MAX_STROKE_POINTS) break
      const q = p as { x?: unknown; y?: unknown; p?: unknown } | null
      if (q && finite(q.x) && finite(q.y)) points.push({ x: num(q.x, 0, 1, 0), y: num(q.y, 0, 1, 0), ...(finite(q.p) ? { p: num(q.p, 0.05, 1, 1) } : {}) })
    }
    if (points.length === 0) continue
    let id = typeof o.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(o.id) ? o.id : `r${out.length + 1}`
    while (seen.has(id)) id += '_'
    seen.add(id)
    const op: RetouchOp = {
      id, tool, enabled: o.enabled !== false, points,
      radius: num(o.radius, 0.002, 0.5, 0.03), hardness: num(o.hardness, 0, 1, 0.5), strength: num(o.strength, 0, 1, 0.5)
    }
    const s = o.source as { dx?: unknown; dy?: unknown } | undefined
    if (RETOUCH_NEEDS_SOURCE.includes(tool) && s && finite(s.dx) && finite(s.dy)) op.source = { dx: num(s.dx, -1, 1, 0), dy: num(s.dy, -1, 1, 0) }
    if ((tool === 'dodge' || tool === 'burn') && (RETOUCH_RANGES as readonly unknown[]).includes(o.range)) op.range = o.range as RetouchRange
    out.push(op)
  }
  return out.length > 0 ? out : undefined
}

/** A stroke changes nothing when it has no strength, or a source tool has no source yet (so it can be skipped). */
export function retouchIsNeutral(op: RetouchOp): boolean {
  if (op.strength <= 0 || op.points.length === 0) return true
  if (RETOUCH_NEEDS_SOURCE.includes(op.tool) && (!op.source || (op.source.dx === 0 && op.source.dy === 0))) return true
  return false
}
export const imageRetouchActive = (l: readonly RetouchOp[] | undefined): boolean => !!l && l.some((o) => o.enabled && !retouchIsNeutral(o))

// ---------------------------------------------------------------------------------------------------------------------------------
// Maths (RGBA8 in place; alpha is never changed).

const tick = (): Promise<void> => new Promise((r) => setImmediate(r))
const clamp8 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0)
const clampI = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)

interface Box { x0: number; y0: number; x1: number; y1: number }

/** Bilinear coverage (0..1) of the brush raster at a pixel centre of the `w` x `h` picture. */
function makeCoverage(r: PaintRaster, w: number, h: number): (x: number, y: number) => number {
  return (x, y) => {
    const fx = ((x + 0.5) / w) * r.w - 0.5, fy = ((y + 0.5) / h) * r.h - 0.5
    const ix = Math.floor(fx), iy = Math.floor(fy)
    const tx = fx - ix, ty = fy - iy
    const at = (cx: number, cy: number): number => r.data[clampI(cy, 0, r.h - 1) * r.w + clampI(cx, 0, r.w - 1)]!
    const a = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx
    const b = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx
    return (a * (1 - ty) + b * ty) / 255
  }
}

/** Pixel box of the stroke (points +- radius), clamped to the picture. */
function strokeBox(op: RetouchOp, w: number, h: number): Box {
  const R = op.radius * Math.max(w, h) + 2
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of op.points) {
    x0 = Math.min(x0, p.x * w - R); x1 = Math.max(x1, p.x * w + R)
    y0 = Math.min(y0, p.y * h - R); y1 = Math.max(y1, p.y * h + R)
  }
  return { x0: clampI(Math.floor(x0), 0, w), y0: clampI(Math.floor(y0), 0, h), x1: clampI(Math.ceil(x1), 0, w), y1: clampI(Math.ceil(y1), 0, h) }
}

/** Two-pass (x2) box blur of an RGB region held as RGBA8, clamped edges. Returns a new buffer; alpha copied. */
function boxBlurRegion(src: Uint8Array, rw: number, rh: number, r: number): Uint8Array {
  let cur: Uint8Array = Uint8Array.from(src)
  if (r < 1) return cur
  const tmp = new Uint8Array(cur.length)
  const inv = 1 / (2 * r + 1)
  for (let iter = 0; iter < 2; iter++) {
    for (let y = 0; y < rh; y++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let k = -r; k <= r; k++) sum += cur[(y * rw + clampI(k, 0, rw - 1)) * 4 + c]!
        for (let x = 0; x < rw; x++) {
          tmp[(y * rw + x) * 4 + c] = clamp8(sum * inv)
          sum += cur[(y * rw + clampI(x + r + 1, 0, rw - 1)) * 4 + c]! - cur[(y * rw + clampI(x - r, 0, rw - 1)) * 4 + c]!
        }
      }
    }
    for (let x = 0; x < rw; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let k = -r; k <= r; k++) sum += tmp[(clampI(k, 0, rh - 1) * rw + x) * 4 + c]!
        for (let y = 0; y < rh; y++) {
          cur[(y * rw + x) * 4 + c] = clamp8(sum * inv)
          sum += tmp[(clampI(y + r + 1, 0, rh - 1) * rw + x) * 4 + c]! - tmp[(clampI(y - r, 0, rh - 1) * rw + x) * 4 + c]!
        }
      }
    }
  }
  for (let i = 3; i < cur.length; i += 4) cur[i] = src[i]!
  return cur
}

function readRegion(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, b: Box): Uint8Array {
  const rw = b.x1 - b.x0, rh = b.y1 - b.y0
  const out = new Uint8Array(rw * rh * 4)
  for (let y = 0; y < rh; y++) {
    const s = ((b.y0 + y) * w + b.x0) * 4
    out.set(rgba.subarray(s, s + rw * 4), y * rw * 4)
  }
  return out
}

const LUM = (r: number, g: number, b: number): number => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

function toneWeight(range: RetouchRange | undefined, lum: number): number {
  if (range === 'shadows') return (1 - lum) * (1 - lum)
  if (range === 'highlights') return lum * lum
  return 4 * lum * (1 - lum)
}

/**
 * Ring mean difference for heal: mean(dest) - mean(source) over the picture pixels just outside the brush (coverage 0) but inside the
 * box padded by `pad`. Sampled on a stride so it is bounded for any size. Also returns the mean absolute colour gap (spot heal score).
 */
function ringMatch(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, box: Box, cov: (x: number, y: number) => number, ox: number, oy: number, pad: number): { delta: [number, number, number]; score: number } {
  const bx0 = Math.max(0, box.x0 - pad), by0 = Math.max(0, box.y0 - pad), bx1 = Math.min(w, box.x1 + pad), by1 = Math.min(h, box.y1 + pad)
  const area = Math.max(1, (bx1 - bx0) * (by1 - by0))
  const step = Math.max(1, Math.floor(Math.sqrt(area / 2500)))
  const d: [number, number, number] = [0, 0, 0]
  let n = 0, gap = 0
  for (let y = by0; y < by1; y += step) {
    for (let x = bx0; x < bx1; x += step) {
      if (cov(x, y) > 0.02) continue
      const sx = clampI(x + ox, 0, w - 1), sy = clampI(y + oy, 0, h - 1)
      const di = (y * w + x) * 4, si = (sy * w + sx) * 4
      for (let c = 0; c < 3; c++) { const dd = rgba[di + c]! - rgba[si + c]!; d[c]! += dd; gap += Math.abs(dd) }
      n++
    }
  }
  if (n === 0) return { delta: [0, 0, 0], score: Infinity }
  return { delta: [d[0]! / n, d[1]! / n, d[2]! / n], score: gap / (n * 3) }
}

/** The eight neighbouring offsets spot heal tries, nearest first, at about 2.4 radii away (px). */
function spotCandidates(radiusPx: number): [number, number][] {
  const out: [number, number][] = []
  for (const k of [2.4, 3.6]) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      out.push([Math.round(Math.cos(a) * radiusPx * k), Math.round(Math.sin(a) * radiusPx * k)])
    }
  }
  return out
}

function applyCloneLike(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, op: RetouchOp, box: Box, cov: (x: number, y: number) => number): void {
  const long = Math.max(w, h)
  const rpx = op.radius * long
  let ox: number, oy: number
  if (op.tool === 'spotHeal') {
    let best = Infinity
    ox = Math.round(rpx * 2.4); oy = 0
    for (const [cx, cy] of spotCandidates(rpx)) {
      // The source patch must lie fully inside the picture; the ring around the spot is what is compared.
      if (box.x0 + cx < 0 || box.y0 + cy < 0 || box.x1 + cx > w || box.y1 + cy > h) continue
      const m = ringMatch(rgba, w, h, box, cov, cx, cy, Math.ceil(rpx * 0.6))
      if (m.score < best) { best = m.score; ox = cx; oy = cy }
    }
  } else {
    ox = Math.round(op.source!.dx * w); oy = Math.round(op.source!.dy * h)
  }
  const heal = op.tool === 'heal' || op.tool === 'spotHeal'
  const delta = heal ? ringMatch(rgba, w, h, box, cov, ox, oy, Math.ceil(rpx * 0.6)).delta : ([0, 0, 0] as [number, number, number])
  const rw = box.x1 - box.x0, rh = box.y1 - box.y0
  // All reads come from the untouched picture: results are staged, then written.
  const staged = new Uint8Array(rw * rh * 3)
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const sx = clampI(box.x0 + x + ox, 0, w - 1), sy = clampI(box.y0 + y + oy, 0, h - 1)
      const si = (sy * w + sx) * 4
      for (let c = 0; c < 3; c++) staged[(y * rw + x) * 3 + c] = clamp8(rgba[si + c]! + delta[c]!)
    }
  }
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const k = cov(box.x0 + x, box.y0 + y) * op.strength
      if (k <= 0) continue
      const di = ((box.y0 + y) * w + box.x0 + x) * 4
      for (let c = 0; c < 3; c++) rgba[di + c] = k >= 1 ? staged[(y * rw + x) * 3 + c]! : clamp8(rgba[di + c]! * (1 - k) + staged[(y * rw + x) * 3 + c]! * k)
    }
  }
}

function applyTone(rgba: Uint8ClampedArray | Uint8Array, w: number, box: Box, op: RetouchOp, cov: (x: number, y: number) => number): void {
  const dodge = op.tool === 'dodge'
  for (let y = box.y0; y < box.y1; y++) {
    for (let x = box.x0; x < box.x1; x++) {
      const k = cov(x, y) * op.strength
      if (k <= 0) continue
      const i = (y * w + x) * 4
      const a = Math.min(1, k * toneWeight(op.range, LUM(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!)) * 0.7)
      for (let c = 0; c < 3; c++) {
        const v = rgba[i + c]!
        rgba[i + c] = clamp8(dodge ? v + (255 - v) * a : v * (1 - a))
      }
    }
  }
}

function applyBlurSharpen(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, box: Box, op: RetouchOp, cov: (x: number, y: number) => number): void {
  const rpx = op.radius * Math.max(w, h)
  const r = Math.max(1, Math.round(rpx * (op.tool === 'blur' ? 0.4 : 0.15)))
  const pad: Box = { x0: Math.max(0, box.x0 - r), y0: Math.max(0, box.y0 - r), x1: Math.min(w, box.x1 + r), y1: Math.min(h, box.y1 + r) }
  const prw = pad.x1 - pad.x0
  const region = readRegion(rgba, w, h, pad)
  const blurred = boxBlurRegion(region, prw, pad.y1 - pad.y0, r)
  const sharpen = op.tool === 'sharpen'
  for (let y = box.y0; y < box.y1; y++) {
    for (let x = box.x0; x < box.x1; x++) {
      const k = cov(x, y) * op.strength
      if (k <= 0) continue
      const di = (y * w + x) * 4, bi = ((y - pad.y0) * prw + (x - pad.x0)) * 4
      for (let c = 0; c < 3; c++) {
        const v = rgba[di + c]!, b = blurred[bi + c]!
        rgba[di + c] = sharpen ? clamp8(v + (v - b) * k * 2) : clamp8(v * (1 - k) + b * k)
      }
    }
  }
}

/** Finger-painting smudge: stamps along the stroke; a carried colour patch is laid down and refreshed from what it passes over. */
function applySmudge(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, op: RetouchOp): void {
  const long = Math.max(w, h)
  const R = Math.max(1, Math.round(op.radius * long))
  const side = 2 * R + 1
  const carry = new Float32Array(side * side * 3)
  const carryOn = new Uint8Array(side * side)
  const inner = R * op.hardness
  const hold = Math.min(0.9, 0.35 + op.strength * 0.55)
  const stamp = (cx: number, cy: number, pr: number, first: boolean): void => {
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const x = Math.round(cx) - R + i, y = Math.round(cy) - R + j
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const d = Math.hypot(i - R, j - R)
        if (d > R) continue
        const k = (d <= inner ? 1 : (R - d) / Math.max(1e-6, R - inner)) * pr
        const ci = j * side + i, di = (y * w + x) * 4
        if (first || !carryOn[ci]) {
          for (let c = 0; c < 3; c++) carry[ci * 3 + c] = rgba[di + c]!
          carryOn[ci] = 1
          continue
        }
        const m = k * op.strength
        for (let c = 0; c < 3; c++) {
          const before = rgba[di + c]!
          rgba[di + c] = clamp8(before * (1 - m) + carry[ci * 3 + c]! * m)
          carry[ci * 3 + c] = carry[ci * 3 + c]! * hold + before * (1 - hold)
        }
      }
    }
  }
  const pts = op.points
  let px = pts[0]!.x * w, py = pts[0]!.y * h, pp = pressureAt(pts[0]!)
  stamp(px, py, pp, true)
  for (let i = 1; i < pts.length; i++) {
    const qx = pts[i]!.x * w, qy = pts[i]!.y * h, qp = pressureAt(pts[i]!)
    const len = Math.hypot(qx - px, qy - py)
    const n = Math.max(1, Math.ceil(len / Math.max(1, R * 0.25)))
    for (let j = 1; j <= n; j++) stamp(px + ((qx - px) * j) / n, py + ((qy - py) * j) / n, pp + ((qp - pp) * j) / n, false)
    px = qx; py = qy; pp = qp
  }
}

/** One retouch stroke over RGBA8 in place (alpha untouched). */
export function applyRetouchOp(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, op: RetouchOp): void {
  if (retouchIsNeutral(op) || w <= 0 || h <= 0) return
  if (op.tool === 'smudge') { applySmudge(rgba, w, h, op); return }
  const box = strokeBox(op, w, h)
  if (box.x1 <= box.x0 || box.y1 <= box.y0) return
  const raster = rasterizePaint([{ points: op.points, radius: op.radius, hardness: op.hardness }], w, h)
  const cov = makeCoverage(raster, w, h)
  if (op.tool === 'dodge' || op.tool === 'burn') applyTone(rgba, w, box, op, cov)
  else if (op.tool === 'blur' || op.tool === 'sharpen') applyBlurSharpen(rgba, w, h, box, op, cov)
  else applyCloneLike(rgba, w, h, op, box, cov)
}

/** The whole retouch list in order, with an event-loop yield between strokes (a big picture must not freeze the main process). */
export async function applyImageRetouch(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, ops: readonly RetouchOp[] | undefined): Promise<void> {
  for (const op of ops ?? []) {
    if (!op.enabled || retouchIsNeutral(op)) continue
    applyRetouchOp(rgba, w, h, op)
    await tick()
  }
}
