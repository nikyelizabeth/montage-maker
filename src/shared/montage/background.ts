import { CUT, type FitMode, type Letterbox, type MediaItem, type PanelConfig, type Project, type Transition } from '../types'
import type { EffectScopes, FilterRule, FilterStep, Frequency, OverlayRule, Scoped, TransitionRule } from './effects'
import { normalizeArea, type BgArea } from './bgAreas'
import { gutterPx, panelRects, parseResolution } from './layouts'
import type { Arrangement, BlendMode, OverlayLook, Scene } from './model'
import { alpha8 } from './panelOpacity'
import { clipFrames, croppedSize, fitRect, panelFraming, resolveFit, sceneFrames } from './resolve'
import { joinAt, mixAt, planJoins, transitionSpan, type Join, type Mix } from './transitions'

/**
 * Backgrounds (D2 plan, docs/spec/2026-11-01-d2-backgrounds-plan.md): what shows behind the panels,
 * as an effect category at the project and scene scopes. Output-only (under `render.effects`), so
 * it never regenerates the arrangement. Picks of sets are saved like other effect picks.
 */

/** fit: contain on the base colour; fill: cover with focus; blur: contain over a blurred cover. */
export type BgFit = 'fit' | 'fill' | 'blur' | 'stretch'
/** Seconds per item of an interval unit when the rule doesn't say (the card shows the same). */
export const BG_INTERVAL = 4
/** A video or GIF shorter than its span: loop it, stop at its end (base colour after), or hold its last frame. */
export type BgEnd = 'loop' | 'trim' | 'freeze'
/** A colour, or a file of `Project.layerMedia`. */
export type BgSource = { kind: 'color'; color: string } | { kind: 'media'; sourceId: string }

/** Changes to one background item (keyed by unit id). */
export interface BgItemOverride {
  /** The base colour instead of a pick. */
  skip?: boolean
  /** Its own source instead of the pick. */
  source?: BgSource
  /** Its own filters instead of the rule's. */
  filter?: FilterStep[]
  /** Seconds the start boundary of this item moves (interval units only). */
  shift?: number
}

export type BgUnit = 'scene' | 'interval' | 'clip'

export interface BackgroundRule extends Frequency {
  /** single: the first option; random/cycle: a background set. */
  pick: 'single' | 'random' | 'cycle'
  options: BgSource[]
  weights?: number[]
  noRepeat?: boolean
  /** What one pick covers: a scene (default), every `interval` seconds, or until a panel changes clip. */
  unit?: BgUnit
  interval?: number
  /** Clip units: boundaries closer than this many seconds merge into the earlier item (default 1). */
  minLength?: number
  fit?: BgFit
  focusX?: number
  focusY?: number
  end?: BgEnd
  /** Seconds into a video background where it starts. */
  in?: number
  /** Filters on the background only (one pick per background item). */
  filter?: FilterRule
  /** Transitions between background items (the boundary belongs to the incoming item). */
  transition?: TransitionRule
  /** Overlay presets drawn on the background, under the panels. */
  overlay?: OverlayRule
  /** Plays the background's sound (muted unless set). */
  sound?: boolean
  gain?: number
  /** Unset = true: gaps and letterbox bars show the background. */
  showThrough?: boolean
  /** Unset = true: the preview stops decoding the background while panels cover it entirely. */
  pauseCovered?: boolean
  overrides?: Record<string, BgItemOverride>
  /** Layer opacity 0..1 over what lies under it (unset = 1). */
  opacity?: number
  /** How the layer mixes with what lies under it (unset = normal). */
  blend?: BlendMode
  /** False: the layer is kept but not drawn (unset = true). */
  enabled?: boolean
  /** A name the person gave the layer (unset = "Background 1", "Background 2"...). */
  name?: string
  /** True: the layer cannot be changed, moved or removed until it is unlocked (unset = false). */
  locked?: boolean
  /** Part of the frame this layer fills, as fractions (unset = the whole frame; see `bgAreas.ts`). */
  area?: BgArea
  /**
   * Layers stacked above this one, bottom first (each a rule of its own with its own opacity and
   * blend; their own `layers` are ignored). The whole list follows this rule's scope mode
   * (Inherit / Override / Off), so a project without layers is exactly as before.
   */
  layers?: BackgroundRule[]
}

/** One layer of a scene's stacked background: its items and how it is laid over the layers below. */
export interface BgLayer {
  items: BgItem[]
  opacity: number
  blend: BlendMode
  /** Set: the layer fills only this part of the frame (fractions); the items are framed to its size. */
  area?: BgArea
}

/** One background item inside one scene: output frames [f0, f1). */
export interface BgItem {
  /** Unit id: a scene id, `i<k>` (k-th interval) or `c:<clip id>`. */
  unit: string
  /** Scope id of the deciding rule: 'project' or a scene id. */
  scope: string
  f0: number
  f1: number
  /** Output frame where this unit's item started (earlier than f0 when it continues from the previous scene). */
  u0: number
  /** Null: the base colour. */
  source: BgSource | null
  /** Source seconds at f0 (before looping, trimming or freezing; see `bgSourceTime`). */
  inPoint: number
  fit: BgFit
  focusX: number
  focusY: number
  end: BgEnd
  look: FilterStep[]
  overlays: OverlayLook[]
  /** Transition from the previous item of the same scene. */
  joinIn?: Transition
  /** Index of the layer in the scope's stack (set only above layer 0; the timeline's rows use it). */
  layer?: number
}

/** Sub-categories of the background rule with their own saved picks. */
export type BgSubCategory = 'background.filter' | 'background.transition' | 'background.overlay'

/** The fields that decide picks: other settings (fit, sound, nested rules, overrides) never reshuffle a set. */
export const bgPickFields = (r: BackgroundRule): Partial<BackgroundRule> => ({
  pick: r.pick,
  options: r.options,
  weights: r.weights,
  noRepeat: r.noRepeat,
  every: r.every,
  chance: r.chance,
  unit: r.unit,
  interval: r.interval
})

/** What the resolver needs of `effects.ts`'s picker (kept as a type so the modules don't import each other). */
export interface BgPicker {
  pick(rule: { pick: string; options: unknown[]; weights?: number[]; noRepeat?: boolean } & Frequency, scope: string, unit: string, track: string, hashOf?: unknown): number
}

const key = (category: string, id: string): string => `${category}@${id}`
const validHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
const realSteps = (steps: FilterStep[]): FilterStep[] => steps.filter((f) => f.name !== 'none')
const DEFAULT_MIN_LENGTH = 1
/** A card's colour as the export has always read it (an invalid one is black). */
const cardColor = (c: unknown): string => (validHex(c) ? c.toLowerCase() : '#000000')

/** A rule for the scope chain: the narrowest scope that says something wins. */
function deciding(project: Scoped<BackgroundRule>, scene: Scene): { scope: string; rule: BackgroundRule | null } | 'card' {
  const own = scene.effects?.background
  if (scene.card) {
    // Inserted scenes take only their own rule; without one they show their colour (title cards),
    // or, marked to inherit (scenes added from B7 on), the montage background when there is one.
    if (!own || own.mode === 'inherit') return scene.card.inherit && project.mode === 'override' && project.value ? { scope: 'project', rule: project.value } : 'card'
    return { scope: scene.id, rule: own.mode === 'override' && own.value ? own.value : null }
  }
  const s = own && own.mode !== 'inherit' ? { scope: scene.id, s: own } : { scope: 'project', s: project }
  return { scope: s.scope, rule: s.s.mode === 'override' && s.s.value ? s.s.value : null }
}

interface Span {
  unit: string
  f0: number
  f1: number
  u0: number
}

/** Interval boundary k of a scope (output frames), moved by its item's `shift` (less than half an interval). */
function intervalBoundary(rule: BackgroundRule, origin: number, I: number, k: number, fps: number): number {
  const shift = rule.overrides?.[`i${k}`]?.shift
  const max = Math.floor((I - 1) / 2)
  const d = typeof shift === 'number' && isFinite(shift) ? Math.max(-max, Math.min(max, Math.round(shift * fps))) : 0
  return origin + k * I + d
}

/** Scene frames where a panel changes clip (a boundary inside a clip transition counts at its start). */
function clipBoundaries(scene: Scene, S0: number, S1: number, fps: number, minFrames: number): { at: number; clip: string }[] {
  const found = new Map<number, string>()
  for (const panel of scene.panels) {
    if (panel.mirrorOf !== null) continue
    const off = Math.round(panel.offset * fps)
    panel.clips.forEach((c, k) => {
      let at = S0 + clipFrames(c, fps).f0 - off
      if (k > 0) {
        const span = transitionSpan(c.transition, fps)
        if (span) at -= span.before
      }
      if (at < S0 || at >= S1) return
      if (!found.has(at)) found.set(at, c.id)
    })
  }
  const list = [...found.entries()].sort((a, b) => a[0] - b[0]).map(([at, clip]) => ({ at, clip }))
  const out: { at: number; clip: string }[] = []
  for (const b of list) {
    if (b.at === S0) {
      if (!out.length) out.push(b)
      continue
    }
    const prev = out.length ? out[out.length - 1].at : S0
    if (b.at - prev < minFrames || S1 - b.at < minFrames) continue
    out.push(b)
  }
  return out
}

function spansOf(rule: BackgroundRule, scope: string, scene: Scene, fps: number): Span[] {
  const { f0: S0, f1: S1 } = sceneFrames(scene, fps)
  if (S1 <= S0) return []
  const unit = rule.unit ?? 'scene'
  if (unit === 'interval') {
    const I = Math.max(1, Math.round((rule.interval && rule.interval > 0 ? rule.interval : BG_INTERVAL) * fps))
    const origin = scope === 'project' ? 0 : S0
    let k = Math.floor((S0 - origin) / I)
    while (k > 0 && intervalBoundary(rule, origin, I, k, fps) > S0) k--
    while (intervalBoundary(rule, origin, I, k + 1, fps) <= S0) k++
    const out: Span[] = []
    for (; ; k++) {
      const b = intervalBoundary(rule, origin, I, k, fps)
      const next = intervalBoundary(rule, origin, I, k + 1, fps)
      const f0 = Math.max(S0, b)
      const f1 = Math.min(S1, next)
      if (f1 > f0) out.push({ unit: `i${k}`, f0, f1, u0: b })
      if (next >= S1) break
    }
    return out
  }
  if (unit === 'clip') {
    const minFrames = Math.max(1, Math.round((rule.minLength ?? DEFAULT_MIN_LENGTH) * fps))
    const bounds = clipBoundaries(scene, S0, S1, fps, minFrames)
    if (!bounds.length || bounds[0].at !== S0) bounds.unshift({ at: S0, clip: '' })
    return bounds.map((b, i) => {
      const f1 = i + 1 < bounds.length ? bounds[i + 1].at : S1
      return { unit: b.clip ? `c:${b.clip}` : scene.id, f0: b.at, f1, u0: b.at }
    })
  }
  return [{ unit: scene.id, f0: S0, f1: S1, u0: S0 }]
}

function pickFilter(picker: BgPicker, rule: FilterRule | undefined, scope: string, unit: string): FilterStep[] {
  if (!rule) return []
  const pick = picker.pick(rule, key('background.filter', scope), unit, scope)
  const option = pick >= 0 ? (rule.options[pick] ?? []) : []
  return realSteps(rule.pick === 'single' ? option.slice(0, 1) : option)
}

function pickOverlays(picker: BgPicker, rule: OverlayRule | undefined, scope: string, unit: string): OverlayLook[] {
  if (!rule) return []
  const pick = picker.pick(rule, key('background.overlay', scope), unit, scope)
  const option = pick >= 0 ? (rule.options[pick] ?? []) : []
  return rule.pick === 'single' ? option.slice(0, 1) : option.slice()
}

function validSource(s: BgSource | undefined): BgSource | null {
  if (!s) return null
  if (s.kind === 'color') return validHex(s.color) ? { kind: 'color', color: s.color.toLowerCase() } : null
  return s.kind === 'media' && typeof s.sourceId === 'string' ? s : null
}

/**
 * The background items of every scene, walking the whole montage in scene order (cycles, every-Nth
 * counts and no-repeat follow one track per scope). Called by `resolveEffects` with its picker, so
 * saved picks, batch videos and Reshuffle work as for other effects. Inserted scenes without a rule
 * of their own show their card colour; scenes whose rule is off get no items (the base colour).
 */
export function backgroundTimeline(picker: BgPicker, scenes: Scene[], project: Scoped<BackgroundRule>, fps: number): BgItem[][] {
  return backgroundStacks(picker, scenes, project, fps).map((s) => s.items)
}

/** What a scene's background shows: the items of its (first drawn) layer, and every layer when they are laid over each other. */
export interface BgStack {
  items: BgItem[]
  /** Only when the layers need compositing: several, or one that is see-through or blended. */
  layers?: BgLayer[]
}

/** Most layers one scope may stack (keeps exports and the preview bounded). */
export const MAX_BG_LAYERS = 8
export const BLEND_MODES: readonly BlendMode[] = ['normal', 'screen', 'multiply', 'overlay', 'add']
/** Opacity of a layer rule (unset or junk = 1). */
export const layerOpacity = (r: Pick<BackgroundRule, 'opacity'>): number => (typeof r.opacity === 'number' && isFinite(r.opacity) ? Math.max(0, Math.min(1, r.opacity)) : 1)
export const layerBlend = (r: Pick<BackgroundRule, 'blend'>): BlendMode => (r.blend && BLEND_MODES.includes(r.blend) ? r.blend : 'normal')

/** The drawn layers of a rule, bottom first, with their index in the full list (the rule itself is index 0). */
export function drawnLayers(rule: BackgroundRule): { rule: BackgroundRule; k: number }[] {
  const all = [rule, ...(Array.isArray(rule.layers) ? rule.layers : [])]
  return all
    .slice(0, MAX_BG_LAYERS)
    .map((r, k) => ({ rule: r, k }))
    .filter(({ rule: r }) => r && typeof r === 'object' && r.enabled !== false && Array.isArray(r.options))
}

/** Scope key of a layer's picks: layer 0 keeps the scope id (saved picks and old keys stay). */
export const layerScope = (scope: string, k: number): string => (k === 0 ? scope : `${scope}~${k}`)

/** Like `backgroundTimeline`, keeping the layers of scenes that stack several (or a see-through one). */
export function backgroundStacks(picker: BgPicker, scenes: Scene[], project: Scoped<BackgroundRule>, fps: number): BgStack[] {
  const hashes = new Map<BackgroundRule, Partial<BackgroundRule>>()
  let last: (BgItem | null)[] = []
  return scenes.map((scene) => {
    const made = sceneStack(scene, last)
    last = made.last
    return made.stack
  })

  function sceneStack(scene: Scene, before: (BgItem | null)[]): { stack: BgStack; last: (BgItem | null)[] } {
    const none = { stack: { items: [] }, last: [] }
    const d = deciding(project, scene)
    const { f0: S0, f1: S1 } = sceneFrames(scene, fps)
    if (d === 'card') {
      const items = S1 > S0 ? [item(scene.id, scene.id, S0, S1, S0, { kind: 'color', color: cardColor(scene.card!.color) })] : []
      return { stack: { items }, last: [items[items.length - 1] ?? null] }
    }
    const rule = d.rule
    if (!rule || !Array.isArray(rule.options)) return none
    const layers = drawnLayers(rule)
    const next: (BgItem | null)[] = []
    const built = layers.map(({ rule: r, k }) => {
      const items = layerItems(scene, r, d.scope, k, before[k] ?? null)
      next[k] = items.length ? items[items.length - 1] : null
      return { r, items }
    })
    // A layer with no frames, or at opacity 0, draws nothing.
    const drawn = built.filter((b) => b.items.length && alpha8(layerOpacity(b.r)) > 0)
    const items = drawn[0]?.items ?? []
    // One plain layer is today's background; anything else is composited.
    const plain = drawn.length === 1 && layerOpacity(drawn[0].r) >= 1 && layerBlend(drawn[0].r) === 'normal' && !normalizeArea(drawn[0].r.area)
    if (!drawn.length || plain) return { stack: { items }, last: next }
    const stacked = drawn.map((b): BgLayer => {
      const area = normalizeArea(b.r.area)
      return { items: b.items, opacity: layerOpacity(b.r), blend: layerBlend(b.r), ...(area ? { area } : {}) }
    })
    return { stack: { items, layers: stacked }, last: next }
  }

  function layerItems(scene: Scene, rule: BackgroundRule, scope: string, k: number, before: BgItem | null): BgItem[] {
    const pickScope = layerScope(scope, k)
    let hash = hashes.get(rule)
    if (!hash) hashes.set(rule, (hash = bgPickFields(rule)))
    const out: BgItem[] = []
    for (const sp of spansOf(rule, scope, scene, fps)) {
      const pick = picker.pick(rule, key('background', pickScope), sp.unit, pickScope, hash)
      const o = rule.overrides?.[sp.unit]
      const source = o?.skip ? null : validSource(o?.source) ?? (pick >= 0 ? validSource(rule.options[pick]) : null)
      // One video for a whole scope (a single source per scene) keeps playing across the cut, as with intervals.
      const continues =
        rule.pick === 'single' && (rule.unit ?? 'scene') === 'scene' && !out.length && before && before.scope === scope && before.f1 === sp.f0 && sameMedia(before.source, source)
      const it = item(sp.unit, scope, sp.f0, sp.f1, continues ? before.u0 : sp.u0, source, rule, fps)
      if (k > 0) it.layer = k
      it.look = o?.filter ? realSteps(o.filter) : pickFilter(picker, rule.filter, pickScope, sp.unit)
      it.overlays = pickOverlays(picker, rule.overlay, pickScope, sp.unit)
      const prev = out[out.length - 1]
      if (rule.transition && prev && prev.unit !== sp.unit) {
        const tp = picker.pick(rule.transition, key('background.transition', pickScope), sp.unit, pickScope)
        const t = tp >= 0 ? (rule.transition.options[tp] ?? CUT) : CUT
        if (t.kind !== 'cut') it.joinIn = t
      }
      out.push(it)
    }
    return out
  }
}

const sameMedia = (a: BgSource | null, b: BgSource | null): boolean => a?.kind === 'media' && b?.kind === 'media' && a.sourceId === b.sourceId

function item(unit: string, scope: string, f0: number, f1: number, u0: number, source: BgSource | null, rule?: BackgroundRule, fps = 30): BgItem {
  const clamp = (v: number | undefined): number => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5)
  const media = source?.kind === 'media'
  return {
    unit,
    scope,
    f0,
    f1,
    u0,
    source,
    inPoint: media ? Math.max(0, rule?.in ?? 0) + (f0 - u0) / fps : 0,
    fit: rule?.fit === 'fit' || rule?.fit === 'blur' || rule?.fit === 'stretch' ? rule.fit : 'fill',
    focusX: clamp(rule?.focusX),
    focusY: clamp(rule?.focusY),
    end: rule?.end === 'trim' || rule?.end === 'freeze' ? rule.end : 'loop',
    look: [],
    overlays: []
  }
}

/** The rule with the change of one item (unit id) set, or removed (`null` or nothing left in it). */
export function withOverride(rule: BackgroundRule, unit: string, o: BgItemOverride | null): BackgroundRule {
  const overrides = { ...(rule.overrides ?? {}) }
  const clean = o ? (Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as BgItemOverride) : null
  if (clean && Object.keys(clean).length) overrides[unit] = clean
  else delete overrides[unit]
  const next: BackgroundRule = { ...rule, overrides }
  if (!Object.keys(overrides).length) delete next.overrides
  return next
}

/**
 * Source seconds a video or GIF background shows `elapsed` seconds after f0 (looping, trimming or
 * freezing at `duration`); null after a trimmed end (the base colour shows).
 */
export function bgSourceTime(it: Pick<BgItem, 'inPoint' | 'end'>, elapsed: number, duration: number | null): number | null {
  const t = it.inPoint + Math.max(0, elapsed)
  if (!duration || duration <= 0 || t < duration) return t
  if (it.end === 'trim') return null
  if (it.end === 'freeze') return duration
  return t % duration
}

/**
 * The one colour behind a scene's panels: export pads segments and lays gutters with it, the
 * preview fills with it. A single colour background is that colour; anything else (media, a set
 * changing inside the scene) falls back to the card colour or the base colour. Unresolved scenes
 * (no `bg`) keep the old rule: card colour, else base colour.
 */
export function sceneBaseColor(scene: Scene, base: string | undefined): string {
  const b = validHex(base) ? base.toLowerCase() : '#000000'
  const fallback = scene.card ? cardColor(scene.card.color) : b
  if (!scene.bg) return fallback
  if (!scene.bg.length) return b
  // Stacked or see-through layers are a picture of their own; the colour is only what pads it.
  if (scene.bgLayers) return fallback
  const colours = new Set(scene.bg.map((i) => (i.source === null ? b : i.source.kind === 'color' ? i.source.color : 'media')))
  const only = colours.size === 1 ? [...colours][0] : null
  return only && only !== 'media' ? only : fallback
}

/** Whether a scene's background is a single colour (export keeps the `color=` input and old keys). */
export const singleColorBackground = (scene: Scene): boolean =>
  !scene.bg || (!scene.bgLayers && scene.bg.every((i) => i.source === null || i.source.kind === 'color') && new Set(scene.bg.map((i) => (i.source?.kind === 'color' ? i.source.color : ''))).size <= 1)

/**
 * Whether a resolved scene's gaps and letterbox bars show its background (the deciding rule's
 * `showThrough`, unset = true). False on the base colour (nothing to show).
 */
export function showsThrough(scene: Scene, project: Scoped<BackgroundRule> | undefined): boolean {
  if (!scene.bg?.length) return false
  return bgRuleOf(scene, project)?.showThrough !== false
}

/** The rule deciding a resolved scene's background items (undefined for title-card colours and the base colour). */
export function bgRuleOf(scene: Scene, project: Scoped<BackgroundRule> | undefined): BackgroundRule | undefined {
  const it = scene.bg?.[0]
  if (!it) return undefined
  return it.scope === 'project' ? project?.value : scene.effects?.background?.value
}

/**
 * Whether the preview may stop decoding a scene's background while panels cover it (plan §2.4: the
 * rule's `pauseCovered`, unset = true; never while its sound plays). The picture is the same either way.
 */
export function pausesWhenCovered(scene: Scene, project: Scoped<BackgroundRule> | undefined): boolean {
  const rule = bgRuleOf(scene, project)
  return !!rule && rule.pauseCovered !== false && !rule.sound
}

/** Whether a scene's items cover exactly its frames, end to end (otherwise the export keeps the colour). */
export const bgCoversScene = (scene: Scene, fps: number): boolean => itemsCoverScene(scene.bg, scene, fps)

/** Whether a list of items (one layer's) covers the scene's frames, end to end. */
export function itemsCoverScene(items: BgItem[] | undefined, scene: Scene, fps: number): boolean {
  if (!items?.length) return false
  const { f0: S0, f1: S1 } = sceneFrames(scene, fps)
  return S1 > S0 && items[0].f0 === S0 && items[items.length - 1].f1 === S1 && items.every((it, i) => i === 0 || it.f0 === items[i - 1].f1)
}

const bgJoinCache = new WeakMap<BgItem[], { fps: number; joins: Join[] }>()

/** Transitions between a scene's items (output frames), as the export's background pieces mix them. */
export function bgJoins(items: BgItem[], fps: number): Join[] {
  const c = bgJoinCache.get(items)
  if (c && c.fps === fps) return c.joins
  const joins = planJoins(items.map((it) => ({ f0: it.f0, frames: it.f1 - it.f0, t: it.joinIn })), fps).joins
  bgJoinCache.set(items, { fps, joins })
  return joins
}

/** What a scene's background shows at output frame `F`: one item, or two mixed by a transition. */
export interface BgFrame {
  a: BgItem
  b?: BgItem
  join?: Join
  mix?: Mix
}

export function bgFrameAt(items: BgItem[], F: number, fps: number): BgFrame | null {
  if (!items.length) return null
  const j = joinAt(bgJoins(items, fps), F)
  if (j && items[j.index - 1]) return { a: items[j.index - 1], b: items[j.index], join: j, mix: mixAt(j, F - (j.at - j.before)) }
  let lo = 0
  let hi = items.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (items[mid].f0 <= F) lo = mid
    else hi = mid - 1
  }
  return { a: items[lo] }
}

/**
 * Media time that shows output frame `F` of a video or GIF background item, as the export's piece
 * does (frame centres, like `decodeTime`): before its start (an incoming transition handle) it holds
 * its first picture, past its end it plays on (outgoing handle), loops, freezes on the last picture
 * or (null) is trimmed to the base colour. `still`: the picture doesn't move at this frame.
 */
export function bgVideoTime(it: Pick<BgItem, 'inPoint' | 'end' | 'f0'>, F: number, fps: number, duration: number | null): { time: number; still: boolean } | null {
  const k = F - it.f0
  const elapsed = (Math.max(0, k) + 0.5) / fps
  const t = bgSourceTime(it, elapsed, duration)
  if (t === null) return null
  const d = duration && duration > 0 ? duration : null
  const frozen = it.end === 'freeze' && d !== null && it.inPoint + elapsed >= d
  return { time: Math.max(0, (d !== null ? Math.min(t, d) : t) - 0.0005), still: k < 0 || frozen }
}

/** Every background rule of a project: the project scope's and each scene's. */
function backgroundRules(p: Pick<Project, 'render' | 'arrangement'>): BackgroundRule[] {
  const out: BackgroundRule[] = []
  const add = (s: Scoped<BackgroundRule> | undefined): void => {
    if (!s?.value) return
    out.push(s.value)
    if (Array.isArray(s.value.layers)) out.push(...s.value.layers.filter((l) => l && typeof l === 'object'))
  }
  add(p.render.effects?.background)
  for (const s of p.arrangement.scenes) add(s.effects?.background)
  return out
}

/**
 * Ids of `layerMedia` items the project uses: overlay sources (only shown ones with `shown`) and
 * every background option and override source (also of rules that are off or inherited, so
 * switching back finds the file).
 */
export function usedExtraMedia(p: Pick<Project, 'render' | 'arrangement'>, opts: { shown?: boolean } = {}): Set<string> {
  const ids = new Set<string>()
  for (const l of p.arrangement.layers ?? []) if (l.sourceId && !(opts.shown && l.hidden)) ids.add(l.sourceId)
  for (const r of backgroundRules(p)) {
    for (const o of Array.isArray(r.options) ? r.options : []) if (o?.kind === 'media') ids.add(o.sourceId)
    for (const o of Object.values(r.overrides ?? {})) if (o?.source?.kind === 'media') ids.add(o.source.sourceId)
  }
  return ids
}

/**
 * The colour an inserted scene keeps in `card.color` when its background changes (plan §1.2), so
 * builds that don't read backgrounds (stable 1.2) show something sensible: a single colour is that
 * colour, media, sets and Off are the base colour, Inherit and Reset keep the current colour.
 */
export function cardFallbackColor(s: Scoped<BackgroundRule> | null | undefined, base: string | undefined, current: string): string {
  if (!s || s.mode === 'inherit') return current
  const b = validHex(base) ? base.toLowerCase() : '#000000'
  const r = s.mode === 'override' ? s.value : undefined
  const first = r?.options[0]
  return r && r.pick === 'single' && first?.kind === 'color' && validHex(first.color) ? first.color.toLowerCase() : b
}

/**
 * Adds picked files to the extra media list (`layerMedia`), reusing an item already there for the
 * same path. Returns the new list and the ids of the picked files in order.
 */
export function addExtraMedia(list: MediaItem[], items: MediaItem[]): { list: MediaItem[]; ids: string[] } {
  const out = [...list]
  const ids: string[] = []
  for (const it of items) {
    const known = out.find((m) => m.path === it.path)
    if (!known) out.push(it)
    ids.push((known ?? it).id)
  }
  return { list: out, ids }
}

/** Ids of `layerMedia` items only backgrounds use (not any overlay). */
export function backgroundOnlyMedia(p: Pick<Project, 'render' | 'arrangement'>): Set<string> {
  const layers = new Set((p.arrangement.layers ?? []).map((l) => l.sourceId).filter((x): x is string => !!x))
  return new Set([...usedExtraMedia(p)].filter((id) => !layers.has(id)))
}

/** Paths of the extra media a render reads (shown overlays and backgrounds). */
export function extraMediaPaths(p: Pick<Project, 'render' | 'arrangement' | 'layerMedia'>): string[] {
  const ids = usedExtraMedia(p, { shown: true })
  return (p.layerMedia ?? []).filter((m) => ids.has(m.id)).map((m) => m.path)
}

/**
 * Repairs a background rule read from a file: known pick, unit, fit and end values, options that
 * are colours or media (anything else becomes the base colour, keeping the option's index so saved
 * picks stay), an interval of at least one frame, and overrides of units that still exist.
 * Returns null when the rule is unusable.
 */
export function normalizeBackgroundRule(r: unknown, a: Arrangement, fps: number, base: string | undefined, nested = false): BackgroundRule | null {
  if (!r || typeof r !== 'object') return null
  const x = { ...(r as BackgroundRule) }
  // Stacked layers: each repaired as a rule of its own (without layers of their own); junk is dropped.
  if (nested) delete x.layers
  else if (Array.isArray(x.layers)) {
    const fixed = x.layers.map((l) => normalizeBackgroundRule(l, a, fps, base, true)).filter((l): l is BackgroundRule => !!l)
    if (fixed.length) x.layers = fixed
    else delete x.layers
  } else delete x.layers
  if (x.opacity !== undefined) {
    if (typeof x.opacity !== 'number' || !isFinite(x.opacity)) delete x.opacity
    else if (x.opacity >= 1) delete x.opacity
    else x.opacity = Math.max(0, x.opacity)
  }
  if (x.locked !== undefined && x.locked !== true) delete x.locked
  if (x.name !== undefined) {
    const n = typeof x.name === 'string' ? x.name.trim().slice(0, 40) : ''
    if (n) x.name = n
    else delete x.name
  }
  if (x.blend !== undefined && (!BLEND_MODES.includes(x.blend) || x.blend === 'normal')) delete x.blend
  if (x.enabled !== undefined && x.enabled !== false) delete x.enabled
  if (!['single', 'random', 'cycle'].includes(x.pick)) x.pick = 'single'
  const baseColor = validHex(base) ? base.toLowerCase() : '#000000'
  x.options = (Array.isArray(x.options) ? x.options : []).map((o): BgSource =>
    o && o.kind === 'media' && typeof o.sourceId === 'string' ? { kind: 'media', sourceId: o.sourceId } : o && o.kind === 'color' && validHex(o.color) ? o : { kind: 'color', color: baseColor }
  )
  if (x.unit !== undefined && !['scene', 'interval', 'clip'].includes(x.unit)) delete x.unit
  if (x.interval !== undefined) x.interval = Math.max(1 / (fps || 30), Number(x.interval) || BG_INTERVAL)
  if (x.fit !== undefined && !['fit', 'fill', 'blur', 'stretch'].includes(x.fit)) delete x.fit
  if (x.area !== undefined) {
    const area = normalizeArea(x.area)
    if (area) x.area = area
    else delete x.area
  }
  if (x.end !== undefined && !['loop', 'trim', 'freeze'].includes(x.end)) delete x.end
  if (x.overrides && typeof x.overrides === 'object') {
    const scenes = new Set(a.scenes.map((s) => s.id))
    const clips = new Set(a.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips.map((c) => c.id))))
    const keep: Record<string, BgItemOverride> = {}
    for (const [unit, o] of Object.entries(x.overrides)) {
      const live = /^i\d+$/.test(unit) || (unit.startsWith('c:') ? clips.has(unit.slice(2)) : scenes.has(unit))
      if (live && o && typeof o === 'object') keep[unit] = o
    }
    if (Object.keys(keep).length) x.overrides = keep
    else delete x.overrides
  } else delete x.overrides
  return x
}

/**
 * Repairs the background rules of a project's render settings and scenes (see
 * `normalizeBackgroundRule`). Never mutates its inputs: returns copies where something was there.
 */
export function normalizeBackgrounds<R extends { effects?: EffectScopes | null; fps: number; background?: string }>(render: R, a: Arrangement): { render: R; arrangement: Arrangement } {
  const fix = (e: EffectScopes | null | undefined): EffectScopes | undefined => {
    const s = e?.background as unknown
    if (!e || s === undefined) return e ?? undefined
    const { background: _b, ...rest } = e
    const x = s as Scoped<BackgroundRule> | null
    if (!x || typeof x !== 'object' || !['inherit', 'override', 'off'].includes(x.mode)) return Object.keys(rest).length ? rest : undefined
    if (x.value === undefined) return { ...rest, background: { mode: x.mode } }
    const v = normalizeBackgroundRule(x.value, a, render.fps, render.background)
    return { ...rest, background: v ? { mode: x.mode, value: v } : { mode: x.mode === 'override' ? 'off' : x.mode } }
  }
  const outRender = render.effects?.background !== undefined ? { ...render, effects: fix(render.effects) } : render
  if (!a.scenes.some((s) => s.effects?.background !== undefined)) return { render: outRender, arrangement: a }
  const scenes = a.scenes.map((s): Scene => {
    if (s.effects?.background === undefined) return s
    const effects = fix(s.effects)
    const { effects: _e, ...rest } = s
    return effects ? { ...rest, effects } : rest
  })
  return { render: outRender, arrangement: { ...a, scenes } }
}

export interface CoverageContext {
  render: { resolution: string; gutter?: number; fitMode: FitMode; letterbox?: Letterbox; fps: number }
  panels: PanelConfig[]
  media: Map<string, MediaItem>
  /** Gaps and letterbox bars show the background (the rule's `showThrough`, unset = true). */
  showThrough: boolean
}

/**
 * Frame ranges of a scene (scene frames from 0, [from, to)) where the panels hide the background
 * entirely: the panel rectangles tile the whole frame, every panel shows a clip (no filler, not
 * past its lane) and each clip fills its cell (cover, a matching shape, blurred bars, or bars in
 * the base colour when show-through is off). From the arrangement only; never measured at runtime.
 */
export function coverage(scene: Scene, ctx: CoverageContext): [number, number][] {
  const s = ctx.render
  const fps = s.fps
  const frames = sceneFrames(scene, fps).f1 - sceneFrames(scene, fps).f0
  if (!scene.panels.length || frames <= 0) return []
  const [W, H] = parseResolution(s.resolution)
  const rects = panelRects(scene.layout, W, H, gutterPx(s, W, H))
  if (!tiles(rects.slice(0, scene.panels.length), W, H)) return []
  // Per panel: scene-frame ranges where it is opaque.
  const opaque: [number, number][][] = scene.panels.map((panel, i) => {
    const src = panel.mirrorOf === null ? panel : (scene.panels.find((p) => p.index === panel.mirrorOf) ?? panel)
    const rect = rects[i]
    if (!rect) return []
    const f = panelFraming(s, ctx.panels[panel.index])
    const off = Math.round(src.offset * fps)
    const out: [number, number][] = []
    for (const c of src.clips) {
      const item = c.sourceId ? ctx.media.get(c.sourceId) : undefined
      if (!item) continue
      const size = croppedSize(item.width, item.height, c.crop)
      const fills =
        resolveFit(f.fit, size.w, size.h, rect.w, rect.h) === 'cover' ||
        s.letterbox === 'blur' ||
        !ctx.showThrough ||
        (() => {
          const r = fitRect(size.w, size.h, rect.w, rect.h, 'contain')
          return r.dw >= rect.w && r.dh >= rect.h
        })()
      if (!fills) continue
      const cf = clipFrames(c, fps)
      const from = Math.max(0, cf.f0 - off)
      const to = Math.min(frames, cf.f0 + cf.frames - off)
      if (to > from) out.push([from, to])
    }
    return merge(out)
  })
  let acc: [number, number][] = [[0, frames]]
  for (const o of opaque) acc = intersect(acc, o)
  return acc
}

/** Whether the rectangles cover the whole W×H frame (their union, by coordinate compression). */
function tiles(rects: { x: number; y: number; w: number; h: number }[], W: number, H: number): boolean {
  if (!rects.length) return false
  const xs = [...new Set([0, W, ...rects.flatMap((r) => [r.x, r.x + r.w])])].filter((v) => v >= 0 && v <= W).sort((a, b) => a - b)
  const ys = [...new Set([0, H, ...rects.flatMap((r) => [r.y, r.y + r.h])])].filter((v) => v >= 0 && v <= H).sort((a, b) => a - b)
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2
      const cy = (ys[j] + ys[j + 1]) / 2
      if (!rects.some((r) => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h)) return false
    }
  return true
}

function merge(list: [number, number][]): [number, number][] {
  const sorted = list.slice().sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  for (const r of sorted) {
    const last = out[out.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else out.push([r[0], r[1]])
  }
  return out
}

function intersect(a: [number, number][], b: [number, number][]): [number, number][] {
  const out: [number, number][] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    const from = Math.max(a[i][0], b[j][0])
    const to = Math.min(a[i][1], b[j][1])
    if (to > from) out.push([from, to])
    if (a[i][1] < b[j][1]) i++
    else j++
  }
  return out
}
