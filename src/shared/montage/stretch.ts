import { itemDuration, laneLists, rng } from '../timeline'
import { normalizePanels } from '../project'
import type { MediaItem, PanelConfig } from '../types'
import { settleEdits } from './edit'
import type { Arrangement, ClipInstance, Recipe, Scene, ScenePanel, StretchFill } from './model'
import { retimeScenes, shiftAfter } from './scenes'

/**
 * Scene stretching in the timeline (D2 backgrounds plan §5.2–5.3): dragging a scene's end edge.
 * Ripple (default) moves everything after the edge; roll gives the time to / takes it from the
 * next scene. A longer scene first shows clips that were cut off at its end, then each panel
 * gets more content by the montage's "When a scene gets longer" setting.
 */

export type { StretchFill }

export const STRETCH_FILLS: { value: StretchFill; label: string }[] = [
  { value: 'more', label: 'Add more media' },
  { value: 'loop', label: 'Repeat' },
  { value: 'hold', label: 'Hold' },
  { value: 'black', label: 'Show background' }
]

const MIN_CLIP = 0.1

/** A clip to add at the end of a lane: an item, played from its start, for this long. */
export interface NextClip {
  item: MediaItem
  seconds: number
}

/**
 * The continuation of each panel's lane in one scene (`continueLane` per panel), worked out lazily
 * from the arrangement as it was when the drag started: a growing drag only adds clips, never reshuffles.
 */
export interface StretchPlan {
  /** Next clips of a panel of a scene, at least `seconds` long in total (null: no sources, e.g. an inserted scene). */
  take(sceneId: string, panel: ScenePanel, seconds: number): NextClip[] | null
}

type Pool = { list: MediaItem[]; cfg: PanelConfig | undefined }

/**
 * The items a panel of a generated scene draws from: the generator's assignment for that panel in
 * a fixed layout (`laneLists`, same shuffle), the whole library in order for automatic layouts.
 */
function panelPool(r: Recipe, panel: ScenePanel, seed: number): Pool {
  if (r.render.autoLayout?.enabled) {
    return { list: r.media.filter((m) => !m.missing), cfg: normalizePanels(r.panels, panel.index + 1)[panel.index] }
  }
  const l = laneLists(r.media, r.panels, r.render, rng(seed))
  return { list: (l.lists[panel.index] ?? []).filter((m) => !m.missing), cfg: l.cfgs[panel.index] }
}

/**
 * The clips that continue `panel`'s lane: its sources after the last one it plays, items the
 * scene doesn't show yet (`used`) first, then around again. Panels sharing one pool (automatic
 * layouts) take turns with the new items, so they don't all show the same one. Deterministic.
 */
export function continueLane(r: Recipe, scene: Scene, panel: ScenePanel, seed: number, used: Set<string>, seconds: number): NextClip[] {
  const { list, cfg } = panelPool(r, panel, seed)
  if (!list.length) return []
  const last = [...panel.clips].reverse().find((c) => c.sourceId && list.some((m) => m.id === c.sourceId))
  const from = last ? list.findIndex((m) => m.id === last.sourceId) + 1 : 0
  const order = list.map((_, k) => list[(from + k) % list.length])
  const fresh = order.filter((m) => !used.has(m.id))
  let mine = fresh
  if (r.render.autoLayout?.enabled) {
    const lanes = scene.panels.filter((p) => p.mirrorOf === null)
    const k = Math.max(0, lanes.indexOf(panel))
    mine = fresh.filter((_, i) => i % lanes.length === k)
  }
  const out: NextClip[] = []
  let total = 0
  const dur = (m: MediaItem): number => Math.max(MIN_CLIP, itemDuration(m, r.render, cfg))
  for (const m of mine) {
    if (total >= seconds) return out
    out.push({ item: m, seconds: dur(m) })
    total += dur(m)
  }
  for (let k = 0; total < seconds; k++) {
    const m = order[k % order.length]
    out.push({ item: m, seconds: dur(m) })
    total += dur(m)
  }
  return out
}

/**
 * A plan for a stretch drag over `a`, the arrangement at drag start (scenes and panels as they
 * were then, whatever the drag has done to the live copy since).
 */
export function planStretch(r: Recipe, a: Arrangement): StretchPlan {
  const cache = new Map<string, NextClip[]>()
  const total = (l: NextClip[] | undefined): number => (l ?? []).reduce((n, c) => n + c.seconds, 0)
  return {
    take(sceneId, live, seconds) {
      const scene = a.scenes.find((s) => s.id === sceneId)
      const panel = scene?.panels.find((p) => p.id === live.id)
      if (!scene || !panel || scene.card) return null
      const key = `${sceneId}/${panel.id}`
      let got = cache.get(key)
      if (!got || total(got) < seconds) {
        const used = new Set<string>()
        for (const p of scene.panels) for (const c of p.clips) if (c.sourceId) used.add(c.sourceId)
        // Asking for more extends the same sequence (it is deterministic), so earlier clips stay.
        got = continueLane(r, scene, panel, r.seed, used, Math.max(seconds, 2 * total(got)))
        cache.set(key, got)
      }
      return got.length ? got : null
    }
  }
}

export interface StretchOptions {
  fps: number
  /** Roll: the next scene gives up or takes the time; nothing else moves. Default: ripple. */
  roll?: boolean
  /** Default 'more'. */
  fill?: StretchFill
  /** The montage's policy for panels that run out ('stretch' acts as 'hold' here). */
  uneven?: 'loop' | 'hold' | 'black' | 'stretch'
  plan?: StretchPlan
}

/** Whether a scene refuses stretching: app-owned scenes (Phase E) keep their length. */
export const stretchLocked = (s: Scene | undefined): boolean => !!s?.card?.owner

/**
 * Stretches scene `sceneId` to `duration` seconds (whole frames, at least one) by moving its end.
 * Mutates `a` and re-times it (`settleEdits`). Returns false when nothing changed or the scene is
 * locked. Roll at the last scene acts as ripple.
 */
export function stretchScene(a: Arrangement, sceneId: string, duration: number, o: StretchOptions): boolean {
  const { fps } = o
  const frame = 1 / fps
  const i = a.scenes.findIndex((s) => s.id === sceneId)
  const scene = a.scenes[i]
  if (!scene || stretchLocked(scene)) return false
  const next = o.roll ? a.scenes[i + 1] : undefined
  if (next && stretchLocked(next)) return false
  let d = Math.max(frame, Math.round(duration * fps) / fps)
  // Roll: the next scene keeps at least one frame.
  if (next) d = Math.min(d, Math.round((scene.duration + next.duration - frame) * fps) / fps)
  const old = scene.duration
  const delta = Math.round((d - old) * fps) / fps
  if (Math.abs(delta) < frame / 2) return false
  const end = scene.start + old
  scene.duration = d
  scene.fixed = true
  keepSceneItems(a, scene.id, old, d, frame)
  if (delta > 0) growLanes(scene, o)
  if (next) {
    const nOld = next.duration
    next.duration = Math.round((nOld - delta) * fps) / fps
    next.fixed = true
    // It starts later (or earlier) in its lanes, so its content stays where it was on the timeline.
    for (const p of next.panels) p.offset = Math.max(0, Math.round((p.offset + delta) * fps) / fps)
    keepSceneItems(a, next.id, nOld, next.duration, frame)
    growLanes(next, o)
  } else shiftAfter(a, end, delta)
  retimeScenes(a)
  settleEdits(a, fps)
  return true
}

/**
 * Texts and overlays of a scene keep their times from its start. One that ended at the old end
 * (within a frame) ends at the new end; one that runs past a shorter scene is cut at its end.
 */
function keepSceneItems(a: Arrangement, id: string, old: number, now: number, frame: number): void {
  const fit = (start: number, len: number): number => {
    const e = start + len
    if (Math.abs(e - old) < frame / 2 || (e > now && start < now)) return Math.max(frame, now - start)
    return len
  }
  for (const t of a.texts ?? []) {
    if (t.scene !== id) continue
    if (t.span !== undefined) t.span = fit(t.start, t.span)
    // A single title filling its scene follows it (as the scene length field always did).
    if (t.blocks.length === 1 && Math.abs(t.perBlock - old) < frame / 2) t.perBlock = now
  }
  for (const l of a.layers ?? []) if (l.scene === id && l.target !== 'clip') l.duration = fit(l.start, l.duration)
}

/** Panels that now fall short of the scene's end get more content (the clips cut off at the end show again by themselves). */
function growLanes(scene: Scene, o: StretchOptions): void {
  const { fps } = o
  const frame = 1 / fps
  const fill = o.fill ?? 'more'
  const uneven = o.uneven === 'stretch' || !o.uneven ? 'hold' : o.uneven
  for (const p of scene.panels) {
    if (p.mirrorOf !== null || !p.clips.length) continue
    const end = p.clips.reduce((t, c) => t + c.duration, 0)
    let short = Math.round((p.offset + scene.duration - end) * fps) / fps
    if (short < frame / 2) continue
    const more = fill === 'more' ? (o.plan?.take(scene.id, p, short) ?? null) : null
    const how = fill === 'more' ? (more ? 'more' : uneven) : fill
    if (how === 'black') continue
    const last = p.clips[p.clips.length - 1]
    if (how === 'hold') {
      last.duration = Math.round((last.duration + short) * fps) / fps
      last.hold = Math.round((last.hold + short) * fps) / fps
      continue
    }
    const ids = new Set(p.clips.map((c) => c.id))
    const id = (base: string): string => {
      let n = 1
      while (ids.has(`${base}${n}`)) n++
      ids.add(`${base}${n}`)
      return `${base}${n}`
    }
    const add = (c: ClipInstance): void => {
      const dur = Math.round(Math.min(c.duration, short) * fps) / fps
      // A last sliver shorter than a frame lengthens the clip before it.
      if (dur < frame / 2) {
        p.clips[p.clips.length - 1].duration = Math.round((p.clips[p.clips.length - 1].duration + short) * fps) / fps
        short = 0
        return
      }
      p.clips.push({ ...c, duration: dur, hold: 0 })
      short = Math.round((short - dur) * fps) / fps
    }
    if (how === 'more') {
      for (const n of more!) {
        if (short < frame / 2) break
        add({ id: id(`${scene.id}.${p.id}.x`), sourceId: n.item.id, start: 0, duration: Math.max(frame, Math.round(n.seconds * fps) / fps), hold: 0, filter: 'none' })
      }
      continue
    }
    // Repeat: the lane's own clips again, each whole from its in point.
    const own = p.clips.slice()
    for (let k = 0; short >= frame / 2 && k < 100000; k++) {
      const src = own[k % own.length]
      const copy = JSON.parse(JSON.stringify(src)) as ClipInstance
      add({ ...copy, id: id(`${src.id.replace(/~r\d+$/, '')}~r`), duration: Math.max(frame, src.duration - src.hold) })
    }
  }
}
