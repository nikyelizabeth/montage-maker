import { panelGrid } from '../timeline'
import type { Layout } from '../types'
import type { LayoutRef, Rect } from './model'

/** Pixel rectangle in the output frame. Width and height are even (yuv420p). */
export interface PxRect {
  x: number
  y: number
  w: number
  h: number
}

export const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)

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

/**
 * Panel rectangles at a given output size. Grids use equal even-sized cells, centred, exactly as
 * the original renderer laid them out, so existing caches and outputs are unchanged.
 */
export function panelRects(ref: LayoutRef, W: number, H: number): PxRect[] {
  const grid = layoutGrid(ref, W, H)
  if (grid) {
    const cw = even(W / grid.cols)
    const ch = even(H / grid.rows)
    // ffmpeg's pad rounds the centring offset down to even for 4:2:0 output.
    const x0 = Math.floor((W - cw * grid.cols) / 4) * 2
    const y0 = Math.floor((H - ch * grid.rows) / 4) * 2
    return Array.from({ length: grid.cols * grid.rows }, (_, i) => ({
      x: x0 + (i % grid.cols) * cw,
      y: y0 + Math.floor(i / grid.cols) * ch,
      w: cw,
      h: ch
    }))
  }
  return (ref as { rects: Rect[] }).rects.map((r) => {
    const x = Math.round(r.x * W)
    const y = Math.round(r.y * H)
    return { x, y, w: even(Math.min(r.w * W, W - x)), h: even(Math.min(r.h * H, H - y)) }
  })
}

export function parseResolution(resolution: string): [number, number] {
  const [W, H] = resolution.split('x').map(Number)
  return [W, H]
}
