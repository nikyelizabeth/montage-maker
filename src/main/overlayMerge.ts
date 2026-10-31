import { createHash } from 'node:crypto'
import { blendOf, type PlacedLayer } from '../shared/montage/layers'
import type { BlendMode, OverlayPreset } from '../shared/montage/model'
import { presetKey } from '../shared/montage/overlayPresets'

/** A chain's place and frames: where and when it can draw. */
export interface Timed {
  x: number
  y: number
  w: number
  h: number
  f0: number
  f1: number
  /** Chains with the same key differ only in when they show, and can be one chain. */
  merge?: string
  /** Frame ranges [f0, f1) it shows in, when merged; otherwise just [f0, f1). */
  spans?: [number, number][]
}

const n6 = (v: number): string => v.toFixed(6).replace(/\.?0+$/, '') || '0'

/** File name of a preset's loop clip in the render cache. */
export const presetClipName = (p: OverlayPreset, w: number, h: number, F: number): string =>
  `overlay_${createHash('sha1').update(['overlay', 'png', presetKey(p), w, h, F].join('|')).digest('hex').slice(0, 24)}.mov`

/**
 * Preset layers with no fades or masks look the same wherever they show in time (the loop runs on
 * the montage's clock), so all of them with one key can be one chain: the same loop, box, cut,
 * turn, opacity and blend. Null for layers that can't share.
 */
export function mergeKey(pl: PlacedLayer, F: number): string | null {
  const l = pl.layer
  if (!l.preset || (l.fadeIn ?? 0) > 0 || (l.fadeOut ?? 0) > 0 || pl.masks?.length) return null
  const r = (b: { x: number; y: number; w: number; h: number } | null): string => (b ? `${b.x},${b.y},${b.w},${b.h}` : '-')
  return [presetClipName(l.preset, pl.box.w, pl.box.h, F), r(pl.box), r(pl.clip), l.rotation ?? 0, l.opacity ?? 1, blendOf(l)].join('|')
}

/** Overlay chains the layers make once merged (ignoring the rare split kept for stacking order). */
export function chainCount(placed: PlacedLayer[], F: number): number {
  const keys = new Set<string>()
  let n = 0
  for (const pl of placed) {
    const k = mergeKey(pl, F)
    if (k === null) n++
    else keys.add(k)
  }
  return n + keys.size
}

/**
 * Megapixel-frames blended: layers blending one way are blended together over their bounds (see
 * `blendGroups`), so it's each blend mode's bounds over its frames, not the sum of its layers.
 */
export function blendedMpf(placed: PlacedLayer[]): number {
  const by = new Map<BlendMode, { x0: number; y0: number; x1: number; y1: number; f0: number; f1: number }>()
  for (const pl of placed) {
    const b = blendOf(pl.layer)
    if (b === 'normal') continue
    const r = pl.clip ?? pl.box
    const o = by.get(b)
    if (!o) by.set(b, { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h, f0: pl.f0, f1: pl.f1 })
    else Object.assign(o, { x0: Math.min(o.x0, r.x), y0: Math.min(o.y0, r.y), x1: Math.max(o.x1, r.x + r.w), y1: Math.max(o.y1, r.y + r.h), f0: Math.min(o.f0, pl.f0), f1: Math.max(o.f1, pl.f1) })
  }
  let n = 0
  for (const o of by.values()) n += (o.x1 - o.x0) * (o.y1 - o.y0) * (o.f1 - o.f0)
  return n / 1e6
}

export const spansOf = (c: Timed): [number, number][] => c.spans ?? [[c.f0, c.f1]]

/** Whether two chains could draw on the same pixel in the same frame. */
function meets(a: Timed, b: Timed): boolean {
  if (a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h) return false
  return spansOf(a).some(([a0, a1]) => spansOf(b).some(([b0, b1]) => a0 < b1 && b0 < a1))
}

/**
 * Joins chains that share a key into the first of them (an overlay rule over thousands of clips is
 * a few chains per panel rather than one per clip, which FFmpeg can't run at a usable speed). A
 * chain joins only when moving it down to the group's place passes nothing it overlaps, so what
 * shows on top stays the same. Joined chains are changed in place.
 */
export function mergeChains<C extends Timed>(chains: C[]): C[] {
  const out: C[] = []
  const open = new Map<string, number>()
  for (const c of chains) {
    const g = c.merge !== undefined ? open.get(c.merge) : undefined
    if (g !== undefined && !meets(out[g], c) && !out.slice(g + 1).some((o) => meets(o, c))) {
      const m = out[g]
      m.spans = [...spansOf(m), ...spansOf(c)]
      m.f0 = Math.min(m.f0, c.f0)
      m.f1 = Math.max(m.f1, c.f1)
      continue
    }
    if (c.merge !== undefined) open.set(c.merge, out.length)
    out.push(c)
  }
  return out
}

/**
 * Draw order for the final graph: each entry is one chain, or chains blending the same way that
 * don't touch each other, to be drawn on one transparent canvas and blended with the picture once.
 * Each blend reads and converts the picture beneath, so 128 small blends cost about eight times
 * what drawing them on a canvas and blending that once does. A chain joins a group only when moving
 * it down to the group's place passes nothing it overlaps.
 */
export function blendGroups<C extends Timed & { blend: BlendMode }>(chains: C[]): C[][] {
  const out: C[][] = []
  const open = new Map<BlendMode, number>()
  for (const c of chains) {
    const g = c.blend !== 'normal' ? open.get(c.blend) : undefined
    if (g !== undefined && !out[g].some((m) => meets(m, c)) && !out.slice(g + 1).some((items) => items.some((o) => meets(o, c)))) {
      out[g].push(c)
      continue
    }
    if (c.blend !== 'normal') open.set(c.blend, out.length)
    out.push([c])
  }
  return out
}

/** Enable expression (filter-script escaped) for frame ranges: times half a frame either side are exact. */
export function shownAt(spans: [number, number][], F: number): string {
  const sorted = [...spans].sort((a, b) => a[0] - b[0])
  const runs: [number, number][] = []
  for (const [a, b] of sorted) {
    const last = runs[runs.length - 1]
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else runs.push([a, b])
  }
  return runs.map(([a, b]) => `between(t\\,${n6((a - 0.5) / F)}\\,${n6((b - 0.5) / F)})`).join('+')
}
