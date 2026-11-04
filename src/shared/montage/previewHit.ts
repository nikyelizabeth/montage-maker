import { CUT } from '../types'
import { refKey, type ClipRef } from './edit'
import { panelRects, type PxRect } from './layouts'
import type { Arrangement, Scene, ScenePanel } from './model'
import { drawOrder } from './panelLook'
import { clipIndexAt, sceneAtFrame, sceneFrames, sourcePanel } from './resolve'
import { joinAt, laneJoins, sceneJoins } from './transitions'

/**
 * What a point on the preview lands on, worked out the way the preview engine draws the frame:
 * the scene (both scenes inside a scene transition), the topmost panel cell under the point
 * (gaps and the gutter hit nothing; in custom layouts later cells cover earlier ones), and the
 * clip of that panel's lane at the frame (both clips inside a clip transition). Mirrored panels
 * resolve to the clip of the panel they show. Pure: nothing is decoded or drawn.
 */

/** A clip a panel shows at the frame. */
export interface HitClip {
  ref: ClipRef
  key: string
  /** `only`: no transition; otherwise which side of a transition it is. */
  role: 'only' | 'outgoing' | 'incoming'
  /** Null for a black filler. */
  sourceId: string | null
  /** Montage seconds where the clip's visible part starts and ends in this scene. */
  from: number
  to: number
}

export interface PanelHit {
  scene: Scene
  sceneIndex: number
  /** Position of the panel in the scene (its cell). */
  cell: number
  panel: ScenePanel
  /** The panel that owns the clips (itself unless it mirrors another). */
  lane: ScenePanel
  /** Cell in output pixels. */
  rect: PxRect
  /** In a scene transition: which scene this is. */
  sceneRole: 'only' | 'outgoing' | 'incoming'
  /** Clips showing, outgoing first; empty when the panel has run out of clips. */
  clips: HitClip[]
  /** The clip the preview is drawing as the main picture (during a transition: the side that plays). */
  active: number
}

const inside = (r: PxRect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h

/** Cell index under (x, y) in output pixels, topmost first; -1 in a gap or outside. */
export function cellAt(rects: PxRect[], x: number, y: number, panels?: { z?: number }[]): number {
  // The topmost cell: last in the stacking order (the list order unless panels carry a z).
  const order = panels ? drawOrder(panels.slice(0, rects.length)) : rects.map((_, i) => i)
  for (let k = order.length - 1; k >= 0; k--) if (inside(rects[order[k]], x, y)) return order[k]
  return -1
}

/** The scenes on screen at an output frame, the one playing first, with the frame inside each. */
export function scenesAt(a: Arrangement, fps: number, frame: number): { index: number; local: number; role: PanelHit['sceneRole'] }[] {
  const at = sceneAtFrame(a, frame, fps)
  if (!at) return []
  const j = joinAt(sceneJoins(a, fps, CUT).joins, frame)
  if (!j || !a.scenes[j.index - 1]) return [{ index: at.index, local: frame - sceneFrames(at.scene, fps).f0, role: 'only' }]
  // Outside its own length a scene stands on its edge frame (as the engine draws it).
  const A = a.scenes[j.index - 1]
  const out = { index: j.index - 1, local: Math.min(frame, j.at - 1) - sceneFrames(A, fps).f0, role: 'outgoing' as const }
  const inc = { index: j.index, local: Math.max(frame, j.at) - j.at, role: 'incoming' as const }
  return frame < j.at ? [out, inc] : [inc, out]
}

function clipAt(scene: Scene, lane: ScenePanel, i: number, role: HitClip['role']): HitClip | null {
  const c = lane.clips[i]
  if (!c) return null
  const ref = { scene: scene.id, panel: lane.id, clip: c.id }
  const from = scene.start + Math.max(0, c.start - lane.offset)
  const to = scene.start + Math.min(scene.duration, c.start + c.duration - lane.offset)
  return { ref, key: refKey(ref), role, sourceId: c.sourceId, from, to }
}

/** What one cell of a scene shows at a frame of that scene. */
export function panelShows(scene: Scene, cell: number, local: number, fps: number): { lane: ScenePanel; clips: HitClip[]; active: number } {
  const panel = scene.panels[cell]
  const lane = sourcePanel(scene, panel)
  const L = Math.round(panel.offset * fps) + local
  const j = joinAt(laneJoins(lane.clips, fps, CUT).joins, L)
  if (j) {
    const clips = [clipAt(scene, lane, j.index - 1, 'outgoing'), clipAt(scene, lane, j.index, 'incoming')].filter((c): c is HitClip => !!c)
    return { lane, clips, active: L < j.at || clips.length < 2 ? 0 : 1 }
  }
  const one = clipAt(scene, lane, clipIndexAt(lane.clips, L / fps), 'only')
  return { lane, clips: one ? [one] : [], active: 0 }
}

/**
 * Every panel under an output pixel at an output frame, the playing scene's first. `W`/`H` are
 * the output size and `gutter` the spacing in output pixels (as `gutterPx` gives it).
 */
export function hitPanels(a: Arrangement, fps: number, W: number, H: number, gutter: number, frame: number, x: number, y: number): PanelHit[] {
  const out: PanelHit[] = []
  for (const s of scenesAt(a, fps, frame)) {
    const scene = a.scenes[s.index]
    if (!scene.panels.length) continue
    const rects = panelRects(scene.layout, W, H, gutter)
    const cell = cellAt(rects.slice(0, scene.panels.length), x, y, scene.panels)
    if (cell < 0) continue
    const shows = panelShows(scene, cell, s.local, fps)
    out.push({ scene, sceneIndex: s.index, cell, panel: scene.panels[cell], rect: rects[cell], sceneRole: s.role, ...shows })
  }
  return out
}

/** The cells (in every scene) showing a clip: its own panel and panels mirroring it. */
export function clipCells(a: Arrangement, key: string): { sceneIndex: number; cells: number[]; from: number; to: number } | null {
  const [sid, pid, cid] = key.split('/')
  const sceneIndex = a.scenes.findIndex((s) => s.id === sid)
  const scene = a.scenes[sceneIndex]
  const lane = scene?.panels.find((p) => p.id === pid)
  const c = lane?.clips.find((x) => x.id === cid)
  if (!scene || !lane || !c) return null
  const cells: number[] = []
  scene.panels.forEach((p, i) => {
    // A mirror reads the lane at its own offset: it shows this clip at the same time only when they match.
    if (p === lane || (p.mirrorOf !== null && p.mirrorOf === lane.index && Math.abs(p.offset - lane.offset) < 1e-9)) cells.push(i)
  })
  const from = scene.start + Math.max(0, c.start - lane.offset)
  const to = scene.start + Math.min(scene.duration, c.start + c.duration - lane.offset)
  return { sceneIndex, cells, from, to }
}

/**
 * The neighbouring cell in a direction (arrow keys over the preview): the nearest cell whose centre
 * lies that way, preferring ones in line with the current cell. -1 when there is none.
 */
export function neighbourCell(rects: PxRect[], from: number, dir: 'left' | 'right' | 'up' | 'down'): number {
  const c = rects[from]
  if (!c) return -1
  const cx = c.x + c.w / 2
  const cy = c.y + c.h / 2
  let best = -1
  let bestScore = Infinity
  rects.forEach((r, i) => {
    if (i === from) return
    const dx = r.x + r.w / 2 - cx
    const dy = r.y + r.h / 2 - cy
    const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy
    if (along <= 1e-6) return
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx)
    const score = along + across * 2
    if (score < bestScore) {
      bestScore = score
      best = i
    }
  })
  return best
}
