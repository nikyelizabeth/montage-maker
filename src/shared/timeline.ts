import type { FilterStep } from './montage/effects'
import type { DynamicLook } from './montage/filters'
import type { KeyframeMap } from './montage/keyframes'
import { normalizePanels } from './project'
import type {
  AudioTrack,
  FilterName,
  Flip,
  Layout,
  MediaItem,
  PanelConfig,
  RenderSettings,
  Transition,
  UnevenMode
} from './types'

export interface Clip {
  /** Null is a black filler clip. */
  item: MediaItem | null
  start: number
  duration: number
  /** Trailing seconds of `duration` spent frozen on the item's last frame. */
  hold: number
  /** Always 'none' from project version 4: see `look`. */
  filter: FilterName
  /** The clip's resolved filters, in order (from `effectiveArrangement`). */
  look?: FilterStep[]
  /** Rapid-flashing filters (from `effectiveArrangement`). */
  dynamic?: DynamicLook
  /** Seconds into the source where playback starts. */
  in?: number
  /** Mirrors the clip inside its panel. */
  flip?: Flip
  /** Part of the source picture to use, 0..1. */
  crop?: { x: number; y: number; w: number; h: number }
  /**
   * CM-6 per-shot focus for vertical / square reframe (from ClipInstance).
   * Used only when planScene runs with a reframe aspect; ignored by centre-crop Also-make.
   */
  aspectFocus?: Partial<Record<'9:16' | '1:1', { x: number; y: number }>>
  /** How this clip takes over from the one before it (unset: the default). */
  transition?: Transition
  /** The clip's picture keyframes (position, scale, rotation, opacity, crop; times from the clip's start; see `kfVisual.ts`). */
  kf?: KeyframeMap
  /** Speed, reverse, freeze and sound of the clip (see `montage/speed.ts`). */
  speed?: number
  /** SF-1 speed ramp keys (see `montage/speed.ts`). */
  ramp?: Array<{ t: number; speed: number }>
  /** High-fps conform flag (see `montage/conform.ts`); allows speed below 0.25. */
  conform?: boolean
  reverse?: boolean
  freeze?: boolean
  /** Boomerang leg in seconds of source (see `montage/speed.ts`). */
  boomerang?: number
  muteAudio?: boolean
  /** Disabled clips project as black fillers (`item: null`) and stay silent. */
  disabled?: boolean
  /**
   * Built-in generator (CE-generators) when `item` is null. Older builds ignore it.
   * See `montage/generators.ts`.
   */
  generator?: import('./montage/generators').ClipGenerator
}

export interface Lane {
  panel: number
  /** Set when this panel shows another panel's lane. */
  mirrorOf: number | null
  flip: Flip
  /** Seconds trimmed from the start of the (source) lane, which makes the panel run ahead. */
  offset: number
  /** Length the clips cover; at least videoDuration + offset. Zero for mirrors. */
  length: number
  clips: Clip[]
  itemCount: number
  /** Length of one pass through the panel's media before fitting. */
  passLength: number
  /** The panel's opacity in its scene, 0..1, only when below fully shown (see `panelOpacity.ts`). */
  opacity?: number
  /** Stacking position in the scene (see `panelLook.ts`); unset: list order. */
  z?: number
  /** Border, rounded corners and shadow of the panel in the scene (see `panelLook.ts`); unset: none. */
  /** Background behind the panel's picture in the scene (see `panelBackground.ts`); unset: the montage background. */
  bg?: { color?: string; media?: string; a?: number }
  edges?: { border?: { w: number; color: string; a?: number }; radius?: number; shadow?: { dx: number; dy: number; blur: number; color: string; a?: number } }
}

export interface Timeline {
  lanes: Lane[]
  /** Video length from media alone (longest or shortest panel). */
  mediaDuration: number
  audioDuration: number
  videoDuration: number
  /** Unassigned items that no Auto panel can take. */
  unusedCount: number
}

const MIN_CLIP = 0.1
const SLIVER = 0.05

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function itemDuration(item: MediaItem, s: RenderSettings, p?: PanelConfig): number {
  if (item.durationOverride != null && item.durationOverride > 0) return item.durationOverride
  switch (item.kind) {
    case 'image':
    case 'model3d':
      return p?.photoDuration ?? s.photoDuration
    case 'gif':
      if ((p?.gifUseNatural ?? s.gifUseNatural) && item.naturalDuration) {
        return Math.max(item.naturalDuration, s.gifMinDuration)
      }
      return p?.gifDuration ?? s.gifDuration
    case 'video':
      if ((p?.videoUseNatural ?? s.videoUseNatural) && item.naturalDuration) return item.naturalDuration
      return p?.videoDuration ?? s.videoDuration
  }
}

export function audioDuration(audio: AudioTrack[]): number {
  return audio.reduce((sum, t) => sum + (t.duration || 0), 0)
}

/** Grid of the original layout picker (turned sideways for portrait); other counts get a near-square grid. */
export function panelGrid(layout: Layout | number, w: number, h: number): { cols: number; rows: number } {
  const portrait = h > w
  switch (layout) {
    case 1:
      return { cols: 1, rows: 1 }
    case 2:
      return portrait ? { cols: 1, rows: 2 } : { cols: 2, rows: 1 }
    case 3:
      return portrait ? { cols: 1, rows: 3 } : { cols: 3, rows: 1 }
    case 4:
      return { cols: 2, rows: 2 }
    case 8:
      return portrait ? { cols: 2, rows: 4 } : { cols: 4, rows: 2 }
    default: {
      const long = Math.ceil(Math.sqrt(layout))
      const short = Math.ceil(layout / long)
      return portrait ? { cols: short, rows: long } : { cols: long, rows: short }
    }
  }
}

/** Resolves each panel's mirror source; invalid mirrors (self, chained, out of range) act as Auto. */
export function resolveMirrors(cfgs: PanelConfig[], n: number): (number | null)[] {
  return cfgs.slice(0, n).map((c, i) =>
    c.source === 'mirror' && c.mirrorOf !== i && c.mirrorOf < n && cfgs[c.mirrorOf]?.source !== 'mirror'
      ? c.mirrorOf
      : null
  )
}

export function shuffle<T>(list: T[], rand: () => number = Math.random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export interface LaneLists {
  cfgs: PanelConfig[]
  mirrorOf: (number | null)[]
  /** Panels with a lane of their own. */
  real: number[]
  /** Each panel's items in play order (shuffled when the panel asks). */
  lists: MediaItem[][]
  unusedCount: number
}

/**
 * Which items each panel of a fixed layout plays, in order: the generator's assignment (also used
 * to continue a lane when a scene is stretched, `stretch.ts`). Shuffles draw from `rand`.
 */
export function laneLists(media: MediaItem[], panels: PanelConfig[], s: RenderSettings, rand: () => number): LaneLists {
  const n = s.layout
  const cfgs = normalizePanels(panels, n).slice(0, n)
  const mirrorOf = resolveMirrors(cfgs, n)
  const real = cfgs.map((_, i) => i).filter((i) => mirrorOf[i] === null)
  const autoPanels = real.filter((i) => cfgs[i].source !== 'assigned')

  const lists: MediaItem[][] = cfgs.map(() => [])
  let next = 0
  let unusedCount = 0
  for (const item of media) {
    const targets = item.panels.filter((p) => p < n && mirrorOf[p] === null)
    if (targets.length) targets.forEach((p) => lists[p].push(item))
    else if (autoPanels.length) lists[autoPanels[next++ % autoPanels.length]].push(item)
    else unusedCount++
  }
  for (const i of real) if (cfgs[i].shuffle) lists[i] = shuffle(lists[i], rand)
  return { cfgs, mirrorOf, real, lists, unusedCount }
}

export function buildTimeline(
  media: MediaItem[],
  audio: AudioTrack[],
  panels: PanelConfig[],
  s: RenderSettings,
  seed = 1
): Timeline {
  const rand = rng(seed)
  const { cfgs, mirrorOf, real, lists, unusedCount } = laneLists(media, panels, s, rand)
  const durs = lists.map((list, i) => list.map((it) => Math.max(itemDuration(it, s, cfgs[i]), MIN_CLIP)))

  const synced = s.panelTiming !== 'independent'
  const slotCount = Math.max(0, ...real.map((i) => lists[i].length))
  const slots = Array.from({ length: slotCount }, (_, k) => Math.max(MIN_CLIP, ...real.map((i) => durs[i][k] ?? 0)))
  const durAt = (i: number, k: number): number =>
    synced ? slots[k % slotCount] : durs[i][k % lists[i].length]
  const passLength = (i: number): number => {
    let sum = 0
    for (let k = 0; k < lists[i].length; k++) sum += durAt(i, k)
    return sum
  }

  const passes = real.filter((i) => lists[i].length > 0).map(passLength)
  const mediaDuration = passes.length ? (s.videoEnd === 'shortest' ? Math.min(...passes) : Math.max(...passes)) : 0
  const audioLen = audioDuration(audio)

  let total = mediaDuration
  let fill: UnevenMode = s.unevenMode
  if (audioLen > 0 && mediaDuration > 0 && s.lengthMode !== 'media') {
    total = audioLen
    fill = s.lengthMode === 'audio' ? 'stretch' : 'loop'
  }

  // Stagger: higher panels run further ahead so panel 1 switches first.
  const allDurs = durs.flat()
  const avgSlot = synced && slotCount ? slots.reduce((a, b) => a + b, 0) / slotCount : allDurs.reduce((a, b) => a + b, 0) / (allDurs.length || 1)
  const stagger = (i: number): number => {
    const r = real.indexOf(i)
    if (s.panelTiming === 'cascade') return ((real.length - 1 - r) * avgSlot) / real.length
    if (s.panelTiming === 'random') return rand() * avgSlot
    return 0
  }
  const ownOffset = cfgs.map((c, i) => (mirrorOf[i] === null ? stagger(i) : 0) + Math.max(0, c.offset || 0))
  const trim = cfgs.map((_, i) => (mirrorOf[i] === null ? ownOffset[i] : ownOffset[mirrorOf[i]!] + ownOffset[i]))

  const fillLane = (i: number, length: number): Clip[] => {
    const list = lists[i]
    if (length <= 0) return []
    if (!list.length) return [{ item: null, start: 0, duration: length, hold: 0, filter: 'none' }]
    const pass = passLength(i)
    const scale = fill === 'stretch' && pass > 0 ? length / pass : 1
    const clips: Clip[] = []
    let t = 0
    for (let k = 0; t < length - 0.001; k++) {
      const rest = length - t
      if (k >= list.length && fill !== 'loop') {
        if (fill === 'hold') {
          clips[clips.length - 1].duration += rest
          clips[clips.length - 1].hold += rest
        } else if (fill === 'black') {
          clips.push({ item: null, start: t, duration: rest, hold: 0, filter: 'none' })
        } else {
          clips[clips.length - 1].duration += rest
        }
        break
      }
      const d = Math.min(durAt(i, k) * scale, rest)
      if (d < SLIVER && clips.length) {
        clips[clips.length - 1].duration += d
        break
      }
      clips.push({ item: list[k % list.length], start: t, duration: d, hold: 0, filter: 'none' })
      t += d
    }
    return clips
  }

  const lanes: Lane[] = cfgs.map((c, i) => {
    const src = mirrorOf[i]
    if (src !== null) {
      return {
        panel: i,
        mirrorOf: src,
        flip: c.flip,
        offset: trim[i],
        length: 0,
        clips: [],
        itemCount: lists[src].length,
        passLength: passLength(src)
      }
    }
    const needed = Math.max(trim[i], ...cfgs.map((_, j) => (mirrorOf[j] === i ? trim[j] : 0)))
    const length = total > 0 ? total + needed : 0
    return {
      panel: i,
      mirrorOf: null,
      flip: c.flip,
      offset: trim[i],
      length,
      clips: fillLane(i, length),
      itemCount: lists[i].length,
      passLength: passLength(i)
    }
  })

  return { lanes, mediaDuration, audioDuration: audioLen, videoDuration: total, unusedCount }
}

export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const sec = Math.floor(seconds % 60)
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m)
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}
