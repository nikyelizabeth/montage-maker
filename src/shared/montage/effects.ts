import { CUT, type FilterName, type RenderSettings, type Transition } from '../types'
import type { DynamicLook } from './filters'
import { backgroundStacks, type BackgroundRule, type BgSubCategory } from './background'
import { hashString } from './ids'
import type { Arrangement, ClipInstance, OverlayLook, Scene, ScenePanel } from './model'

/** The render settings effects depend on. */
export type EffectSettings = Pick<RenderSettings, 'effects' | 'filterMode' | 'alternateFilters' | 'transitions' | 'fps'>

/**
 * Effects are set at four scopes: the project, a scene, a panel within one scene, and a clip.
 * Each narrower scope inherits, overrides or switches the effect off; the narrowest one that says
 * something wins. Random and cycling rules pick per unit (clip, scene or boundary); the picks are
 * saved in the arrangement keyed by stable ids, so playback, saving, reopening, exporting and
 * unrelated edits never reshuffle them.
 */

export type ScopeMode = 'inherit' | 'override' | 'off'

export interface Scoped<T> {
  mode: ScopeMode
  value?: T
}

/** One filter of a look. Strength 0..1; unset is 1. */
export interface FilterStep {
  name: FilterName
  strength?: number
}

/**
 * single - the first option on every clip
 * stack  - the first option, whose filters apply in order (one look made of several filters)
 * random - one option per unit, chosen by weight
 * cycle  - the options in order, one per unit
 */
export type FilterPick = 'single' | 'stack' | 'random' | 'cycle'
export type TransitionPick = 'single' | 'random' | 'cycle'

/** How often a rule applies: on every Nth unit, and/or with a probability per unit. */
export interface Frequency {
  every?: number
  chance?: number
}

export interface FilterRule extends Frequency {
  pick: FilterPick
  /** Each option is a stack: one filter or several applied in order. */
  options: FilterStep[][]
  /** Relative weights of the options for random picks (unset: equal). */
  weights?: number[]
  /** What one pick covers: a clip, every clip of a scene, or the clips starting within an interval. */
  unit?: 'clip' | 'scene' | 'interval'
  /** Seconds, for interval units. */
  interval?: number
  /** Random picks never repeat the previous unit's choice. */
  noRepeat?: boolean
  /** Adds this look after the inherited one instead of replacing it. */
  append?: boolean
  /**
   * Rapid flashing (random and cycle rules on clips only): the look changes while the clip plays,
   * every `every` seconds, or on every output frame when 0. Off unless set.
   */
  dynamic?: { every: number }
}

export interface TransitionRule extends Frequency {
  pick: TransitionPick
  options: Transition[]
  weights?: number[]
  noRepeat?: boolean
}

/**
 * Overlay presets repeated inside panels, one appearance per clip. Like filters: `stack` lays an
 * option's presets over each other; random and cycle pick one option per unit (a clip, or every
 * clip of a scene); `every`/`chance` decide which units get one at all. The animation itself loops
 * on its own whatever the unit.
 */
export interface OverlayRule extends Frequency {
  pick: FilterPick
  options: OverlayLook[][]
  weights?: number[]
  unit?: 'clip' | 'scene'
  noRepeat?: boolean
  /** Adds these overlays above the inherited ones instead of replacing them. */
  append?: boolean
}

/** Effect settings of one scope. Unset categories inherit. */
export interface EffectScopes {
  filter?: Scoped<FilterRule>
  /** Transitions between the clips of a panel (the boundary belongs to the incoming clip). */
  transition?: Scoped<TransitionRule>
  /** Transitions between scenes (project and scene scopes only; the boundary belongs to the incoming scene). */
  sceneTransition?: Scoped<TransitionRule>
  /**
   * Filters on the whole composed picture (panels, gutters and backgrounds), before overlays and
   * texts, so those keep their colours. Project and scene scopes only; one pick per scene.
   */
  frame?: Scoped<FilterRule>
  /** Overlay presets inside the panels (whole-frame overlays are layers; see `Layer`). */
  overlay?: Scoped<OverlayRule>
  /** What shows behind the panels (project and scene scopes only; see `background.ts`). Unset or off: the base colour. */
  background?: Scoped<BackgroundRule>
}

export type EffectCategory = keyof EffectScopes
export type ScopeLevel = 'project' | 'scene' | 'panel' | 'clip'

/** Saved picks of random and cycling rules: scope key -> rule hash and unit -> option (-1: no effect). */
export interface EffectState {
  picks?: Record<string, { rule: string; at: Record<string, number> }>
}

const NO_FILTER: Scoped<FilterRule> = { mode: 'off' }

/** One transition everywhere in a scope (a cut switches transitions off). */
export const transitionScope = (t: Transition): Scoped<TransitionRule> =>
  t.kind === 'cut' ? { mode: 'off' } : { mode: 'override', value: { pick: 'single', options: [{ ...t }] } }

/** One filter everywhere in a scope ('none' switches filters off). */
export const filterScope = (f: FilterName): Scoped<FilterRule> => (f === 'none' ? { mode: 'off' } : { mode: 'override', value: { pick: 'single', options: [[{ name: f }]] } })

/** The single transition a scope sets: a cut when off, null when it inherits or picks among several. */
export function scopeTransition(s: Scoped<TransitionRule> | undefined): Transition | null {
  if (!s || s.mode === 'inherit') return null
  if (s.mode === 'off' || !s.value) return CUT
  return s.value.pick === 'single' && s.value.options[0] && (s.value.every ?? 1) <= 1 && (s.value.chance ?? 1) >= 1 ? s.value.options[0] : null
}

/** The single filter a scope sets: 'none' when off, null when it inherits, stacks or picks among several. */
export function scopeFilter(s: Scoped<FilterRule> | undefined): FilterName | null {
  if (!s || s.mode === 'inherit') return null
  if (s.mode === 'off' || !s.value) return 'none'
  const v = s.value
  return v.pick === 'single' && !v.append && (v.every ?? 1) <= 1 && (v.chance ?? 1) >= 1 ? (v.options[0]?.[0]?.name ?? 'none') : null
}

/** The project's effect settings; projects from before effect scopes use their old filter and transition settings. */
export function projectEffects(s: Pick<RenderSettings, 'effects' | 'filterMode' | 'alternateFilters' | 'transitions'>): Required<EffectScopes> {
  const e = s.effects ?? {}
  return {
    filter: e.filter ?? legacyFilter(s),
    transition: e.transition ?? transitionScope(s.transitions?.clips ?? CUT),
    sceneTransition: e.sceneTransition ?? transitionScope(s.transitions?.scenes ?? CUT),
    frame: e.frame ?? NO_FILTER,
    overlay: e.overlay ?? { mode: 'off' },
    background: e.background ?? { mode: 'off' }
  }
}

export function legacyFilter(s: Pick<RenderSettings, 'filterMode' | 'alternateFilters'>): Scoped<FilterRule> {
  if (s.filterMode === 'alternate') {
    const list = s.alternateFilters
    return list.some((f) => f !== 'none') ? { mode: 'override', value: { pick: 'cycle', options: list.map((name) => [{ name }]) } } : NO_FILTER
  }
  return s.filterMode && s.filterMode !== 'none' ? { mode: 'override', value: { pick: 'single', options: [[{ name: s.filterMode }]] } } : NO_FILTER
}

/** Key of a scope in the saved picks: category and scope id ('project', a scene id, `scene/panel` or a clip id). */
export const scopeKey = (category: EffectCategory | BgSubCategory, id: string): string => `${category}@${id}`

export const ruleHash = (rule: unknown): string => hashString(JSON.stringify(rule))

/** 0..1 from a string (stable across runs and machines). */
function unitRandom(text: string): number {
  return parseInt(hashString(text).slice(-6), 36) / 36 ** 6
}

function weightedIndex(weights: number[], r: number, exclude: number): number {
  const w = weights.map((x, i) => (i === exclude ? 0 : Math.max(0, x)))
  const total = w.reduce((a, b) => a + b, 0)
  if (total <= 0) return w.findIndex((_, i) => i !== exclude)
  let at = r * total
  for (let i = 0; i < w.length; i++) {
    if (w[i] <= 0) continue
    if (at < w[i]) return i
    at -= w[i]
  }
  return w.length - 1 - (w.length - 1 === exclude ? 1 : 0)
}

interface AnyRule extends Frequency {
  pick: string
  options: unknown[]
  weights?: number[]
  noRepeat?: boolean
}

/** Running state of one rule along a sequence of units (a lane's clips, a lane's boundaries, the scenes). */
interface Track {
  unit: string
  pick: number
  /** Units seen so far. */
  count: number
  /** Last pick that was an effect (cycles continue from it). */
  last: number
}

export interface ResolveOptions {
  /** Batch video: later videos of a batch derive their picks from seed + batch and ignore saved ones. */
  batch?: number
  /** Units to pick again (Reshuffle), with a fresh salt; `scope` is the pick's scope key. */
  fresh?: (unit: string, scope: string) => boolean
  salt?: number
}

/** A pick the arrangement doesn't have saved yet (or one a reshuffle replaced). */
export interface NewPick {
  scope: string
  rule: string
  unit: string
  pick: number
}

class Picker {
  readonly made: NewPick[] = []
  /** Scope keys whose saved picks belong to an older rule. */
  readonly stale = new Set<string>()
  private memo = new Map<string, number>()
  private tracks = new Map<string, Track>()
  private hashes = new Map<unknown, string>()
  private state: EffectState | undefined
  private seed: number
  private opts: ResolveOptions

  constructor(state: EffectState | undefined, seed: number, opts: ResolveOptions) {
    this.state = state
    this.seed = seed
    this.opts = opts
  }

  seedOf(): number {
    return this.seed + (this.opts.batch ?? 0)
  }

  hashOf(rule: unknown): string {
    let h = this.hashes.get(rule)
    if (!h) this.hashes.set(rule, (h = ruleHash(rule)))
    return h
  }

  /**
   * The option a rule picks for `unit` (-1: no effect this time). `track` names the sequence the
   * unit belongs to, for cycles, every-Nth counts and avoiding repeats.
   */
  pick(rule: AnyRule, scope: string, unit: string, track: string, hashOf: unknown = rule): number {
    const n = rule.options.length
    const fixed = rule.pick !== 'random' && rule.pick !== 'cycle' && (rule.every ?? 1) <= 1 && (rule.chance ?? 1) >= 1
    if (fixed) return n ? 0 : -1
    const memoKey = `${scope}|${unit}`
    const known = this.memo.get(memoKey)
    if (known !== undefined) return known
    const tk = this.tracks.get(`${scope}|${track}`) ?? { unit: '', pick: -1, count: 0, last: -1 }
    const hash = this.hashOf(hashOf)
    let pick: number | undefined
    const fresh = this.opts.fresh?.(unit, scope) ?? false
    if (!this.opts.batch && !fresh) {
      const saved = this.state?.picks?.[scope]
      if (saved && saved.rule !== hash) this.stale.add(scope)
      const v = saved && saved.rule === hash ? saved.at[unit] : undefined
      if (typeof v === 'number' && v >= -1 && v < n) pick = v
    }
    if (pick === undefined) {
      pick = this.choose(rule, scope, unit, tk, n, fresh)
      if (!this.opts.batch) this.made.push({ scope, rule: hash, unit, pick })
    }
    this.memo.set(memoKey, pick)
    this.tracks.set(`${scope}|${track}`, { unit, pick, count: tk.count + 1, last: pick >= 0 ? pick : tk.last })
    return pick
  }

  private choose(rule: AnyRule, scope: string, unit: string, tk: Track, n: number, fresh: boolean): number {
    if (n === 0) return -1
    const salt = fresh ? `|${this.opts.salt ?? 0}` : ''
    const base = `${this.seed + (this.opts.batch ?? 0)}|${scope}|${unit}${salt}`
    const every = Math.max(1, Math.floor(rule.every ?? 1))
    if ((tk.count + 1) % every !== 0) return -1
    if (rule.chance !== undefined && rule.chance < 1 && unitRandom(`${base}|p`) >= Math.max(0, rule.chance)) return -1
    switch (rule.pick) {
      case 'random': {
        const avoid = rule.noRepeat && n > 1 ? tk.last : -1
        const weights = Array.from({ length: n }, (_, i) => rule.weights?.[i] ?? 1)
        return weightedIndex(weights, unitRandom(base), avoid)
      }
      case 'cycle':
        if (tk.last < 0) return fresh ? Math.floor(unitRandom(base) * n) : 0
        return (tk.last + 1) % n
      default:
        return 0
    }
  }
}

/** Where an effective value came from. */
export interface Effective<T> {
  value: T
  source: ScopeLevel | 'default'
}

/** The scopes above a clip, widest first. */
interface Chain {
  scene: Scene
  panel: ScenePanel
}

function layers<T>(
  project: Scoped<T>,
  scopes: { level: ScopeLevel; id: string; s: Scoped<T> | undefined }[]
): { level: ScopeLevel | 'default'; id: string; s: Scoped<T> }[] {
  const out: { level: ScopeLevel | 'default'; id: string; s: Scoped<T> }[] = [{ level: project.mode === 'inherit' ? 'default' : 'project', id: 'project', s: project }]
  for (const x of scopes) if (x.s && x.s.mode !== 'inherit') out.push({ level: x.level, id: x.id, s: x.s })
  return out
}

/** The scope chain for one category at a clip: project, scene, panel in scene, clip. */
function clipScopes<T>(category: 'filter' | 'transition' | 'overlay', c: Chain, clip: ClipInstance | null): { level: ScopeLevel; id: string; s: Scoped<T> | undefined }[] {
  const get = (e: EffectScopes | undefined): Scoped<T> | undefined => e?.[category] as Scoped<T> | undefined
  const out: { level: ScopeLevel; id: string; s: Scoped<T> | undefined }[] = [
    { level: 'scene', id: c.scene.id, s: get(c.scene.effects) },
    { level: 'panel', id: `${c.scene.id}/${c.panel.id}`, s: get(c.panel.effects) }
  ]
  if (clip) out.push({ level: 'clip', id: clip.id, s: get(clip.effects) })
  return out
}

const realSteps = (steps: FilterStep[]): FilterStep[] => steps.filter((f) => f.name !== 'none')

/** Whether a rule flashes (changes during the clip) rather than picking once per unit. */
export const isDynamic = (rule: FilterRule): boolean => !!rule.dynamic && (rule.pick === 'random' || rule.pick === 'cycle') && rule.options.length > 1

/**
 * The filters a clip ends up with, from the widest scope to the narrowest (Replace, Append or Off),
 * plus the flashing part when the deciding rule is dynamic (it runs after the fixed filters).
 */
function resolveLook(
  picker: Picker,
  project: Scoped<FilterRule>,
  c: Chain,
  clip: ClipInstance,
  sceneStart: number,
  fps: number
): { look: FilterStep[]; dynamic?: DynamicLook } {
  let look: FilterStep[] = []
  let dynamic: DynamicLook | undefined
  for (const l of layers(project, clipScopes<FilterRule>('filter', c, clip))) {
    if (l.s.mode === 'off' || !l.s.value) {
      look = []
      dynamic = undefined
      continue
    }
    const rule = l.s.value
    const scope = scopeKey('filter', l.id)
    if (isDynamic(rule)) {
      if (!rule.append) look = []
      dynamic = {
        options: rule.options.map(realSteps),
        frames: Math.max(1, Math.round((rule.dynamic?.every ?? 0) * fps)),
        pick: rule.pick === 'cycle' ? 'cycle' : 'random',
        seed: parseInt(hashString(`${picker.seedOf()}|${scope}|${clip.id}`).slice(-6), 36) % 2147483648
      }
      continue
    }
    const unitKind = rule.unit ?? 'clip'
    const unit =
      unitKind === 'scene'
        ? c.scene.id
        : unitKind === 'interval'
          ? `${c.scene.id}@${Math.floor((sceneStart + clip.start - c.panel.offset) / Math.max(0.1, rule.interval ?? 4))}`
          : clip.id
    const track = unitKind === 'scene' ? '*' : `${c.scene.id}/${c.panel.id}`
    const pick = picker.pick(rule, scope, unit, track)
    const option = pick >= 0 ? (rule.options[pick] ?? []) : []
    const steps = rule.pick === 'single' ? option.slice(0, 1) : option
    if (!rule.append) dynamic = undefined
    look = rule.append ? [...look, ...steps] : steps.slice()
  }
  return { look: realSteps(look), ...(dynamic ? { dynamic } : {}) }
}

/** The whole-picture filters of a scene (project, then scene scope; one pick per scene). */
function resolveFrameLook(picker: Picker, project: Scoped<FilterRule>, scene: Scene): FilterStep[] {
  let look: FilterStep[] = []
  for (const l of layers(project, [{ level: 'scene', id: scene.id, s: scene.effects?.frame }])) {
    if (l.s.mode === 'off' || !l.s.value) {
      look = []
      continue
    }
    const rule = l.s.value
    const pick = picker.pick(rule, scopeKey('frame', l.id), scene.id, 'scenes')
    const option = pick >= 0 ? (rule.options[pick] ?? []) : []
    const steps = rule.pick === 'single' ? option.slice(0, 1) : option
    look = rule.append ? [...look, ...steps] : steps.slice()
  }
  return realSteps(look)
}

/** The overlay presets repeated inside a clip's panel (Replace, Add or Off at each scope, widest first). */
function resolveOverlays(picker: Picker, project: Scoped<OverlayRule>, c: Chain, clip: ClipInstance): OverlayLook[] {
  let out: OverlayLook[] = []
  for (const l of layers(project, clipScopes<OverlayRule>('overlay', c, clip))) {
    if (l.s.mode === 'off' || !l.s.value) {
      out = []
      continue
    }
    const rule = l.s.value
    const byScene = rule.unit === 'scene'
    const pick = picker.pick(rule, scopeKey('overlay', l.id), byScene ? c.scene.id : clip.id, byScene ? '*' : `${c.scene.id}/${c.panel.id}`)
    const option = pick >= 0 ? (rule.options[pick] ?? []) : []
    const looks = rule.pick === 'single' ? option.slice(0, 1) : option
    out = rule.append ? [...out, ...looks] : looks.slice()
  }
  return out
}

function resolveTransition(picker: Picker, chain: { level: ScopeLevel | 'default'; id: string; s: Scoped<TransitionRule> }[], category: 'transition' | 'sceneTransition', unit: string, track: string): Transition {
  const last = chain[chain.length - 1]
  if (!last || last.s.mode === 'off' || !last.s.value) return CUT
  const rule = last.s.value
  const pick = picker.pick(rule, scopeKey(category, last.id), unit, track)
  return pick >= 0 ? (rule.options[pick] ?? CUT) : CUT
}

export interface ResolvedEffects {
  arrangement: Arrangement
  /** Picks to save so the result never changes (none for later batch videos). */
  made: NewPick[]
  /** Scopes whose saved picks belong to an older rule. */
  stale: string[]
}

/**
 * The arrangement with every effect resolved: clips carry their `look` and the transition into
 * them, scenes the transition into them. Preview, export and estimates all draw from this.
 */
export function resolveEffects(
  a: Arrangement,
  render: EffectSettings,
  seed: number,
  opts: ResolveOptions = {}
): ResolvedEffects {
  const fx = projectEffects(render)
  const fps = render.fps || 30
  const picker = new Picker(a.fx, seed, opts)
  const scenes = a.scenes.map((scene, si): Scene => {
    const panels = scene.panels.map((panel): ScenePanel => {
      if (panel.mirrorOf !== null || !panel.clips.length) return panel
      const c: Chain = { scene, panel }
      const clips = panel.clips.map((clip, k): ClipInstance => {
        const r = clip.sourceId ? resolveLook(picker, fx.filter, c, clip, scene.start, fps) : { look: [] }
        let transition: Transition = CUT
        if (k > 0) {
          const chain = layers(fx.transition, clipScopes<TransitionRule>('transition', c, clip))
          transition = resolveTransition(picker, chain, 'transition', clip.id, `${scene.id}/${panel.id}`)
        }
        const overlays = clip.sourceId ? resolveOverlays(picker, fx.overlay, c, clip) : []
        const { transition: _t, dynamic: _d, overlays: _o, ...rest } = clip
        return { ...rest, look: r.look, transition, ...(r.dynamic ? { dynamic: r.dynamic } : {}), ...(overlays.length ? { overlays } : {}) }
      })
      return { ...panel, clips }
    })
    let transition: Transition = CUT
    if (si > 0) {
      const chain = layers(fx.sceneTransition, [{ level: 'scene', id: scene.id, s: scene.effects?.sceneTransition }])
      transition = resolveTransition(picker, chain, 'sceneTransition', scene.id, 'scenes')
    }
    const frameLook = resolveFrameLook(picker, fx.frame, scene)
    const { frameLook: _f, bg: _b, bgLayers: _bl, ...rest } = scene
    return { ...rest, panels, transition, ...(frameLook.length ? { frameLook } : {}) }
  })
  // Backgrounds walk the whole montage after the clips (clip units need their resolved transitions).
  const bg = backgroundStacks(picker, scenes, fx.background, fps)
  // Scenes on the base colour carry no items; inserted scenes always say what they show (their own rule may be off).
  const withBg = scenes.map((scene, i): Scene => (bg[i].items.length || scene.card ? { ...scene, bg: bg[i].items, ...(bg[i].layers ? { bgLayers: bg[i].layers } : {}) } : scene))
  return { arrangement: { ...a, scenes: withBg }, made: picker.made, stale: [...picker.stale] }
}

/** Resolutions per scene list: they depend only on the scenes, saved picks, effect settings and seed. */
const cache = new WeakMap<Scene[], { fx: EffectState | undefined; key: unknown; fps: number; seed: number; batch: number; result: ResolvedEffects }[]>()
const wrapped = new WeakMap<Arrangement, { scenes: Scene[]; out: Arrangement }>()

/**
 * Memoized `resolveEffects`. Edits that leave the scenes alone (texts, overlays, music) reuse the
 * resolution, and the same arrangement object always gives the same result object.
 */
export function effectiveArrangement(
  p: { arrangement: Arrangement; render: RenderSettings; seed: number },
  a: Arrangement = p.arrangement,
  batch = 0
): Arrangement {
  const scenes = resolvedFor(p, a, batch).arrangement.scenes
  const w = wrapped.get(a)
  if (w && w.scenes === scenes) return w.out
  const out = { ...a, scenes }
  wrapped.set(a, { scenes, out })
  return out
}

export function resolvedFor(p: { render: RenderSettings; seed: number }, a: Arrangement, batch = 0): ResolvedEffects {
  const key = p.render.effects ?? `${p.render.filterMode}|${p.render.alternateFilters.join()}|${JSON.stringify(p.render.transitions ?? null)}`
  const list = cache.get(a.scenes) ?? []
  const fps = p.render.fps
  const hit = list.find((x) => x.fx === a.fx && x.seed === p.seed && x.batch === batch && x.key === key && x.fps === fps)
  if (hit) return hit.result
  const result = resolveEffects(a, p.render, p.seed, { batch })
  list.push({ fx: a.fx, key, fps, seed: p.seed, batch, result })
  if (list.length > 4) list.shift()
  cache.set(a.scenes, list)
  return result
}

/**
 * Saves picks that aren't saved yet and forgets those of changed rules. Mutates `a` (an immer
 * draft in the app); returns whether anything changed.
 */
export function storePicks(a: Arrangement, made: NewPick[], stale: string[]): boolean {
  if (!made.length && !stale.length) return false
  const fx = (a.fx ??= {})
  const picks = (fx.picks ??= {})
  for (const s of stale) delete picks[s]
  for (const m of made) {
    let e = picks[m.scope]
    if (!e || e.rule !== m.rule) e = picks[m.scope] = { rule: m.rule, at: {} }
    e.at[m.unit] = m.pick
  }
  return true
}

/** A copied or renamed clip keeps the original's picks. Mutates `a`. */
export function copyPicks(a: Arrangement, from: string, to: string): void {
  const picks = a.fx?.picks
  if (!picks || from === to) return
  for (const e of Object.values(picks)) if (from in e.at) e.at[to] = e.at[from]
}

/** What a reshuffle covers: everything, one scene, one panel in a scene, some clips, or some background items (unit ids). */
export type ReshuffleScope =
  | { kind: 'project' }
  | { kind: 'scene'; scene: string }
  | { kind: 'panel'; scene: string; panel: string }
  | { kind: 'clips'; clips: string[] }
  | { kind: 'background'; units: string[] }

/**
 * Whether a unit is picked again by a reshuffle: clips (their filters and the transition into
 * them), scenes (scene-wide filters and the transition into the scene) and, for whole scenes,
 * their interval units.
 */
export function reshuffleTest(a: Arrangement, scope: ReshuffleScope): (unit: string, key?: string) => boolean {
  if (scope.kind === 'background') {
    // Only background picks (the item, its filter, transition in and presets) of these units.
    const only = new Set(scope.units)
    return (unit, key) => only.has(unit) && !!key && key.startsWith('background')
  }
  const units = new Set<string>()
  const scenes = new Set<string>()
  if (scope.kind === 'clips') for (const id of scope.clips) units.add(id)
  else
    for (const scene of a.scenes) {
      if (scope.kind !== 'project' && scene.id !== scope.scene) continue
      if (scope.kind !== 'panel') {
        units.add(scene.id)
        scenes.add(scene.id)
      }
      for (const panel of scene.panels) {
        if (scope.kind === 'panel' && panel.id !== scope.panel) continue
        for (const clip of panel.clips) units.add(clip.id)
      }
    }
  return (unit) => {
    if (units.has(unit)) return true
    // Background units: clip changes follow their clip; intervals belong to the whole montage.
    if (unit.startsWith('c:')) return units.has(unit.slice(2))
    if (/^i\d+$/.test(unit)) return scope.kind === 'project'
    const at = unit.indexOf('@')
    return at > 0 && scenes.has(unit.slice(0, at))
  }
}

/**
 * New random and cycle picks inside the scope; manual (single) settings and picks elsewhere stay.
 * Save the result with `storePicks`.
 */
export function reshuffle(
  a: Arrangement,
  render: EffectSettings,
  seed: number,
  scope: ReshuffleScope,
  salt: number
): { made: NewPick[]; stale: string[]; changed: number } {
  const fresh = reshuffleTest(a, scope)
  const { made, stale } = resolveEffects(a, render, seed, { fresh, salt })
  const before = a.fx?.picks
  let changed = 0
  for (const m of made) if (before?.[m.scope]?.at[m.unit] !== m.pick) changed++
  return { made, stale, changed }
}

const rulePicks = (r: { pick: string; every?: number; chance?: number } | undefined): boolean =>
  !!r && (r.pick === 'random' || r.pick === 'cycle' || (r.every ?? 1) > 1 || (r.chance ?? 1) < 1)
const picks = (s: Scoped<FilterRule | TransitionRule | OverlayRule> | undefined): boolean => rulePicks(s?.mode === 'override' ? s.value : undefined)
const bgPicks = (s: Scoped<BackgroundRule> | undefined): boolean => {
  const r = s?.mode === 'override' ? s.value : undefined
  const one = (x: BackgroundRule): boolean => rulePicks(x) || rulePicks(x.filter) || rulePicks(x.transition) || rulePicks(x.overlay)
  return !!r && (one(r) || (Array.isArray(r.layers) && r.layers.some((l) => !!l && one(l))))
}
const scopePicks = (e: EffectScopes | undefined): boolean =>
  !!e && (picks(e.filter) || picks(e.transition) || picks(e.sceneTransition) || picks(e.frame) || picks(e.overlay) || bgPicks(e.background))

/** Whether any effect setting picks per unit (random, cycle, every Nth or a probability), so picks need saving. */
export function usesPicks(p: { render: RenderSettings; arrangement: Arrangement }): boolean {
  if (scopePicks(projectEffects(p.render))) return true
  for (const s of p.arrangement.scenes) {
    if (scopePicks(s.effects)) return true
    for (const panel of s.panels) {
      if (scopePicks(panel.effects)) return true
      for (const c of panel.clips) if (c.effects && scopePicks(c.effects)) return true
    }
  }
  return false
}

/** One value for a multi-selection, or 'mixed' when they differ. */
export function common<T>(values: T[], key: (v: T) => string = (v) => JSON.stringify(v)): T | 'mixed' | undefined {
  if (!values.length) return undefined
  const k = key(values[0])
  return values.every((v) => key(v) === k) ? values[0] : 'mixed'
}

/** The setting that applies at a scope, and where it comes from (for inspectors). */
export function effectiveAt<T>(
  render: Pick<RenderSettings, 'effects' | 'filterMode' | 'alternateFilters' | 'transitions'>,
  category: EffectCategory,
  scene?: Scene,
  panel?: ScenePanel,
  clip?: ClipInstance
): Effective<Scoped<T>> {
  const project = projectEffects(render)[category] as Scoped<T>
  let out: Effective<Scoped<T>> = { value: project, source: project.mode === 'inherit' ? 'default' : 'project' }
  const steps: [ScopeLevel, EffectScopes | undefined][] = [
    ['scene', scene?.effects],
    ['panel', category === 'sceneTransition' || category === 'frame' || category === 'background' ? undefined : panel?.effects],
    ['clip', category === 'sceneTransition' || category === 'frame' || category === 'background' ? undefined : clip?.effects]
  ]
  for (const [level, e] of steps) {
    const s = e?.[category] as Scoped<T> | undefined
    if (s && s.mode !== 'inherit') out = { value: s, source: level }
  }
  return out
}

/** Sets (or with `inherit`, clears) one category at a scope. Mutates the holder. */
export function setScope<K extends EffectCategory>(holder: { effects?: EffectScopes }, category: K, value: EffectScopes[K] | null): void {
  if (!value || value.mode === 'inherit') {
    if (holder.effects) {
      delete holder.effects[category]
      if (!Object.keys(holder.effects).length) delete holder.effects
    }
    return
  }
  holder.effects = { ...(holder.effects ?? {}), [category]: value }
}

/**
 * Like `setScope`, but Inherit and Off keep the scope's own rule (unused while they're set) so
 * switching back to Override brings it back; null (Reset) forgets it. Mutates the holder.
 */
export function putScope<K extends EffectCategory>(holder: { effects?: EffectScopes }, category: K, value: EffectScopes[K] | null): void {
  if (!value || (value.mode === 'inherit' && !value.value)) return setScope(holder, category, null)
  holder.effects = { ...(holder.effects ?? {}), [category]: value }
}

/**
 * Links panels of different scenes so their effects and opacity are edited together; they take the
 * first panel's. A null link unlinks them. Mutates `a`.
 */
export function setPanelLink(a: Arrangement, refs: { scene: string; panel: string }[], link: string | null): void {
  const panels = refs.map((r) => a.scenes.find((s) => s.id === r.scene)?.panels.find((p) => p.id === r.panel)).filter((p): p is ScenePanel => !!p && p.mirrorOf === null)
  const first = panels[0]
  for (const p of panels) {
    if (!link) {
      delete p.link
      continue
    }
    p.link = link
    if (p === first) continue
    if (first.effects) p.effects = JSON.parse(JSON.stringify(first.effects)) as EffectScopes
    else delete p.effects
    // Opacity is a panel setting too: linked panels share it (T30).
    if (first.opacity !== undefined) p.opacity = first.opacity
    else delete p.opacity
  }
}

/** Panels linked to this one across scenes (same `link`), itself included. */
export function linkedPanels(a: Arrangement, scene: string, panel: string): { scene: Scene; panel: ScenePanel }[] {
  const sc = a.scenes.find((s) => s.id === scene)
  const p = sc?.panels.find((x) => x.id === panel)
  if (!sc || !p) return []
  if (!p.link) return [{ scene: sc, panel: p }]
  const out: { scene: Scene; panel: ScenePanel }[] = []
  for (const s of a.scenes) for (const x of s.panels) if (x.link === p.link) out.push({ scene: s, panel: x })
  return out
}

/** Stable key of a look for segment cache keys; a single legacy filter at full strength keeps its old key. */
export function lookKey(look: FilterStep[] | undefined): string {
  if (!look || !look.length) return 'none'
  if (look.length === 1 && (look[0].strength ?? 1) === 1) return look[0].name
  return look.map((f) => `${f.name}:${(f.strength ?? 1).toFixed(3)}`).join('+')
}
