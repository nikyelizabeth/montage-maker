import { normalizePanels } from '../project'
import { audioDuration, clipFilter, itemDuration, rng } from '../timeline'
import { DEFAULT_AUTO_LAYOUT, type AutoLayout, type MediaItem, type PanelConfig, type RenderSettings } from '../types'
import { clipId, panelId, sceneId } from './ids'
import { clampPanels, fixedLayout, gridForCount, panelCount, panelRects, parseResolution, templateById } from './layouts'
import type { Arrangement, ClipInstance, LayoutRef, Recipe, Scene, ScenePanel } from './model'

const MIN_CLIP = 0.1
const SLIVER = 0.05
const MIN_SCENE = 0.5

export interface LayoutChoice {
  id: string
  layout: LayoutRef
  n: number
  /** Share of the template's panels that are wider than tall at the current output size. */
  wide: number
}

export const autoOptions = (s: RenderSettings): AutoLayout => ({ ...DEFAULT_AUTO_LAYOUT, ...(s.autoLayout ?? {}) })

/** Templates automatic layouts may use, within the panel-count limits (the fixed layout when none qualify). */
export function autoChoices(s: RenderSettings): LayoutChoice[] {
  const o = autoOptions(s)
  const [W, H] = parseResolution(s.resolution)
  const lo = clampPanels(o.minPanels)
  const hi = Math.max(lo, clampPanels(o.maxPanels))
  const list: Omit<LayoutChoice, 'wide'>[] = []
  for (const id of o.templates) {
    const t = templateById(id)
    if (!t) continue
    const n = panelCount(t.layout)
    if (n >= lo && n <= hi) list.push({ id, layout: t.layout, n })
  }
  if (!list.length) {
    const layout = fixedLayout(s)
    list.push({ id: 'fixed', layout, n: panelCount(layout) })
  }
  return list.map((c) => {
    const rects = panelRects(c.layout, W, H).slice(0, c.n)
    return { ...c, wide: rects.filter((r) => r.w >= r.h).length / Math.max(1, rects.length) }
  })
}

/** Media in order, optionally starting over when it runs out. */
class Feed {
  private i = 0
  private list: MediaItem[]
  private cycle: boolean
  constructor(list: MediaItem[], cycle: boolean) {
    this.list = list
    this.cycle = cycle
  }
  get done(): boolean {
    return !this.list.length || (!this.cycle && this.i >= this.list.length)
  }
  next(): MediaItem | null {
    if (this.done) return null
    return this.list[this.i++ % this.list.length]
  }
  peek(n: number): MediaItem[] {
    const out: MediaItem[] = []
    for (let k = 0; k < n && (this.cycle || this.i + k < this.list.length) && this.list.length; k++) out.push(this.list[(this.i + k) % this.list.length])
    return out
  }
}

function pick(choices: LayoutChoice[], o: AutoLayout, rand: () => number, upcoming: (n: number) => MediaItem[], avoid: string | null): LayoutChoice {
  const pool = choices.length > 1 && avoid ? choices.filter((c) => c.id !== avoid) : choices
  const weights = pool.map((c) => {
    if (o.orientation === 'landscape') return 1 + 3 * c.wide
    if (o.orientation === 'portrait') return 1 + 3 * (1 - c.wide)
    if (o.orientation === 'match') {
      const items = upcoming(c.n)
      if (!items.length) return 1
      const wideItems = items.filter((m) => m.width >= m.height).length / items.length
      return 1 + 3 * (1 - Math.abs(wideItems - c.wide))
    }
    return 1
  })
  let r = rand() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r <= 0) return pool[i]
  }
  return pool[pool.length - 1]
}

interface Carry {
  item: MediaItem
  in: number
  rest: number
}

interface DraftClip {
  item: MediaItem | null
  start: number
  duration: number
  hold: number
  in: number
  filter: ClipInstance['filter']
}

interface FillResult {
  lanes: DraftClip[][]
  /** Scene length actually covered (shorter than asked when the media ran out). */
  length: number
  carry: (Carry | null)[]
}

/**
 * Fills `n` panel lanes for up to `len` seconds from the feed. Items go to the panel that is
 * furthest behind (independent timing) or one per panel per step (synced), so panels stay level.
 */
function fillScene(
  n: number,
  len: number,
  feed: Feed,
  s: RenderSettings,
  cfgs: PanelConfig[],
  scale: number,
  carryIn: (Carry | null)[],
  continueClips: boolean,
  filterIndex: { k: number }
): FillResult {
  const lanes: DraftClip[][] = Array.from({ length: n }, () => [])
  const t = Array(n).fill(0)
  const carry: (Carry | null)[] = Array(n).fill(null)
  const durOf = (it: MediaItem, i: number): number => Math.max(MIN_CLIP, itemDuration(it, s, cfgs[i]) * scale)
  const place = (i: number, item: MediaItem, d: number, inPoint: number): void => {
    const room = len - t[i]
    const dur = Math.min(d, room)
    if (dur < SLIVER && lanes[i].length) {
      lanes[i][lanes[i].length - 1].duration += dur
      t[i] = len
      return
    }
    lanes[i].push({ item, start: t[i], duration: dur, hold: 0, in: inPoint, filter: clipFilter(filterIndex.k++, s) })
    if (dur < d - 1e-6 && continueClips && item.kind !== 'image' && d - dur >= SLIVER) carry[i] = { item, in: inPoint + dur, rest: d - dur }
    t[i] += dur
  }
  for (let i = 0; i < n; i++) {
    const c = carryIn[i]
    if (c) place(i, c.item, c.rest, c.in)
  }
  if (s.panelTiming === 'independent') {
    for (;;) {
      let i = -1
      for (let j = 0; j < n; j++) if (t[j] < len - 1e-9 && (i < 0 || t[j] < t[i] - 1e-9)) i = j
      if (i < 0) break
      const it = feed.next()
      if (!it) break
      place(i, it, durOf(it, i), 0)
    }
  } else {
    // Synced (cascade and random stagger act as synced here): every panel switches at once.
    // Carried-over clips end at different times; the first shared step starts after the longest.
    let at = Math.max(0, ...t)
    for (let i = 0; i < n; i++) {
      if (t[i] >= at) continue
      const last = lanes[i][lanes[i].length - 1]
      if (last) last.duration += at - t[i]
      else lanes[i].push({ item: null, start: 0, duration: at, hold: 0, in: 0, filter: 'none' })
      t[i] = at
    }
    while (at < len - 1e-9 && !feed.done) {
      const step: (MediaItem | null)[] = []
      for (let i = 0; i < n; i++) step.push(t[i] <= at + 1e-9 ? feed.next() : null)
      const slot = Math.max(MIN_CLIP, ...step.map((it, i) => (it ? durOf(it, i) : 0)))
      step.forEach((it, i) => {
        if (it) {
          t[i] = at
          place(i, it, slot, 0)
        }
      })
      at = Math.min(len, at + slot)
    }
  }
  return { lanes, length: Math.min(len, Math.max(0, ...t)), carry }
}

/** Panels that ran out before the scene's end: loop their own clips, freeze, or go black. */
function finishLanes(lanes: DraftClip[][], length: number, s: RenderSettings): void {
  for (const lane of lanes) {
    let end = lane.length ? lane[lane.length - 1].start + lane[lane.length - 1].duration : 0
    if (end >= length - 1e-6) {
      // Trim anything past the scene's end.
      while (lane.length && lane[lane.length - 1].start >= length - 1e-6) lane.pop()
      const last = lane[lane.length - 1]
      if (last) last.duration = Math.min(last.duration, length - last.start)
      continue
    }
    if (!lane.length || s.unevenMode === 'black') {
      lane.push({ item: null, start: end, duration: length - end, hold: 0, in: 0, filter: 'none' })
      continue
    }
    if (s.unevenMode === 'loop') {
      const own = lane.slice()
      for (let k = 0; end < length - 1e-6; k++) {
        const src = own[k % own.length]
        // A clip carried over from the previous scene repeats as the whole clip from its start.
        const full = src.duration + src.in
        const d = Math.min(full, length - end)
        if (d < SLIVER) {
          lane[lane.length - 1].duration += d
          break
        }
        lane.push({ ...src, start: end, duration: d, hold: 0, in: 0 })
        end += d
      }
      continue
    }
    const last = lane[lane.length - 1]
    last.hold += length - end
    last.duration += length - end
  }
}

function toScene(index: number, start: number, length: number, layout: LayoutRef, lanes: DraftClip[][], cfgs: PanelConfig[]): Scene {
  const id = sceneId(index)
  const panels: ScenePanel[] = lanes.map((lane, i) => {
    const pid = panelId(i)
    return {
      id: pid,
      index: i,
      mirrorOf: null,
      flip: cfgs[i]?.flip ?? 'none',
      offset: 0,
      length,
      clips: lane.map((c, k) => ({
        id: `${id}.${clipId(pid, k)}`,
        sourceId: c.item?.id ?? null,
        start: c.start,
        duration: c.duration,
        hold: c.hold,
        filter: c.filter,
        ...(c.in > 0 ? { in: c.in } : {})
      })),
      itemCount: new Set(lane.filter((c) => c.item).map((c) => c.item!.id)).size,
      passLength: lane.reduce((n, c) => n + c.duration, 0)
    }
  })
  return { id, start, duration: length, layout, panels }
}

/**
 * Automatic layouts: a sequence of scenes, each with a template from the allowed set, filled with
 * the library in order. With music deciding the length, scenes split the music evenly; otherwise
 * scenes run until every item has been shown once.
 */
export function autoArrangement(media: MediaItem[], r: Recipe, seed: number): Omit<Arrangement, 'generatedFrom' | 'edited'> {
  const s = r.render
  const o = autoOptions(s)
  const choices = autoChoices(s)
  const rand = rng(seed)
  const maxN = Math.max(...choices.map((c) => c.n))
  const cfgs = normalizePanels(r.panels, maxN)
  const usable = media.filter((m) => !m.missing)
  const audioLen = audioDuration(r.audio)
  const sceneLen = Math.max(MIN_SCENE, o.sceneLength || DEFAULT_AUTO_LAYOUT.sceneLength)
  const byMusic = audioLen > 0 && usable.length > 0 && s.lengthMode !== 'media'
  const feed = new Feed(usable, byMusic)
  const filterIndex = { k: 0 }
  const scenes: Scene[] = []
  let carry: (Carry | null)[] = []
  let prev: string | null = null
  let fixed: LayoutChoice | null = null
  const choose = (): LayoutChoice => {
    if (o.geometry === 'fixed') return (fixed ??= pick(choices, o, rand, (n) => feed.peek(n), null))
    // Near the end of the library, prefer templates the remaining items can fill.
    const left = feed.peek(maxN).length + carry.filter((x) => x).length
    const fits = choices.filter((c) => c.n <= left)
    // Too few items for any allowed template: an even grid of exactly that many panels.
    const end = (): LayoutChoice => {
      const exact: Record<number, LayoutRef> = {
        1: { kind: 'grid', cols: 1, rows: 1 },
        2: { kind: 'grid', cols: 2, rows: 1 },
        3: { kind: 'grid', cols: 3, rows: 1 },
        5: templateById('2-3')!.layout
      }
      const layout = exact[left] ?? gridForCount(left)
      return { id: 'end', layout, n: panelCount(layout), wide: 0 }
    }
    const pool = fits.length ? fits : left > 0 ? [end()] : [choices.reduce((a, b) => (b.n < a.n ? b : a))]
    const c = pick(pool, o, rand, (n) => feed.peek(n), prev)
    prev = c.id
    return c
  }
  const passSeconds = usable.reduce((n, m) => n + Math.max(MIN_CLIP, itemDuration(m, s, cfgs[0])), 0)

  if (byMusic) {
    const count = Math.max(1, Math.round(audioLen / sceneLen))
    const plan = Array.from({ length: count }, () => choose())
    const panelSeconds = plan.reduce((n, c) => n + (audioLen / count) * c.n, 0)
    const scale = s.lengthMode === 'audio' && passSeconds > 0 ? panelSeconds / passSeconds : 1
    let start = 0
    plan.forEach((c, i) => {
      const end = i === count - 1 ? audioLen : ((i + 1) * audioLen) / count
      const len = end - start
      const f = fillScene(c.n, len, feed, s, cfgs, scale, carry, o.continueClips, filterIndex)
      finishLanes(f.lanes, len, s)
      scenes.push(toScene(i, start, len, c.layout, f.lanes, cfgs))
      carry = f.carry
      start = end
    })
    return { scenes, duration: audioLen, mediaDuration: passSeconds / Math.max(1, avgPanels(plan)), audioDuration: audioLen, unusedCount: 0 }
  }

  let start = 0
  while (!feed.done || carry.some((c) => c)) {
    const c = choose()
    const f = fillScene(c.n, sceneLen, feed, s, cfgs, 1, carry, o.continueClips, filterIndex)
    const len = feed.done && !f.carry.some((x) => x) ? f.length : sceneLen
    if (len < SLIVER && scenes.length) break
    finishLanes(f.lanes, len, s)
    scenes.push(toScene(scenes.length, start, len, c.layout, f.lanes, cfgs))
    carry = f.carry
    start += len
    if (scenes.length >= 10000) break
  }
  if (!scenes.length) {
    const c = choose()
    scenes.push(toScene(0, 0, 0, c.layout, Array.from({ length: c.n }, () => []), cfgs))
  }
  return { scenes, duration: start, mediaDuration: start, audioDuration: audioLen, unusedCount: 0 }
}

const avgPanels = (plan: LayoutChoice[]): number => plan.reduce((n, c) => n + c.n, 0) / Math.max(1, plan.length)

/**
 * Picks a new layout for each selected scene and redistributes that scene's own media across its
 * panels. Scene timing and the other scenes stay as they are. The result counts as a hand edit.
 */
export function regenerateScenes(r: Recipe, a: Arrangement, ids: Set<string>, seed: number): Arrangement {
  const s = r.render
  const o = autoOptions(s)
  const choices = autoChoices(s)
  const rand = rng(seed)
  const byId = new Map(r.media.map((m) => [m.id, m]))
  const filterIndex = { k: seed % 997 }
  const scenes = a.scenes.map((sc) => {
    if (!ids.has(sc.id)) return sc
    const clips = sc.panels.flatMap((p) => p.clips.map((c) => ({ c, p: p.index }))).sort((x, y) => x.c.start - y.c.start || x.p - y.p)
    const seen = new Set<string>()
    const items: MediaItem[] = []
    for (const { c } of clips) {
      const m = c.sourceId ? byId.get(c.sourceId) : undefined
      if (m && !seen.has(m.id)) {
        seen.add(m.id)
        items.push(m)
      }
    }
    const current = choices.find((c) => JSON.stringify(c.layout) === JSON.stringify(sc.layout))?.id ?? null
    const feed = new Feed(items, true)
    const c = pick(choices, o, rand, (n) => feed.peek(n), current)
    const cfgs = normalizePanels(r.panels, c.n)
    const f = fillScene(c.n, sc.duration, feed, s, cfgs, 1, [], false, filterIndex)
    finishLanes(f.lanes, sc.duration, s)
    const next = toScene(0, sc.start, sc.duration, c.layout, f.lanes, cfgs)
    // Fresh clip ids, so the preview never mistakes a new clip for the one it replaced.
    const tag = `${sc.id}r${(seed >>> 0).toString(36).slice(-4)}`
    return {
      ...next,
      id: sc.id,
      panels: next.panels.map((p) => ({ ...p, clips: p.clips.map((cl, k) => ({ ...cl, id: `${tag}.${clipId(p.id, k)}` })) }))
    }
  })
  return { ...a, scenes, edited: true }
}
