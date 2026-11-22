/**
 * Image Studio brush engine (IMG-brushes, dark behind `imageStudio`). Pure: no I/O, no Electron.
 * One parameter schema (`BrushParams`) drives mask paint today and retouch tools later. A stroke stores its params additively on
 * `PaintStroke` (optional fields; old strokes keep their look). Pen pressure arrives through Pointer Events (`pressure`, 0..1, only
 * trusted for pen/touch; a mouse reports a constant 0.5 and is treated as full pressure). Smoothing is a deterministic
 * exponential follower. Presets are Mirage-authored; the custom brush-tip designer is deferred.
 */
export const IMAGE_BRUSH_FEATURE = 'image-brushes'

export interface BrushParams {
  /** Radius as a fraction of the picture's longer side. */
  radius: number
  /** 0 soft .. 1 hard. */
  hardness: number
  /** Ceiling of the whole stroke's coverage, 0..1. */
  opacity: number
  /** Build-up per stamp, 0..1 (1 = a stamp is fully applied; lower builds up while dragging). */
  flow: number
  /** Distance between stamps as a fraction of the radius. */
  spacing: number
  /** 0 = raw pointer .. 1 = heavy smoothing. */
  smoothing: number
  /** Pen pressure scales the size (and flow) of each stamp. */
  pressure: boolean
}

export const DEFAULT_BRUSH: BrushParams = { radius: 0.04, hardness: 0.5, opacity: 1, flow: 1, spacing: 0.25, smoothing: 0.2, pressure: true }

export const BRUSH_LIMITS = {
  radius: [0.002, 0.5], hardness: [0, 1], opacity: [0.05, 1], flow: [0.05, 1], spacing: [0.05, 1], smoothing: [0, 0.95]
} as const

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const num = (v: unknown, lo: number, hi: number, fb: number): number => (finite(v) ? Math.min(hi, Math.max(lo, v)) : fb)

/** Hostile-input reader for brush params: clamps every value, falls back to the defaults. */
export function cleanBrush(raw: unknown): BrushParams {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const L = BRUSH_LIMITS
  return {
    radius: num(o.radius, L.radius[0], L.radius[1], DEFAULT_BRUSH.radius),
    hardness: num(o.hardness, L.hardness[0], L.hardness[1], DEFAULT_BRUSH.hardness),
    opacity: num(o.opacity, L.opacity[0], L.opacity[1], DEFAULT_BRUSH.opacity),
    flow: num(o.flow, L.flow[0], L.flow[1], DEFAULT_BRUSH.flow),
    spacing: num(o.spacing, L.spacing[0], L.spacing[1], DEFAULT_BRUSH.spacing),
    smoothing: num(o.smoothing, L.smoothing[0], L.smoothing[1], DEFAULT_BRUSH.smoothing),
    pressure: o.pressure === false ? false : true
  }
}

export interface BrushPreset { id: string; name: string; params: BrushParams }

/** Mirage-authored presets (original values, no third-party brush sets). */
export const BRUSH_PRESETS: readonly BrushPreset[] = [
  { id: 'soft', name: 'Soft', params: { ...DEFAULT_BRUSH, radius: 0.06, hardness: 0.15 } },
  { id: 'hard', name: 'Hard', params: { ...DEFAULT_BRUSH, radius: 0.03, hardness: 0.95, smoothing: 0.1 } },
  { id: 'airbrush', name: 'Airbrush', params: { ...DEFAULT_BRUSH, radius: 0.08, hardness: 0.05, flow: 0.2, opacity: 0.8, spacing: 0.1 } },
  { id: 'detail', name: 'Detail', params: { ...DEFAULT_BRUSH, radius: 0.01, hardness: 0.7, smoothing: 0.4 } }
]

export const MAX_USER_BRUSH_PRESETS = 16

/** Hostile-input reader for the user's saved presets (additive list). */
export function cleanBrushPresets(raw: unknown): BrushPreset[] {
  if (!Array.isArray(raw)) return []
  const out: BrushPreset[] = []
  for (const r of raw) {
    if (out.length >= MAX_USER_BRUSH_PRESETS) break
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const name = typeof o.name === 'string' ? o.name.trim().slice(0, 40) : ''
    if (!name) continue
    const id = typeof o.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(o.id) ? o.id : `u${out.length}`
    out.push({ id, name, params: cleanBrush(o.params) })
  }
  return out
}

export interface BrushPoint { x: number; y: number; /** 0..1 pressure; absent = full. */ p?: number }

/**
 * Pressure from a pointer event. Pens/touch report real values (a pen at rest on the glass can report 0, so a floor keeps a stroke
 * visible); a mouse always reports 0.5 while pressed, so it is treated as full pressure.
 */
export function pressureOf(pointerType: string, pressure: number, enabled: boolean): number | undefined {
  if (!enabled || pointerType === 'mouse' || !finite(pressure) || pressure <= 0 && pointerType !== 'pen') return undefined
  return Math.min(1, Math.max(0.05, pressure))
}

/** Exponential follower: each point moves toward the raw pointer by (1 - smoothing). Ends on the last raw point. Deterministic. */
export function smoothPoints(points: BrushPoint[], smoothing: number): BrushPoint[] {
  const s = num(smoothing, 0, 0.95, 0)
  if (s <= 0 || points.length < 3) return points.map((p) => ({ ...p }))
  const out: BrushPoint[] = [{ ...points[0]! }]
  let cx = points[0]!.x, cy = points[0]!.y
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!
    cx += (p.x - cx) * (1 - s); cy += (p.y - cy) * (1 - s)
    out.push(p.p === undefined ? { x: cx, y: cy } : { x: cx, y: cy, p: p.p })
  }
  out.push({ ...points[points.length - 1]! })
  return out
}

/** Pressure at a point of a stroke (1 when the stroke has none). */
export const pressureAt = (p: { p?: number }): number => (finite(p.p) ? Math.min(1, Math.max(0.05, p.p)) : 1)
