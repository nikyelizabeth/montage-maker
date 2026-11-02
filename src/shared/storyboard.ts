import type { Scene } from './montage/model'

/**
 * Storyboard navigation (spec 30): pure helpers for a horizontally scrolling strip of scene tiles.
 * Only the tiles near the view are rendered, so a project with thousands of scenes costs the tiles
 * in view and not the scene count.
 */

/** Tiles to render: [from, to) for a strip of `count` tiles `tile` px wide, with `overscan` extra tiles each side. */
export function visibleRange(count: number, tile: number, scrollLeft: number, viewW: number, overscan = 3): [number, number] {
  if (count <= 0 || tile <= 0) return [0, 0]
  const from = Math.max(0, Math.floor(scrollLeft / tile) - overscan)
  const to = Math.min(count, Math.ceil((scrollLeft + Math.max(0, viewW)) / tile) + overscan)
  return [Math.min(from, count), Math.max(Math.min(from, count), to)]
}

/** Index of the scene showing at montage time `t` (binary search; the last scene past the end, 0 before). */
export function sceneIndexAt(scenes: readonly { start: number; duration: number }[], t: number): number {
  let lo = 0
  let hi = scenes.length - 1
  if (hi < 0) return -1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (scenes[mid].start <= t + 1e-9) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** Index a tile dropped at strip x position `x` (px from the strip's left edge, scroll included) lands on. */
export function dropIndex(x: number, tile: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(x / Math.max(1, tile))))
}

/** The library item whose picture stands for a scene: the first real clip, panel by panel; null for a scene without media. */
export function sceneSourceId(scene: Pick<Scene, 'panels'>): string | null {
  for (const p of scene.panels) for (const c of p.clips) if (c.sourceId) return c.sourceId
  return null
}

/** Ids after a click on a tile: plain click selects just it; add (Ctrl/Shift) toggles it. */
export function clickSelection(selected: readonly string[], id: string, add: boolean): string[] {
  const on = selected.includes(id)
  return add ? (on ? selected.filter((x) => x !== id) : [...selected, id]) : [id]
}
