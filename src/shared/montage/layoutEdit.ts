import { LEGACY_LAYOUTS, MAX_PANELS } from '../types'
import { panelRects, type PxRect } from './layouts'
import type { LayoutRef, Rect } from './model'

/**
 * Scene-layout editing in the preview (spec §22): moving and resizing a scene's panels. The maths
 * works in output pixels on the layout's own rectangles (before the gap between panels), keeps every
 * edge on even pixels, keeps panels inside the frame and stops them overlapping (custom layouts never
 * overlap: the designer and `validateDesign` refuse it).
 */

/** Smallest panel side in output pixels. */
export const MIN_PANEL = 32
/** The even grid panels snap to: twelfths of the frame (halves, thirds, quarters and sixths). */
export const GRID_STEPS = 12

/** Which edges a drag moves; none is a move of the whole panel. */
export interface Edges {
  l?: boolean
  r?: boolean
  t?: boolean
  b?: boolean
}

export interface DragOpts {
  W: number
  H: number
  /** Snap to the frame's edges and centre, other panels' edges and the even grid. */
  snap: boolean
  /** Snap distance in output pixels. */
  tol: number
}

export interface DragResult {
  rect: PxRect
  /** Lines the result lines up with (output pixels), shown as guides. */
  guides: { x: number[]; y: number[] }
}

const evenRound = (n: number): number => Math.round(n / 2) * 2

const okRect = (r: unknown): boolean => {
  const o = r as Rect | null
  return !!o && [o.x, o.y, o.w, o.h].every((v) => typeof v === 'number' && Number.isFinite(v)) && o.w > 0 && o.h > 0
}

/** A layout read from a file is usable as a Reset target: a known shape, 1..MAX_PANELS panels, not itself edited. */
export function validBase(ref: unknown): ref is LayoutRef {
  const r = ref as LayoutRef | null
  if (!r || typeof r !== 'object') return false
  if (r.kind === 'auto-grid') return (LEGACY_LAYOUTS as number[]).includes(r.count)
  if (r.kind === 'grid') return Number.isInteger(r.cols) && Number.isInteger(r.rows) && r.cols >= 1 && r.rows >= 1 && r.cols * r.rows <= MAX_PANELS
  if (r.kind === 'custom') return Array.isArray(r.rects) && r.rects.length >= 1 && r.rects.length <= MAX_PANELS && r.rects.every(okRect) && r.base === undefined
  return false
}

/** The layout an edited layout came from (kept so Reset can go back to it), or null when it wasn't edited in the preview (or the file's is unusable). */
export function baseOf(ref: LayoutRef): LayoutRef | null {
  return ref.kind === 'custom' && validBase(ref.base) ? ref.base : null
}

/** The layout's own panel rectangles in output pixels (no gap). */
export function rawRects(ref: LayoutRef, W: number, H: number): PxRect[] {
  return panelRects(ref, W, H, 0)
}

/**
 * The scene's layout after an edit: a custom layout of these pixel rectangles that remembers the
 * layout it started as (a built-in grid, a template or a designed layout). Its design and template
 * id go: the panels no longer follow a grid of cells.
 */
export function editedLayout(from: LayoutRef, rects: PxRect[], W: number, H: number): LayoutRef {
  let base = baseOf(from)
  if (!base) {
    // An unusable stored base is dropped, never nested.
    const { base: _drop, ...plain } = from as Extract<LayoutRef, { kind: 'custom' }>
    base = from.kind === 'custom' ? (plain as LayoutRef) : from
  }
  const norm: Rect[] = rects.map((r) => ({ x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H }))
  return { kind: 'custom', rects: norm, base }
}

const overlaps = (a: PxRect, b: PxRect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const spanX = (a: PxRect, b: PxRect): boolean => a.x < b.x + b.w && b.x < a.x + a.w
const spanY = (a: PxRect, b: PxRect): boolean => a.y < b.y + b.h && b.y < a.y + a.h

function targets(rects: PxRect[], i: number, W: number, H: number): { xs: number[]; ys: number[] } {
  const xs = new Set<number>([0, W / 2, W])
  const ys = new Set<number>([0, H / 2, H])
  for (let k = 1; k < GRID_STEPS; k++) {
    xs.add(evenRound((k * W) / GRID_STEPS))
    ys.add(evenRound((k * H) / GRID_STEPS))
  }
  rects.forEach((r, j) => {
    if (j === i) return
    xs.add(r.x).add(r.x + r.w)
    ys.add(r.y).add(r.y + r.h)
  })
  return { xs: [...xs], ys: [...ys] }
}

/** The shift (within `tol`) that puts one of `points` on one of `lines`, smallest first; 0 if none. */
function snapShift(points: number[], lines: number[], tol: number): number {
  let best = 0
  let dist = tol + 1
  for (const p of points)
    for (const l of lines) {
      const d = Math.abs(l - p)
      if (d <= tol && d < dist) {
        dist = d
        best = l - p
      }
    }
  return best
}

/**
 * Panel `i` after a drag of (dx, dy) output pixels from where it started, moving the whole panel
 * (no edges) or the given edges. Snaps, then keeps it inside the frame, at least MIN_PANEL on each
 * side and clear of the other panels (it stops against them). `rects` are where the panels were
 * when the drag started; only the first `count` take part (a layout may have spare rectangles).
 */
export function dragPanel(rects: PxRect[], i: number, edges: Edges, dx: number, dy: number, o: DragOpts, count = rects.length): DragResult {
  const { W, H } = o
  const live = rects.slice(0, count)
  const s = live[i]
  const minW = Math.min(MIN_PANEL, W)
  const minH = Math.min(MIN_PANEL, H)
  const move = !edges.l && !edges.r && !edges.t && !edges.b
  const t = o.snap ? targets(live, i, W, H) : { xs: [], ys: [] }
  // Panels already overlapping this one (old files) don't block it, so it can't get stuck.
  const others = live.filter((r, j) => j !== i && !overlaps(r, s))

  let x1 = s.x
  let x2 = s.x + s.w
  let y1 = s.y
  let y2 = s.y + s.h
  if (move) {
    let nx = s.x + dx
    let ny = s.y + dy
    if (o.snap) {
      nx += snapShift([nx, nx + s.w / 2, nx + s.w], t.xs, o.tol)
      ny += snapShift([ny, ny + s.h / 2, ny + s.h], t.ys, o.tol)
    }
    nx = Math.max(0, Math.min(W - s.w, evenRound(nx)))
    ny = Math.max(0, Math.min(H - s.h, evenRound(ny)))
    // Across first (against panels beside it), then up or down (against panels in its new columns).
    const row = others.filter((r) => spanY(r, s))
    if (nx > s.x) nx = Math.min(nx, ...row.filter((r) => r.x >= s.x + s.w).map((r) => r.x - s.w))
    if (nx < s.x) nx = Math.max(nx, ...row.filter((r) => r.x + r.w <= s.x).map((r) => r.x + r.w))
    const moved = { ...s, x: nx }
    const col = others.filter((r) => spanX(r, moved))
    if (ny > s.y) ny = Math.min(ny, ...col.filter((r) => r.y >= s.y + s.h).map((r) => r.y - s.h))
    if (ny < s.y) ny = Math.max(ny, ...col.filter((r) => r.y + r.h <= s.y).map((r) => r.y + r.h))
    x1 = nx
    x2 = nx + s.w
    y1 = ny
    y2 = ny + s.h
  } else {
    const edge = (v: number, lines: number[]): number => (o.snap ? v + snapShift([v], lines, o.tol) : v)
    if (edges.l) x1 = Math.max(0, Math.min(x2 - minW, evenRound(edge(s.x + dx, t.xs))))
    if (edges.r) x2 = Math.min(W, Math.max(x1 + minW, evenRound(edge(s.x + s.w + dx, t.xs))))
    const row = others.filter((r) => spanY(r, s))
    if (edges.r) x2 = Math.min(x2, ...row.filter((r) => r.x >= s.x + s.w).map((r) => r.x))
    if (edges.l) x1 = Math.max(x1, ...row.filter((r) => r.x + r.w <= s.x).map((r) => r.x + r.w))
    if (edges.t) y1 = Math.max(0, Math.min(y2 - minH, evenRound(edge(s.y + dy, t.ys))))
    if (edges.b) y2 = Math.min(H, Math.max(y1 + minH, evenRound(edge(s.y + s.h + dy, t.ys))))
    const across = { x: x1, y: s.y, w: x2 - x1, h: s.h }
    const col = others.filter((r) => spanX(r, across))
    if (edges.b) y2 = Math.min(y2, ...col.filter((r) => r.y >= s.y + s.h).map((r) => r.y))
    if (edges.t) y1 = Math.max(y1, ...col.filter((r) => r.y + r.h <= s.y).map((r) => r.y + r.h))
  }
  const rect = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
  const near = (v: number, lines: number[]): number[] => lines.filter((l) => Math.abs(l - v) < 1)
  const guides = o.snap
    ? {
        x: [...new Set([...near(rect.x, t.xs), ...near(rect.x + rect.w / 2, t.xs), ...near(rect.x + rect.w, t.xs)])].filter((v) => v > 0 && v < W),
        y: [...new Set([...near(rect.y, t.ys), ...near(rect.y + rect.h / 2, t.ys), ...near(rect.y + rect.h, t.ys)])].filter((v) => v > 0 && v < H)
      }
    : { x: [], y: [] }
  return { rect, guides }
}

/**
 * The rectangle a drag from `a` to `b` (output pixels, any corner order) draws for a new panel: its edges
 * snap (as `dragPanel` does) to the frame, the other panels' edges and the even grid, sit on even pixels,
 * stay inside the frame and the panel is at least MIN_PANEL on each side (grown from the pressed corner,
 * or pulled back inside the frame). Unlike a moved panel it may cover other panels: it is drawn on top.
 */
export function drawnRect(a: { x: number; y: number }, b: { x: number; y: number }, rects: PxRect[], o: DragOpts): DragResult {
  const { W, H } = o
  const t = o.snap ? targets(rects, -1, W, H) : { xs: [], ys: [] }
  const edge = (v: number, lines: number[]): number => (o.snap ? v + snapShift([v], lines, o.tol) : v)
  const axis = (p0: number, p1: number, lines: number[], size: number): [number, number] => {
    const min = Math.min(MIN_PANEL, size)
    let lo = Math.max(0, Math.min(size, evenRound(edge(Math.min(p0, p1), lines))))
    let hi = Math.max(0, Math.min(size, evenRound(edge(Math.max(p0, p1), lines))))
    if (hi - lo < min) {
      if (p1 >= p0) hi = lo + min
      else lo = hi - min
      if (hi > size) (hi = size), (lo = size - min)
      if (lo < 0) (lo = 0), (hi = min)
    }
    return [lo, hi]
  }
  const [x1, x2] = axis(a.x, b.x, t.xs, W)
  const [y1, y2] = axis(a.y, b.y, t.ys, H)
  const rect = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
  const near = (v: number, lines: number[]): number[] => lines.filter((l) => Math.abs(l - v) < 1)
  const guides = o.snap
    ? {
        x: [...new Set([...near(rect.x, t.xs), ...near(rect.x + rect.w, t.xs)])].filter((v) => v > 0 && v < W),
        y: [...new Set([...near(rect.y, t.ys), ...near(rect.y + rect.h, t.ys)])].filter((v) => v > 0 && v < H)
      }
    : { x: [], y: [] }
  return { rect, guides }
}

/**
 * Where "+ Add panel" puts the new panel of a scene: the largest empty block on the twelfths grid (at least a
 * sixth of the frame wide and tall), else the larger half of the biggest panel is given up (that panel shrinks
 * to its first half). Returns the scene's rectangles after the change (same order, so panel positions are kept)
 * and the new panel's rectangle.
 */
export function autoPanelRect(rects: PxRect[], W: number, H: number): { rects: PxRect[]; added: PxRect } {
  const sx = W / GRID_STEPS
  const sy = H / GRID_STEPS
  let best: PxRect | null = null
  let area = 0
  for (let x1 = 0; x1 < GRID_STEPS; x1++)
    for (let x2 = x1 + 2; x2 <= GRID_STEPS; x2++)
      for (let y1 = 0; y1 < GRID_STEPS; y1++)
        for (let y2 = y1 + 2; y2 <= GRID_STEPS; y2++) {
          const r = { x: evenRound(x1 * sx), y: evenRound(y1 * sy), w: evenRound(x2 * sx) - evenRound(x1 * sx), h: evenRound(y2 * sy) - evenRound(y1 * sy) }
          const a = r.w * r.h
          if (a > area && r.w >= MIN_PANEL && r.h >= MIN_PANEL && !rects.some((o) => overlaps(r, o))) {
            best = r
            area = a
          }
        }
  if (best) return { rects, added: best }
  let big = 0
  rects.forEach((r, i) => {
    if (r.w * r.h > rects[big].w * rects[big].h) big = i
  })
  const s = rects[big]
  if (!s) return { rects, added: { x: evenRound(W * 0.65), y: evenRound(H * 0.65), w: evenRound(W * 0.3), h: evenRound(H * 0.3) } }
  const wide = s.w * H >= s.h * W
  const half = (len: number): number => Math.max(0, Math.min(len, evenRound(len / 2)))
  const first = wide ? { ...s, w: half(s.w) } : { ...s, h: half(s.h) }
  const added = wide ? { x: s.x + first.w, y: s.y, w: s.w - first.w, h: s.h } : { x: s.x, y: s.y + first.h, w: s.w, h: s.h - first.h }
  return { rects: rects.map((r, i) => (i === big ? first : r)), added }
}

/** The rectangles with panel `i` replaced, or null when nothing changed. */
export function withRect(rects: PxRect[], i: number, r: PxRect): PxRect[] | null {
  const s = rects[i]
  if (s && s.x === r.x && s.y === r.y && s.w === r.w && s.h === r.h) return null
  return rects.map((x, j) => (j === i ? r : x))
}

const json = (r: LayoutRef | null | undefined): string => JSON.stringify(r ?? null)

/** True when two scenes use the same layout before editing (the same built-in grid or template). */
export function sameOrigin(a: LayoutRef, b: LayoutRef): boolean {
  return json(baseOf(a) ?? a) === json(baseOf(b) ?? b)
}
