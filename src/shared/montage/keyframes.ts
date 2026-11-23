/**
 * Keyframes (K1): per property a sorted list of {t, v, e}. Pure and shared by Preview and export.
 *
 * - `t` is seconds from the START OF THE ITEM (clip, panel in its scene, overlay, text, music piece), so moving
 *   an item keeps its keyframes; trimming or splitting shifts them (`shiftKeyframes`).
 * - `e` is the easing of the segment that starts at this key (towards the next key). The last key's easing is unused.
 * - Before the first key the value is the first key's; after the last key it is the last key's (clamped, no extrapolation).
 * - A property with no keyframes is not animated: the item's own static value applies (old projects are unchanged).
 * Keyframe data lives inside the arrangement, so it is saved (and encrypted) with the project; there are no side files.
 */

export type EasingKind = 'linear' | 'in' | 'out' | 'inOut' | 'hold' | 'bezier'
export const EASING_KINDS: readonly EasingKind[] = ['linear', 'in', 'out', 'inOut', 'hold', 'bezier']
/** `b` = cubic-bezier control points x1,y1,x2,y2 (CSS meaning; x values are clamped to 0..1). Only for 'bezier'. */
export interface Easing {
  k: EasingKind
  b?: [number, number, number, number]
}
export interface Keyframe {
  t: number
  v: number
  e: Easing
}

/**
 * SF-2 value-graph handle in item-local (t, v) space. Derived from the segment's CSS cubic-bezier; not a second
 * storage format — project keys stay `{t,v,e}` (additive fields only if a later editor needs them).
 */
export interface GraphHandle {
  t: number
  v: number
}

/** Finite Bezier handle Y limits (CSS y may overshoot 0..1; cleaned to this range). */
export const BEZIER_HANDLE_Y_MIN = -2
export const BEZIER_HANDLE_Y_MAX = 3
/** X of CSS bezier controls stays in 0..1 so bx(s) is monotonic. */
export const BEZIER_HANDLE_X_MIN = 0
export const BEZIER_HANDLE_X_MAX = 1

/** Animatable properties and their value ranges. */
export const KF_PROPS = {
  /** Offset from the item's place, as a fraction of the frame (clip/panel/overlay/text) width / height. */
  x: { min: -2, max: 2 },
  y: { min: -2, max: 2 },
  /** Multiplier of the item's size (1 = as set). */
  scale: { min: 0.01, max: 20 },
  /** Degrees clockwise, added to the item's own rotation. */
  rotation: { min: -3600, max: 3600 },
  opacity: { min: 0, max: 1 },
  /** Crop box in 0..1 of the source (clips, panels). */
  cropX: { min: 0, max: 1 },
  cropY: { min: 0, max: 1 },
  cropW: { min: 0.01, max: 1 },
  cropH: { min: 0.01, max: 1 },
  /** Sound level in dB added to the item's own gain (clips, music). */
  volume: { min: -60, max: 24 },
  /** Strength of the item's look/effect, 0..1 (clips, panels). */
  fx: { min: 0, max: 1 },
  /** Primary vector mask (LAY-masks): box / feather / opacity of the first mask in `masks`. */
  maskX: { min: -1, max: 2 },
  maskY: { min: -1, max: 2 },
  maskW: { min: 0.01, max: 2 },
  maskH: { min: 0.01, max: 2 },
  maskFeather: { min: 0, max: 1 },
  maskOpacity: { min: 0, max: 1 },
  /** 3D pass (flag `compositing3d`, layers with `threeD`): extra placement of the 3D layer group / camera. Stamped via `requires`. */
  posZ: { min: -1000, max: 1000 },
  rotX: { min: -3600, max: 3600 },
  rotY: { min: -3600, max: 3600 },
  camFov: { min: 1, max: 170 }
} as const
export type KfProp = keyof typeof KF_PROPS
export const KF_PROP_NAMES = Object.keys(KF_PROPS) as KfProp[]
export type KeyframeMap = Partial<Record<KfProp, Keyframe[]>>

export type KfKind = 'clip' | 'panel' | 'layer' | 'text' | 'music'
const VISUAL: KfProp[] = ['x', 'y', 'scale', 'rotation', 'opacity']
const MASK_KF: KfProp[] = ['maskX', 'maskY', 'maskW', 'maskH', 'maskFeather', 'maskOpacity']
/** 3D channels: only overlay layers can carry them; any key on them stamps `compositing3d` (see scene3d/project.ts). */
export const THREE_D_KF: KfProp[] = ['posZ', 'rotX', 'rotY', 'camFov']
/** Which properties each kind of item can animate. */
export const KF_ALLOWED: Record<KfKind, readonly KfProp[]> = {
  clip: [...VISUAL, 'cropX', 'cropY', 'cropW', 'cropH', 'volume', 'fx', ...MASK_KF],
  panel: [...VISUAL, 'cropX', 'cropY', 'cropW', 'cropH', 'fx', ...MASK_KF],
  layer: [...VISUAL, ...MASK_KF, ...THREE_D_KF],
  text: VISUAL,
  music: ['volume']
}

export const MAX_KEYS = 200
export const MAX_KEY_TIME = 86_400
/** Keys closer than this (seconds) count as the same moment. */
export const KEY_EPS = 1e-3

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
export const clampKfValue = (prop: KfProp, v: number): number => clamp(v, KF_PROPS[prop].min, KF_PROPS[prop].max)

/** A usable easing from anything (bad input -> linear). */
export function cleanEasing(raw: unknown): Easing {
  const r = raw as Partial<Easing> | null
  if (!r || typeof r !== 'object' || !EASING_KINDS.includes(r.k as EasingKind)) return { k: 'linear' }
  if (r.k !== 'bezier') return { k: r.k as EasingKind }
  const b = r.b
  if (!Array.isArray(b) || b.length !== 4 || b.some((n) => typeof n !== 'number' || !Number.isFinite(n))) return { k: 'linear' }
  return {
    k: 'bezier',
    b: [
      clamp(b[0], BEZIER_HANDLE_X_MIN, BEZIER_HANDLE_X_MAX),
      clamp(b[1], BEZIER_HANDLE_Y_MIN, BEZIER_HANDLE_Y_MAX),
      clamp(b[2], BEZIER_HANDLE_X_MIN, BEZIER_HANDLE_X_MAX),
      clamp(b[3], BEZIER_HANDLE_Y_MIN, BEZIER_HANDLE_Y_MAX)
    ]
  }
}

/**
 * CSS cubic-bezier points that visualise a non-bezier easing in the value graph (same mapping as the easing popover).
 * Hold has no continuous curve; callers should treat it as a step (see `segmentHandles`).
 */
export function easingControlPoints(e: Easing): [number, number, number, number] {
  if (e.k === 'bezier' && e.b) return e.b
  switch (e.k) {
    case 'in':
      return [0.42, 0, 1, 1]
    case 'out':
      return [0, 0, 0.58, 1]
    case 'inOut':
      return [0.42, 0, 0.58, 1]
    default:
      return [0.33, 0.33, 0.67, 0.67]
  }
}

/**
 * Absolute value-graph handles for the segment from `a` toward `b` (item-local seconds / property units).
 * Hold: both handles sit on the held value so the graph reads as a flat step until `b`.
 */
export function segmentHandles(a: Keyframe, b: Keyframe): { out: GraphHandle; inn: GraphHandle } {
  const dt = b.t - a.t
  const dv = b.v - a.v
  if (a.e.k === 'hold' || dt <= 0) {
    return { out: { t: a.t, v: a.v }, inn: { t: b.t, v: a.v } }
  }
  const [x1, y1, x2, y2] = easingControlPoints(a.e)
  return {
    out: { t: a.t + x1 * dt, v: a.v + y1 * dv },
    inn: { t: a.t + x2 * dt, v: a.v + y2 * dv }
  }
}

/**
 * Outgoing easing on `a` from absolute graph handles toward `b`. Maps back to CSS bezier (finite limits);
 * near-flat held handles become `hold`. Never invents a second curve store.
 */
export function easingFromHandles(a: Keyframe, b: Keyframe, outH: GraphHandle, inH: GraphHandle): Easing {
  const dt = b.t - a.t
  const dv = b.v - a.v
  if (!(dt > 0) || !Number.isFinite(dt) || !Number.isFinite(dv)) return { k: 'linear' }
  if (Math.abs(dv) < 1e-12) {
    // Flat segment: hold if handles stay on the value, else linear.
    if (Math.abs(outH.v - a.v) < 1e-9 && Math.abs(inH.v - a.v) < 1e-9) return { k: 'hold' }
    return { k: 'linear' }
  }
  const x1 = clamp((outH.t - a.t) / dt, BEZIER_HANDLE_X_MIN, BEZIER_HANDLE_X_MAX)
  const y1 = clamp((outH.v - a.v) / dv, BEZIER_HANDLE_Y_MIN, BEZIER_HANDLE_Y_MAX)
  const x2 = clamp((inH.t - a.t) / dt, BEZIER_HANDLE_X_MIN, BEZIER_HANDLE_X_MAX)
  const y2 = clamp((inH.v - a.v) / dv, BEZIER_HANDLE_Y_MIN, BEZIER_HANDLE_Y_MAX)
  // Hold heuristic: outgoing curve stays at a.v until the end (y≈0) with handles near the ends.
  if (Math.abs(y1) < 1e-6 && Math.abs(y2) < 1e-6 && Math.abs(outH.v - a.v) < 1e-9 && Math.abs(inH.v - a.v) < 1e-9) {
    return { k: 'hold' }
  }
  return cleanEasing({ k: 'bezier', b: [x1, y1, x2, y2] })
}

/** Cubic bezier easing y(x) for control points (0,0),(x1,y1),(x2,y2),(1,1); x in 0..1. */
export function bezierEase(x: number, x1: number, y1: number, x2: number, y2: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bx = (s: number): number => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s
  const by = (s: number): number => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s
  // bx is monotonic for x1,x2 in 0..1: bisection is exact enough and cannot diverge.
  let lo = 0
  let hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (bx(mid) < x) lo = mid
    else hi = mid
  }
  return by((lo + hi) / 2)
}

/** Eased progress 0..1 (bezier may overshoot) for linear progress `u` in 0..1 within a segment. 'hold' stays at 0 until the next key. */
export function ease(e: Easing, u: number): number {
  const x = clamp(u, 0, 1)
  switch (e.k) {
    case 'in':
      return x * x
    case 'out':
      return 1 - (1 - x) * (1 - x)
    case 'inOut':
      return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x)
    case 'hold':
      return x >= 1 ? 1 : 0
    case 'bezier':
      return e.b ? bezierEase(x, e.b[0], e.b[1], e.b[2], e.b[3]) : x
    default:
      return x
  }
}

/** Value at item-local time `t`. The list must be sorted (see `cleanKeys`); an empty list returns `fallback`. */
export function sampleKeys(keys: readonly Keyframe[] | undefined, t: number, fallback: number): number {
  if (!keys || keys.length === 0) return fallback
  if (keys.length === 1 || t <= keys[0].t) return keys[0].v
  const last = keys[keys.length - 1]
  if (t >= last.t) return last.v
  // The segment [a, b] with a.t <= t < b.t.
  let lo = 0
  let hi = keys.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (keys[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = keys[lo]
  const b = keys[hi]
  const span = b.t - a.t
  if (span <= 0) return b.v
  return a.v + (b.v - a.v) * ease(a.e, (t - a.t) / span)
}

/**
 * Value of a property of a map at item-local time (the static `fallback` when the property is not animated).
 * SF-2 overshoot clamp: bezier y may leave the mathematical curve outside `KF_PROPS`, but property sampling
 * always returns a finite value inside the property range (Preview and export must both use this path).
 */
export function sampleProp(m: KeyframeMap | undefined, prop: KfProp, t: number, fallback: number): number {
  return clampKfValue(prop, sampleKeys(m?.[prop], t, fallback))
}

/**
 * Instantaneous speed dv/dt (property units per second) at item-local time. Flat outside the keyed span and
 * inside hold segments; finite-difference elsewhere so Preview/graph and any later Image/Live target share one model.
 */
export function sampleSpeed(keys: readonly Keyframe[] | undefined, t: number, eps = 1e-4): number {
  if (!keys || keys.length === 0) return 0
  if (keys.length === 1) return 0
  const first = keys[0]
  const last = keys[keys.length - 1]
  if (t <= first.t || t >= last.t) return 0
  // Segment containing t: [a, b) with a.t <= t < b.t.
  let lo = 0
  let hi = keys.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (keys[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = keys[lo]
  const b = keys[hi]
  if (a.e.k === 'hold' || b.t - a.t <= 0) return 0
  const h = Math.min(eps, (b.t - a.t) / 4, Math.max(1e-6, t - a.t), Math.max(1e-6, b.t - t))
  const v1 = sampleKeys(keys, t - h, a.v)
  const v2 = sampleKeys(keys, t + h, a.v)
  const s = (v2 - v1) / (2 * h)
  return Number.isFinite(s) ? s : 0
}

/** Dense value-graph samples for drawing (item-local). Empty keys → one point at fallback. */
export function sampleValueGraph(
  keys: readonly Keyframe[] | undefined,
  t0: number,
  t1: number,
  steps: number,
  fallback: number
): { t: number; v: number }[] {
  const n = Math.max(1, Math.min(4096, Math.floor(steps)))
  const lo = Math.min(t0, t1)
  const hi = Math.max(t0, t1)
  if (!(hi > lo)) return [{ t: lo, v: sampleKeys(keys, lo, fallback) }]
  const out: { t: number; v: number }[] = []
  for (let i = 0; i <= n; i++) {
    const t = lo + ((hi - lo) * i) / n
    out.push({ t, v: sampleKeys(keys, t, fallback) })
  }
  return out
}

/** Item-local time of an absolute time, for an item starting at `itemStart` (same units). */
export const localTime = (itemStart: number, t: number): number => t - itemStart

/** Sorted, de-duplicated (the later one wins), clamped, capped copy of anything that should be a key list. */
export function cleanKeys(prop: KfProp, raw: unknown): Keyframe[] {
  if (!Array.isArray(raw)) return []
  const ok: Keyframe[] = []
  for (const k of raw as Partial<Keyframe>[]) {
    if (!k || typeof k.t !== 'number' || typeof k.v !== 'number' || !Number.isFinite(k.t) || !Number.isFinite(k.v)) continue
    ok.push({ t: clamp(k.t, 0, MAX_KEY_TIME), v: clampKfValue(prop, k.v), e: cleanEasing(k.e) })
  }
  ok.sort((a, b) => a.t - b.t)
  const out: Keyframe[] = []
  for (const k of ok) {
    if (out.length && k.t - out[out.length - 1].t < KEY_EPS) out[out.length - 1] = k
    else out.push(k)
  }
  return out.slice(0, MAX_KEYS)
}

/** A clean map (unknown properties and empty lists dropped); undefined when nothing is left. */
export function cleanKeyframeMap(raw: unknown, allowed: readonly KfProp[] = KF_PROP_NAMES): KeyframeMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: KeyframeMap = {}
  for (const p of allowed) {
    const keys = cleanKeys(p, (raw as Record<string, unknown>)[p])
    if (keys.length) out[p] = keys
  }
  return Object.keys(out).length ? out : undefined
}

/** Index of the key at time `t` (within KEY_EPS), or -1. */
export const keyIndex = (keys: readonly Keyframe[] | undefined, t: number): number => (keys ?? []).findIndex((k) => Math.abs(k.t - t) < KEY_EPS)

/**
 * The map after the item's start moved by `by` seconds INTO the item (trim from the start or the second half
 * of a split; negative: the item grows earlier). Keys keep their place on the picture: new t = t - by. Keys
 * before the new start are dropped and replaced by one key at 0 holding the value there.
 * (Only keys inside a cut segment lose its exact easing curve: the boundary key reuses the segment's easing.)
 */
export function shiftKeyframes(m: KeyframeMap | undefined, by: number): KeyframeMap | undefined {
  if (!m || !by) return m
  const out: KeyframeMap = {}
  for (const p of KF_PROP_NAMES) {
    const keys = m[p]
    if (!keys?.length) continue
    const moved = keys.map((k) => ({ ...k, t: k.t - by }))
    if (by < 0 || moved[0].t >= -KEY_EPS) {
      out[p] = moved.map((k) => ({ ...k, t: Math.max(0, k.t) }))
      continue
    }
    const first = moved.findIndex((k) => k.t > KEY_EPS)
    const v = sampleKeys(keys, by, keys[0].v)
    if (first === -1) {
      out[p] = [{ t: 0, v, e: { k: 'linear' } }]
      continue
    }
    const cutFrom = moved[first - 1]
    out[p] = [{ t: 0, v, e: cutFrom.e }, ...moved.slice(first)]
  }
  return Object.keys(out).length ? out : undefined
}

/** A deep copy (keys and easings are plain data). */
export const cloneKeyframes = (m: KeyframeMap | undefined): KeyframeMap | undefined => (m ? (JSON.parse(JSON.stringify(m)) as KeyframeMap) : undefined)

/** Anything that can carry keyframes. */
export interface KfHolder {
  kf?: KeyframeMap
}

/** How an item is named in an operation. */
export interface KfTarget {
  kind: KfKind
  /** Scene id (clips and panels). */
  scene?: string
  /** Panel id (clips and panels). */
  panel?: string
  /** Clip, overlay, text or music piece id. */
  id?: string
}

/* findKfHolder / normalizeKeyframes live in keyframeHolders.ts (they need the arrangement model). */
