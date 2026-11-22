import { cleanTitle } from '../titles'
import type { Eq, FilterName, Flip, MediaItem, Transition } from '../types'
import { cloneAspectFocus } from './aspectReframe'
import { cleanEq } from './eq'
import { copyPicks, filterScope, putScope, setScope, transitionScope, type EffectScopes, type FilterRule, type OverlayRule, type Scoped, type TransitionRule } from './effects'
import { cloneKeyframes, shiftKeyframes } from './keyframes'
import type { Arrangement, ClipInstance, OverlayLook, Rect, Scene, ScenePanel } from './model'
import { activeRamp, clampConformSpeed, clampSpeed, cleanRamp, clipSpeed, CONFORM_SPEED_MIN, MAX_REVERSE_SOURCE, rampOutputAt, rampSourceAt, remapTime, SPEED_MAX, SPEED_MIN, type SpeedKey } from './speed'
import { clearClipLoudness, cleanClipGate, type ClipGate } from './clipLoudness'
import { frameLen, onGrid, toFrame } from './frameGrid'
import { setKey } from './keyOps'
import { setMasks, type VectorMask } from './maskOps'

/** Length of one frame in seconds on the project fps grid (rational rates included). */
export const editFrameLen = frameLen
/** Snap a time in seconds to the nearest whole frame on the project fps grid. */
export const snapEditSeconds = onGrid
/** Whole-frame count for a time in seconds on the project fps grid. */
export const editToFrame = toFrame

/**
 * Hand edits to a stored arrangement. Every edit keeps each panel's clips back to back (ripple):
 * trimming, removing or inserting a clip moves everything after it. A single scene then takes the
 * length of its longest panel; in a scene sequence each scene keeps its length, so a panel that
 * comes up short ends in black and one that runs long is cut at the scene's end.
 *
 * Functions mutate the arrangement passed in (an immer draft in the app).
 */

/** One clip of one panel of one scene. Mirrored panels have no clips of their own. */
export interface ClipRef {
  scene: string
  panel: string
  clip: string
}

export const refKey = (r: ClipRef): string => `${r.scene}/${r.panel}/${r.clip}`
export function parseRef(key: string): ClipRef {
  const [scene, panel, clip] = key.split('/')
  return { scene, panel, clip }
}

export interface Located {
  scene: Scene
  sceneIndex: number
  panel: ScenePanel
  index: number
  clip: ClipInstance
}

/** Scene id -> index per scenes array, so locating many clips of a big montage isn't scenes x clips. Hits are re-checked, so a stale entry is never trusted. */
const sceneIndexCache = new WeakMap<object, Map<string, number>>()

export function sceneIndexOf(a: Arrangement, id: string): number {
  const hit = sceneIndexCache.get(a.scenes)?.get(id)
  if (hit !== undefined && a.scenes[hit]?.id === id) return hit
  const map = new Map<string, number>()
  a.scenes.forEach((s, i) => {
    if (!map.has(s.id)) map.set(s.id, i)
  })
  sceneIndexCache.set(a.scenes, map)
  return map.get(id) ?? -1
}

export function locate(a: Arrangement, r: ClipRef): Located | null {
  const sceneIndex = sceneIndexOf(a, r.scene)
  if (sceneIndex < 0) return null
  const scene = a.scenes[sceneIndex]
  const panel = scene.panels.find((p) => p.id === r.panel)
  if (!panel || panel.mirrorOf !== null) return null
  const index = panel.clips.findIndex((c) => c.id === r.clip)
  return index < 0 ? null : { scene, sceneIndex, panel, index, clip: panel.clips[index] }
}

/** Every editable clip, in scene, panel and time order. */
export function allRefs(a: Arrangement, keep: (scene: Scene, panel: ScenePanel, clip: ClipInstance) => boolean = () => true): ClipRef[] {
  const out: ClipRef[] = []
  for (const scene of a.scenes)
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null) continue
      for (const clip of panel.clips) if (keep(scene, panel, clip)) out.push({ scene: scene.id, panel: panel.id, clip: clip.id })
    }
  return out
}

/** A clip id not used anywhere in the panel. */
function freshId(panel: ScenePanel, base: string, taken: Set<string> = new Set()): string {
  const used = new Set(panel.clips.map((c) => c.id))
  const root = base.replace(/~\d+$/, '')
  for (let n = 2; ; n++) {
    const id = `${root}~${n}`
    if (!used.has(id) && !taken.has(id)) return id
  }
}

const moving = (item: MediaItem | undefined): item is MediaItem => !!item && item.kind !== 'image'

/** Wraps an in point into a looping source's length. */
function wrapIn(t: number, item: MediaItem | undefined): number {
  const natural = moving(item) ? item.naturalDuration : null
  if (!natural || natural <= 0) return Math.max(0, t)
  const w = t % natural
  return w < 1e-6 || natural - w < 1e-6 ? 0 : w
}

function setIn(c: ClipInstance, t: number, item: MediaItem | undefined): void {
  const v = moving(item) ? wrapIn(t, item) : 0
  if (v > 1e-6) c.in = v
  else delete c.in
}

/** Clips back to back from zero; returns the lane's length. */
function relayout(panel: ScenePanel): number {
  let t = 0
  for (const c of panel.clips) {
    c.start = t
    t += c.duration
  }
  panel.length = t
  panel.passLength = t
  panel.itemCount = new Set(panel.clips.filter((c) => c.sourceId).map((c) => c.sourceId)).size
  return t
}

/**
 * Re-times everything after an edit: clip starts, panel lengths, a single scene's length, scene
 * starts and the montage length. Marks the arrangement as edited by hand.
 */
export function settleEdits(a: Arrangement, fps: number): void {
  const frame = frameLen(fps)
  // Title cards and stretched scenes keep their own length; a single montage scene follows its clips.
  const single = a.scenes.filter((s) => !s.card).length === 1
  for (const scene of a.scenes) {
    let longest = 0
    for (const p of scene.panels) {
      if (p.mirrorOf !== null) continue
      longest = Math.max(longest, relayout(p) - p.offset)
    }
    if (single && !scene.card && !scene.fixed) scene.duration = Math.max(frame, onGrid(longest, fps))
  }
  let t = 0
  for (const scene of a.scenes) {
    scene.start = t
    t += scene.duration
  }
  a.duration = t
  a.edited = true
}

/** Seconds of a panel's lane the scene shows: [offset, offset + duration). */
export function laneWindow(scene: Scene, panel: ScenePanel): { from: number; to: number } {
  return { from: panel.offset, to: panel.offset + scene.duration }
}

/** Removes clips from their panels (the library keeps the items). Locked lanes are skipped (CE-sync-lock). */
export function removeClips(a: Arrangement, refs: ClipRef[]): number {
  const drop = new Set(refs.map(refKey))
  let n = 0
  for (const scene of a.scenes)
    for (const p of scene.panels) {
      if (p.locked === true) continue
      const before = p.clips.length
      p.clips = p.clips.filter((c) => !drop.has(refKey({ scene: scene.id, panel: p.id, clip: c.id })))
      n += before - p.clips.length
    }
  return n
}

/** Copies each clip right after itself. Returns the copies in timeline order. */
export function duplicateClips(a: Arrangement, refs: ClipRef[]): ClipRef[] {
  const found = refs.map((r) => locate(a, r)).filter((l): l is Located => !!l)
  found.sort((x, y) => x.sceneIndex - y.sceneIndex || x.panel.index - y.panel.index || x.index - y.index)
  return found.map((l) => {
    const copy: ClipInstance = structuredCloneClip(l.clip)
    copy.id = freshId(l.panel, l.clip.id)
    copyPicks(a, l.clip.id, copy.id)
    const at = l.panel.clips.findIndex((c) => c.id === l.clip.id)
    l.panel.clips.splice(at + 1, 0, copy)
    return { scene: l.scene.id, panel: l.panel.id, clip: copy.id }
  })
}

/** Deep-copies nested clip fields so split/duplicate/move never share arrays or objects between instances. */
function cloneNested<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

const structuredCloneClip = (c: ClipInstance): ClipInstance => ({
  ...c,
  ...(c.crop ? { crop: { ...c.crop } } : {}),
  ...(c.aspectFocus ? { aspectFocus: cloneAspectFocus(c.aspectFocus) } : {}),
  ...(c.transition ? { transition: { ...c.transition } } : {}),
  ...(c.look ? { look: c.look.map((s) => ({ ...s })) } : {}),
  ...(c.dynamic ? { dynamic: cloneNested(c.dynamic) } : {}),
  ...(c.effects ? { effects: cloneNested(c.effects) as EffectScopes } : {}),
  ...(c.overlays ? { overlays: c.overlays.map((o) => ({ ...o })) } : {}),
  ...(c.eq ? { eq: cloneNested(c.eq) } : {}),
  ...(c.kf ? { kf: cloneKeyframes(c.kf) } : {}),
  // alts must be a fresh array of fresh entries: cycleAlternate mutates in place (Alt+]).
  ...(c.alts ? { alts: c.alts.map((a) => ({ ...a })) } : {}),
  ...(c.game ? { game: cloneNested(c.game) } : {})
})

/** Where moved clips go: before `before` (a clip id in that panel), or at the end. */
export interface MoveTarget {
  scene: string
  panel: string
  before: string | null
}

/**
 * Moves clips (in their current order) to another place in the same panel or another panel.
 * Returns their new references (ids change only when they would clash in the target panel).
 */
export function moveClips(a: Arrangement, refs: ClipRef[], target: MoveTarget): ClipRef[] {
  const scene = a.scenes.find((s) => s.id === target.scene)
  const dest = scene?.panels.find((p) => p.id === target.panel)
  if (!scene || !dest || dest.mirrorOf !== null || dest.locked === true) return refs
  const moving = refs
    .map((r) => locate(a, r))
    .filter((l): l is Located => !!l && l.panel.locked !== true)
    .sort((x, y) => x.sceneIndex - y.sceneIndex || x.panel.index - y.panel.index || x.index - y.index)
  if (!moving.length) return refs
  const picked = new Set(moving.map((l) => l.clip))
  // `before` must not be one of the moved clips: use the next clip that stays.
  let before = target.before
  if (before !== null) {
    const i = dest.clips.findIndex((c) => c.id === before)
    const stay = dest.clips.slice(i).find((c) => !picked.has(c))
    before = i < 0 ? null : (stay?.id ?? null)
  }
  const clips = moving.map((l) => l.clip)
  for (const l of moving) l.panel.clips = l.panel.clips.filter((c) => c !== l.clip)
  const taken = new Set<string>()
  const placed = clips.map((c) => {
    const copy = structuredCloneClip(c)
    if (dest.clips.some((d) => d.id === copy.id) || taken.has(copy.id)) {
      copy.id = freshId(dest, copy.id, taken)
      copyPicks(a, c.id, copy.id)
    }
    taken.add(copy.id)
    return copy
  })
  const at = before === null ? dest.clips.length : dest.clips.findIndex((c) => c.id === before)
  dest.clips.splice(at < 0 ? dest.clips.length : at, 0, ...placed)
  return placed.map((c) => ({ scene: scene.id, panel: dest.id, clip: c.id }))
}

/**
 * New length for a clip, changing its end. Shortening eats into the frozen tail first; lengthening
 * a clip that ends frozen freezes longer, otherwise it plays (and loops) longer.
 */
export function setClipDuration(c: ClipInstance, seconds: number, fps: number): void {
  const d = Math.max(frameLen(fps), onGrid(seconds, fps))
  const delta = d - c.duration
  if (delta < 0) c.hold = Math.max(0, c.hold + delta)
  else if (c.hold > 0) c.hold += delta
  // A reversed clip's end shows the start of its source stretch: shortening or lengthening moves the source start.
  if (c.reverse && !c.freeze && delta) {
    const v = Math.max(0, (c.in ?? 0) - delta * clipSpeed(c))
    if (v > 1e-6) c.in = v
    else delete c.in
  }
  c.duration = d
  c.hold = Math.min(c.hold, Math.max(0, d - frameLen(fps)))
  // CE-clip-normalize: source window changed → stored LUFS is stale (re-measure on next Normalize).
  if (delta) clearClipLoudness(c)
}

/**
 * Moves a clip's start by `delta` seconds (positive trims it shorter). Moving media start later in
 * the source; photos just get shorter or longer. A video can't start before its beginning.
 */
export function trimClipStart(c: ClipInstance, delta: number, fps: number, item: MediaItem | undefined): void {
  let dt = onGrid(delta, fps)
  dt = Math.min(dt, c.duration - frameLen(fps))
  const s = clipSpeed(c)
  if (moving(item) && dt < 0 && !item.naturalDuration && !c.reverse && !c.freeze) dt = Math.max(dt, -(c.in ?? 0) / s)
  // Forward: the source start moves by dt × speed. A reversed clip's start shows the end of its stretch, a freeze never moves.
  if (moving(item) && !c.reverse && !c.freeze) setIn(c, (c.in ?? 0) + dt * s, item)
  c.duration = onGrid(c.duration - dt, fps)
  c.hold = Math.min(c.hold, Math.max(0, c.duration - frameLen(fps)))
  if (c.kf && dt) setKf(c, shiftKeyframes(c.kf, dt))
  if (dt) clearClipLoudness(c)
}

/**
 * Slip: moves the source window under a clip without changing its position or length (drag the clip's
 * picture sideways). `delta` is in montage seconds (dragging right shows earlier source). Stays inside the
 * source and on whole frames; photos, freezes and reversed clips don't slip. Returns the in-point change applied (source seconds).
 */
export function slipClip(c: ClipInstance, delta: number, fps: number, item: MediaItem | undefined): number {
  if (!moving(item) || c.freeze || c.reverse) return 0
  const s = clipSpeed(c)
  const before = c.in ?? 0
  const natural = item.naturalDuration
  const max = natural && natural > 0 ? Math.max(0, natural - c.duration * s) : Infinity
  const want = before - onGrid(delta, fps) * s
  const next = Math.max(0, Math.min(max, want))
  if (Math.abs(next - before) < 1e-9) return 0
  if (next > 1e-6) c.in = next
  else delete c.in
  if (next !== before) clearClipLoudness(c)
  return next - before
}

/** Sets or removes a clip's keyframes (keeps the field absent when empty). */
function setKf(c: ClipInstance, kf: ReturnType<typeof shiftKeyframes>): void {
  if (kf) c.kf = kf
  else delete c.kf
}

/**
 * Splits a clip at `laneTime` (seconds into its panel's lane). The second part continues from where
 * the first stops; split inside the frozen tail, it stays frozen. Returns the new clip's ref.
 */
export function splitClip(a: Arrangement, r: ClipRef, laneTime: number, fps: number, item: MediaItem | undefined): ClipRef | null {
  const l = locate(a, r)
  if (!l) return null
  const c = l.clip
  const at = onGrid(laneTime - c.start, fps)
  if (at < frameLen(fps) - 1e-9 || at > c.duration - frameLen(fps) + 1e-9) return null
  const play = c.duration - c.hold
  const second = structuredCloneClip(c)
  second.id = freshId(l.panel, c.id)
  copyPicks(a, c.id, second.id)
  second.duration = onGrid(c.duration - at, fps)
  // The halves play on seamlessly, whatever the default transition.
  setScope(second, 'transition', { mode: 'off' })
  const s = clipSpeed(c)
  if (at < play - 1e-9) {
    second.hold = c.hold
    if (c.reverse && !c.freeze) {
      // Output [0, at) shows the late part of the stretch; the rest keeps the stretch's start.
      if (moving(item)) setIn(c, (c.in ?? 0) + (c.duration - at) * s, item)
    } else if (!c.freeze) setIn(second, (c.in ?? 0) + at * s, item)
    c.hold = 0
  } else {
    // Frozen from the start: one played frame (the last one before the freeze), then held.
    second.hold = Math.max(0, second.duration - frameLen(fps))
    if (!c.freeze && !c.reverse) setIn(second, (c.in ?? 0) + Math.max(0, play - frameLen(fps)) * s, item)
    c.hold = Math.max(0, at - play)
  }
  c.duration = at
  if (c.kf) setKf(second, shiftKeyframes(c.kf, at))
  l.panel.clips.splice(l.index + 1, 0, second)
  return { scene: l.scene.id, panel: l.panel.id, clip: second.id }
}

export interface ClipFields {
  /** 'inherit': follow the panel, scene and project. */
  filter?: FilterName | 'inherit'
  flip?: Flip
  crop?: Rect | null
  /** Null: follow the panel, scene and project. */
  transition?: Transition | null
  /** dB; 0 removes it. */
  gain?: number
  /** Overlay presets inside the clip's panel: null follows the panel, scene and project; [] is none. */
  overlay?: OverlayLook[] | null
  overlayMask?: boolean
  /** Whole effect settings per category (null: Reset to inherited). */
  rules?: ClipRules
  /** This use's title; null or empty shows the media's title again. */
  title?: string | null
  /** The clip's EQ; null (or an EQ that changes nothing) removes it. */
  eq?: Eq | null
  /** Noise gate; null removes it. */
  gate?: ClipGate | null
  /** Luma key (LAY-luma-key); null removes it. */
  key?: import('./keyOps').KeySpec | null
  /** Vector masks (LAY-masks); null / [] removes them. Distinct from overlayMask. */
  masks?: VectorMask[] | null
}

export interface ClipRules {
  filter?: Scoped<FilterRule> | null
  transition?: Scoped<TransitionRule> | null
  overlay?: Scoped<OverlayRule> | null
}

export function setClipFields(c: ClipInstance, f: ClipFields): void {
  if (f.rules) for (const [k, v] of Object.entries(f.rules) as ['filter' | 'transition' | 'overlay', Scoped<never> | null][]) putScope(c, k, v ? (JSON.parse(JSON.stringify(v)) as Scoped<never>) : null)
  if (f.overlay !== undefined)
    setScope(c, 'overlay', f.overlay === null ? null : f.overlay.length ? { mode: 'override', value: { pick: 'stack', options: [f.overlay] } } : { mode: 'off' })
  if (f.overlayMask !== undefined) {
    if (f.overlayMask) c.overlayMask = true
    else delete c.overlayMask
  }
  if (f.title !== undefined) {
    const t = f.title ? cleanTitle(f.title) : undefined
    if (t) c.title = t
    else delete c.title
  }
  if (f.transition !== undefined) setScope(c, 'transition', f.transition ? transitionScope(f.transition) : null)
  if (f.gain !== undefined) {
    if (f.gain) c.gain = Math.max(-60, Math.min(24, f.gain))
    else delete c.gain
  }
  if (f.eq !== undefined) {
    const eq = cleanEq(f.eq)
    if (eq) c.eq = eq
    else delete c.eq
  }
  if (f.gate !== undefined) {
    const g = cleanClipGate(f.gate)
    if (g) c.gate = g
    else delete c.gate
  }
  if (f.key !== undefined) setKey(c, f.key)
  if (f.masks !== undefined) setMasks(c, f.masks)
  if (f.filter !== undefined) setScope(c, 'filter', f.filter === 'inherit' ? null : filterScope(f.filter))
  if (f.flip !== undefined) {
    if (f.flip === 'none') delete c.flip
    else c.flip = f.flip
  }
  if (f.crop !== undefined) {
    const r = f.crop && normalizeCrop(f.crop)
    if (r) c.crop = r
    else delete c.crop
  }
}

export interface SpeedChange {
  /** 0.25..4 normally; with `conform: true`, down to CONFORM_SPEED_MIN (1 removes it). */
  speed?: number
  /** High-fps conform: keep speeds below SPEED_MIN. `false` clears the flag. */
  conform?: boolean
  reverse?: boolean
  muteAudio?: boolean
}

/** Why a speed/reverse change can't be made (null: it can). `item` is the clip's media. */
export function speedRefusal(c: ClipInstance, ch: SpeedChange, item: MediaItem | undefined): string | null {
  if (!item || item.kind !== 'video') {
    if (ch.speed !== undefined && ch.speed !== 1) return 'Speed applies to videos.'
    if (ch.reverse) return 'Reverse applies to videos.'
  }
  if (c.freeze && (ch.speed !== undefined || ch.reverse || ch.conform)) return 'A freeze frame has no speed or direction; remove the freeze first.'
  if (ch.speed !== undefined) {
    if (ch.conform) {
      if (!(ch.speed >= CONFORM_SPEED_MIN && ch.speed <= SPEED_MAX)) {
        return `Conform speed must be between ${CONFORM_SPEED_MIN}× and ${SPEED_MAX}×.`
      }
    } else if (!(ch.speed >= SPEED_MIN && ch.speed <= SPEED_MAX)) {
      return `Speed must be between ${SPEED_MIN}× and ${SPEED_MAX}×.`
    }
  }
  if (c.boomerang && ch.reverse) return 'A boomerang already plays forward and back; remove it before reversing.'
  const reverse = ch.reverse ?? c.reverse
  const speed =
    ch.speed !== undefined
      ? ch.conform
        ? clampConformSpeed(ch.speed)
        : clampSpeed(ch.speed)
      : clipSpeed(c)
  if (reverse && (c.duration - c.hold) * speed > MAX_REVERSE_SOURCE + 1e-6) return `A reversed clip can use at most ${MAX_REVERSE_SOURCE} seconds of its video; shorten it first.`
  return null
}

/**
 * Sets a clip's speed, direction and sound. With `ripple` (the default) a new speed changes the clip's length
 * (the same stretch of video plays faster or slower, later clips follow); without it the length stays and the
 * clip uses more or less of its video. Returns nothing; call `settleEdits` after.
 */
export function setClipSpeed(c: ClipInstance, ch: SpeedChange, ripple: boolean, fps: number): void {
  if (ch.speed !== undefined) {
    // A constant speed replaces a ramp (never both): the ramp's average speed is what the length is scaled from.
    const ramp = activeRamp(c)
    const play0 = c.duration - c.hold
    const before = ramp && play0 > 0 ? rampSourceAt(ramp, play0) / play0 : clipSpeed(c)
    if (c.ramp) delete c.ramp
    const next = ch.conform ? clampConformSpeed(ch.speed) : clampSpeed(ch.speed)
    if (next === 1) {
      delete c.speed
      delete c.conform
    } else {
      c.speed = next
      if (ch.conform) c.conform = true
      else delete c.conform
    }
    if (ripple && next !== before) {
      const play = c.duration - c.hold
      const scaled = Math.max(frameLen(fps), onGrid((play * before) / next, fps))
      c.duration = scaled + c.hold
    }
    // The measured source window / tempo changed: re-measure on the next Normalize (like trim / slip).
    if (next !== before) clearClipLoudness(c)
  } else if (ch.conform === false) {
    delete c.conform
  } else if (ch.conform === true && c.speed && c.speed !== 1) {
    c.conform = true
  }
  if (ch.reverse !== undefined) {
    if (ch.reverse) c.reverse = true
    else delete c.reverse
  }
  if (ch.muteAudio !== undefined) {
    if (ch.muteAudio) c.muteAudio = true
    else delete c.muteAudio
  }
}

/** Why a boomerang can't be set (null: it can). `leg` null clears. `leg` is source seconds per forward (or back) leg. */
export function boomerangRefusal(c: ClipInstance, leg: number | null, item: MediaItem | undefined): string | null {
  if (leg === null) return null
  if (!item || item.kind !== 'video') return 'Boomerang applies to videos.'
  if (c.freeze) return 'A freeze frame cannot be a boomerang; remove the freeze first.'
  if (c.reverse) return 'A reversed clip cannot be a boomerang; turn reverse off first.'
  if (activeRamp(c)) return 'A clip with a speed ramp cannot be a boomerang; clear the ramp first.'
  if (!Number.isFinite(leg) || leg < 0.1) return 'A boomerang leg needs at least 0.1 seconds of video.'
  if (leg > MAX_REVERSE_SOURCE + 1e-6) return `A boomerang leg can use at most ${MAX_REVERSE_SOURCE} seconds of its video.`
  const room = item.naturalDuration && item.naturalDuration > 0 ? item.naturalDuration - (c.in ?? 0) : Infinity
  if (leg > room + 1e-6) return 'That leg runs past the end of the video; shorten it.'
  return null
}

/**
 * Sets (or with `null` clears) a clip's boomerang leg. The clip keeps its length and sound policy is silent (see
 * `clipAudible`); the original media and `in` point are untouched, so clearing restores plain playback exactly.
 */
export function setClipBoomerang(c: ClipInstance, leg: number | null): void {
  if (leg === null) delete c.boomerang
  else c.boomerang = Math.round(leg * 1000) / 1000
  clearClipLoudness(c)
}

/** Why a speed ramp can't be set (null: it can). `keys` null clears. */
export function rampRefusal(c: ClipInstance, keys: SpeedKey[] | null, item: MediaItem | undefined): string | null {
  if (keys === null) return null
  if (!item || item.kind !== 'video') return 'Speed ramps apply to videos.'
  if (c.freeze) return 'A freeze frame has no speed; remove the freeze first.'
  if (c.boomerang) return 'A boomerang cannot have a speed ramp; remove the boomerang first.'
  if (!cleanRamp(keys)) return 'A speed ramp needs 2 to 32 keys at different times with at least two different speeds (0.25× to 4×).'
  if (c.reverse) {
    const ramp = cleanRamp(keys)!
    if (rampSourceAt(ramp, c.duration - c.hold) > MAX_REVERSE_SOURCE + 1e-6) return `A reversed clip can use at most ${MAX_REVERSE_SOURCE} seconds of its video; shorten it first.`
  }
  return null
}

/**
 * Sets (or with `null` clears) a clip's speed ramp. The ramp replaces the constant speed for picture timing (`speed`
 * stays stored as the constant older builds play; it is not changed here). With `ripple` (default) the clip's length is
 * re-fitted so the same stretch of source plays; without it the length stays and more or less source is used.
 * Call `settleEdits` after.
 */
export function setClipRamp(c: ClipInstance, keys: SpeedKey[] | null, ripple: boolean, fps: number): void {
  const play = c.duration - c.hold
  const old = activeRamp(c)
  const source = old ? rampSourceAt(old, play) : play * clipSpeed(c)
  const next = keys === null ? undefined : cleanRamp(keys)
  if (next) c.ramp = next
  else delete c.ramp
  if (ripple && play > 0) {
    const out = next ? rampOutputAt(next, source) : source / clipSpeed(c)
    c.duration = Math.max(frameLen(fps), onGrid(out, fps)) + c.hold
  }
  clearClipLoudness(c)
}

/**
 * Disable or re-enable a clip on the timeline. Duration and neighbours stay put (no ripple).
 * `true` stores `disabled`; `false` removes the field so old projects stay byte-stable when unused.
 */
export function setClipDisabled(c: ClipInstance, disabled: boolean): void {
  if (disabled) c.disabled = true
  else delete c.disabled
}

/**
 * Disable or re-enable many clips. Skips missing refs. Returns how many clips changed.
 * Call `settleEdits` after so a later recipe change cannot regenerate the timeline.
 */
export function setClipsDisabled(a: Arrangement, refs: ClipRef[], disabled: boolean): number {
  let n = 0
  for (const r of refs) {
    const l = locate(a, r)
    if (!l) continue
    const was = !!l.clip.disabled
    if (was === disabled) continue
    setClipDisabled(l.clip, disabled)
    n++
  }
  return n
}

/**
 * Freeze frame: shows the frame at `laneTime` for `seconds`, as a new still clip placed there (the clip is split
 * in two when `laneTime` is inside it). Later clips move later. Returns the new clip's ref, or null.
 */
export function freezeFrameAt(a: Arrangement, r: ClipRef, laneTime: number, seconds: number, fps: number, item: MediaItem | undefined): ClipRef | null {
  const l = locate(a, r)
  if (!l || !item || item.kind !== 'video' || l.clip.freeze) return null
  const c = l.clip
  const at = Math.min(c.duration, Math.max(0, onGrid(laneTime - c.start, fps)))
  const play = c.duration - c.hold
  // The source time shown at `at` (the last played frame when at or past the end of playing).
  const s = clipSpeed(c)
  const shown = Math.min(at, Math.max(0, play - frameLen(fps)))
  const natural = item.naturalDuration ?? null
  const inPoint = c.reverse ? remapTime(c, toFrame(shown, fps), toFrame(play, fps), fps, natural) : (c.in ?? 0) + shown * s
  let after: ClipRef | null = null
  if (at > frameLen(fps) - 1e-9 && at < c.duration - frameLen(fps) + 1e-9) after = splitClip(a, r, c.start + at, fps, item)
  const dur = Math.max(frameLen(fps), onGrid(seconds, fps))
  const still: ClipInstance = { id: freshId(l.panel, `${l.panel.id}.f`), sourceId: c.sourceId, start: 0, duration: dur, hold: 0, filter: 'none', freeze: true }
  const wrapped = natural && natural > 0 ? inPoint % natural : inPoint
  if (wrapped > 1e-6) still.in = wrapped
  if (c.flip) still.flip = c.flip
  if (c.crop) still.crop = { ...c.crop }
  // Inserted between the halves: after the first part, or before the clip when `at` is at its start.
  const index = after ? l.panel.clips.findIndex((x) => x.id === after!.clip) : at <= frameLen(fps) - 1e-9 ? l.panel.clips.indexOf(c) : l.panel.clips.indexOf(c) + 1
  l.panel.clips.splice(index, 0, still)
  return { scene: l.scene.id, panel: l.panel.id, clip: still.id }
}

/** A crop inside the picture, at least 5% each way; null when it's the whole picture. */
export function normalizeCrop(r: Rect): Rect | null {
  const w = Math.min(1, Math.max(0.05, r.w))
  const h = Math.min(1, Math.max(0.05, r.h))
  const x = Math.min(1 - w, Math.max(0, r.x))
  const y = Math.min(1 - h, Math.max(0, r.y))
  if (w > 0.9999 && h > 0.9999) return null
  const q = (v: number): number => Math.round(v * 10000) / 10000
  return { x: q(x), y: q(y), w: q(w), h: q(h) }
}

/**
 * Puts another item into a clip, keeping its place and length (so nothing else moves) and its
 * effect, flip and sound settings. The new item starts from its beginning; a video shorter than
 * the clip loops, as every clip does, and the clip's trailing hold stays. The old use's title and
 * crop belonged to the old picture and are dropped. The Library item is not touched.
 */
export function replaceClipSource(a: Arrangement, r: ClipRef, item: MediaItem): boolean {
  const at = locate(a, r)
  if (!at || at.clip.sourceId === item.id) return false
  const c = at.clip
  c.sourceId = item.id
  delete c.in
  delete c.title
  delete c.crop
  return true
}

/**
 * Fills the black end of a panel that has run out of clips: one clip of `item` from the end of its
 * last clip to the end of the scene. Returns the new clip, or null when the panel isn't short.
 */
export function fillPanel(a: Arrangement, sceneId: string, panelId: string, item: MediaItem): ClipRef | null {
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((p) => p.id === panelId)
  if (!scene || !panel || panel.mirrorOf !== null) return null
  const short = laneFit(scene, panel).short
  if (short < 1e-6) return null
  const start = panel.clips.reduce((t, c) => t + c.duration, 0)
  const id = freshId(panel, `${panel.id}.${panel.clips.length}`)
  panel.clips.push({ id, sourceId: item.id, start, duration: short, hold: 0, filter: 'none' })
  return { scene: scene.id, panel: panel.id, clip: id }
}

/**
 * Inserts new clips of `items` (in order, each `seconds` long, whole frames) before the clip
 * `before` of a panel, or at its end. Later clips move later (`settleEdits` re-times them).
 * Returns the new clips.
 */
export function insertClips(a: Arrangement, sceneId: string, panelId: string, before: string | null, items: { item: MediaItem; seconds: number; trimIn?: number }[], fps: number): ClipRef[] {
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((p) => p.id === panelId)
  if (!scene || !panel || panel.mirrorOf !== null || !items.length || panel.locked === true) return []
  const i = before === null ? -1 : panel.clips.findIndex((c) => c.id === before)
  const at = i < 0 ? panel.clips.length : i
  const taken = new Set<string>()
  const made: ClipInstance[] = items.map(({ item, seconds, trimIn }) => {
    const id = freshId(panel, `${panel.id}.${panel.clips.length}`, taken)
    taken.add(id)
    return { id, sourceId: item.id, start: 0, duration: Math.max(frameLen(fps), onGrid(seconds, fps)), hold: 0, filter: 'none', ...(trimIn && trimIn > 0 ? { in: trimIn } : {}) }
  })
  panel.clips.splice(at, 0, ...made)
  return made.map((c) => ({ scene: scene.id, panel: panel.id, clip: c.id }))
}

/**
 * Where "send range to timeline" puts a clip: the selected clip's panel (else the first own panel of the scene under the
 * playhead, else of the last scene), before the first clip that starts at or after the playhead, or at the end.
 */
export function rangeTarget(a: Arrangement, now: number, selected: ClipRef | null): { scene: string; panel: string; before: string | null } | null {
  const at = selected ? locate(a, selected) : null
  const scene = at?.scene ?? a.scenes.find((s) => now >= s.start && now < s.start + s.duration) ?? a.scenes[a.scenes.length - 1]
  if (!scene) return null
  const own = at ? scene.panels.find((p) => p.id === at.panel.id) : undefined
  const panel = own ?? scene.panels.find((p) => p.mirrorOf === null)
  if (!panel) return null
  const lane = panel.mirrorOf === null ? panel : (scene.panels.find((p) => p.index === panel.mirrorOf && p.mirrorOf === null) ?? panel)
  if (lane.mirrorOf !== null) return null
  const local = now - scene.start + lane.offset
  const inside = now >= scene.start && now < scene.start + scene.duration
  const next = inside ? lane.clips.find((c) => c.start >= local - 1e-6) : undefined
  return { scene: scene.id, panel: lane.id, before: next?.id ?? null }
}

/** Seconds a scene's panel falls short of the scene (shown black) and runs past it (cut off). */
export function laneFit(scene: Scene, panel: ScenePanel): { short: number; over: number } {
  if (panel.mirrorOf !== null) return { short: 0, over: 0 }
  const end = panel.clips.reduce((t, c) => t + c.duration, 0)
  const want = panel.offset + scene.duration
  return { short: Math.max(0, want - end), over: Math.max(0, end - want) }
}
