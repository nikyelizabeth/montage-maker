/**
 * Paste Attributes (ED-PA): copy chosen attributes of one clip, panel (in its scene) or text and apply them to many
 * targets of the same kind. Pure and shared: the `attributes.paste` operation, the dialog and the assistant all use it.
 *
 * - Attributes are grouped (transform, opacity, effects, audio, speed, text style, keyframes). A group is *present* when
 *   the source has a value for something in it; only present groups are offered.
 * - Targets must be the same kind as the source (a clip never receives a panel's attributes). Targets that cannot take
 *   any chosen group are *skipped* and never changed.
 * - Keyframe times are item-local (seconds from the item's start), so they follow the target's own start; keys past the
 *   target's end are replaced by one key at the end holding the value there.
 * - A chosen group makes the target look like the source: values the source lacks are removed from the target.
 * - Groups are a registry (`registerAttrGroup`), so later features (colour correction, C4) add a group without touching this file.
 */
import { parseRef, locate, setClipSpeed, settleEdits, speedRefusal } from './edit'
import { cleanKeys, cloneKeyframes, KEY_EPS, KF_ALLOWED, sampleKeys, type Keyframe, type KeyframeMap, type KfProp } from './keyframes'
import type { Arrangement, ClipInstance, ScenePanel, TextScript } from './model'
import type { MediaItem } from '../types'

export type AttrKind = 'clip' | 'panel' | 'text'
export type AttrGroup = string
export const ATTR_KINDS: readonly AttrKind[] = ['clip', 'panel', 'text']

type Item = Record<string, unknown> & { kf?: KeyframeMap }

/** What a group may know about the target it is applied to. */
export interface AttrTarget {
  kind: AttrKind
  /** Media kind of a clip's source ('video', 'image', 'gif'), when known. */
  media?: string
  fps: number
}

export interface AttrGroupDef {
  id: AttrGroup
  label: string
  hint: string
  kinds: readonly AttrKind[]
  /** Keyframed properties that travel with this group. */
  kf?: readonly KfProp[]
  /** Static values present on the source (keyframes are checked separately). */
  present?(src: Item, kind: AttrKind): boolean
  /** Why this group cannot go to this target (null: it can). */
  refuse?(dst: Item, t: AttrTarget): string | null
  /** Copies the static values (keyframes are handled by the caller). Returns true when the target's length changed. */
  copy?(src: Item, dst: Item, t: AttrTarget): boolean
}

const clone = <T,>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))
function put(dst: Item, key: string, v: unknown): void {
  if (v === undefined) delete dst[key]
  else dst[key] = clone(v)
}
const has = (s: Item, ...keys: string[]): boolean => keys.some((k) => s[k] !== undefined)

const VISUAL_KF: KfProp[] = ['x', 'y', 'scale', 'rotation', 'cropX', 'cropY', 'cropW', 'cropH']

const groups: AttrGroupDef[] = [
  {
    id: 'transform',
    label: 'Transform',
    hint: 'Position, scale, rotation and crop (including their keyframes)',
    kinds: ['clip', 'panel', 'text'],
    kf: VISUAL_KF,
    present: (s, k) => k === 'clip' && has(s, 'crop', 'flip'),
    copy: (s, d) => {
      put(d, 'crop', s.crop)
      put(d, 'flip', s.flip)
      return false
    }
  },
  {
    id: 'opacity',
    label: 'Opacity',
    hint: 'How much of the picture shows (including its keyframes)',
    kinds: ['clip', 'panel', 'text'],
    kf: ['opacity'],
    present: (s, k) => k !== 'clip' && has(s, 'opacity'),
    copy: (s, d, t) => {
      if (t.kind !== 'clip') put(d, 'opacity', s.opacity)
      return false
    }
  },
  {
    id: 'effects',
    label: 'Filters and effects',
    hint: 'The effect settings of the clip or panel (and effect strength keyframes)',
    kinds: ['clip', 'panel'],
    kf: ['fx'],
    present: (s) => has(s, 'effects'),
    copy: (s, d) => {
      put(d, 'effects', s.effects)
      return false
    }
  },
  {
    id: 'audio',
    label: 'Audio',
    hint: 'Volume, EQ, mute, loudness normalize metadata and noise gate of a video clip (and volume keyframes)',
    kinds: ['clip'],
    kf: ['volume'],
    present: (s) => has(s, 'gain', 'eq', 'muteAudio', 'loudness', 'gate'),
    refuse: (_d, t) => (t.media === 'video' ? null : 'It has no sound of its own.'),
    copy: (s, d) => {
      put(d, 'gain', s.gain)
      put(d, 'eq', s.eq)
      put(d, 'muteAudio', s.muteAudio)
      put(d, 'loudness', s.loudness)
      put(d, 'gate', s.gate)
      return false
    }
  },
  {
    id: 'speed',
    label: 'Speed',
    hint: 'Playback speed and direction of a video clip (the clip length follows)',
    kinds: ['clip'],
    present: (s) => has(s, 'speed', 'reverse', 'conform'),
    refuse: (d, t) => (t.media !== 'video' ? 'Speed applies to videos.' : d.freeze ? 'A freeze frame has no speed.' : null),
    copy: (s, d, t) => {
      const before = d.duration as number
      setClipSpeed(
        d as unknown as ClipInstance,
        {
          speed: (s.speed as number | undefined) ?? 1,
          reverse: !!s.reverse,
          conform: !!(s as { conform?: boolean }).conform
        },
        true,
        t.fps
      )
      return (d.duration as number) !== before
    }
  },
  {
    id: 'textStyle',
    label: 'Text style',
    hint: 'Font, size, colour, alignment and outline of a title or script',
    kinds: ['text'],
    present: (s) => has(s, 'style'),
    copy: (s, d) => {
      put(d, 'style', s.style)
      return false
    }
  },
  {
    id: 'keyframes',
    label: 'All keyframes',
    hint: 'Every animated property, with its easing',
    kinds: ['clip', 'panel', 'text'],
    kf: [...VISUAL_KF, 'opacity', 'volume', 'fx']
  }
]

/** Registration point: adds a group (later features such as colour correction). Ids are unique; returns false for a repeat. */
export function registerAttrGroup(def: AttrGroupDef): boolean {
  if (groups.some((g) => g.id === def.id)) return false
  // 'keyframes' stays last in the list.
  groups.splice(Math.max(0, groups.length - 1), 0, def)
  return true
}

export const attrGroups = (kind?: AttrKind): readonly AttrGroupDef[] => groups.filter((g) => !kind || g.kinds.includes(kind))
export const attrGroupIds = (): string[] => groups.map((g) => g.id)

// ---- Finding items ----

/** The key naming an item: clip `scene/panel/clip`, panel `scene/panel`, text its id. */
export const itemKey = (kind: AttrKind, parts: { scene?: string; panel?: string; clip?: string; id?: string }): string =>
  kind === 'clip' ? `${parts.scene}/${parts.panel}/${parts.clip}` : kind === 'panel' ? `${parts.scene}/${parts.panel}` : (parts.id ?? '')

export interface FoundAttrItem {
  item: Item
  kind: AttrKind
  /** The scene is kept fixed by the app. */
  fixed: boolean
  locked: boolean
  /** Length of the item in seconds (keys past it are cut); Infinity when open ended. */
  duration: number
  mediaId?: string | null
}

export function findAttrItem(a: Arrangement, kind: AttrKind, key: string): FoundAttrItem | null {
  if (kind === 'text') {
    const t = (a.texts ?? []).find((x: TextScript) => x.id === key)
    return t ? { item: t as unknown as Item, kind, fixed: false, locked: !!t.locked, duration: Number.POSITIVE_INFINITY } : null
  }
  if (kind === 'panel') {
    const [sceneId, panelId] = key.split('/')
    const scene = a.scenes.find((s) => s.id === sceneId)
    const panel: ScenePanel | undefined = scene?.panels.find((p) => p.id === panelId)
    if (!scene || !panel) return null
    return { item: panel as unknown as Item, kind, fixed: !!scene.card?.owner?.lock.includes('edit'), locked: false, duration: scene.duration }
  }
  const l = locate(a, parseRef(key))
  if (!l) return null
  return { item: l.clip as unknown as Item, kind, fixed: !!l.scene.card?.owner?.lock.includes('edit'), locked: false, duration: l.clip.duration, mediaId: l.clip.sourceId }
}

// ---- What a source offers ----

const kfProps = (g: AttrGroupDef, kind: AttrKind): KfProp[] => (g.kf ?? []).filter((p) => KF_ALLOWED[kind].includes(p))

/** Groups the source actually has something in, in registry order (nothing the source lacks is offered). */
export function presentGroups(src: Item, kind: AttrKind): AttrGroupDef[] {
  return attrGroups(kind).filter((g) => {
    if (g.present?.(src, kind)) return true
    return kfProps(g, kind).some((p) => (src.kf?.[p]?.length ?? 0) > 0)
  })
}

/** Keys of `keys` (item-local) cut to an item `duration` long; the value at the end is kept as one last key. */
export function rebaseKeys(keys: readonly Keyframe[], duration: number): Keyframe[] {
  if (!Number.isFinite(duration) || keys.every((k) => k.t <= duration + KEY_EPS)) return keys.map((k) => ({ ...k, e: { ...k.e } }))
  const kept = keys.filter((k) => k.t <= duration + KEY_EPS).map((k) => ({ ...k, e: { ...k.e } }))
  const end = Math.max(0, duration)
  if (!kept.length || kept[kept.length - 1].t < end - KEY_EPS) kept.push({ t: end, v: sampleKeys(keys, end, keys[0].v), e: { k: 'linear' } })
  return kept
}

// ---- Planning and applying ----

export interface PasteTarget {
  key: string
  /** Groups that will be applied to it. */
  groups: AttrGroup[]
}
export interface PastePlan {
  targets: PasteTarget[]
  skipped: { key: string; why: string }[]
}

interface PasteEnv {
  arrangement: Arrangement
  media: readonly Pick<MediaItem, 'id' | 'kind'>[]
  fps: number
}

const mediaKind = (env: PasteEnv, id: string | null | undefined): string | undefined => (id ? env.media.find((m) => m.id === id)?.kind : undefined)

/** Which chosen groups each target takes, and which targets are skipped (with the reason). Nothing is changed. */
export function planPaste(env: PasteEnv, kind: AttrKind, sourceKey: string, targetKeys: readonly string[], chosen: readonly AttrGroup[]): PastePlan | { error: string } {
  const src = findAttrItem(env.arrangement, kind, sourceKey)
  if (!src) return { error: 'The copied item is no longer there.' }
  const offered = presentGroups(src.item, kind).map((g) => g.id)
  const use = chosen.filter((id) => offered.includes(id))
  const plan: PastePlan = { targets: [], skipped: [] }
  const seen = new Set<string>()
  for (const key of targetKeys) {
    if (seen.has(key)) continue
    seen.add(key)
    if (key === sourceKey) {
      plan.skipped.push({ key, why: 'It is the item the attributes were copied from.' })
      continue
    }
    const dst = findAttrItem(env.arrangement, kind, key)
    if (!dst) {
      plan.skipped.push({ key, why: 'It is not the same kind of item, or is no longer there.' })
      continue
    }
    if (dst.fixed) {
      plan.skipped.push({ key, why: 'Its scene is kept fixed by the app.' })
      continue
    }
    if (dst.locked) {
      plan.skipped.push({ key, why: 'It is locked.' })
      continue
    }
    const target: AttrTarget = { kind, media: mediaKind(env, dst.mediaId), fps: env.fps }
    const take: AttrGroup[] = []
    let why = use.length ? '' : 'No attribute is chosen.'
    for (const id of use) {
      const g = groups.find((x) => x.id === id)!
      const bad = g.refuse?.(dst.item, target) ?? null
      if (bad) why = bad
      else take.push(id)
    }
    // A speed change must also be a legal one for this clip (reverse limit).
    if (kind === 'clip' && take.includes('speed')) {
      const s = src.item
      const bad = speedRefusal(
        dst.item as unknown as ClipInstance,
        {
          speed: (s.speed as number | undefined) ?? 1,
          reverse: !!s.reverse,
          conform: !!(s as { conform?: boolean }).conform
        },
        env.media.find((m) => m.id === dst.mediaId) as MediaItem | undefined
      )
      if (bad) {
        take.splice(take.indexOf('speed'), 1)
        why = bad
      }
    }
    if (take.length) plan.targets.push({ key, groups: take })
    else plan.skipped.push({ key, why: why || 'Nothing to apply.' })
  }
  return plan
}

/** Applies a plan to a (draft) arrangement; returns how many targets changed. Settles clip lengths when a speed changed them. */
export function pasteAttributes(env: PasteEnv, kind: AttrKind, sourceKey: string, plan: PastePlan): number {
  const src = findAttrItem(env.arrangement, kind, sourceKey)
  if (!src) return 0
  let lengthChanged = false
  for (const t of plan.targets) {
    const dst = findAttrItem(env.arrangement, kind, t.key)
    if (!dst) continue
    const target: AttrTarget = { kind, media: mediaKind(env, dst.mediaId), fps: env.fps }
    const defs = t.groups.map((id) => groups.find((g) => g.id === id)).filter((g): g is AttrGroupDef => !!g)
    // Speed first: it can change the length the keys are cut to.
    for (const g of [...defs].sort((a, b) => Number(b.id === 'speed') - Number(a.id === 'speed'))) if (g.copy?.(src.item, dst.item, target)) lengthChanged = true
    const props = new Set(defs.flatMap((g) => kfProps(g, kind)))
    if (props.size) {
      const duration = kind === 'clip' ? ((dst.item.duration as number | undefined) ?? dst.duration) : dst.duration
      const map: KeyframeMap = { ...(cloneKeyframes(dst.item.kf) ?? {}) }
      for (const p of props) {
        const from = src.item.kf?.[p]
        const keys = from?.length ? cleanKeys(p, rebaseKeys(from, duration)) : []
        if (keys.length) map[p] = keys
        else delete map[p]
      }
      if (Object.keys(map).length) dst.item.kf = map
      else delete dst.item.kf
    }
  }
  if (lengthChanged) settleEdits(env.arrangement, env.fps)
  if (plan.targets.length) env.arrangement.edited = true
  return plan.targets.length
}
