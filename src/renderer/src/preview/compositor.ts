import type { PxRect } from '../../../shared/montage/layouts'
import { fitRect } from '../../../shared/montage/resolve'
import type { FilterName, FitMode, Flip } from '../../../shared/types'
import type { Frame } from './decoders'

/**
 * Canvas equivalents of the export's FFmpeg filters (`render.ts` FILTERS). `eq` and CSS filters use
 * the same contrast/saturation maths; `eq` brightness is additive, approximated here, and the
 * export's extra sharpening isn't reproduced.
 */
const CSS_FILTERS: Record<FilterName, string> = {
  none: '',
  colorBoost: 'saturate(1.6) contrast(1.08) brightness(1.04)',
  contrastSharpen: 'contrast(1.3) saturate(1.1)',
  invert: 'invert(1)'
}

export const cssFilter = (names: FilterName[]): string => names.map((n) => CSS_FILTERS[n]).filter(Boolean).join(' ') || 'none'

/** Gaussian radius matching the export's `boxblur=r:2` (two box passes) for blurred bars. */
export const blurSigma = (boxRadius: number): number => Math.sqrt(((2 * boxRadius + 1) ** 2 - 1) / 6)

export interface PanelPaint {
  /** Cell in export pixels. */
  rect: PxRect
  flip: Flip
  frame: Frame | null
  filter: string
  /** Fit or Fill for this picture (Adaptive already decided). */
  fit: Exclude<FitMode, 'adaptive'>
  focusX: number
  focusY: number
  /** Blurred bars around a fitted picture: Gaussian radius in export pixels (0 = background colour). */
  blur: number
  /** Part of the picture to use (a clip's crop), 0..1 of each side. */
  crop?: { x: number; y: number; w: number; h: number }
  /** Shown in the cell while its media isn't available. */
  label?: string
  /** Drawn over the panel before it (a dissolve): the whole cell, bars included, at this opacity. */
  alpha?: number
  /** A fade: the cell covered by this colour at this opacity. */
  veil?: { color: string; alpha: number }
}

/** The part of the frame a panel draws from, in frame pixels. */
function sourceRegion(p: PanelPaint): { x: number; y: number; w: number; h: number } {
  const f = p.frame!
  const c = p.crop
  if (!c) return { x: 0, y: 0, w: f.w, h: f.h }
  return { x: c.x * f.w, y: c.y * f.h, w: c.w * f.w, h: c.h * f.h }
}

let scratch: OffscreenCanvas | null = null

/**
 * The blurred, cropped copy behind a fitted picture. FFmpeg's blur repeats the edge pixels, while a
 * canvas blur fades into transparency, so the copy is first extended by its own edge pixels.
 */
function blurredCover(g: CanvasRenderingContext2D, p: PanelPaint, w: number, h: number, scale: number): void {
  const f = p.frame!
  const src = sourceRegion(p)
  const b = fitRect(src.w, src.h, w, h, 'cover')
  b.sx += src.x
  b.sy += src.y
  const m = Math.ceil(p.blur * 3)
  const cw = Math.ceil((w + 2 * m) * scale)
  const ch = Math.ceil((h + 2 * m) * scale)
  if (!scratch || scratch.width < cw || scratch.height < ch) scratch = new OffscreenCanvas(Math.max(cw, scratch?.width ?? 0), Math.max(ch, scratch?.height ?? 0))
  const s = scratch.getContext('2d')!
  s.setTransform(1, 0, 0, 1, 0, 0)
  s.clearRect(0, 0, cw, ch)
  s.setTransform(scale, 0, 0, scale, 0, 0)
  s.imageSmoothingEnabled = true
  s.imageSmoothingQuality = 'high'
  // One export pixel of the source along each edge, stretched outwards.
  const kx = b.sw / w
  const ky = b.sh / h
  const cols: [number, number, number, number][] = [
    [b.sx, kx, 0, m],
    [b.sx, b.sw, m, w],
    [b.sx + b.sw - kx, kx, m + w, m]
  ]
  const rows: [number, number, number, number][] = [
    [b.sy, ky, 0, m],
    [b.sy, b.sh, m, h],
    [b.sy + b.sh - ky, ky, m + h, m]
  ]
  for (const [sx, sw, dx, dw] of cols) for (const [sy, sh, dy, dh] of rows) s.drawImage(f.source, sx, sy, sw, sh, dx, dy, dw, dh)
  g.filter = `${p.filter === 'none' ? '' : p.filter} blur(${(p.blur * scale).toFixed(2)}px)`.trim()
  g.drawImage(scratch, 0, 0, cw, ch, -m, -m, cw / scale, ch / scale)
}

/**
 * Draws one montage frame. Geometry is in export pixels and scaled by `scale`, so the preview's
 * panel cells, letterboxing and crops match the exported video, just at a lower resolution.
 */
export function paint(g: CanvasRenderingContext2D, scale: number, background: string, panels: PanelPaint[]): void {
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.filter = 'none'
  g.fillStyle = background
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  for (const p of panels) {
    const { x, y, w, h } = p.rect
    g.save()
    g.setTransform(scale, 0, 0, scale, 0, 0)
    g.beginPath()
    g.rect(x, y, w, h)
    g.clip()
    if (p.alpha !== undefined) {
      // The export blends whole cells, so the incoming cell's bars cover the outgoing picture too.
      g.globalAlpha = p.alpha
      g.fillStyle = background
      g.fillRect(x, y, w, h)
    }
    g.translate(x, y)
    // The export flips the whole padded cell (after letterboxing).
    if (p.flip === 'h' || p.flip === 'hv') {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    if (p.flip === 'v' || p.flip === 'hv') {
      g.translate(0, h)
      g.scale(1, -1)
    }
    if (p.frame) {
      const src = sourceRegion(p)
      const f = fitRect(src.w, src.h, w, h, p.fit, p.focusX, p.focusY)
      f.sx += src.x
      f.sy += src.y
      if (p.blur > 0 && p.fit === 'contain' && (f.dw < w || f.dh < h)) {
        blurredCover(g, p, w, h, scale)
      }
      g.filter = p.filter
      g.drawImage(p.frame.source, f.sx, f.sy, f.sw, f.sh, f.dx, f.dy, f.dw, f.dh)
      g.filter = 'none'
    }
    if (p.veil && p.veil.alpha > 0) {
      g.globalAlpha = Math.min(1, p.veil.alpha)
      g.fillStyle = p.veil.color
      g.fillRect(0, 0, w, h)
    }
    g.restore()
    if (p.label && !p.frame) {
      g.save()
      g.setTransform(scale, 0, 0, scale, 0, 0)
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.font = `${Math.max(12, Math.round(h / 18))}px Segoe UI, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(p.label, x + w / 2, y + h / 2)
      g.restore()
    }
  }
}
