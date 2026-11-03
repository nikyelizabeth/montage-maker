import type { Arrangement, LayoutRef, Scene } from './montage/model'
import { panelLabel } from './montage/panelName'
import { insertedLabel } from './montage/scenes'
import type { PanelConfig } from './types'

/**
 * The Storyboard outline model (derived, never stored): one entry per scene with its panels, the
 * text / background / overlay groups that touch it and the music that overlaps it. Pure; nothing here
 * is written back to the project.
 */

export interface OutlinePanel {
  index: number
  label: string
  clipCount: number
  mirrorOf: number | null
  /** No clips and not a mirror: the panel shows nothing in this scene. */
  empty: boolean
}

export interface OutlineGroups {
  text: number
  backgrounds: number
  overlays: number
}

export interface OutlineScene {
  id: string
  /** Position in the arrangement (0-based). */
  position: number
  name: string
  inserted: boolean
  start: number
  duration: number
  layoutLabel: string
  panelCount: number
  clipCount: number
  emptyPanelCount: number
  panels: OutlinePanel[]
  groups: OutlineGroups
  /** Piece indexes of the music track that sound during this scene (null: no music edit and no tracks). */
  musicRef: { pieces: number[]; from: number; to: number } | null
  /** One line for the collapsed header. */
  summary: string
}

export interface Outline {
  scenes: OutlineScene[]
  /** Project media not used by any clip in the arrangement. */
  unassignedMedia: number
}

export interface OutlineInput {
  arrangement: Arrangement
  panels: PanelConfig[]
  media: { id: string }[]
}

export function layoutLabel(l: LayoutRef): string {
  if (l.kind === 'grid') return l.cols && l.rows ? `${l.cols} x ${l.rows}` : 'No panels'
  if (l.kind === 'custom') return 'Custom'
  return `${l.count} panel${l.count === 1 ? '' : 's'}`
}

/** What a scene is called: its own name, the inserted kind, or "Scene N" (N counts generated scenes only). */
export function sceneName(s: Scene, generatedNumber: number): string {
  if (s.card) return s.name?.trim() || insertedLabel(s)
  return `Scene ${generatedNumber}`
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** The collapsed one-line summary, e.g. "4 panels, 12 clips, 1 text, 1 empty panel". */
export function sceneSummary(o: Pick<OutlineScene, 'panelCount' | 'clipCount' | 'emptyPanelCount' | 'groups'>): string {
  const parts = [plural(o.panelCount, 'panel'), plural(o.clipCount, 'clip')]
  if (o.groups.text) parts.push(plural(o.groups.text, 'text'))
  if (o.groups.backgrounds) parts.push(plural(o.groups.backgrounds, 'background'))
  if (o.groups.overlays) parts.push(plural(o.groups.overlays, 'overlay'))
  if (o.emptyPanelCount) parts.push(plural(o.emptyPanelCount, 'empty panel'))
  return parts.join(', ')
}

/** Start/end of each piece of the edited music track (pieces follow one another; crossfades overlap). */
export function musicSpans(a: Arrangement): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = []
  let t = 0
  for (const m of a.music ?? []) {
    const start = Math.max(0, out.length ? t - (m.crossfade ?? 0) : 0)
    const end = start + m.duration
    out.push({ start, end })
    t = end
  }
  return out
}

const overlaps = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 && b0 < a1

/** Builds the outline. O(scenes + panels + clips + texts + layers + music). */
export function buildOutline(inp: OutlineInput): Outline {
  const a = inp.arrangement
  const used = new Set<string>()
  const clipScene = new Map<string, string>()
  for (const s of a.scenes) for (const p of s.panels) for (const c of p.clips) {
    if (c.sourceId) used.add(c.sourceId)
    clipScene.set(c.id, s.id)
  }
  const textsBy = new Map<string, number>()
  const loose: { start: number; end: number }[] = []
  for (const t of a.texts ?? []) {
    if (t.scene) textsBy.set(t.scene, (textsBy.get(t.scene) ?? 0) + 1)
    else loose.push({ start: t.start, end: t.span === undefined ? Infinity : t.start + t.span })
  }
  const layersBy = new Map<string, number>()
  const looseLayers: { start: number; end: number }[] = []
  for (const l of a.layers ?? []) {
    const sc = l.scene ?? (l.clip ? clipScene.get(l.clip) : undefined)
    if (sc) layersBy.set(sc, (layersBy.get(sc) ?? 0) + 1)
    else looseLayers.push({ start: l.start, end: l.start + l.duration })
  }
  const spans = musicSpans(a)
  const hasTracks = (a.audioDuration ?? 0) > 0

  let generated = 0
  const scenes: OutlineScene[] = a.scenes.map((s, position) => {
    if (!s.card) generated++
    const end = s.start + s.duration
    const panels: OutlinePanel[] = s.panels.map((p) => ({
      index: p.index,
      label: panelLabel(p.index, inp.panels[p.index]),
      clipCount: p.clips.length,
      mirrorOf: p.mirrorOf,
      empty: p.mirrorOf === null && p.clips.length === 0
    }))
    const clipCount = panels.reduce((n, p) => n + p.clipCount, 0)
    const groups: OutlineGroups = {
      text: (textsBy.get(s.id) ?? 0) + loose.filter((x) => overlaps(x.start, x.end, s.start, end)).length,
      backgrounds: (s.bg ?? []).filter((b) => b.source !== null).length,
      overlays: (layersBy.get(s.id) ?? 0) + looseLayers.filter((x) => overlaps(x.start, x.end, s.start, end)).length
    }
    const pieces: number[] = []
    spans.forEach((m, i) => { if (overlaps(m.start, m.end, s.start, end)) pieces.push(i) })
    const musicRef = a.music ? { pieces, from: pieces.length ? Math.max(s.start, spans[pieces[0]].start) : s.start, to: pieces.length ? Math.min(end, spans[pieces[pieces.length - 1]].end) : s.start } : hasTracks ? { pieces: [], from: s.start, to: end } : null
    const o: OutlineScene = {
      id: s.id,
      position,
      name: sceneName(s, generated),
      inserted: !!s.card,
      start: s.start,
      duration: s.duration,
      layoutLabel: layoutLabel(s.layout),
      panelCount: panels.length,
      clipCount,
      emptyPanelCount: panels.filter((p) => p.empty).length,
      panels,
      groups,
      musicRef,
      summary: ''
    }
    o.summary = sceneSummary(o)
    return o
  })
  return { scenes, unassignedMedia: inp.media.filter((m) => !used.has(m.id)).length }
}

/** Outline row geometry (px). A scene row is its header plus, when opened, its sections. */
export const OUTLINE_HEAD_H = 40
export const OUTLINE_SEC_H = 24
export const OUTLINE_PANEL_H = 24
export const OUTLINE_CLIPS_H = 60
export const OUTLINE_NOTE_H = 22
export const OUTLINE_SECTIONS = ['panels', 'text', 'backgrounds', 'overlays'] as const
export type OutlineSection = (typeof OUTLINE_SECTIONS)[number]

/** Open-state keys: the scene itself, a section of it, or one panel's clip strip. */
export const sectionKey = (sceneId: string, section: OutlineSection): string => `${sceneId}|${section}`
export const panelKey = (sceneId: string, index: number): string => `${sceneId}|p${index}`

/** The height of one scene row for the given set of opened keys (see `sectionKey`, `panelKey`). */
export function outlineSceneHeight(s: OutlineScene, open: ReadonlySet<string>): number {
  if (!open.has(s.id)) return OUTLINE_HEAD_H
  let h = OUTLINE_HEAD_H
  if (s.musicRef) h += OUTLINE_NOTE_H
  for (const sec of OUTLINE_SECTIONS) {
    h += OUTLINE_SEC_H
    if (!open.has(sectionKey(s.id, sec))) continue
    if (sec === 'panels') {
      for (const p of s.panels) {
        h += OUTLINE_PANEL_H
        if (p.clipCount > 0 && open.has(panelKey(s.id, p.index))) h += OUTLINE_CLIPS_H
      }
    } else if (s.groups[sec] > 0) h += OUTLINE_NOTE_H
  }
  return h
}

/** Offsets (prefix sums) of variable-height rows: `offsets[i]` is the top of row i, the last entry the total. */
export function rowOffsets(heights: number[]): number[] {
  const out = new Array<number>(heights.length + 1)
  out[0] = 0
  for (let i = 0; i < heights.length; i++) out[i + 1] = out[i] + heights[i]
  return out
}

/**
 * The rows to render for a scroll window: first/last index (inclusive) of rows intersecting
 * `[scrollTop, scrollTop + viewH)` widened by `overscan` px. Empty list: `{ first: 0, last: -1 }`.
 */
export function visibleRange(offsets: number[], scrollTop: number, viewH: number, overscan = 200): { first: number; last: number } {
  const n = offsets.length - 1
  if (n <= 0) return { first: 0, last: -1 }
  const top = Math.max(0, scrollTop - overscan)
  const bottom = scrollTop + viewH + overscan
  // first row whose bottom edge is below `top`
  let lo = 0
  let hi = n - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (offsets[mid + 1] > top) hi = mid
    else lo = mid + 1
  }
  const first = lo
  let last = first
  while (last + 1 < n && offsets[last + 1] < bottom) last++
  return { first, last }
}
