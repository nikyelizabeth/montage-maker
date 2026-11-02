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

export type Jump = { kind: 'scene'; index: number } | { kind: 'time'; t: number } | { kind: 'text'; q: string }

/**
 * What a jump box entry means: "scene 12" or "#12" (1-based), a time "1:23", "1:02:03", "83s" or "1.5m",
 * or else text to search scene names and file names for. Null for an empty entry.
 */
export function parseJump(raw: string): Jump | null {
  const q = raw.trim()
  if (!q) return null
  const sc = /^(?:scene\s*|#\s*)(\d+)$/i.exec(q) ?? /^(\d+)$/.exec(q)
  if (sc) return { kind: 'scene', index: Math.max(0, Number(sc[1]) - 1) }
  const clock = /^(\d+):(\d{1,2})(?::(\d{1,2}))?(?:\.(\d+))?$/.exec(q)
  if (clock) {
    const [h, m, s] = clock[3] !== undefined ? [Number(clock[1]), Number(clock[2]), Number(clock[3])] : [0, Number(clock[1]), Number(clock[2])]
    return { kind: 'time', t: h * 3600 + m * 60 + s + (clock[4] ? Number(`0.${clock[4]}`) : 0) }
  }
  const unit = /^(\d+(?:\.\d+)?)\s*(s|sec|m|min)$/i.exec(q)
  if (unit) return { kind: 'time', t: Number(unit[1]) * (unit[2].toLowerCase().startsWith('m') ? 60 : 1) }
  return { kind: 'text', q }
}

/** Indexes of the scenes whose text (name and file names) contains `q`, in order, at most `limit`. Never hides anything. */
export function searchScenes(count: number, textOf: (i: number) => string, q: string, limit = 500): number[] {
  const needle = q.trim().toLowerCase()
  const out: number[] = []
  if (!needle) return out
  for (let i = 0; i < count && out.length < limit; i++) if (textOf(i).toLowerCase().includes(needle)) out.push(i)
  return out
}

/** The match after `current` (wrapping), or the first one when `current` is not a match; -1 for none. */
export function nextMatch(matches: readonly number[], current: number, dir: 1 | -1 = 1): number {
  if (!matches.length) return -1
  if (dir === 1) return matches.find((m) => m > current) ?? matches[0]
  for (let k = matches.length - 1; k >= 0; k--) if (matches[k] < current) return matches[k]
  return matches[matches.length - 1]
}

/** The visible window of the overview bar (px inside a bar `barW` wide) for a strip scrolled to `scrollLeft`. */
export function navigatorWindow(scrollLeft: number, viewW: number, contentW: number, barW: number): { left: number; width: number } {
  if (contentW <= 0 || barW <= 0) return { left: 0, width: barW }
  const k = barW / contentW
  const width = Math.min(barW, Math.max(6, viewW * k))
  return { left: Math.max(0, Math.min(barW - width, scrollLeft * k)), width }
}

/** Scroll position that centres a click at `x` (px in the bar) in the strip. */
export function navigatorScroll(x: number, viewW: number, contentW: number, barW: number): number {
  if (barW <= 0) return 0
  return Math.max(0, Math.min(Math.max(0, contentW - viewW), (x / barW) * contentW - viewW / 2))
}

/** Scroll position that brings tile `index` into the middle of a strip `viewW` wide. */
export function scrollToTile(index: number, tile: number, viewW: number, count: number): number {
  return Math.max(0, Math.min(Math.max(0, count * tile - viewW), index * tile + tile / 2 - viewW / 2))
}
