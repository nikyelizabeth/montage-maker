import { panelGrid } from '../timeline'
import { LEGACY_LAYOUTS, MAX_PANELS, type Layout, type RenderSettings } from '../types'
import type { Design, LayoutRef, Rect } from './model'

/** Pixel rectangle in the output frame. Width and height are even (yuv420p). */
export interface PxRect {
  x: number
  y: number
  w: number
  h: number
}

export const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)
const evenRound = (n: number): number => Math.round(n / 2) * 2

export const legacyLayout = (count: Layout): LayoutRef => ({ kind: 'auto-grid', count })

export function panelCount(ref: LayoutRef): number {
  switch (ref.kind) {
    case 'auto-grid':
      return ref.count
    case 'grid':
      return ref.cols * ref.rows
    case 'custom':
      return ref.rects.length
  }
}

/** Columns and rows for grid layouts at this output size; null for custom layouts. */
export function layoutGrid(ref: LayoutRef, W: number, H: number): { cols: number; rows: number } | null {
  if (ref.kind === 'auto-grid') return panelGrid(ref.count, W, H)
  if (ref.kind === 'grid') return { cols: ref.cols, rows: ref.rows }
  return null
}

/** Gutter in output pixels: a multiple of 4, so both sides of a split stay even. */
export function gutterPx(s: Pick<RenderSettings, 'gutter'>, W: number, H: number): number {
  const pct = Math.max(0, Math.min(10, s.gutter ?? 0))
  return Math.round((pct / 100) * Math.min(W, H) / 4) * 4
}

/**
 * Panel rectangles at a given output size. Grids use equal even-sized cells, centred, exactly as
 * the original renderer laid them out, so existing caches and outputs are unchanged. Custom layouts
 * snap every edge to even pixels, so neighbours share edges with no gap or overlap. A gutter opens
 * up the edges between panels (not the outer border).
 */
export function panelRects(ref: LayoutRef, W: number, H: number, gutter = 0): PxRect[] {
  const grid = layoutGrid(ref, W, H)
  let rects: PxRect[]
  if (grid) {
    const cw = even(W / grid.cols)
    const ch = even(H / grid.rows)
    // ffmpeg's pad rounds the centring offset down to even for 4:2:0 output.
    const x0 = Math.floor((W - cw * grid.cols) / 4) * 2
    const y0 = Math.floor((H - ch * grid.rows) / 4) * 2
    rects = Array.from({ length: grid.cols * grid.rows }, (_, i) => ({
      x: x0 + (i % grid.cols) * cw,
      y: y0 + Math.floor(i / grid.cols) * ch,
      w: cw,
      h: ch
    }))
  } else {
    rects = (ref as { rects: Rect[] }).rects.map((r) => {
      const x = Math.min(W - 2, evenRound(r.x * W))
      const y = Math.min(H - 2, evenRound(r.y * H))
      const x2 = Math.max(x + 2, Math.min(W, evenRound((r.x + r.w) * W)))
      const y2 = Math.max(y + 2, Math.min(H, evenRound((r.y + r.h) * H)))
      return { x, y, w: x2 - x, h: y2 - y }
    })
  }
  if (gutter <= 0 || rects.length < 2) return rects
  const half = gutter / 2
  const minX = Math.min(...rects.map((r) => r.x))
  const minY = Math.min(...rects.map((r) => r.y))
  const maxX = Math.max(...rects.map((r) => r.x + r.w))
  const maxY = Math.max(...rects.map((r) => r.y + r.h))
  return rects.map((r) => {
    const l = r.x > minX ? half : 0
    const t = r.y > minY ? half : 0
    const rr = r.x + r.w < maxX ? half : 0
    const b = r.y + r.h < maxY ? half : 0
    return { x: r.x + l, y: r.y + t, w: Math.max(2, r.w - l - rr), h: Math.max(2, r.h - t - b) }
  })
}

/** True when the layout is the original equal-cell grid with nothing in between (the single-pass xstack export). */
export function isPlainGrid(ref: LayoutRef, gutter: number): boolean {
  return ref.kind !== 'custom' && gutter === 0
}

export function parseResolution(resolution: string): [number, number] {
  const [W, H] = resolution.split('x').map(Number)
  return [W, H]
}

// ---- Designs (grid of cells with spans) ----

const frac = (list: number[]): number[] => {
  const sum = list.reduce((a, b) => a + b, 0) || 1
  return list.map((n) => n / sum)
}

export function designRects(d: Design): Rect[] {
  const cols = frac(d.cols)
  const rows = frac(d.rows)
  const at = (list: number[], i: number): number => list.slice(0, i).reduce((a, b) => a + b, 0)
  return d.cells.map((c) => ({
    x: at(cols, c.c),
    y: at(rows, c.r),
    w: at(cols, c.c + c.cs) - at(cols, c.c),
    h: at(rows, c.r + c.rs) - at(rows, c.r)
  }))
}

export function designLayout(d: Design, template?: string): LayoutRef {
  return { kind: 'custom', rects: designRects(d), design: d, ...(template ? { template } : {}) }
}

/** An equal grid as a design (the designer's starting point). */
export function gridDesign(cols: number, rows: number): Design {
  return {
    cols: Array(cols).fill(1 / cols),
    rows: Array(rows).fill(1 / rows),
    cells: Array.from({ length: cols * rows }, (_, i) => ({ c: i % cols, r: Math.floor(i / cols), cs: 1, rs: 1 }))
  }
}

/** Problems that make a design unusable (overlaps, cells outside the grid, too many panels). */
export function validateDesign(d: Design): string | null {
  if (!d.cols.length || !d.rows.length) return 'The layout needs at least one row and one column.'
  if (d.cols.some((n) => !(n > 0)) || d.rows.some((n) => !(n > 0))) return 'Every row and column needs some size.'
  if (!d.cells.length) return 'The layout has no panels.'
  if (d.cells.length > MAX_PANELS) return `A layout can have at most ${MAX_PANELS} panels.`
  const taken = new Set<string>()
  for (const c of d.cells) {
    if (c.cs < 1 || c.rs < 1 || c.c < 0 || c.r < 0 || c.c + c.cs > d.cols.length || c.r + c.rs > d.rows.length) return 'A panel reaches outside the grid.'
    for (let x = c.c; x < c.c + c.cs; x++)
      for (let y = c.r; y < c.r + c.rs; y++) {
        const k = `${x},${y}`
        if (taken.has(k)) return 'Two panels overlap.'
        taken.add(k)
      }
  }
  return null
}

/** Any layout as a design, for editing (the original portrait-turning grids at the current output shape). */
export function toDesign(ref: LayoutRef, W: number, H: number): Design {
  if (ref.kind === 'custom' && ref.design) return ref.design
  const grid = layoutGrid(ref, W, H)
  if (grid) return gridDesign(grid.cols, grid.rows)
  // Plain rectangles: build the grid from their edges.
  const rects = (ref as { rects: Rect[] }).rects
  const xs = [...new Set([0, 1, ...rects.flatMap((r) => [r.x, r.x + r.w].map((v) => +v.toFixed(4)))])].sort((a, b) => a - b)
  const ys = [...new Set([0, 1, ...rects.flatMap((r) => [r.y, r.y + r.h].map((v) => +v.toFixed(4)))])].sort((a, b) => a - b)
  const idx = (list: number[], v: number): number => list.indexOf(+v.toFixed(4))
  return {
    cols: xs.slice(1).map((x, i) => x - xs[i]),
    rows: ys.slice(1).map((y, i) => y - ys[i]),
    cells: rects.map((r) => {
      const c = idx(xs, r.x)
      const rr = idx(ys, r.y)
      return { c, r: rr, cs: idx(xs, r.x + r.w) - c, rs: idx(ys, r.y + r.h) - rr }
    })
  }
}

// ---- Templates ----

export interface Template {
  id: string
  label: string
  group: 'grid' | 'asymmetric' | 'grouped'
  layout: LayoutRef
}

const grid = (cols: number, rows: number): Template => ({
  id: `${cols}x${rows}`,
  label: `${cols}×${rows}`,
  group: 'grid',
  layout: { kind: 'grid', cols, rows }
})

const designed = (id: string, label: string, group: Template['group'], d: Design): Template => ({
  id,
  label,
  group,
  layout: designLayout(d, id)
})

const cell = (c: number, r: number, cs = 1, rs = 1): Design['cells'][number] => ({ c, r, cs, rs })
const sixths = Array(6).fill(1 / 6)

/** The template gallery. Grid labels are columns × rows. */
export const TEMPLATES: Template[] = [
  grid(1, 1),
  grid(1, 2),
  grid(2, 1),
  grid(2, 2),
  grid(3, 2),
  grid(3, 3),
  grid(4, 3),
  designed('tall-2', '1 tall + 2', 'asymmetric', { cols: [0.5, 0.5], rows: [0.5, 0.5], cells: [cell(0, 0, 1, 2), cell(1, 0), cell(1, 1)] }),
  designed('tall-2r', '2 + 1 tall', 'asymmetric', { cols: [0.5, 0.5], rows: [0.5, 0.5], cells: [cell(0, 0), cell(0, 1), cell(1, 0, 1, 2)] }),
  designed('wide-2', '1 wide + 2', 'asymmetric', { cols: [0.5, 0.5], rows: [0.5, 0.5], cells: [cell(0, 0, 2, 1), cell(0, 1), cell(1, 1)] }),
  designed('big-3', '1 large + 3', 'asymmetric', {
    cols: [2 / 3, 1 / 3],
    rows: [1 / 3, 1 / 3, 1 / 3],
    cells: [cell(0, 0, 1, 3), cell(1, 0), cell(1, 1), cell(1, 2)]
  }),
  designed('big-5', '1 large + 5', 'asymmetric', {
    cols: [1 / 3, 1 / 3, 1 / 3],
    rows: [1 / 3, 1 / 3, 1 / 3],
    cells: [cell(0, 0, 2, 2), cell(2, 0), cell(2, 1), cell(0, 2), cell(1, 2), cell(2, 2)]
  }),
  designed('2-3', '2 over 3', 'grouped', { cols: sixths, rows: [0.5, 0.5], cells: [cell(0, 0, 3, 1), cell(3, 0, 3, 1), cell(0, 1, 2, 1), cell(2, 1, 2, 1), cell(4, 1, 2, 1)] }),
  designed('3-2', '3 over 2', 'grouped', { cols: sixths, rows: [0.5, 0.5], cells: [cell(0, 0, 2, 1), cell(2, 0, 2, 1), cell(4, 0, 2, 1), cell(0, 1, 3, 1), cell(3, 1, 3, 1)] }),
  designed('pairs', '2 + 2 stacked', 'grouped', {
    cols: [0.5, 0.5],
    rows: [0.25, 0.25, 0.25, 0.25],
    cells: [cell(0, 0, 1, 2), cell(0, 2, 1, 2), cell(1, 0), cell(1, 1), cell(1, 2), cell(1, 3)]
  })
]

export const templateById = (id: string): Template | undefined => TEMPLATES.find((t) => t.id === id)

/** Gallery id of a layout, if it is one of the templates. */
export function templateId(ref: LayoutRef | null | undefined): string | null {
  if (!ref) return null
  if (ref.kind === 'grid') return `${ref.cols}x${ref.rows}`
  if (ref.kind === 'custom') return ref.template ?? null
  return null
}

/** Short description: "2×2", "1 tall + 2", "Custom (5 panels)". */
export function layoutLabel(ref: LayoutRef, W: number, H: number): string {
  if (ref.kind === 'auto-grid') {
    if (ref.count === 1) return 'Single panel'
    const g = panelGrid(ref.count, W, H)
    return `${g.cols}×${g.rows}`
  }
  if (ref.kind === 'grid') return `${ref.cols}×${ref.rows}`
  const t = ref.template ? templateById(ref.template) : undefined
  return t?.label ?? `Custom (${ref.rects.length} panels)`
}

/** The fixed layout a project uses: its template, or the original grid for its panel count. */
export function fixedLayout(s: Pick<RenderSettings, 'layout' | 'template'>): LayoutRef {
  if (s.template) return s.template
  const n = s.layout
  return LEGACY_LAYOUTS.includes(n) ? legacyLayout(n as Layout) : gridForCount(n)
}

/** A near-square grid with at least `n` cells (wider than tall). */
export function gridForCount(n: number): LayoutRef {
  const cols = Math.ceil(Math.sqrt(n))
  return { kind: 'grid', cols, rows: Math.ceil(n / cols) }
}

/** Panel count clamped to what a layout may have. */
export const clampPanels = (n: number): number => Math.max(1, Math.min(MAX_PANELS, Math.round(n) || 1))
