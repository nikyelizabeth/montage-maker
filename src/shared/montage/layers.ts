import type { LayerPreset, MediaItem, Project } from '../types'
import { isAdjustmentLayer } from './adjustmentLayers'
import { gutterPx, panelRects, parseResolution, type PxRect } from './layouts'
import { isBlendMode } from './blendOps'
import type { Arrangement, BlendMode, ClipInstance, Layer, LayoutRef, Scene, ShapeStyle } from './model'
import { OVERLAY_PRESETS } from './overlayPresets'
import { clipFrames, sceneFrames } from './resolve'

/**
 * Overlay layers, worked out the same way for the preview and the export: which frames show a
 * layer, its box in output pixels, its opacity with fades, which moment of its clip it shows, and
 * the picture of a built-in shape (an SVG both sides rasterize).
 */

/** A layer ready to draw: its frames [f0, f1), its box and, for panel layers, the panel it is cut to. */
export interface PlacedLayer {
  layer: Layer
  /** Position in `arrangement.layers` (draw order). */
  index: number
  f0: number
  f1: number
  /** Box in output pixels before rotation. */
  box: PxRect
  /** Panel rectangle a panel or clip layer is cut off at. */
  clip: PxRect | null
  item?: MediaItem
  /**
   * Whole-frame layers: panel rectangles cut out of the layer for frames [f0, f1) (clips set to
   * mask whole-frame overlays). Output pixels and frames.
   */
  masks?: OverlayMask[]
  /** Made by an overlay rule for this clip (not in `arrangement.layers`). */
  rule?: { clip: string }
}

export interface OverlayMask {
  rect: PxRect
  f0: number
  f1: number
}

/** Blend of a layer; unset or unknown is normal. */
export const blendOf = (l: Pick<Layer, 'blend'>): BlendMode => (l.blend && isBlendMode(l.blend) ? l.blend : 'normal')

/** Where a clip shows: its scene, its panel's position in the scene and its output frames [f0, f1). */
export interface ClipPlace {
  scene: Scene
  /** Index into `scene.panels` (and the scene's panel rectangles). */
  k: number
  clip: ClipInstance
  f0: number
  f1: number
}

/** The scene and panel position of a clip (not in a mirror panel), or null. */
export function clipPanel(a: Arrangement, id: string): { scene: Scene; k: number } | null {
  for (const scene of a.scenes) {
    const k = scene.panels.findIndex((p) => p.mirrorOf === null && p.clips.some((c) => c.id === id))
    if (k >= 0) return { scene, k }
  }
  return null
}

/** Every clip's place, by clip id (mirror panels show their source's clips and add none). */
export function clipPlaces(a: Arrangement, fps: number): Map<string, ClipPlace> {
  const out = new Map<string, ClipPlace>()
  for (const scene of a.scenes) {
    const sf = sceneFrames(scene, fps)
    scene.panels.forEach((panel, k) => {
      if (panel.mirrorOf !== null) return
      const off = Math.round(panel.offset * fps)
      for (const clip of panel.clips) {
        const cf = clipFrames(clip, fps)
        const f0 = sf.f0 + Math.max(0, cf.f0 - off)
        const f1 = Math.min(sf.f1, sf.f0 + cf.f0 + cf.frames - off)
        if (f1 > f0) out.set(clip.id, { scene, k, clip, f0, f1 })
      }
    })
  }
  return out
}

export const layerItem = (p: Pick<Project, 'layerMedia'>, l: Layer): MediaItem | undefined =>
  l.sourceId ? p.layerMedia?.find((m) => m.id === l.sourceId) : undefined

/** Moving pictures: what the layer's clip lasts from its in point. Null for stills and shapes. */
export function clipLength(l: Layer, item: MediaItem | undefined): number | null {
  if (!item || item.kind === 'image' || !item.naturalDuration) return null
  return Math.max(0, item.naturalDuration - (l.in ?? 0))
}

/** Output frames [f0, f1) the layer shows on, or null (scene gone, nothing left, hidden past its clip). */
export function layerFrames(l: Layer, a: Arrangement, fps: number, item?: MediaItem, places?: Map<string, ClipPlace>): { f0: number; f1: number } | null {
  const total = Math.round(a.duration * fps)
  let lo = 0
  let hi = total
  if (l.target === 'clip') {
    const at = l.clip ? (places ?? clipPlaces(a, fps)).get(l.clip) : undefined
    if (!at) return null
    ;({ f0: lo, f1: hi } = at)
  } else if (l.scene !== undefined) {
    const scene = a.scenes.find((s) => s.id === l.scene)
    if (!scene) return null
    ;({ f0: lo, f1: hi } = sceneFrames(scene, fps))
  } else if (l.target === 'panel') return null
  const f0 = lo + Math.round(Math.max(0, l.start) * fps)
  let f1 = Math.min(hi, f0 + Math.round(Math.max(0, l.duration) * fps))
  const len = clipLength(l, item)
  if (len !== null && (l.end ?? 'loop') === 'hide') f1 = Math.min(f1, f0 + Math.max(1, Math.floor(len * fps + 1e-6)))
  f1 = Math.min(f1, total)
  return f1 > f0 ? { f0, f1 } : null
}

/** The rectangle a layer is positioned in: the frame, or its panel in its scene. */
export function targetRect(
  l: Pick<Layer, 'target' | 'scene' | 'panel' | 'clip'>,
  a: Arrangement,
  W: number,
  H: number,
  gutter: number,
  places?: Map<string, ClipPlace>
): PxRect | null {
  if (l.target === 'frame') return { x: 0, y: 0, w: W, h: H }
  if (l.target === 'clip') {
    const at = l.clip ? (places?.get(l.clip) ?? clipPanel(a, l.clip)) : null
    return at ? (panelRects(at.scene.layout, W, H, gutter)[at.k] ?? null) : null
  }
  const scene = a.scenes.find((s) => s.id === l.scene)
  if (!scene) return null
  const k = scene.panels.findIndex((p) => p.index === l.panel)
  if (k < 0) return null
  return panelRects(scene.layout, W, H, gutter)[k] ?? null
}

/** The box in whole output pixels, so preview and export put it on the same pixels. */
export function layerBox(l: Pick<Layer, 'x' | 'y' | 'w' | 'h'>, t: PxRect): PxRect {
  return {
    x: Math.round(t.x + l.x * t.w),
    y: Math.round(t.y + l.y * t.h),
    w: Math.max(2, Math.round(l.w * t.w)),
    h: Math.max(2, Math.round(l.h * t.h))
  }
}

/** Size of the area a box covers once rotated (whole pixels). */
export function rotatedSize(w: number, h: number, deg: number): { w: number; h: number } {
  const r = ((deg % 360) + 360) % 360
  if (r === 0 || r === 180) return { w, h }
  if (r === 90 || r === 270) return { w: h, h: w }
  const a = (r * Math.PI) / 180
  return { w: Math.ceil(Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))), h: Math.ceil(Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) }
}

/**
 * Every layer that shows somewhere, bottom first: overlays repeated inside panels by overlay rules
 * (resolved arrangements only), then the project's layers in their order. Whole-frame layers carry
 * the panel masks of clips set to mask them.
 */
export function placeLayers(p: Pick<Project, 'layerMedia' | 'render' | 'arrangement'>, a: Arrangement = p.arrangement): PlacedLayer[] {
  const layers = a.layers ?? []
  const ruled = a.scenes.some((s) => s.panels.some((sp) => sp.clips.some((c) => c.overlays?.length || c.overlayMask)))
  if (!layers.length && !ruled) return []
  const fps = p.render.fps
  const [W, H] = parseResolution(p.render.resolution)
  const gutter = gutterPx(p.render, W, H)
  const places = ruled || layers.some((l) => l.target === 'clip') ? clipPlaces(a, fps) : new Map<string, ClipPlace>()
  const out: PlacedLayer[] = []
  const masks: OverlayMask[] = []
  for (const at of places.values()) {
    const rect = panelRects(at.scene.layout, W, H, gutter)[at.k]
    if (!rect) continue
    if (at.clip.overlayMask) masks.push({ rect, f0: at.f0, f1: at.f1 })
    at.clip.overlays?.forEach((look, i) => {
      const layer: Layer = {
        id: `rule:${at.clip.id}:${i}`,
        name: OVERLAY_PRESETS[look.preset.kind]?.label ?? 'Overlay',
        preset: look.preset,
        target: 'clip',
        clip: at.clip.id,
        start: 0,
        duration: (at.f1 - at.f0) / fps,
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        ...(look.opacity !== undefined ? { opacity: look.opacity } : {}),
        ...(look.blend ? { blend: look.blend } : {})
      }
      out.push({ layer, index: -1, f0: at.f0, f1: at.f1, box: { ...rect }, clip: rect, rule: { clip: at.clip.id } })
    })
  }
  layers.forEach((layer, index) => {
    if (layer.hidden) return
    const item = layerItem(p, layer)
    const adjustment = isAdjustmentLayer(layer)
    // Adjustments need no media/shape/preset; ordinary overlays still require one. A 3D layer (`threeD`) draws its own scene.
    if (!adjustment && (layer.sourceId ? !item || item.missing : !layer.shape && !layer.preset && !layer.threeD)) return
    const frames = layerFrames(layer, a, fps, item, places)
    const t = frames && targetRect(layer, a, W, H, gutter, places)
    if (!frames || !t) return
    const pl: PlacedLayer = { layer, index, ...frames, box: layerBox(layer, t), clip: layer.target === 'frame' ? null : t, item }
    if (layer.target === 'frame') {
      const mine = masks.filter((m) => m.f0 < frames.f1 && m.f1 > frames.f0)
      if (mine.length) pl.masks = mine
    }
    out.push(pl)
  })
  return out
}

/** One overlay showing over a clip, for the inspector's effective-layer list. */
export interface LayerOverClip {
  id: string
  name: string
  /** frame: drawn once over the whole picture; panel / clip: a layer cut to this panel; rule: repeated in panels by an overlay rule. */
  kind: 'frame' | 'panel' | 'clip' | 'rule'
  /** A whole-frame layer this clip's mask cuts away over its panel. */
  masked: boolean
}

/** The overlays showing at some point while clip `id` shows, top first. `a` should be resolved (`effectiveArrangement`). */
export function layersOverClip(p: Pick<Project, 'layerMedia' | 'render' | 'arrangement'>, a: Arrangement, id: string): LayerOverClip[] {
  const at = clipPlaces(a, p.render.fps).get(id)
  if (!at) return []
  const panel = at.scene.panels[at.k]
  return placeLayers(p, a)
    .filter((pl) => {
      if (pl.f0 >= at.f1 || pl.f1 <= at.f0) return false
      const l = pl.layer
      if (pl.rule) return pl.rule.clip === id
      if (l.target === 'clip') return l.clip === id
      if (l.target === 'panel') return l.scene === at.scene.id && l.panel === panel.index
      return true
    })
    .map((pl) => ({ id: pl.layer.id, name: pl.layer.name, kind: pl.rule ? 'rule' : pl.layer.target, masked: pl.layer.target === 'frame' && !!at.clip.overlayMask }) as LayerOverClip)
    .reverse()
}

/** Opacity of frame `k` (0-based) of a layer showing for `n` frames: its opacity, faded in and out. */
export function layerAlpha(l: Layer, k: number, n: number, fps: number): number {
  const t = k / fps
  const d = n / fps
  let a = l.opacity ?? 1
  if (l.fadeIn && l.fadeIn > 0) a *= Math.min(1, Math.max(0, t / l.fadeIn))
  if (l.fadeOut && l.fadeOut > 0) a *= Math.min(1, Math.max(0, (d - t) / l.fadeOut))
  return a
}

/**
 * Media time that shows the source frame of frame `k` of the layer, as `decodeTime` does for clips:
 * the export's fps filter picks the last source frame before (k + ½) / fps. A loop starts at the in
 * point and then repeats the whole clip; a freeze stays on the last frame. Stills and shapes: 0.
 */
export function layerSourceTime(l: Layer, k: number, fps: number, item: MediaItem | undefined): number {
  const start = l.in ?? 0
  const len = clipLength(l, item)
  if (len === null || len <= 0) return start
  let s = start + (k + 0.5) / fps
  const end = l.end ?? 'loop'
  if (end === 'loop') {
    const natural = item!.naturalDuration!
    if (s >= natural) s = (s - natural) % natural
  } else if (end === 'freeze') s = Math.min(s, start + len)
  return Math.max(0, s - 0.0005)
}

/**
 * The part of a (rotated) layer left inside its panel: where it lands and which part of the rotated
 * picture that is. Null when nothing is left.
 */
export function clipToPanel(x: number, y: number, w: number, h: number, panel: PxRect): { x: number; y: number; w: number; h: number; sx: number; sy: number } | null {
  const x0 = Math.max(x, panel.x)
  const y0 = Math.max(y, panel.y)
  const x1 = Math.min(x + w, panel.x + panel.w)
  const y1 = Math.min(y + h, panel.y + panel.h)
  if (x1 - x0 < 1 || y1 - y0 < 1) return null
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, sx: x0 - x, sy: y0 - y }
}

/** Where the rotated picture's top-left corner goes, so it turns about the box centre. */
export function rotatedOrigin(box: PxRect, deg: number): { x: number; y: number; w: number; h: number } {
  const r = rotatedSize(box.w, box.h, deg)
  return { x: Math.round(box.x + box.w / 2 - r.w / 2), y: Math.round(box.y + box.h / 2 - r.h / 2), ...r }
}

const esc = (c: string): string => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#000000')

/** A shape's picture at `w`×`h` pixels; `scale` turns its 1080-line outline width into output pixels. */
export function shapeSvg(s: ShapeStyle, w: number, h: number, scale: number): string {
  const sw = s.stroke ? Math.max(0, s.strokeWidth * scale) : 0
  const fill = s.fill ? esc(s.fill) : 'none'
  const stroke = s.stroke && sw > 0 ? `stroke="${esc(s.stroke)}" stroke-width="${sw.toFixed(2)}"` : ''
  const i = sw / 2
  let body: string
  switch (s.type) {
    case 'ellipse':
      body = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${Math.max(0, w / 2 - i)}" ry="${Math.max(0, h / 2 - i)}" fill="${fill}" ${stroke}/>`
      break
    case 'triangle':
      body = `<polygon points="${w / 2},${i} ${w - i},${h - i} ${i},${h - i}" fill="${fill}" ${stroke} stroke-linejoin="round"/>`
      break
    case 'line': {
      const lw = Math.max(1, s.strokeWidth * scale)
      body = `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${esc(s.stroke ?? s.fill ?? '#ffffff')}" stroke-width="${lw.toFixed(2)}"/>`
      break
    }
    case 'arrow': {
      const lw = Math.max(1, s.strokeWidth * scale)
      const head = Math.min(h / 2, w / 3)
      const c = esc(s.stroke ?? s.fill ?? '#ffffff')
      body =
        `<line x1="0" y1="${h / 2}" x2="${w - head * 0.9}" y2="${h / 2}" stroke="${c}" stroke-width="${lw.toFixed(2)}"/>` +
        `<polygon points="${w - head},${h / 2 - head} ${w},${h / 2} ${w - head},${h / 2 + head}" fill="${c}"/>`
      break
    }
    default: {
      const r = Math.max(0, Math.min(0.5, s.radius)) * Math.min(w, h)
      body = `<rect x="${i}" y="${i}" width="${Math.max(0, w - sw)}" height="${Math.max(0, h - sw)}" rx="${r}" ry="${r}" fill="${fill}" ${stroke}/>`
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
}

/** Outline widths are given for a 1080-line picture. */
export const shapeScale = (W: number, H: number): number => Math.min(W, H) / 1080

// ---------- Edits (pure: each returns a new layer list) ----------

/** What linked copies share. Timing, scope, lock, visibility and name stay per copy. */
export const LOOK_KEYS = [
  'sourceId',
  'shape',
  'preset',
  'adjustment',
  'grade',
  'blend',
  'key',
  'masks',
  'x',
  'y',
  'w',
  'h',
  'rotation',
  'opacity',
  'fadeIn',
  'fadeOut',
  'in',
  'end',
  'sound',
  'gain'
] as const satisfies readonly (keyof Layer)[]

const isLook = (k: string): boolean => (LOOK_KEYS as readonly string[]).includes(k)

/** Applies `patch` to a layer; look changes reach its linked copies too. Undefined values clear a field. */
export function updateLayers(layers: Layer[], id: string, patch: Partial<Layer>): Layer[] {
  const target = layers.find((l) => l.id === id)
  if (!target) return layers
  const look = Object.fromEntries(Object.entries(patch).filter(([k]) => isLook(k)))
  const apply = (l: Layer, p: Partial<Layer>): Layer => {
    const next = { ...l, ...p } as Layer
    for (const [k, v] of Object.entries(p)) if (v === undefined) delete (next as unknown as Record<string, unknown>)[k]
    return next
  }
  return layers.map((l) => {
    if (l.id === id) return apply(l, patch)
    if (target.link && l.link === target.link && Object.keys(look).length) return apply(l, look)
    return l
  })
}

export function newLayerId(layers: Layer[]): string {
  let n = layers.length + 1
  while (layers.some((l) => l.id === `L${n}`)) n++
  return `L${n}`
}

/** A copy just above the original, linked (shares its look) or independent. */
export function duplicateLayer(layers: Layer[], id: string, linked: boolean): Layer[] {
  const i = layers.findIndex((l) => l.id === id)
  if (i < 0) return layers
  const src = layers[i]
  const link = linked ? (src.link ?? `link-${src.id}`) : undefined
  const copy: Layer = { ...structuredClone(src), id: newLayerId(layers), name: `${src.name} copy` }
  if (link) copy.link = link
  else delete copy.link
  const out = layers.map((l) => (l.id === id && link ? { ...l, link } : l))
  out.splice(i + 1, 0, copy)
  return out
}

/** Copies of a panel layer for every other panel of its scene, linked to it. */
export function copyToAllPanels(layers: Layer[], id: string, panels: number[]): Layer[] {
  const src = layers.find((l) => l.id === id)
  if (!src || src.target !== 'panel') return layers
  const link = src.link ?? `link-${src.id}`
  let out = layers.map((l) => (l.id === id ? { ...l, link } : l))
  for (const p of panels) {
    if (p === src.panel) continue
    const copy: Layer = { ...structuredClone(src), id: newLayerId(out), name: `${src.name} (panel ${p + 1})`, panel: p, link }
    out = [...out, copy]
  }
  return out
}

export function removeLayers(layers: Layer[], ids: Set<string>): Layer[] {
  return layers.filter((l) => !ids.has(l.id))
}

/** Moves a layer one step up (towards the top) or down, or to the top or bottom. */
export function reorderLayer(layers: Layer[], id: string, to: 'up' | 'down' | 'top' | 'bottom'): Layer[] {
  const i = layers.findIndex((l) => l.id === id)
  if (i < 0) return layers
  const out = [...layers]
  const [l] = out.splice(i, 1)
  const j = to === 'top' ? out.length : to === 'bottom' ? 0 : Math.max(0, Math.min(out.length, i + (to === 'up' ? 1 : -1)))
  out.splice(j, 0, l)
  return out
}

/** A box `width` of the target wide with the picture's own shape, centred. */
export function fittedBox(aspect: number, targetAspect: number, width = 0.4): Pick<Layer, 'x' | 'y' | 'w' | 'h'> {
  let w = width
  let h = (w * targetAspect) / aspect
  if (h > 0.9) {
    h = 0.9
    w = (h * aspect) / targetAspect
  }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h }
}

/**
 * Where a layer of its kind is placed when added (Reset position): a file centred at 0.4 of the
 * width (`aspect`: its width / height), a shape in the middle (lines and arrows as a thin band),
 * a preset over the whole target.
 */
export function defaultLayerBox(l: Pick<Layer, 'sourceId' | 'shape' | 'preset'>, aspect: number, targetAspect: number): Pick<Layer, 'x' | 'y' | 'w' | 'h'> {
  if (l.shape) return l.shape.type === 'line' || l.shape.type === 'arrow' ? { x: 0.3, y: 0.46, w: 0.4, h: 0.08 } : { x: 0.35, y: 0.35, w: 0.3, h: 0.3 }
  if (l.sourceId) return fittedBox(aspect > 0 ? aspect : 1, targetAspect > 0 ? targetAspect : 1, 0.4)
  return { x: 0, y: 0, w: 1, h: 1 }
}

/** PiP inset size ladder (LAY-pip). Medium matches the historical corner width (0.18). */
export type PipSize = 's' | 'm' | 'l'
/** Corner for PiP inset placements / add-panel. */
export type PipCorner = 'tl' | 'tr' | 'bl' | 'br'

/** Fraction of the target width for each PiP size (aspect preserved via `corner`). */
export const PIP_SIZE_WIDTH: Record<PipSize, number> = { s: 0.12, m: 0.18, l: 0.28 }
/** Default margin from the frame/panel edge (same as the historical corner placement). */
export const PIP_MARGIN = 0.04

const CORNER_XY: Record<PipCorner, { cx: 0 | 1; cy: 0 | 1; label: string }> = {
  tl: { cx: 0, cy: 0, label: 'Top left' },
  tr: { cx: 1, cy: 0, label: 'Top right' },
  bl: { cx: 0, cy: 1, label: 'Bottom left' },
  br: { cx: 1, cy: 1, label: 'Bottom right' }
}

const SIZE_LABEL: Record<PipSize, string> = { s: 'S', m: 'M', l: 'L' }

/** Built-in placements; `aspect` is the picture's width / height and `targetAspect` the frame's or panel's. */
export const PLACEMENTS: { id: string; label: string; box: (aspect: number, targetAspect: number) => Pick<Layer, 'x' | 'y' | 'w' | 'h'> }[] = [
  { id: 'full', label: 'Fill the frame', box: () => ({ x: 0, y: 0, w: 1, h: 1 }) },
  { id: 'centre', label: 'Centre', box: (a, t) => fittedBox(a, t, 0.4) },
  // Legacy corner ids keep medium size + margin (existing projects / muscle memory).
  { id: 'tl', label: 'Top left', box: (a, t) => corner(a, t, 0, 0) },
  { id: 'tr', label: 'Top right', box: (a, t) => corner(a, t, 1, 0) },
  { id: 'bl', label: 'Bottom left', box: (a, t) => corner(a, t, 0, 1) },
  { id: 'br', label: 'Bottom right (watermark)', box: (a, t) => corner(a, t, 1, 1) },
  // LAY-pip: explicit S/M/L ladder (M duplicates the legacy ids for discoverability).
  ...(['tl', 'tr', 'bl', 'br'] as PipCorner[]).flatMap((c) =>
    (['s', 'm', 'l'] as PipSize[]).map((sz) => {
      const meta = CORNER_XY[c]
      const id = `${c}-${sz}`
      const watermark = c === 'br' && sz === 'm' ? ' (watermark)' : ''
      return {
        id,
        label: `${meta.label} (${SIZE_LABEL[sz]})${watermark}`,
        box: (a: number, t: number) => corner(a, t, meta.cx, meta.cy, sz)
      }
    })
  ),
  { id: 'lower', label: 'Lower third', box: () => ({ x: 0.05, y: 0.72, w: 0.9, h: 0.18 }) }
]

/**
 * Corner inset with aspect preserved. Default size/margin match the pre-LAY-pip corner placement
 * (`w=0.18`, `m=0.04`) so `tl`/`tr`/`bl`/`br` stay bit-identical.
 */
export function corner(
  aspect: number,
  targetAspect: number,
  cx: 0 | 1,
  cy: 0 | 1,
  size: PipSize = 'm',
  margin = PIP_MARGIN
): Pick<Layer, 'x' | 'y' | 'w' | 'h'> {
  const m = Math.max(0, Math.min(0.45, margin))
  const w = PIP_SIZE_WIDTH[size] ?? PIP_SIZE_WIDTH.m
  const h = Math.min(0.4, (w * targetAspect) / Math.max(1e-9, aspect))
  const ww = (h * aspect) / Math.max(1e-9, targetAspect)
  return { x: cx ? 1 - m - ww : m, y: cy ? 1 - m * targetAspect - h : m * targetAspect, w: ww, h }
}

/** Normalized inset box for a PiP corner (layer placement or add-panel rect). */
export function pipInsetBox(
  aspect: number,
  targetAspect: number,
  pipCorner: PipCorner,
  size: PipSize = 'm',
  margin = PIP_MARGIN
): Pick<Layer, 'x' | 'y' | 'w' | 'h'> {
  const { cx, cy } = CORNER_XY[pipCorner]
  return corner(aspect, targetAspect, cx, cy, size, margin)
}

/** Output-pixel rectangle for adding a PiP panel (empty until media is chosen — never inserts media). */
export function pipInsetPx(
  W: number,
  H: number,
  pipCorner: PipCorner,
  size: PipSize = 'm',
  margin = PIP_MARGIN,
  aspect = 16 / 9
): PxRect {
  const box = pipInsetBox(aspect, W / Math.max(1e-9, H), pipCorner, size, margin)
  return {
    x: Math.round(box.x * W),
    y: Math.round(box.y * H),
    w: Math.max(2, Math.round(box.w * W)),
    h: Math.max(2, Math.round(box.h * H))
  }
}

/** Split-screen templates reuse the existing layout gallery (never a second layout engine). */
export type PipSplitId = 'side-by-side' | 'top-bottom'

export const PIP_SPLIT_TEMPLATES: { id: PipSplitId; label: string; layoutId: string }[] = [
  { id: 'side-by-side', label: 'Side by side', layoutId: '2x1' },
  { id: 'top-bottom', label: 'Top / bottom', layoutId: '1x2' }
]

/**
 * LayoutRef for a named split; null if unknown.
 * Same geometry as the layout gallery `2x1` / `1x2` (never a second layout engine).
 */
export function pipSplitLayout(id: PipSplitId | string): LayoutRef | null {
  const row = PIP_SPLIT_TEMPLATES.find((t) => t.id === id)
  if (!row) return null
  if (row.layoutId === '2x1') return { kind: 'grid', cols: 2, rows: 1 }
  if (row.layoutId === '1x2') return { kind: 'grid', cols: 1, rows: 2 }
  return null
}

/** Suggested G3 edges for a new PiP panel (optional; apply only when the caller asks). */
export const PIP_DEFAULT_BORDER = { w: 4, color: '#ffffff' as const }
export const PIP_DEFAULT_SHADOW = { dx: 6, dy: 6, blur: 8, color: '#000000' as const, a: 0.45 }

export type PipTemplate =
  | { kind: 'inset'; id: string; label: string; corner: PipCorner; size: PipSize }
  | { kind: 'split'; id: PipSplitId; label: string; layoutId: string }

/** Named PiP / split templates (Inspector + tests). Insets map to PLACEMENTS; splits to layout grids. */
export const PIP_TEMPLATES: PipTemplate[] = [
  ...(['tl', 'tr', 'bl', 'br'] as PipCorner[]).flatMap((c) =>
    (['s', 'm', 'l'] as PipSize[]).map((sz) => ({
      kind: 'inset' as const,
      id: `pip-${c}-${sz}`,
      label: `${CORNER_XY[c].label} (${SIZE_LABEL[sz]})`,
      corner: c,
      size: sz
    }))
  ),
  ...PIP_SPLIT_TEMPLATES.map((t) => ({ kind: 'split' as const, id: t.id, label: t.label, layoutId: t.layoutId }))
]

/** Lookup a built-in placement by id (legacy or S/M/L). */
export function placementById(id: string): (typeof PLACEMENTS)[number] | undefined {
  return PLACEMENTS.find((p) => p.id === id)
}

/** Lookup a PiP template by id. */
export function pipTemplateById(id: string): PipTemplate | undefined {
  return PIP_TEMPLATES.find((t) => t.id === id)
}

/** A preset's look applied to a layer (the file stays). */
export function presetLook(p: LayerPreset, l: Layer): Partial<Layer> {
  const look: Partial<Layer> = {
    x: p.look.x,
    y: p.look.y,
    w: p.look.w,
    h: p.look.h,
    rotation: p.look.rotation,
    opacity: p.look.opacity,
    fadeIn: p.look.fadeIn,
    fadeOut: p.look.fadeOut,
    blend: p.look.blend
  }
  if (l.shape && p.look.shape) look.shape = p.look.shape
  if (l.preset && p.look.preset) look.preset = p.look.preset
  return look
}

/**
 * What happens to a file's transparency, in words. Every case either keeps it or says why not;
 * nothing is flattened silently.
 */
export function transparencyNote(item: MediaItem): string {
  const ext = item.path.slice(item.path.lastIndexOf('.')).toLowerCase()
  if (item.alpha) {
    if (item.kind === 'video') return 'Has transparency: kept in the preview (a see-through stand-in) and in the export.'
    return 'Has transparency: kept in the preview and the export.'
  }
  if (item.kind === 'video') {
    if (item.codec === 'hevc') return "No transparency read: HEVC with alpha (from Apple apps) can't be decoded with its transparency, so it covers what's under it. Export it as WebM (VP9) with alpha instead."
    return 'No transparency: this video covers what is under it. For see-through video use WebM (VP8/VP9 with alpha).'
  }
  if (ext === '.webp' && item.kind === 'image') return 'Animated WebP plays as a still (its first frame). Use a GIF or a video for movement.'
  if (ext === '.jpg' || ext === '.jpeg') return 'JPEG has no transparency: it covers what is under it. Use PNG or WebP for see-through pictures.'
  return 'No transparent areas: it covers what is under it.'
}
