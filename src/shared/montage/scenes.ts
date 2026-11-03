import type { EffectScopes } from './effects'
import { panelId } from './ids'
import { panelCount } from './layouts'
import type { Arrangement, LayoutRef, Scene, ScenePanel, TitleCard } from './model'

/**
 * Scenes the user inserts (plan §1.2, §4): intros, outros, breaks, title cards and empty scenes.
 * They are persisted with the `card` marker (stable 1.2 keeps them in place and shows `card.color`),
 * may hold 0..64 panels of their own, and are never regenerated (`keepCards` copies them whole).
 */

/** Most panels an inserted scene can have (as a generated one). */
export const MAX_SCENE_PANELS = 64

/** Re-times scene starts and the montage length after scenes come or go. */
export function retimeScenes(a: Arrangement): void {
  let t = 0
  for (const s of a.scenes) {
    s.start = t
    t += s.duration
  }
  a.duration = t
}

export function newCardId(a: Arrangement): string {
  let n = 1
  while (a.scenes.some((s) => s.id === `card${n}`)) n++
  return `card${n}`
}

const frames = (seconds: number, fps: number): number => Math.max(1 / fps, Math.round(seconds * fps) / fps)

/** An empty panel of an inserted scene (the user adds media to it). */
export function emptyPanel(index: number): ScenePanel {
  return { id: panelId(index), index, mirrorOf: null, flip: 'none', offset: 0, length: 0, clips: [], itemCount: 0, passLength: 0 }
}

export interface NewScene {
  duration: number
  /** `card.color`: the scene's colour, and the fallback older builds show. */
  color: string
  template?: TitleCard['template']
  /** Shows the montage background unless the scene gets its own (see `TitleCard.inherit`). */
  inherit?: boolean
  /** Empty panels in this layout (unset: none). */
  panels?: LayoutRef
  effects?: EffectScopes
}

const NO_PANELS: LayoutRef = { kind: 'custom', rects: [] }

/** Equal grids offered for an inserted scene's panels (columns × rows). */
export const SCENE_GRIDS: { cols: number; rows: number }[] = [
  { cols: 1, rows: 1 },
  { cols: 2, rows: 1 },
  { cols: 1, rows: 2 },
  { cols: 3, rows: 1 },
  { cols: 2, rows: 2 },
  { cols: 3, rows: 2 },
  { cols: 3, rows: 3 },
  { cols: 4, rows: 3 },
  { cols: 4, rows: 4 }
]

/** A layout an inserted scene can take: up to 64 panels (a grid's cells, or a custom layout's rectangles). */
function sceneLayout(layout: LayoutRef | null | undefined): LayoutRef {
  if (!layout) return NO_PANELS
  const n = panelCount(layout)
  return n >= 1 && n <= MAX_SCENE_PANELS ? layout : NO_PANELS
}

/**
 * Inserts a scene before scene `before` (scenes.length: at the end). Everything after it moves later
 * by its length: later scenes, and overlays and texts timed on the whole montage that start at or
 * after that point. Returns the new scene.
 */
export function insertScene(a: Arrangement, before: number, opts: NewScene, fps: number): Scene {
  const at = Math.max(0, Math.min(a.scenes.length, before))
  const d = frames(opts.duration, fps)
  const time = at < a.scenes.length ? a.scenes[at].start : a.duration
  const card: TitleCard = { color: opts.color, ...(opts.template ? { template: opts.template } : {}), ...(opts.inherit ? { inherit: true } : {}) }
  const layout = sceneLayout(opts.panels)
  const n = panelCount(layout)
  const scene: Scene = {
    id: newCardId(a),
    start: time,
    duration: d,
    layout,
    panels: Array.from({ length: n }, (_, i) => emptyPanel(i)),
    card,
    ...(opts.effects ? { effects: opts.effects } : {})
  }
  a.scenes.splice(at, 0, scene)
  shiftAfter(a, time, d)
  retimeScenes(a)
  return scene
}

/**
 * Copies an inserted scene right after itself (generated scenes are not identity-safe, so they are
 * refused). New scene id; clips get new ids (`<id>@<scene>`) so clip-following overlays stay unambiguous;
 * the scene's texts and overlays are copied to the new scene; panel/overlay links and the app's owner
 * lock are not carried (the copy is independent and editable). Music and the rest of the montage keep
 * their places except that what follows moves later. Returns the copy, or null.
 */
export function duplicateScene(a: Arrangement, id: string): Scene | null {
  const i = a.scenes.findIndex((s) => s.id === id && s.card)
  if (i < 0) return null
  const src = a.scenes[i]
  const copy: Scene = clone(src)
  copy.id = newCardId(a)
  delete copy.card!.owner
  if (copy.name) copy.name = `${copy.name} copy`
  const clipMap = new Map<string, string>()
  for (const p of copy.panels) {
    delete p.link
    for (const c of p.clips) {
      const nid = `${c.id}@${copy.id}`
      clipMap.set(c.id, nid)
      c.id = nid
    }
  }
  const sceneClips = new Set(src.panels.flatMap((p) => p.clips.map((c) => c.id)))
  // Shift first so the copied clip-relative overlays are not moved.
  shiftAfter(a, src.start + src.duration, copy.duration)
  if (a.texts) {
    const own = a.texts.filter((t) => t.scene === id)
    const all = a.texts.slice()
    for (const t of own) all.push({ ...clone(t), id: newTextIdIn(all), scene: copy.id })
    a.texts = all
  }
  if (a.layers) {
    const all = a.layers.slice()
    for (const l of a.layers) {
      const follows = l.target === 'clip' && !!l.clip && sceneClips.has(l.clip) && l.scene === undefined
      if (l.scene !== id && !follows) continue
      const c = clone(l)
      c.id = newLayerIdIn(all)
      delete c.link
      if (l.scene === id) c.scene = copy.id
      if (c.clip && clipMap.has(c.clip)) c.clip = clipMap.get(c.clip)
      all.push(c)
    }
    a.layers = all
  }
  a.scenes.splice(i + 1, 0, copy)
  retimeScenes(a)
  return copy
}

/** Deep copy that also works on immer drafts (project data is plain JSON). */
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

function newTextIdIn(texts: { id: string }[]): string {
  let n = texts.length + 1
  while (texts.some((t) => t.id === `T${n}`)) n++
  return `T${n}`
}

function newLayerIdIn(layers: { id: string }[]): string {
  let n = layers.length + 1
  while (layers.some((l) => l.id === `L${n}`)) n++
  return `L${n}`
}

/** Removes an inserted scene with the texts and overlays that belong to it; what came after moves back. */
export function removeScene(a: Arrangement, id: string): void {
  const i = a.scenes.findIndex((s) => s.id === id && s.card)
  if (i < 0) return
  const scene = a.scenes[i]
  a.scenes.splice(i, 1)
  if (a.texts) {
    a.texts = a.texts.filter((t) => t.scene !== id)
    if (!a.texts.length) delete a.texts
  }
  if (a.layers) {
    a.layers = a.layers.filter((l) => l.scene !== id)
    if (!a.layers.length) delete a.layers
  }
  shiftAfter(a, scene.start + scene.duration, -scene.duration)
  retimeScenes(a)
}

/** Changes an inserted scene's length (whole frames, at least one); what comes after moves by the difference. */
export function setSceneLength(a: Arrangement, id: string, duration: number, fps: number): void {
  const scene = a.scenes.find((s) => s.id === id && s.card)
  if (!scene) return
  const d = frames(duration, fps)
  const delta = d - scene.duration
  if (!delta) return
  shiftAfter(a, scene.start + scene.duration, delta)
  scene.duration = d
  retimeScenes(a)
}

/**
 * Gives an inserted scene the panels of `layout` (null: none). Panels it keeps keep their clips and
 * settings; texts and overlays on panels it loses go with them. False when nothing changed.
 */
export function setScenePanels(a: Arrangement, id: string, layout: LayoutRef | null): boolean {
  const scene = a.scenes.find((s) => s.id === id && s.card)
  const next = sceneLayout(layout)
  if (!scene || JSON.stringify(next) === JSON.stringify(scene.layout)) return false
  const n = panelCount(next)
  scene.layout = next
  scene.panels = Array.from({ length: n }, (_, i) => {
    const kept = scene.panels.find((p) => p.index === i)
    return kept ? { ...kept, mirrorOf: kept.mirrorOf !== null && kept.mirrorOf < n ? kept.mirrorOf : null } : emptyPanel(i)
  })
  const gone = (x: { target: string; scene?: string; panel?: number }): boolean => x.scene === id && x.target === 'panel' && (x.panel ?? 0) >= n
  if (a.texts?.some(gone)) {
    a.texts = a.texts.filter((t) => !gone(t))
    if (!a.texts.length) delete a.texts
  }
  if (a.layers?.some(gone)) {
    a.layers = a.layers.filter((l) => !gone(l))
    if (!a.layers.length) delete a.layers
  }
  return true
}

/** What an inserted scene is called in the interface: Intro, Outro, Break, Title card (made as one) or Inserted scene. */
export function insertedLabel(s: Scene): string {
  const t = s.card?.template
  if (t) return t === 'intro' ? 'Intro' : t === 'outro' ? 'Outro' : 'Break'
  return s.card && !s.card.inherit ? 'Title card' : 'Inserted scene'
}

/** Where an intro goes: after the intros already at the start. */
export function introIndex(a: Arrangement): number {
  let i = 0
  while (i < a.scenes.length && a.scenes[i].card?.template === 'intro') i++
  return i
}

/** Montage-timed overlays and texts starting at or after `time` move by `delta`. */
export function shiftAfter(a: Arrangement, time: number, delta: number): void {
  const e = 1e-6
  for (const l of a.layers ?? []) if (l.scene === undefined && l.start >= time - e) l.start = Math.max(0, l.start + delta)
  for (const t of a.texts ?? []) {
    if (t.scene !== undefined) continue
    if (t.start >= time - e) t.start = Math.max(0, t.start + delta)
    // A repeating text's time range moves with what it covers (scene-based ones follow their scenes anyway).
    const sc = t.schedule
    if (sc?.from !== undefined && sc.from >= time - e) sc.from = Math.max(0, sc.from + delta)
    if (sc?.to !== undefined && sc.to > time + e) sc.to = Math.max(0, sc.to + delta)
  }
}

/**
 * Puts the inserted scenes of `old` back into a freshly generated arrangement at the same places
 * (counted in generated scenes before each), so regenerating never drops them.
 */
export function keepCards(fresh: Arrangement, old: Arrangement | undefined): Arrangement {
  const cards = (old?.scenes ?? []).map((s, i) => ({ s, before: old!.scenes.slice(0, i).filter((x) => !x.card).length })).filter((c) => c.s.card)
  if (!cards.length) return fresh
  const scenes = fresh.scenes.filter((s) => !s.card)
  const out: Scene[] = []
  let k = 0
  for (let i = 0; i <= scenes.length; i++) {
    while (k < cards.length && cards[k].before <= i) out.push({ ...cards[k++].s })
    if (i < scenes.length) out.push(scenes[i])
  }
  const a = { ...fresh, scenes: out }
  retimeScenes(a)
  return a
}

/** True for scenes the app owns with a 'move' lock: they stay at their position. */
const pinned = (s: Scene): boolean => !!s.card?.owner?.lock.includes('move')

/**
 * Moves the scene at `from` so it ends up at index `to` (storyboard reordering). Scenes are re-timed
 * from the start; clips are scene-relative and scene-based texts and overlays follow their scene
 * (they name it). Texts and overlays timed on the whole montage keep their montage times. Scenes the
 * app owns with a 'move' lock are refused and stay pinned at their own index (others shift around
 * them; a target on a pinned slot goes to the next free slot in the travel direction). False when
 * nothing changed.
 */
export function moveScene(a: Arrangement, from: number, to: number): boolean {
  const n = a.scenes.length
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= n) return false
  const dest = Math.max(0, Math.min(n - 1, to))
  if (dest === from || pinned(a.scenes[from])) return false
  const slots: number[] = []
  a.scenes.forEach((s, i) => {
    if (!pinned(s)) slots.push(i)
  })
  const kf = slots.indexOf(from)
  let kd = -1
  if (dest > from) kd = slots.findIndex((p) => p >= dest)
  else for (let k = slots.length - 1; k >= 0; k--) if (slots[k] <= dest) { kd = k; break }
  if (kd < 0 || kd === kf) return false
  const free = slots.map((p) => a.scenes[p])
  const [s] = free.splice(kf, 1)
  free.splice(kd, 0, s)
  slots.forEach((p, k) => {
    a.scenes[p] = free[k]
  })
  retimeScenes(a)
  return true
}

/**
 * Keeps a hand reorder across regenerating: generated scenes whose ids still exist in `old` take the
 * order they had there (new ones keep their slot); inserted scenes are handled by `keepCards`.
 */
export function keepOrder(fresh: Arrangement, old: Arrangement | undefined): Arrangement {
  if (!old) return fresh
  const pos = new Map<string, number>()
  old.scenes.filter((s) => !s.card).forEach((s, i) => pos.set(s.id, i))
  const slots: number[] = []
  fresh.scenes.forEach((s, i) => {
    if (!s.card && pos.has(s.id)) slots.push(i)
  })
  const sorted = slots.map((i) => fresh.scenes[i]).sort((x, y) => pos.get(x.id)! - pos.get(y.id)!)
  if (sorted.every((s, k) => s === fresh.scenes[slots[k]])) return fresh
  const scenes = fresh.scenes.slice()
  slots.forEach((p, k) => {
    scenes[p] = sorted[k]
  })
  const a = { ...fresh, scenes }
  retimeScenes(a)
  return a
}
