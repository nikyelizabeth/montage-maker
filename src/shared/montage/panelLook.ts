import type { Lane } from '../timeline'
import type { Project } from '../types'
import { gutterPx, panelRects, parseResolution } from './layouts'
import type { Arrangement, Scene, ScenePanel } from './model'

/**
 * Panel stacking order (G2). Panels are drawn in the order of the scene's panel list; a panel's
 * optional `z` changes that for one scene. Sorting key: `z ?? position`, ties by position, so a scene
 * without any `z` (every older project) draws exactly as before. Preview and export both order
 * through `drawOrder`, so they cannot disagree. Texts and overlays stay above all panels.
 */

/** A stored z read safely: a finite integer, else undefined. */
export function cleanZ(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : undefined
}

/** Drawing order of a list of items with an optional z: the item positions, back to front. */
export function drawOrder(items: readonly { z?: number }[]): number[] {
  const key = (i: number): number => cleanZ(items[i].z) ?? i
  return items.map((_, i) => i).sort((a, b) => key(a) - key(b) || a - b)
}

/** `items` (and anything parallel to them) put into drawing order; the same arrays when nothing moves. */
export function inDrawOrder<A extends { z?: number }, B>(items: A[], parallel: B[]): { items: A[]; parallel: B[] } {
  const order = drawOrder(items)
  if (order.every((p, i) => p === i)) return { items, parallel }
  return { items: order.map((i) => items[i]), parallel: order.map((i) => parallel[i] ?? parallel[0]) }
}

/** The lane's z field (set only when the scene's panel has one). */
export function laneZ(p: Pick<ScenePanel, 'z'>): { z?: number } {
  const z = cleanZ(p.z)
  return z === undefined ? {} : { z }
}

/** True when any lane has its own stacking position (the plain xstack graph cannot be used). */
export const hasStacking = (lanes: Pick<Lane, 'z'>[]): boolean => lanes.some((l) => l.z !== undefined)

export type Restack = 'forward' | 'backward' | 'front' | 'back'

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** Why a panel cannot move that way (undefined when it can). `rects` are by position in the scene. */
export function restackRefusal(scene: Scene, rects: Box[], panelId: string, how: Restack): string | undefined {
  const at = scene.panels.findIndex((p) => p.id === panelId)
  if (at < 0) return 'That panel is not in this scene.'
  const r = rects[at]
  if (!r) return 'That panel has no place in this scene.'
  const order = drawOrder(scene.panels)
  const pos = order.indexOf(at)
  const others = order.filter((i) => i !== at && rects[i] && overlaps(r, rects[i]))
  if (!others.length) return 'This panel does not overlap another panel.'
  const front = how === 'forward' || how === 'front'
  if (front ? !others.some((i) => order.indexOf(i) > pos) : !others.some((i) => order.indexOf(i) < pos)) {
    return front ? 'This panel is already in front of the panels it overlaps.' : 'This panel is already behind the panels it overlaps.'
  }
  return undefined
}

/**
 * Moves one panel of a scene in the stacking order. Forward/backward pass the next panel that
 * overlaps it; front/back pass all the overlapping ones. Positions are then written as `z` on every
 * panel, or removed from all when the result is the natural order. Returns false when nothing moves.
 */
export function restack(scene: Scene, rects: Box[], panelId: string, how: Restack): boolean {
  if (restackRefusal(scene, rects, panelId, how)) return false
  const at = scene.panels.findIndex((p) => p.id === panelId)
  const order = drawOrder(scene.panels)
  const pos = order.indexOf(at)
  const overlapping = (i: number): boolean => i !== at && !!rects[i] && overlaps(rects[at], rects[i])
  let to = pos
  if (how === 'forward') {
    to = order.findIndex((i, k) => k > pos && overlapping(i))
  } else if (how === 'backward') {
    for (let k = pos - 1; k >= 0; k--) if (overlapping(order[k])) { to = k; break }
  } else if (how === 'front') {
    for (let k = order.length - 1; k > pos; k--) if (overlapping(order[k])) { to = k; break }
  } else {
    to = order.findIndex((i, k) => k < pos && overlapping(i))
  }
  if (to === pos || to < 0) return false
  order.splice(pos, 1)
  order.splice(to, 0, at)
  const natural = order.every((p, i) => p === i)
  order.forEach((p, z) => {
    if (natural) delete scene.panels[p].z
    else scene.panels[p].z = z
  })
  return true
}

/** Why a panel of a scene of a project cannot be restacked (undefined: it can). */
export function restackWhy(p: Project, sceneId: string, panelId: string, how: Restack): string | undefined {
  const scene = (p.arrangement as unknown as Arrangement).scenes.find((s) => s.id === sceneId)
  if (!scene) return 'That scene is not in the project.'
  if (scene.card?.owner?.lock.includes('edit')) return 'This scene is kept fixed by the app.'
  const [W, H] = parseResolution(p.render.resolution)
  return restackRefusal(scene, panelRects(scene.layout, W, H, gutterPx(p.render, W, H)), panelId, how)
}

/** Restacks a panel of a scene of a project (mutates it); false when nothing moved. */
export function restackPanel(p: Project, sceneId: string, panelId: string, how: Restack): boolean {
  const scene = (p.arrangement as unknown as Arrangement).scenes.find((s) => s.id === sceneId)
  if (!scene) return false
  const [W, H] = parseResolution(p.render.resolution)
  const moved = restack(scene, panelRects(scene.layout, W, H, gutterPx(p.render, W, H)), panelId, how)
  if (moved) (p.arrangement as unknown as Arrangement).edited = true
  return moved
}

/** Cleans z values read from a file (junk dropped, rounded). Returns the same arrangement when nothing changed. */
export function normalizeStacking(a: Arrangement): Arrangement {
  let changed = false
  const scenes = a.scenes.map((s) => {
    if (!s.panels.some((p) => 'z' in p)) return s
    const panels = s.panels.map((p) => {
      if (!('z' in p)) return p
      const z = cleanZ(p.z)
      if (z === p.z) return p
      changed = true
      const { z: _z, ...rest } = p
      return z === undefined ? rest : { ...rest, z }
    })
    return { ...s, panels }
  })
  return changed ? { ...a, scenes } : a
}
