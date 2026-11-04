/**
 * Direct resize and move of the selected panel in the Preview (handles on a merely selected panel).
 * The maths of the drag itself is `dragPanel` (layoutEdit.ts); this file holds the small pure rules
 * around it: when the handles show, when a press has become a drag, and the handles' hit areas.
 */
import type { Edges } from './layoutEdit'

/** A press that moves less than this many CSS pixels is a click, never a (tiny) move. */
export const DRAG_START_PX = 4

/** True once a press has moved far enough from where it started to be a drag. */
export function dragStarted(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_START_PX
}

export interface DirectState {
  /** What the last click selected: a panel's clip, a text or overlay, or nothing. */
  pick: 'clip' | 'cover' | null
  playing: boolean
  /** "Draw panel", "Add text", layout editing or framing is on. */
  busy: boolean
  /** The selected panel's scene is showing at the playhead. */
  sceneShowing: boolean
}

/** The handles show on a selected panel while paused and no other editing mode is on. */
export function showDirectHandles(s: DirectState): boolean {
  return s.pick === 'clip' && !s.playing && !s.busy && s.sceneShowing
}

export const DIRECT_HANDLES: { id: string; edges: Edges; label: string; cursor: string }[] = [
  { id: 'tl', edges: { t: true, l: true }, label: 'top-left corner', cursor: 'nwse-resize' },
  { id: 't', edges: { t: true }, label: 'top edge', cursor: 'ns-resize' },
  { id: 'tr', edges: { t: true, r: true }, label: 'top-right corner', cursor: 'nesw-resize' },
  { id: 'r', edges: { r: true }, label: 'right edge', cursor: 'ew-resize' },
  { id: 'br', edges: { b: true, r: true }, label: 'bottom-right corner', cursor: 'nwse-resize' },
  { id: 'b', edges: { b: true }, label: 'bottom edge', cursor: 'ns-resize' },
  { id: 'bl', edges: { b: true, l: true }, label: 'bottom-left corner', cursor: 'nesw-resize' },
  { id: 'l', edges: { l: true }, label: 'left edge', cursor: 'ew-resize' }
]

export interface HandleBox {
  id: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * The hit areas of the 8 handles for a panel drawn w × h screen pixels, relative to the panel and
 * entirely inside it (so they never reach into a neighbour). The handle size shrinks with the panel
 * so a small panel keeps a body to grab; an edge handle that has no room left is left out (the
 * corners remain).
 */
export function handleBoxes(w: number, h: number): HandleBox[] {
  const s = Math.max(4, Math.min(12, Math.floor(Math.min(w, h) / 3)))
  const out: HandleBox[] = [
    { id: 'tl', x: 0, y: 0, w: s, h: s },
    { id: 'tr', x: w - s, y: 0, w: s, h: s },
    { id: 'br', x: w - s, y: h - s, w: s, h: s },
    { id: 'bl', x: 0, y: h - s, w: s, h: s }
  ]
  if (w - 2 * s > 0) {
    out.push({ id: 't', x: s, y: 0, w: w - 2 * s, h: s }, { id: 'b', x: s, y: h - s, w: w - 2 * s, h: s })
  }
  if (h - 2 * s > 0) {
    out.push({ id: 'l', x: 0, y: s, w: s, h: h - 2 * s }, { id: 'r', x: w - s, y: s, w: s, h: h - 2 * s })
  }
  return out
}

/** What a press at (x, y) inside a panel w × h grabs: a handle id, 'body', or null outside the panel. */
export function grabAt(x: number, y: number, w: number, h: number): string | null {
  if (x < 0 || y < 0 || x > w || y > h) return null
  return handleBoxes(w, h).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)?.id ?? 'body'
}
