import type { MediaItem, PanelConfig, RenderSettings } from '../types'
import { bgJoins, coverage, showsThrough, withOverride, type BackgroundRule, type BgItem, type BgSource } from './background'
import type { Scoped } from './effects'
import type { Arrangement, Scene } from './model'
import { sceneFrames } from './resolve'

/**
 * The timeline's Backgrounds band (D2 plan §5.1, B8): one block per resolved background item, from
 * the same resolver the export and preview use, plus the transitions between items and the ranges
 * where panels hide the background. Pure, so the band and its tests agree.
 */
export interface BandBlock {
  /** Index of the scene in the arrangement. */
  scene: number
  sceneId: string
  /** Unit id of the item (scene id, `i<k>` or `c:<clip id>`). */
  unit: string
  /** Scope of the deciding rule: 'project' or a scene id. */
  scope: string
  /** Output frames [f0, f1); `u0` is where the item's unit started (earlier when it continues). */
  f0: number
  f1: number
  u0: number
  /** Null: the base colour shows ("none"). */
  source: BgSource | null
  /** Index of the layer in the scope's stack (0 is the bottom). */
  layer: number
}

export interface BandJoin {
  /** Output frames: where the incoming item starts, and the transition's reach. */
  at: number
  from: number
  to: number
  kind: string
}

export interface Band {
  blocks: BandBlock[]
  joins: BandJoin[]
  /** Output frame ranges where the panels hide the background entirely. */
  covered: [number, number][]
  /** The same blocks and joins per layer (index = layer, bottom first), for the timeline's layer rows. Layers that draw nothing in a scene (hidden, no frames) have no blocks there. */
  rows: { blocks: BandBlock[]; joins: BandJoin[] }[]
}

/** The scope a scene without background items is decided at (its own Off, else the montage). */
const offScope = (s: Scene): string => (s.effects?.background && s.effects.background.mode !== 'inherit' ? s.id : 'project')

/**
 * The band of a resolved arrangement (`effectiveArrangement`). Scenes without items show one "none"
 * block (the base colour) that still selects the scope deciding it.
 */
export function backgroundBand(a: Arrangement, render: Pick<RenderSettings, 'fps' | 'resolution' | 'gutter' | 'fitMode' | 'letterbox' | 'effects'>, panels: PanelConfig[], media: Map<string, MediaItem>): Band {
  const fps = render.fps
  const blocks: BandBlock[] = []
  const joins: BandJoin[] = []
  const covered: [number, number][] = []
  const rows: Band['rows'] = []
  const rowAt = (k: number): Band['rows'][number] => {
    while (rows.length <= k) rows.push({ blocks: [], joins: [] })
    return rows[k]
  }
  const project = render.effects?.background as Scoped<BackgroundRule> | undefined
  a.scenes.forEach((s, i) => {
    const { f0: S0, f1: S1 } = sceneFrames(s, fps)
    if (S1 <= S0) return
    const items = s.bg ?? []
    if (!items.length) {
      const none: BandBlock = { scene: i, sceneId: s.id, unit: s.id, scope: offScope(s), f0: S0, f1: S1, u0: S0, source: null, layer: 0 }
      blocks.push(none)
      rowAt(0).blocks.push(none)
      return
    }
    const mk = (it: BgItem): BandBlock => ({ scene: i, sceneId: s.id, unit: it.unit, scope: it.scope, f0: it.f0, f1: it.f1, u0: it.u0, source: it.source, layer: it.layer ?? 0 })
    for (const it of items) blocks.push(mk(it))
    for (const j of bgJoins(items, fps)) joins.push({ at: j.at, from: j.at - j.before, to: j.at + j.after, kind: j.kind })
    for (const l of s.bgLayers ?? [{ items }]) {
      if (!l.items.length) continue
      const r = rowAt(l.items[0].layer ?? 0)
      for (const it of l.items) r.blocks.push(mk(it))
      for (const j of bgJoins(l.items, fps)) r.joins.push({ at: j.at, from: j.at - j.before, to: j.at + j.after, kind: j.kind })
    }
    if (items.some((it) => it.source)) {
      for (const [c0, c1] of coverage(s, { render, panels, media, showThrough: showsThrough(s, project) })) covered.push([S0 + c0, S0 + c1])
    }
  })
  return { blocks, joins, covered, rows }
}

/** First block whose end is after frame `f` (blocks are in time order). */
export function bandIndexAfter(blocks: BandBlock[], f: number): number {
  let lo = 0
  let hi = blocks.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (blocks[mid].f1 <= f) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** The block at output frame `f`, or null. */
export function bandBlockAt(blocks: BandBlock[], f: number): BandBlock | null {
  const i = bandIndexAfter(blocks, f)
  return i < blocks.length && blocks[i].f0 <= f ? blocks[i] : null
}

type Picking = { pick: string; every?: number; chance?: number }
const picks = (r: Picking | undefined): boolean => !!r && (r.pick === 'random' || r.pick === 'cycle' || (r.every ?? 1) > 1 || (r.chance ?? 1) < 1)

/** Whether a background rule picks per item (so Reshuffle can change something): the set, or its filters, transitions or presets. */
export const bgRulePicks = (r: BackgroundRule | undefined): boolean => !!r && (picks(r) || picks(r.filter) || picks(r.transition) || picks(r.overlay))

const intervalIndex =(unit: string): number => (/^i\d+$/.test(unit) ? Number(unit.slice(1)) : -1)

/** Largest boundary shift in frames (less than half an interval, as the resolver clamps it). */
function maxShift(rule: BackgroundRule, fps: number): number {
  const I = Math.max(1, Math.round((rule.interval && rule.interval > 0 ? rule.interval : 4) * fps))
  return Math.floor((I - 1) / 2)
}

/** Frames the boundary of `unit` is moved by now (clamped as the resolver does). */
function shiftFrames(rule: BackgroundRule, unit: string, fps: number): number {
  const s = rule.overrides?.[unit]?.shift
  const max = maxShift(rule, fps)
  return typeof s === 'number' && isFinite(s) ? Math.max(-max, Math.min(max, Math.round(s * fps))) : 0
}

/**
 * Whether the start of this block is an interval boundary that can be dragged (plan §5.2): interval
 * units after the first, where the item starts (not where it continues after a scene cut).
 */
export function draggableBoundary(b: BandBlock, rule: BackgroundRule | undefined): boolean {
  return !!rule && rule.unit === 'interval' && intervalIndex(b.unit) > 0 && b.f0 === b.u0
}

/**
 * The rule with the boundary of `unit` (now at output frame `at`) moved to frame `to`: its
 * `overrides[unit].shift`, clamped to less than half an interval. Null for units without a draggable boundary.
 */
export function moveBoundary(rule: BackgroundRule, unit: string, at: number, to: number, fps: number): BackgroundRule | null {
  if (intervalIndex(unit) <= 0) return null
  const base = at - shiftFrames(rule, unit, fps)
  const max = maxShift(rule, fps)
  const d = Math.max(-max, Math.min(max, Math.round(to) - base))
  const o = rule.overrides?.[unit] ?? {}
  return withOverride(rule, unit, { ...o, shift: d ? d / fps : undefined })
}
