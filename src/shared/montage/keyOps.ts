/**
 * Shared key parameter family (LAY-luma-key).
 *
 * Classical luma key only this cut (threshold / softness / invert). Preview ImageData and
 * FFmpeg `geq` share one Rec.709 softstep so EN-8 parity stays honest. Full chroma (X1) extends
 * `KeySpec.mode` later — do not fork a second keyer. Transition `lumaWipe*` stays separate.
 *
 * Export uses FFmpeg `lumakey` (threshold / tolerance≈softness/2 / softness). Preview uses the
 * softstep above; soft-edge pixels may differ within EN-8. Invert: negate RGB, lumakey, negate RGB.
 */
import type { Arrangement } from './model'
import type { Timeline } from '../timeline'

/** Project `requires` when any clip / overlay / panel stores an active luma key. */
export const LUMA_KEY_FEATURE = 'luma-key'

/** Discriminated key modes. Only `luma` is implemented; `chroma` is reserved for X1. */
export type KeyMode = 'luma'

/** Luma softstep params (0..1 ratios; invert keys bright instead of dark). */
export interface LumaKeyParams {
  threshold: number
  softness: number
  invert: boolean
}

/**
 * Optional key on a clip, overlay layer or scene panel. Absent / cleaned away = off (old projects
 * unchanged). Unknown modes are dropped on clean so older builds ignore the field safely.
 */
export interface KeySpec {
  mode: KeyMode
  /** 0..1; default 0.5. Darker (or brighter when invert) than the soft edge is keyed out. */
  threshold?: number
  /** 0..1 soft edge width centred on threshold; default 0.1. */
  softness?: number
  /** When true, key out bright areas instead of dark. */
  invert?: boolean
}

export const DEFAULT_LUMA_KEY: LumaKeyParams = {
  threshold: 0.5,
  softness: 0.1,
  invert: false
}

declare module '../timeline' {
  interface Clip {
    /** Copied from ClipInstance for export/preview parity (LAY-luma-key). */
    key?: KeySpec
  }
  interface Lane {
    /** Copied from ScenePanel for export (LAY-luma-key). */
    key?: KeySpec
  }
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n))

/** Rec.709 luma from 8-bit sRGB channels (0..255) → 0..1. */
export function luma709(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/** Softstep keep factor 0..1 from a 0..1 luma sample. */
export function lumaKeyKeep(luma01: number, p: LumaKeyParams): number {
  const L = p.invert ? 1 - clamp01(luma01) : clamp01(luma01)
  const thr = clamp01(p.threshold)
  const soft = clamp01(p.softness)
  const e0 = thr - soft / 2
  const e1 = thr + soft / 2
  if (e1 <= e0) return L >= thr ? 1 : 0
  if (L <= e0) return 0
  if (L >= e1) return 1
  return (L - e0) / (e1 - e0)
}

export function lumaParamsOf(k: KeySpec | null | undefined): LumaKeyParams {
  return {
    threshold: typeof k?.threshold === 'number' && Number.isFinite(k.threshold) ? clamp01(k.threshold) : DEFAULT_LUMA_KEY.threshold,
    softness: typeof k?.softness === 'number' && Number.isFinite(k.softness) ? clamp01(k.softness) : DEFAULT_LUMA_KEY.softness,
    invert: k?.invert === true
  }
}

/** True when a stored key would change the picture (mode luma). */
export function keyActive(k: KeySpec | null | undefined): boolean {
  return !!k && k.mode === 'luma'
}

/**
 * Normalise a raw key for storage. Returns undefined when off / invalid / chroma (deferred).
 * Default threshold/softness are omitted when they match defaults so files stay lean.
 */
export function cleanKey(raw: unknown): KeySpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  if (o.mode === 'chroma') return undefined // X1 deferred — never persist a half-built chroma stub
  if (o.mode !== 'luma') return undefined
  const threshold = typeof o.threshold === 'number' && Number.isFinite(o.threshold) ? clamp01(o.threshold) : DEFAULT_LUMA_KEY.threshold
  const softness = typeof o.softness === 'number' && Number.isFinite(o.softness) ? clamp01(o.softness) : DEFAULT_LUMA_KEY.softness
  const invert = o.invert === true
  const out: KeySpec = { mode: 'luma' }
  if (threshold !== DEFAULT_LUMA_KEY.threshold) out.threshold = threshold
  if (softness !== DEFAULT_LUMA_KEY.softness) out.softness = softness
  if (invert) out.invert = true
  return out
}

/** Set or clear a key on a mutable host (clip / layer / panel). */
export function setKey(host: { key?: KeySpec }, raw: KeySpec | null | undefined): void {
  const cleaned = raw == null ? undefined : cleanKey(raw)
  if (cleaned) host.key = cleaned
  else delete host.key
}

/** Multiply each pixel's alpha by the luma keep factor (in-place RGBA8). */
export function applyLumaKeyRgba(data: Uint8ClampedArray | Uint8Array, p: LumaKeyParams): void {
  for (let i = 0; i + 3 < data.length; i += 4) {
    const keep = lumaKeyKeep(luma709(data[i]!, data[i + 1]!, data[i + 2]!), p)
    data[i + 3] = Math.round(data[i + 3]! * keep)
  }
}

const n4 = (v: number): string => (Math.round(v * 1e4) / 1e4).toFixed(4)

/**
 * FFmpeg filter chain (no leading comma) that applies the luma key to alpha.
 * Linear comma-joined form so it can sit in overlay / segment step lists.
 * Preview uses `lumaKeyKeep`; EN-8 allows small soft-edge differences (VOR knownDifference).
 * Invert: negate RGB → lumakey → negate RGB (alpha from the key is kept).
 */
export function ffLumaKey(k: KeySpec | null | undefined): string {
  if (!keyActive(k)) return ''
  const p = lumaParamsOf(k)
  const thr = n4(p.threshold)
  const tol = n4(Math.max(0.001, p.softness / 2))
  const soft = n4(p.softness)
  const lk = `lumakey=threshold=${thr}:tolerance=${tol}:softness=${soft}`
  if (!p.invert) return `format=rgba,${lk}`
  // Default negate leaves alpha alone (negate_alpha=false): key inverted luma, restore colour.
  return `format=rgba,negate,${lk},negate`
}

/** Suffix with a leading comma for chaining into existing graphs. */
export function ffLumaKeySuffix(k: KeySpec | null | undefined): string {
  const body = ffLumaKey(k)
  return body ? `,${body}` : ''
}

/**
 * After a luma key, lay the RGBA picture on a solid `#rrggbb` and drop alpha so opaque segment
 * paths (yuv420p) keep the cell colour in keyed-out areas. Skip when the segment keeps alpha
 * (show-through slice).
 */
export function ffFlattenKeyed(background: string): string {
  const hex = /^#[0-9a-fA-F]{6}$/.test(background) ? background : '#000000'
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `split[lka][lkb];[lka]lutrgb=r=${r}:g=${g}:b=${b}:a=255[lkc];[lkc][lkb]overlay=format=auto`
}

/** Cache / segment key fragment. */
export function keyCachePart(k: KeySpec | null | undefined): string {
  if (!keyActive(k)) return ''
  const p = lumaParamsOf(k)
  return `luma:${n4(p.threshold)},${n4(p.softness)},${p.invert ? 1 : 0}`
}

export function arrangementUsesLumaKey(a: Arrangement): boolean {
  if (a.layers?.some((l) => keyActive(l.key))) return true
  return a.scenes.some((s) =>
    s.panels.some((pn) => keyActive(pn.key) || pn.clips.some((c) => keyActive(c.key)))
  )
}

/** Copy clip keys from arrangement onto timeline clips (after sceneTimeline). */
export function attachKeysToTimeline(a: Arrangement, sceneIndex: number, timeline: Timeline): void {
  const scene = a.scenes[sceneIndex]
  if (!scene) return
  for (const panel of scene.panels) {
    const lane = timeline.lanes.find((l) => l.panel === panel.index)
    if (!lane) continue
    const src = panel.mirrorOf === null ? panel : (scene.panels.find((q) => q.index === panel.mirrorOf) ?? panel)
    const panelKey = cleanKey(src.key)
    if (panelKey) lane.key = panelKey
    else delete lane.key
    const n = Math.min(lane.clips.length, src.clips.length)
    for (let i = 0; i < n; i++) {
      const ck = cleanKey(src.clips[i]!.key)
      if (ck) lane.clips[i]!.key = ck
      else delete lane.clips[i]!.key
    }
  }
}
