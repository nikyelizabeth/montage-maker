import type { TextStyle } from '../../../shared/montage/model'
import { GENERIC_FONTS, shownText } from '../../../shared/montage/text'

/**
 * Draws one text block into a box. The preview and the export's hidden window both call this at
 * the export's box size, so line breaks and pixels are the same in both.
 */

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface TextLayout {
  lines: string[]
  widths: number[]
  lineH: number
  /** Inner margin: the plate's padding plus the outline. */
  inset: number
  /** The text doesn't fit: taller than the box, or a word wider than it (broken mid-word). */
  overflow: 'height' | 'width' | null
}

const quote = (family: string): string => `"${family.replace(/["\\]/g, '')}"`

export function familyCss(family: string): string {
  return GENERIC_FONTS.includes(family) ? family : `${quote(family)}, sans-serif`
}

export function fontCss(style: TextStyle, scale: number): string {
  return `${style.italic ? 'italic ' : ''}${style.weight} ${Math.max(1, style.size * scale).toFixed(2)}px ${familyCss(style.font)}`
}

const safeColor = (c: string | undefined, fallback: string): string => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : fallback)

function setFont(g: Ctx, style: TextStyle, scale: number): void {
  g.font = fontCss(style, scale)
  ;(g as CanvasRenderingContext2D).letterSpacing = `${((style.letterSpacing ?? 0) * scale).toFixed(2)}px`
  g.textBaseline = 'middle'
  g.textAlign = 'left'
}

/** Word-wraps the text to the box (minus padding and outline). */
export function layoutText(g: Ctx, text: string, style: TextStyle, w: number, h: number, scale: number): TextLayout {
  setFont(g, style, scale)
  const outline = style.outline ? style.outline.width * scale : 0
  const inset = (style.box ? style.box.padding * scale : 0) + outline
  const maxW = Math.max(1, w - 2 * inset)
  const lines: string[] = []
  let overflow: TextLayout['overflow'] = null
  const width = (s: string): number => g.measureText(s).width
  for (const para of shownText(style, text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean)
    if (!words.length) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      const next = line ? `${line} ${word}` : word
      if (width(next) <= maxW) {
        line = next
        continue
      }
      if (line) lines.push(line)
      if (width(word) <= maxW) {
        line = word
        continue
      }
      // A word wider than the box is broken where it has to be.
      overflow = 'width'
      let part = ''
      for (const ch of word) {
        if (part && width(part + ch) > maxW) {
          lines.push(part)
          part = ''
        }
        part += ch
      }
      line = part
    }
    lines.push(line)
  }
  const lineH = style.size * scale * style.lineHeight
  if (!overflow && lines.length * lineH + 2 * inset > h + 0.5) overflow = 'height'
  return { lines, widths: lines.map(width), lineH, inset, overflow }
}

/**
 * A scrolling block on a canvas with the box's size of empty space before and after it: `w` wide
 * and the box height + text height + box height tall ('up'), or one line between box-wide spaces
 * ('left'). The crop window (the box) moves from the start of the canvas to its end.
 */
export function drawScrollBlock(text: string, style: TextStyle, w: number, h: number, scale: number, dir: 'up' | 'left'): HTMLCanvasElement {
  const measure = document.createElement('canvas').getContext('2d')!
  const out = document.createElement('canvas')
  const inner = document.createElement('canvas')
  if (dir === 'up') {
    const L = layoutText(measure, text, style, w, h, scale)
    const textH = Math.max(1, Math.ceil(L.lines.length * L.lineH + 2 * L.inset))
    inner.width = w
    inner.height = textH
    drawTextBlock(inner.getContext('2d')!, text, { ...style, valign: 'top' }, w, textH, scale)
    out.width = w
    out.height = 2 * h + textH
    out.getContext('2d')!.drawImage(inner, 0, h)
  } else {
    const line = text.replace(/\s*\n\s*/g, ' ')
    const L = layoutText(measure, line, style, 1e7, h, scale)
    const textW = Math.max(1, Math.ceil(Math.max(0, ...L.widths) + 2 * L.inset))
    inner.width = textW
    inner.height = h
    drawTextBlock(inner.getContext('2d')!, line, { ...style, align: 'left' }, textW, h, scale)
    out.width = 2 * w + textW
    out.height = h
    out.getContext('2d')!.drawImage(inner, w, 0)
  }
  return out
}

/** Clears the canvas and draws the block; returns its layout (for overflow warnings). */
export function drawTextBlock(g: Ctx, text: string, style: TextStyle, w: number, h: number, scale: number): TextLayout {
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, w, h)
  const L = layoutText(g, text, style, w, h, scale)
  const textH = L.lines.length * L.lineH
  const y0 = style.valign === 'top' ? L.inset : style.valign === 'bottom' ? h - L.inset - textH : (h - textH) / 2
  const blockW = Math.max(0, ...L.widths)
  const xFor = (lw: number): number => (style.align === 'left' ? L.inset : style.align === 'right' ? w - L.inset - lw : (w - lw) / 2)
  if (style.box && L.lines.some(Boolean)) {
    const pad = style.box.padding * scale
    const outline = style.outline ? style.outline.width * scale : 0
    const x = xFor(blockW) - pad - outline
    const bw = blockW + 2 * (pad + outline)
    const r = Math.max(0, style.box.radius * scale)
    g.globalAlpha = Math.max(0, Math.min(1, style.box.opacity))
    g.fillStyle = safeColor(style.box.color, '#000000') // design-check-allow: fallback for saved text colour
    g.beginPath()
    g.roundRect(x, y0 - pad - outline, bw, textH + 2 * (pad + outline), r)
    g.fill()
    g.globalAlpha = 1
  }
  setFont(g, style, scale)
  const shadow = style.shadow
  const withShadow = (on: boolean): void => {
    if (on && shadow) {
      g.shadowColor = safeColor(shadow.color, '#000000') // design-check-allow: fallback for saved text colour
      g.shadowBlur = Math.max(0, shadow.blur * scale)
      g.shadowOffsetX = shadow.x * scale
      g.shadowOffsetY = shadow.y * scale
    } else {
      g.shadowColor = 'transparent'
      g.shadowBlur = 0
      g.shadowOffsetX = 0
      g.shadowOffsetY = 0
    }
  }
  L.lines.forEach((line, i) => {
    if (!line) return
    const x = xFor(L.widths[i])
    const y = y0 + i * L.lineH + L.lineH / 2
    if (style.outline && style.outline.width > 0) {
      withShadow(true)
      g.lineJoin = 'round'
      g.lineWidth = style.outline.width * scale * 2
      g.strokeStyle = safeColor(style.outline.color, '#000000') // design-check-allow: fallback for saved text colour
      g.strokeText(line, x, y)
      withShadow(false)
    } else withShadow(true)
    g.fillStyle = safeColor(style.color, '#ffffff') // design-check-allow: fallback for saved text colour
    g.fillText(line, x, y)
  })
  withShadow(false)
  return L
}
