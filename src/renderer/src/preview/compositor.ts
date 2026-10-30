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

export interface PanelPaint {
  /** Cell in export pixels. */
  rect: PxRect
  flip: Flip
  frame: Frame | null
  filter: string
  /** Shown in the cell while its media isn't available. */
  label?: string
}

/**
 * Draws one montage frame. Geometry is in export pixels and scaled by `scale`, so the preview's
 * panel cells, letterboxing and crops match the exported video, just at a lower resolution.
 */
export function paint(g: CanvasRenderingContext2D, scale: number, fit: FitMode, panels: PanelPaint[]): void {
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.filter = 'none'
  g.fillStyle = '#000'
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
      const f = fitRect(p.frame.w, p.frame.h, w, h, fit)
      g.filter = p.filter
      g.drawImage(p.frame.source, f.sx, f.sy, f.sw, f.sh, f.dx, f.dy, f.dw, f.dh)
      g.filter = 'none'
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
