import { applyGradeRgba8 } from '../../../shared/colour/bake'
import { hasGrade } from '../../../shared/colour/clipGrade'
import { hasLens } from '../../../shared/colour/clipLens'
import type { GradeSpec } from '../../../shared/colour/gradeSpec'
import type { ParsedCube } from '../../../shared/colour/cubeParse'
import type { LensSpec } from '../../../shared/colour/lensProfile'
import { applyLensRgba8 } from '../../../shared/colour/lensWarp'
import { applyUserLutRgba8 } from '../../../shared/colour/userLut'
import type { LutOrder } from '../../../shared/colour/userLut'
import { applyLumaKeyRgba, keyActive, lumaParamsOf, type KeySpec } from '../../../shared/montage/keyOps'
import { applyMasksRgba, masksActive, type VectorMask } from '../../../shared/montage/maskOps'
import type { FilterStep } from '../../../shared/montage/effects'
import { COMPOSITE } from '../../../shared/montage/blendOps'
import { strengthOf } from '../../../shared/montage/filters'
import type { PxRect } from '../../../shared/montage/layouts'
import type { VisualState } from '../../../shared/montage/kfVisual'
import { shownAlpha } from '../../../shared/montage/panelOpacity'
import { edgeAlpha, effBorderWidth, effRadius, type PanelEdges } from '../../../shared/montage/panelEdges'
import { fitRect } from '../../../shared/montage/resolve'
import type { FilterName, FitMode, Flip } from '../../../shared/types'
import type { Frame } from './decoders'
import { filterGL, type FilterGL } from './filtergl'
import { transitionGL, type ShapedFrame } from './transitiongl'

/**
 * CSS approximations of the filters, used only where WebGL2 isn't available (the WebGL pass in
 * `filtergl.ts` matches the export). Sharpening, the vignette and colour fringes have no CSS form.
 */
const CSS_FILTERS: Record<FilterName, (s: number) => string> = {
  none: () => '',
  colorBoost: (s) => `saturate(${1 + 0.6 * s}) contrast(${1 + 0.08 * s}) brightness(${1 + 0.04 * s})`,
  contrastSharpen: (s) => `contrast(${1 + 0.3 * s}) saturate(${1 + 0.1 * s})`,
  sepia: (s) => `sepia(${s})`,
  invert: (s) => `invert(${s})`,
  vignette: () => '',
  bwContrast: (s) => `grayscale(${s}) contrast(${1 + 0.6 * s})`,
  warm: (s) => `sepia(${0.2 * s}) saturate(${1 + 0.15 * s})`,
  cool: (s) => `hue-rotate(${-12 * s}deg) saturate(${1 + 0.05 * s})`,
  chromatic: () => '',
  grain: () => '',
  softGlow: () => ''
}

export { COMPOSITE }

export const cssFilter =(steps: FilterStep[]): string =>
  steps
    .map((f) => CSS_FILTERS[f.name]?.(strengthOf(f)) ?? '')
    .filter(Boolean)
    .join(' ') || 'none'

/** Gaussian radius matching the export's `boxblur=r:2` (two box passes) for blurred bars. */
export const blurSigma = (boxRadius: number): number => Math.sqrt(((2 * boxRadius + 1) ** 2 - 1) / 6)

export interface PanelPaint {
  /** Cell in export pixels. */
  rect: PxRect
  flip: Flip
  frame: Frame | null
  /** CSS form of `steps` (without WebGL2). */
  filter: string
  /** Filters of the picture, in order (drawn through the WebGL pass). */
  steps?: FilterStep[]
  /** COLOUR-K5 nondestructive grade (same bake as export lut3d). */
  grade?: GradeSpec
  /** Preview before/after: skip grade when true. */
  gradeBypass?: boolean
  /** Preview split: left ungraded, right graded. */
  gradeSplit?: boolean
  /** SF-11 lens correction (same coeffs as export ffLens); applied before grade. */
  lens?: LensSpec
  /** COLOUR-K6 user LUT lattice (already expanded to 3D when needed). */
  userLutCube?: ParsedCube | null
  userLutIntensity?: number
  userLutOrder?: LutOrder
  /** LAY-luma-key on the clip (applied after grade/LUT). */
  key?: KeySpec
  /** LAY-luma-key on the scene panel (applied after clip key). */
  panelKey?: KeySpec
  /** LAY-masks vector masks on the clip (after luma key). */
  masks?: VectorMask[]
  /** LAY-masks on the scene panel (after clip masks). */
  panelMasks?: VectorMask[]
  /** Fit or Fill for this picture (Adaptive already decided). */
  fit: Exclude<FitMode, 'adaptive'>
  focusX: number
  focusY: number
  /** Background areas (G5): the picture is squeezed to the whole cell, whatever its shape. */
  stretch?: boolean
  /** Blurred bars around a fitted picture: Gaussian radius in export pixels (0 = background colour). */
  blur: number
  /** Part of the picture to use (a clip's crop), 0..1 of each side. */
  crop?: { x: number; y: number; w: number; h: number }
  /** Picture keyframes sampled at this frame (K1d): the framed picture is moved, scaled, rotated, cropped and faded. */
  kf?: VisualState
  /** Music-driven lane colour/blur (R14-modulation-video-c): a canvas filter on the keyed cell picture (with `kf`). */
  modFilter?: string
  /** Shown in the cell while its media isn't available. */
  label?: string
  /** Drawn over the panel before it (a dissolve): the whole cell, bars included, at this opacity. */
  alpha?: number
  /** A fade: the cell covered by this colour at this opacity. */
  veil?: { color: string; alpha: number }
  /** A shaped transition: this cell mixed over the one drawn before it (whole cells, as the export's handles are). */
  shaped?: ShapedFrame
  /**
   * The panel's opacity when see-through (T30): the panel's paints (consecutive, same `rect`) are
   * drawn on their own and laid over what is behind them at `shownAlpha(opacity)`, as the export's
   * overlay does with a constant alpha.
   */
  opacity?: number
  /**
   * Border, rounded corners and shadow of the panel (G3). The panel's paints (consecutive, same `rect`) share one
   * `edges` object: the shadow goes behind them once, the picture is clipped to the rounded rectangle and the
   * border is drawn over it, inside the cell, as the export's ring stream and alpha mask do.
   */
  edges?: PanelEdges
  /**
   * The panel's own background (G4): laid under its picture, over the scene colour, at opacity `a`: a `color`, or a
   * `frame` covering the cell (none yet: only the scene colour shows, as the export's base colour does for a missing file).
   */
  bg?: { a: number; color?: string; frame?: Frame | null }
}

/** The rounded rectangle of a cell as a path in export pixels (the current transform scales it). */
function cellPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number | undefined): void {
  const r = effRadius(radius, w, h)
  if (r > 0) g.roundRect(x, y, w, h, r)
  else g.rect(x, y, w, h)
}

/** The shadow behind a panel: its rounded rectangle, offset, blurred like the export's two box passes. */
function paintShadow(g: CanvasRenderingContext2D, scale: number, rect: PxRect, e: PanelEdges): void {
  const s = e.shadow
  if (!s) return
  g.save()
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.globalAlpha = shownAlpha(edgeAlpha(s))
  g.fillStyle = s.color
  if (s.blur > 0) g.filter = `blur(${(blurSigma(s.blur) * scale).toFixed(2)}px)`
  g.beginPath()
  cellPath(g, rect.x + s.dx, rect.y + s.dy, rect.w, rect.h, e.radius)
  g.fill()
  g.restore()
}

/** The border: the ring between the rounded cell and the cell inset by the border width, over the picture. */
function paintBorder(g: CanvasRenderingContext2D, scale: number, rect: PxRect, e: PanelEdges): void {
  const b = e.border
  const bw = effBorderWidth(b, rect.w, rect.h)
  if (!b || bw <= 0) return
  const r = effRadius(e.radius, rect.w, rect.h)
  g.save()
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.globalAlpha = shownAlpha(edgeAlpha(b))
  g.fillStyle = b.color
  g.beginPath()
  cellPath(g, rect.x, rect.y, rect.w, rect.h, r)
  cellPath(g, rect.x + bw, rect.y + bw, rect.w - 2 * bw, rect.h - 2 * bw, Math.max(0, r - bw))
  g.fill('evenodd')
  g.restore()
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
function blurredCover(g: CanvasRenderingContext2D, p: PanelPaint, w: number, h: number, scale: number, gl: FilterGL | null): void {
  const f = p.frame!
  const src = sourceRegion(p)
  let b = fitRect(src.w, src.h, w, h, 'cover')
  b.sx += src.x
  b.sy += src.y
  let source: CanvasImageSource = f.source
  let css = p.filter === 'none' ? '' : p.filter
  // The export filters the cell-sized copy, then blurs it.
  const out = gl && p.steps?.length ? gl.run(f.source, f.w, f.h, { x: b.sx, y: b.sy, w: b.sw, h: b.sh }, Math.ceil(w * scale), Math.ceil(h * scale), p.steps, w, h) : null
  if (out) {
    source = out.canvas
    b = { ...b, sx: out.x, sy: out.y, sw: out.w, sh: out.h }
    css = ''
  }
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
  for (const [sx, sw, dx, dw] of cols) for (const [sy, sh, dy, dh] of rows) s.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh)
  g.filter = `${css} blur(${(p.blur * scale).toFixed(2)}px)`.trim()
  g.drawImage(scratch, 0, 0, cw, ch, -m, -m, cw / scale, ch / scale)
  g.filter = 'none'
}

/**
 * What lies behind the panels: the scene's base colour, or a drawn background picture (D2
 * backgrounds). `picture` is canvas-sized (canvas pixels, like `g`). With `through` (show-through,
 * plan §2.3) a cell's bars are its crop of the picture, as the export lays each contain clip on its
 * slice of the background segment; otherwise bars are the colour and only gaps show the picture.
 */
export interface Backdrop {
  color: string
  picture?: CanvasImageSource | null
  through?: boolean
}

const backdropOf = (b: string | Backdrop): Backdrop => (typeof b === 'string' ? { color: b } : b)

/**
 * Fills a cell (export pixels) with what its bars show: the colour, or with show-through the
 * picture's crop at the cell (never flipped: the export's slice ends up unflipped in the frame).
 */
function fillCell(g: CanvasRenderingContext2D, scale: number, b: Backdrop, x: number, y: number, w: number, h: number): void {
  if (b.picture && b.through) {
    const r = { x: Math.round(x * scale), y: Math.round(y * scale), w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.drawImage(b.picture, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h)
    g.restore()
    return
  }
  g.fillStyle = b.color
  g.fillRect(x, y, w, h)
}

/**
 * Draws one montage frame. Geometry is in export pixels and scaled by `scale`, so the preview's
 * panel cells, letterboxing and crops match the exported video, just at a lower resolution.
 */
export function paint(g: CanvasRenderingContext2D, scale: number, background: string | Backdrop, panels: PanelPaint[]): void {
  const b = backdropOf(background)
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.filter = 'none'
  g.fillStyle = b.color
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  if (b.picture) g.drawImage(b.picture, 0, 0, g.canvas.width, g.canvas.height)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  for (let k = 0; k < panels.length; ) {
    const p = panels[k]
    if (p.opacity === undefined && !p.edges) {
      paintOne(g, scale, b, p)
      k++
      continue
    }
    let e = k + 1
    while (e < panels.length && panels[e].rect === p.rect && panels[e].opacity === p.opacity && panels[e].edges === p.edges) e++
    const group = panels.slice(k, e)
    // The shadow goes on first, behind the panel (and over the panels drawn before it).
    if (p.edges?.shadow) paintShadow(g, scale, p.rect, p.edges)
    if (p.opacity !== undefined) paintSeeThrough(g, scale, b, group, p.opacity)
    else {
      for (const q of group) paintOne(g, scale, b, q)
      if (p.edges?.border) paintBorder(g, scale, p.rect, p.edges)
    }
    k = e
  }
}

function paintOne(g: CanvasRenderingContext2D, scale: number, b: Backdrop, p: PanelPaint): void {
  if (p.shaped) paintShaped(g, scale, b, p, p.shaped)
  else paintPanel(g, scale, b, p)
}

let seeThroughLayer: CanvasRenderingContext2D | null = null

/**
 * A see-through panel: its cell is drawn on a copy of what is behind it (so, at 100%, exactly as an
 * opaque panel), then laid back at the panel's opacity: behind + α·(cell − behind).
 */
function paintSeeThrough(g: CanvasRenderingContext2D, scale: number, b: Backdrop, paints: PanelPaint[], opacity: number): void {
  const c = g.canvas
  if (!seeThroughLayer) seeThroughLayer = document.createElement('canvas').getContext('2d', { alpha: false })!
  const l = seeThroughLayer
  if (l.canvas.width !== c.width || l.canvas.height !== c.height) {
    l.canvas.width = c.width
    l.canvas.height = c.height
  }
  const { x, y, w, h } = paints[0].rect
  const x0 = Math.max(0, Math.floor(x * scale))
  const y0 = Math.max(0, Math.floor(y * scale))
  const r = { x: x0, y: y0, w: Math.max(1, Math.min(c.width, Math.ceil((x + w) * scale)) - x0), h: Math.max(1, Math.min(c.height, Math.ceil((y + h) * scale)) - y0) }
  l.setTransform(1, 0, 0, 1, 0, 0)
  l.globalAlpha = 1
  l.filter = 'none'
  l.drawImage(c, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h)
  l.imageSmoothingEnabled = true
  l.imageSmoothingQuality = 'high'
  for (const p of paints) paintOne(l, scale, b, p)
  // The border is part of the faded picture.
  if (paints[0].edges?.border) paintBorder(l, scale, paints[0].rect, paints[0].edges)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = shownAlpha(opacity)
  g.drawImage(l.canvas, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h)
  g.restore()
}

let shapedLayer: CanvasRenderingContext2D | null = null

/** The incoming cell drawn on its own, then mixed with the outgoing one already on `g`. */
function paintShaped(g: CanvasRenderingContext2D, scale: number, background: Backdrop, p: PanelPaint, f: ShapedFrame): void {
  const c = g.canvas
  if (!shapedLayer) shapedLayer = document.createElement('canvas').getContext('2d', { alpha: false })!
  const l = shapedLayer
  if (l.canvas.width !== c.width || l.canvas.height !== c.height) {
    l.canvas.width = c.width
    l.canvas.height = c.height
  }
  const { x, y, w, h } = p.rect
  l.setTransform(scale, 0, 0, scale, 0, 0)
  fillCell(l, scale, background, x, y, w, h)
  l.imageSmoothingEnabled = true
  l.imageSmoothingQuality = 'high'
  paintPanel(l, scale, background, p)
  const r = { x: Math.round(x * scale), y: Math.round(y * scale), w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
  const out = transitionGL()?.run(c, c.width, c.height, r, l.canvas, c.width, c.height, r, r.w, r.h, f)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  // Rounded corners (G3): the mixed cell is clipped to the rounded rectangle.
  if (p.edges?.radius) {
    g.beginPath()
    g.setTransform(scale, 0, 0, scale, 0, 0)
    cellPath(g, x, y, w, h, p.edges.radius)
    g.clip()
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
  // Without WebGL2 a crossfade stands in.
  if (out) g.drawImage(out.canvas, out.x, out.y, out.w, out.h, r.x, r.y, r.w, r.h)
  else {
    g.globalAlpha = f.p
    g.drawImage(l.canvas, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h)
  }
  g.restore()
}

/**
 * A panel's own background (G4): the scene colour (the export lays the background over it, not over a show-through
 * picture), then the colour or the file's picture covering the cell at the background's opacity. In the cell's
 * coordinates (the caller has set the scale transform and the clip).
 */
function paintPanelBg(g: CanvasRenderingContext2D, scale: number, background: Backdrop, p: PanelPaint, outer: number): void {
  const { x, y, w, h } = p.rect
  const bg = p.bg!
  g.fillStyle = background.color
  g.fillRect(x, y, w, h)
  const alpha = shownAlpha(bg.a)
  if (alpha <= 0) return
  g.globalAlpha = outer * alpha
  if (bg.frame) {
    const f = fitRect(bg.frame.w, bg.frame.h, w, h, 'cover', 0.5, 0.5)
    g.drawImage(bg.frame.source, f.sx, f.sy, f.sw, f.sh, x + f.dx, y + f.dy, f.dw, f.dh)
  } else if (bg.color) {
    g.fillStyle = bg.color
    g.fillRect(x, y, w, h)
  }
  g.globalAlpha = outer
}

/** The framed cell picture (flip, fit, blurred bars, filters) at the cell's origin in the current transform. */
function drawCellPicture(g: CanvasRenderingContext2D, scale: number, p: PanelPaint, w: number, h: number): void {
  g.save()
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
    const f = p.stretch ? { sx: 0, sy: 0, sw: src.w, sh: src.h, dx: 0, dy: 0, dw: w, dh: h } : fitRect(src.w, src.h, w, h, p.fit, p.focusX, p.focusY)
    f.sx += src.x
    f.sy += src.y
    const gl = p.steps?.length ? filterGL() : null
    if (p.blur > 0 && p.fit === 'contain' && (f.dw < w || f.dh < h)) {
      blurredCover(g, p, w, h, scale, gl)
    }
    const out = gl
      ? gl.run(p.frame.source, p.frame.w, p.frame.h, { x: f.sx, y: f.sy, w: f.sw, h: f.sh }, Math.max(1, Math.round(f.dw * scale)), Math.max(1, Math.round(f.dh * scale)), p.steps!, f.dw, f.dh)
      : null
    if (out) g.drawImage(out.canvas, out.x, out.y, out.w, out.h, f.dx, f.dy, f.dw, f.dh)
    else {
      g.filter = p.filter
      g.drawImage(p.frame.source, f.sx, f.sy, f.sw, f.sh, f.dx, f.dy, f.dw, f.dh)
      g.filter = 'none'
    }
    applyGradeAndLutOnCell(g, scale, p, f.dx, f.dy, f.dw, f.dh)
  }
  g.restore()
}

/** Apply shared CPU lens + grade + user LUT (COLOUR-lens/K5/K6) to the drawn cell picture. */
function applyGradeAndLutOnCell(
  g: CanvasRenderingContext2D,
  _scale: number,
  p: PanelPaint,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const wantLens = Boolean(p.lens && hasLens({ lens: p.lens }))
  const wantGrade = Boolean(p.grade && hasGrade({ grade: p.grade }) && !p.gradeBypass)
  const wantLut = Boolean(p.userLutCube && (p.userLutIntensity ?? 1) > 0)
  const wantKey = keyActive(p.key)
  const wantPanelKey = keyActive(p.panelKey)
  const wantMasks = masksActive(p.masks)
  const wantPanelMasks = masksActive(p.panelMasks)
  if (!wantLens && !wantGrade && !wantLut && !wantKey && !wantPanelKey && !wantMasks && !wantPanelMasks) return
  try {
    const m = g.getTransform()
    const x0 = m.a * dx + m.c * dy + m.e
    const y0 = m.b * dx + m.d * dy + m.f
    const x1 = m.a * (dx + dw) + m.c * (dy + dh) + m.e
    const y1 = m.b * (dx + dw) + m.d * (dy + dh) + m.f
    const x = Math.max(0, Math.floor(Math.min(x0, x1)))
    const y = Math.max(0, Math.floor(Math.min(y0, y1)))
    const w = Math.max(1, Math.ceil(Math.abs(x1 - x0)))
    const h = Math.max(1, Math.ceil(Math.abs(y1 - y0)))
    const run = (img: ImageData): void => {
      // Export order: lens → grade → looks(WebGL) → user LUT → clip luma key → panel luma key → masks.
      if (wantLens && p.lens) applyLensRgba8(img.data, img.width, img.height, p.lens)
      const order = p.userLutOrder ?? 'grade-then-lut'
      const gradeFirst = order !== 'lut-then-grade'
      const grade = (): void => {
        if (wantGrade && p.grade) applyGradeRgba8(img.data, p.grade)
      }
      const lut = (): void => {
        if (wantLut && p.userLutCube) applyUserLutRgba8(img.data, p.userLutCube, p.userLutIntensity ?? 1)
      }
      if (gradeFirst) {
        grade()
        lut()
      } else {
        lut()
        grade()
      }
      if (wantKey && p.key) applyLumaKeyRgba(img.data, lumaParamsOf(p.key))
      if (wantPanelKey && p.panelKey) applyLumaKeyRgba(img.data, lumaParamsOf(p.panelKey))
      if (wantMasks && p.masks) applyMasksRgba(img.data, img.width, img.height, p.masks)
      if (wantPanelMasks && p.panelMasks) applyMasksRgba(img.data, img.width, img.height, p.panelMasks)
    }
    if (p.gradeSplit) {
      const mid = Math.floor(w / 2)
      if (mid <= 0 || mid >= w) return
      const img = g.getImageData(x + mid, y, w - mid, h)
      run(img)
      g.putImageData(img, x + mid, y)
      return
    }
    const img = g.getImageData(x, y, w, h)
    run(img)
    g.putImageData(img, x, y)
  } catch {
    // Tainted canvas (rare); skip lens/grade/LUT rather than break preview.
  }
}

let kfLayer: CanvasRenderingContext2D | null = null

/**
 * A clip with picture keyframes (K1d): the framed cell picture is drawn on a transparent layer, then laid on the cell
 * moved as the export's `perspective` does (kfVisual.ts): crop box zoomed to the cell, scale and rotation about the
 * centre, offset as a fraction of the cell, at the keyed opacity over what is behind (the cell colour).
 */
function paintKeyed(g: CanvasRenderingContext2D, scale: number, p: PanelPaint, w: number, h: number): void {
  const st = p.kf!
  const cw = Math.max(1, Math.ceil(w * scale))
  const ch = Math.max(1, Math.ceil(h * scale))
  if (!kfLayer) kfLayer = document.createElement('canvas').getContext('2d')!
  const l = kfLayer
  if (l.canvas.width !== cw || l.canvas.height !== ch) {
    l.canvas.width = cw
    l.canvas.height = ch
  } else l.clearRect(0, 0, cw, ch)
  l.setTransform(scale, 0, 0, scale, 0, 0)
  l.globalAlpha = 1
  l.imageSmoothingEnabled = true
  l.imageSmoothingQuality = 'high'
  drawCellPicture(l, scale, p, w, h)
  g.save()
  g.globalAlpha *= Math.min(1, Math.max(0, st.opacity))
  g.translate(w / 2 + st.x * w, h / 2 + st.y * h)
  g.rotate((st.rotation * Math.PI) / 180)
  g.scale(st.scale, st.scale)
  g.translate(-w / 2, -h / 2)
  // Crop box -> whole cell.
  const cwf = Math.max(1e-3, st.cropW)
  const chf = Math.max(1e-3, st.cropH)
  if (p.modFilter && p.modFilter !== 'none') g.filter = p.modFilter
  g.drawImage(l.canvas, st.cropX * cw, st.cropY * ch, cwf * cw, chf * ch, 0, 0, w, h)
  g.restore()
}

function paintPanel(g: CanvasRenderingContext2D, scale: number, background: Backdrop, p: PanelPaint): void {
  const { x, y, w, h } = p.rect
  g.save()
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.beginPath()
  cellPath(g, x, y, w, h, p.edges?.radius)
  g.clip()
  // The export's panel stream is the whole cell: bars and empty panels are the background, laid opaque over any panel behind
  // (H1: an empty panel, or the bars of a Fit picture, must hide an overlapped panel here too). With a media background
  // the export pads cells with the colour (or its slice with show-through), so only gaps show the picture.
  // The export also blends whole cells, so the incoming cell's bars cover the outgoing picture too (`alpha`).
  if (p.alpha !== undefined) g.globalAlpha = p.alpha
  if (p.bg) paintPanelBg(g, scale, background, p, p.alpha ?? 1)
  else fillCell(g, scale, background, x, y, w, h)
  g.translate(x, y)
  if (p.kf && p.frame) paintKeyed(g, scale, p, w, h)
  else drawCellPicture(g, scale, p, w, h)
  if (p.veil && p.veil.alpha > 0) {
    g.globalAlpha = Math.min(1, p.veil.alpha)
    g.fillStyle = p.veil.color
    g.fillRect(0, 0, w, h)
  }
  g.restore()
  if (p.label && !p.frame) {
    g.save()
    g.setTransform(scale, 0, 0, scale, 0, 0)
    g.fillStyle = 'rgba(255,255,255,0.55)' // design-check-allow: preview overlay drawn over footage
    g.font = `${Math.max(12, Math.round(h / 18))}px Segoe UI, sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(p.label, x + w / 2, y + h / 2)
    g.restore()
  }
}

/** Whole-picture filters over everything drawn on `g` so far; W x H is the export size. */
export function filterFrame(g: CanvasRenderingContext2D, steps: FilterStep[], W: number, H: number): void {
  if (!steps.length) return
  const c = g.canvas
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = 1
  const out = filterGL()?.run(c, c.width, c.height, { x: 0, y: 0, w: c.width, h: c.height }, c.width, c.height, steps, W, H)
  if (out) g.drawImage(out.canvas, out.x, out.y, out.w, out.h, 0, 0, c.width, c.height)
  else {
    g.filter = cssFilter(steps)
    g.drawImage(c, 0, 0)
  }
  g.restore()
}
