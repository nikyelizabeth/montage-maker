import type { Project } from '../types'
import { clipLength, clipPlaces, layerFrames, layerItem } from './layers'
import type { Arrangement, Layer } from './model'
import { sceneFrames } from './resolve'

/**
 * The timeline's Overlays band (plan §5.2, B10): one row per overlay layer, top first like the text
 * band, with the frames it shows and the range it must stay in (its clip, its scene, or the whole
 * montage). Drags change only the layer's `start` and `duration`, so linked copies (which share
 * their look, not their timing) are unaffected.
 */

export interface LayerRow {
  layer: string
  /** Output frames [f0, f1) the layer shows on, or null (its scene or clip is gone). */
  span: { f0: number; f1: number } | null
  /** Frames it can be moved and trimmed within: its clip, its scene, or the montage. Null when gone. */
  limit: { f0: number; f1: number } | null
  /** Last frame a moving picture set to disappear at its end can reach from its start (frames of the clip), or null. */
  clipFrames: number | null
}

/** Rows of the overlay band: the top layer first (the last in the list draws on top). */
export function layerRows(p: Pick<Project, 'layerMedia'>, a: Arrangement, fps: number): LayerRow[] {
  const layers = a.layers ?? []
  if (!layers.length) return []
  const places = clipPlaces(a, fps)
  const total = Math.round(a.duration * fps)
  const out: LayerRow[] = []
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]
    const item = layerItem(p, l)
    let limit: LayerRow['limit'] = null
    if (l.target === 'clip') {
      const at = l.clip ? places.get(l.clip) : undefined
      if (at) limit = { f0: at.f0, f1: Math.min(at.f1, total) }
    } else if (l.scene !== undefined) {
      const scene = a.scenes.find((s) => s.id === l.scene)
      if (scene) {
        const sf = sceneFrames(scene, fps)
        limit = { f0: sf.f0, f1: Math.min(sf.f1, total) }
      }
    } else if (l.target !== 'panel') limit = { f0: 0, f1: total }
    const len = clipLength(l, item)
    const clipF = len !== null && (l.end ?? 'loop') === 'hide' ? Math.max(1, Math.floor(len * fps + 1e-6)) : null
    out.push({ layer: l.id, span: layerFrames(l, a, fps, item, places), limit: limit && limit.f1 > limit.f0 ? limit : null, clipFrames: clipF })
  }
  return out
}

const sec = (frames: number, fps: number): number => Math.round(frames) / fps

/**
 * Dragging a whole overlay by `dt` seconds: its start moves, its length stays, and the bar stays
 * inside its clip, scene or the montage. Null: it can't move (locked, gone, or it fills its range).
 */
export function moveLayer(l: Layer, row: LayerRow, fps: number, dt: number): Partial<Layer> | null {
  if (l.locked || !row.span || !row.limit) return null
  const len = row.span.f1 - row.span.f0
  const room = row.limit.f1 - row.limit.f0 - len
  if (room <= 0) return null
  const s = Math.min(room, Math.max(0, row.span.f0 - row.limit.f0 + Math.round(dt * fps)))
  return { start: sec(s, fps) }
}

/**
 * Dragging an edge of an overlay by `dt` seconds: the start edge moves its start (the end stays),
 * the end edge its length; at least one frame long, never outside its clip, scene or the montage,
 * and a moving picture that disappears at its end can't be made longer than its clip.
 */
export function trimLayer(l: Layer, row: LayerRow, fps: number, edge: 'start' | 'end', dt: number): Partial<Layer> | null {
  if (l.locked || !row.span || !row.limit) return null
  const { f0, f1 } = row.span
  const d = Math.round(dt * fps)
  if (edge === 'end') {
    const max = Math.min(row.limit.f1, row.clipFrames !== null ? f0 + row.clipFrames : Number.POSITIVE_INFINITY)
    const end = Math.min(max, Math.max(f0 + 1, f1 + d))
    return { duration: sec(end - f0, fps) }
  }
  const start = Math.min(f1 - 1, Math.max(row.limit.f0, f0 + d, row.clipFrames !== null ? f1 - row.clipFrames : Number.NEGATIVE_INFINITY))
  return { start: sec(start - row.limit.f0, fps), duration: sec(f1 - start, fps) }
}
