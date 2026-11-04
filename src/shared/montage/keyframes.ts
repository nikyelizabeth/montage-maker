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
import type { Arrangement, Layer, MusicClip, ScenePanel, TextScript, ClipInstance } from './model'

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
  fx: { min: 0, max: 1 }
} as const
export type KfProp = keyof typeof KF_PROPS
export const KF_PROP_NAMES = Object.keys(KF_PROPS) as KfProp[]
export type KeyframeMap = Partial<Record<KfProp, Keyframe[]>>

export type KfKind = 'clip' | 'panel' | 'layer' | 'text' | 'music'
const VISUAL: KfProp[] = ['x', 'y', 'scale', 'rotation', 'opacity']
/** Which properties each kind of item can animate. */
export const KF_ALLOWED: Record<KfKind, readonly KfProp[]> = {
  clip: [...VISUAL, 'cropX', 'cropY', 'cropW', 'cropH', 'volume', 'fx'],
  panel: [...VISUAL, 'cropX', 'cropY', 'cropW', 'cropH', 'fx'],
  layer: VISUAL,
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
  return { k: 'bezier', b: [clamp(b[0], 0, 1), clamp(b[1], -2, 3), clamp(b[2], 0, 1), clamp(b[3], -2, 3)] }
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

/** Value of a property of a map at item-local time (the static `fallback` when the property is not animated). */
export const sampleProp = (m: KeyframeMap | undefined, prop: KfProp, t: number, fallback: number): number => sampleKeys(m?.[prop], t, fallback)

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

export interface FoundKf {
  holder: KfHolder
  locked: boolean
  /** The scene is kept fixed by the app. */
  fixed: boolean
}

/** The item a target names (null: not there). Works on a project's arrangement or an immer draft of it. */
export function findKfHolder(a: Arrangement, t: KfTarget): FoundKf | null {
  if (t.kind === 'layer') {
    const l = a.layers?.find((x: Layer) => x.id === t.id)
    return l ? { holder: l, locked: !!l.locked, fixed: false } : null
  }
  if (t.kind === 'text') {
    const x = a.texts?.find((s: TextScript) => s.id === t.id)
    return x ? { holder: x, locked: !!x.locked, fixed: false } : null
  }
  if (t.kind === 'music') {
    const m = a.music?.find((s: MusicClip) => s.id === t.id)
    return m ? { holder: m, locked: false, fixed: false } : null
  }
  const scene = a.scenes.find((s) => s.id === t.scene)
  const panel: ScenePanel | undefined = scene?.panels.find((p) => p.id === t.panel)
  if (!scene || !panel) return null
  const fixed = !!scene.card?.owner?.lock.includes('edit')
  if (t.kind === 'panel') return { holder: panel, locked: false, fixed }
  const c: ClipInstance | undefined = panel.clips.find((x) => x.id === t.id)
  return c ? { holder: c, locked: false, fixed } : null
}

/** Cleans every holder's keyframes in an arrangement read from a file; returns the same object when nothing changed. */
export function normalizeKeyframes(a: Arrangement): Arrangement {
  let changed = false
  const fix = <T extends KfHolder>(h: T, kind: KfKind): T => {
    if (!('kf' in h)) return h
    const clean = cleanKeyframeMap(h.kf, KF_ALLOWED[kind])
    if (clean !== undefined && JSON.stringify(clean) === JSON.stringify(h.kf)) return h
    changed = true
    const { kf: _kf, ...rest } = h
    return (clean ? { ...rest, kf: clean } : rest) as T
  }
  const scenes = a.scenes.map((s) => {
    const panels = s.panels.map((p) => {
      const np = fix(p, 'panel')
      const clips = p.clips.some((c) => 'kf' in c) ? p.clips.map((c) => fix(c, 'clip')) : p.clips
      return np === p && clips === p.clips ? p : { ...np, clips }
    })
    return panels.every((p, i) => p === s.panels[i]) ? s : { ...s, panels }
  })
  const layers = a.layers?.some((l) => 'kf' in l) ? a.layers.map((l) => fix(l, 'layer')) : a.layers
  const texts = a.texts?.some((l) => 'kf' in l) ? a.texts.map((l) => fix(l, 'text')) : a.texts
  const music = a.music?.some((l) => 'kf' in l) ? a.music.map((l) => fix(l, 'music')) : a.music
  if (!changed) return a
  return { ...a, scenes, ...(layers ? { layers } : {}), ...(texts ? { texts } : {}), ...(music ? { music } : {}) }
}
