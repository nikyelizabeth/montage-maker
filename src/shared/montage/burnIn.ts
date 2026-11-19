/**
 * Export burn-in for review copies (CE-burn-in).
 *
 * Method (CP1 audit, FFmpeg 9.0.2-montage-mirage): `ffmpeg -filters` has **overlay** and
 * **no drawtext** (also no ass/subtitles). Burn-in therefore uses the existing text-overlay
 * path: draw labels (SVG / canvas, same geometry for preview and export) then FFmpeg `overlay`.
 * Licence-neutral; no FFmpeg build change. Off by default — normal exports are unchanged.
 */
import { FPS, framesToTimecode, fpsToRational, isDropFrameRate, type Fps } from '../music/timebase'

/** Chosen export path after the drawtext audit. */
export const BURN_IN_METHOD = 'text-overlay' as const
export type BurnInMethod = typeof BURN_IN_METHOD

/** One-line evidence for reports / help. */
export const BURN_IN_METHOD_REASON =
  'vendor ffmpeg 9.0.2-montage-mirage: drawtext ABSENT, overlay PRESENT → text-overlay (SVG/canvas) + overlay filter; no build change'

export type BurnInTimecodeMode = 'off' | 'project' | 'source'
export type BurnInCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'centre'

/** Watermark: free text and/or an image (Library / layer-media path resolved by the caller). */
export interface BurnInWatermark {
  text: string
  /** Absolute or project-relative image path; empty = text only. */
  imagePath: string
  position: BurnInCorner
  /** Relative size 0.05..1 of the shorter output side (image) or font scale. */
  size: number
  /** 0..1 */
  opacity: number
}

/**
 * Per-export burn-in (ExportRequest / draft only — never project render defaults).
 * `enabled: false` (default) leaves the normal export untouched.
 */
export interface BurnInSettings {
  enabled: boolean
  timecode: BurnInTimecodeMode
  /** When timecode is on and the rate is 29.97/59.94, use drop-frame (;). */
  dropFrame: boolean
  clipName: boolean
  sceneName: boolean
  freeText: string
  watermark: BurnInWatermark
  /** Where the info stack (TC / clip / scene / free text) sits. */
  infoPosition: BurnInCorner
}

export const DEFAULT_BURN_IN_WATERMARK: BurnInWatermark = {
  text: '',
  imagePath: '',
  position: 'bottom-right',
  size: 0.12,
  opacity: 0.35
}

export const DEFAULT_BURN_IN: BurnInSettings = {
  enabled: false,
  timecode: 'off',
  dropFrame: true,
  clipName: false,
  sceneName: false,
  freeText: '',
  watermark: { ...DEFAULT_BURN_IN_WATERMARK },
  infoPosition: 'top-left'
}

const CORNERS: readonly BurnInCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'centre']

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

function cornerOf(v: unknown, fallback: BurnInCorner): BurnInCorner {
  return typeof v === 'string' && (CORNERS as readonly string[]).includes(v) ? (v as BurnInCorner) : fallback
}

function cleanWatermark(v: unknown): BurnInWatermark {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  const size = typeof o.size === 'number' && Number.isFinite(o.size) ? Math.min(1, Math.max(0.05, o.size)) : DEFAULT_BURN_IN_WATERMARK.size
  return {
    text: typeof o.text === 'string' ? o.text.slice(0, 200) : '',
    imagePath: typeof o.imagePath === 'string' ? o.imagePath.slice(0, 1000) : '',
    position: cornerOf(o.position, DEFAULT_BURN_IN_WATERMARK.position),
    size,
    opacity: typeof o.opacity === 'number' ? clamp01(o.opacity) : DEFAULT_BURN_IN_WATERMARK.opacity
  }
}

/** Unknown / partial → safe settings; older builds ignore the field. */
export function cleanBurnIn(v: unknown): BurnInSettings {
  if (!v || typeof v !== 'object') return { ...DEFAULT_BURN_IN, watermark: { ...DEFAULT_BURN_IN_WATERMARK } }
  const o = v as Record<string, unknown>
  const tc = o.timecode === 'project' || o.timecode === 'source' || o.timecode === 'off' ? o.timecode : 'off'
  return {
    enabled: o.enabled === true,
    timecode: tc,
    dropFrame: o.dropFrame !== false,
    clipName: o.clipName === true,
    sceneName: o.sceneName === true,
    freeText: typeof o.freeText === 'string' ? o.freeText.slice(0, 200) : '',
    watermark: cleanWatermark(o.watermark),
    infoPosition: cornerOf(o.infoPosition, 'top-left')
  }
}

/** True when burn-in will change the picture (and the file should be labelled Review copy). */
export function burnInActive(s: BurnInSettings): boolean {
  if (!s.enabled) return false
  if (s.timecode !== 'off') return true
  if (s.clipName || s.sceneName) return true
  if (s.freeText.trim()) return true
  if (s.watermark.text.trim() || s.watermark.imagePath.trim()) return true
  return false
}

const REVIEW_SUFFIX = ' Review copy'

/** Suggest a basename with " Review copy" when burn-in is active; strip it when not. */
export function suggestExportBaseName(base: string, settings: BurnInSettings): string {
  const trimmed = base.replace(/\s+/g, ' ').trim()
  const without = trimmed.endsWith(REVIEW_SUFFIX) ? trimmed.slice(0, -REVIEW_SUFFIX.length).trimEnd() : trimmed
  if (!burnInActive(settings)) return without
  if (!without) return `Montage${REVIEW_SUFFIX}`
  return `${without}${REVIEW_SUFFIX}`
}

/** Rational fps for burn-in math (project float or stored rational). */
export function burnInFps(fps: number, rational?: { num: number; den: number } | null): Fps {
  if (rational && rational.num > 0 && rational.den > 0) return { num: rational.num, den: rational.den }
  return fpsToRational(fps) ?? FPS['30']
}

/** Drop-frame only when the rate supports it and the user left drop-frame on. */
export function burnInUseDropFrame(fps: Fps, settings: Pick<BurnInSettings, 'dropFrame' | 'timecode'>): boolean {
  if (settings.timecode === 'off') return false
  return settings.dropFrame && isDropFrameRate(fps)
}

export function formatBurnInTimecode(frame: number, fps: Fps, dropFrame: boolean): string {
  const f = Math.max(0, Math.floor(frame))
  return framesToTimecode(f, fps, dropFrame)
}

export interface BurnInFrameContext {
  /** Output frame index (0-based). */
  frame: number
  fps: Fps
  /** Scene name under the playhead, if any. */
  sceneName?: string | null
  /** Clip / file name under the playhead, if any. */
  clipName?: string | null
  /**
   * Source-timecode frame (from the clip's media timebase). When timecode mode is `source` and this
   * is missing, the project frame is used so preview and export still agree.
   */
  sourceFrame?: number | null
}

export interface BurnInLine {
  id: 'timecode' | 'clip' | 'scene' | 'free' | 'watermark'
  text: string
  x: number
  y: number
  /** CSS-like anchor for the text origin. */
  align: 'left' | 'right' | 'center'
  /** Font size in output pixels. */
  fontSize: number
  opacity: number
}

const MARGIN = 0.04

function stackOrigin(corner: BurnInCorner, W: number, H: number): { x: number; y: number; align: BurnInLine['align']; down: boolean } {
  const mx = Math.round(W * MARGIN)
  const my = Math.round(H * MARGIN)
  switch (corner) {
    case 'top-right':
      return { x: W - mx, y: my, align: 'right', down: true }
    case 'bottom-left':
      return { x: mx, y: H - my, align: 'left', down: false }
    case 'bottom-right':
      return { x: W - mx, y: H - my, align: 'right', down: false }
    case 'centre':
      return { x: Math.round(W / 2), y: Math.round(H * 0.12), align: 'center', down: true }
    default:
      return { x: mx, y: my, align: 'left', down: true }
  }
}

/**
 * Labels for one output frame. Preview and export must call this with the same context
 * (frame-exact parity).
 */
export function burnInLinesAt(settings: BurnInSettings, ctx: BurnInFrameContext, W: number, H: number): BurnInLine[] {
  if (!burnInActive(settings) || W < 16 || H < 16) return []
  const lines: BurnInLine[] = []
  const fontSize = Math.max(14, Math.round(Math.min(W, H) * 0.035))
  const gap = Math.round(fontSize * 1.25)
  const drop = burnInUseDropFrame(ctx.fps, settings)
  const origin = stackOrigin(settings.infoPosition, W, H)
  let row = 0
  const push = (id: BurnInLine['id'], text: string, opacity = 0.92): void => {
    const y = origin.down ? origin.y + row * gap : origin.y - row * gap
    lines.push({ id, text, x: origin.x, y, align: origin.align, fontSize, opacity })
    row++
  }

  if (settings.timecode !== 'off') {
    const frame =
      settings.timecode === 'source' && ctx.sourceFrame != null && Number.isFinite(ctx.sourceFrame)
        ? Math.max(0, Math.floor(ctx.sourceFrame))
        : ctx.frame
    push('timecode', formatBurnInTimecode(frame, ctx.fps, drop))
  }
  if (settings.clipName && ctx.clipName?.trim()) push('clip', ctx.clipName.trim())
  if (settings.sceneName && ctx.sceneName?.trim()) push('scene', ctx.sceneName.trim())
  if (settings.freeText.trim()) push('free', settings.freeText.trim())

  const wm = settings.watermark
  if (wm.text.trim()) {
    const o = stackOrigin(wm.position, W, H)
    const wmSize = Math.max(12, Math.round(Math.min(W, H) * wm.size * 0.5))
    lines.push({
      id: 'watermark',
      text: wm.text.trim(),
      x: o.x,
      y: o.down ? o.y : o.y - wmSize,
      align: o.align,
      fontSize: wmSize,
      opacity: wm.opacity
    })
  }
  return lines
}

/** Escape text for SVG. */
export function svgEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Full-frame transparent SVG for one burn-in frame (sharp / preview). Same string ⇒ same pixels
 * when rendered at the same size.
 */
export function burnInSvg(lines: BurnInLine[], W: number, H: number): string {
  const texts = lines
    .map((l) => {
      const anchor = l.align === 'right' ? 'end' : l.align === 'center' ? 'middle' : 'start'
      const fill = `fill="white" fill-opacity="${l.opacity.toFixed(3)}"`
      const stroke = `stroke="black" stroke-opacity="${Math.min(1, l.opacity).toFixed(3)}" stroke-width="${Math.max(1, Math.round(l.fontSize / 12))}" paint-order="stroke"`
      return `<text x="${l.x}" y="${l.y + l.fontSize}" text-anchor="${anchor}" font-family="Consolas,Menlo,monospace" font-size="${l.fontSize}" ${fill} ${stroke}>${svgEscape(l.text)}</text>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${texts}</svg>`
}

/** Preview and export preparation for one frame: identical SVG. */
export function burnInFrameSvg(settings: BurnInSettings, ctx: BurnInFrameContext, W: number, H: number): string {
  return burnInSvg(burnInLinesAt(settings, ctx, W, H), W, H)
}

/**
 * FFmpeg filter fragment: overlay a full-size burn-in RGBA input (`burnLabel`, e.g. `[3:v]`) on
 * `inLabel`, writing `outLabel`. Image watermark (separate input) is composited into the burn-in
 * frames by the caller before this step when needed.
 */
export function burnInOverlayFilter(inLabel: string, burnLabel: string, outLabel: string): string {
  const inn = inLabel.startsWith('[') ? inLabel : `[${inLabel}]`
  const burn = burnLabel.startsWith('[') ? burnLabel : `[${burnLabel}]`
  const out = outLabel.startsWith('[') ? outLabel : `[${outLabel}]`
  return `${inn}${burn}overlay=x=0:y=0:format=auto${out}`
}

/**
 * Append burn-in after an existing graph that ends at `[v]`. `burnInputIndex` is the 0-based
 * absolute input index of the burn-in stream (PNG sequence or rawvideo).
 */
export function appendBurnInToGraph(graph: string, burnInputIndex: number): string {
  const withBase = graph.replace(/\[v\]$/, '[vpreburn]')
  return `${withBase};${burnInOverlayFilter('[vpreburn]', `[${burnInputIndex}:v]`, '[v]')}`
}

/** Image2 / rawvideo input args for a PNG sequence written as `dir/burn_%06d.png` (1-based). */
export function burnInPngSequenceArgs(dir: string, fps: number): string[] {
  const rate = Number.isFinite(fps) && fps > 0 ? String(fps) : '30'
  return ['-framerate', rate, '-start_number', '1', '-i', `${dir.replace(/\\/g, '/')}/burn_%06d.png`]
}

/** Minimal arrangement shape for burn-in name lookup (avoids importing the full model here). */
export interface BurnInArrangementView {
  duration: number
  scenes: Array<{
    name?: string
    start: number
    duration: number
    panels: Array<{
      index: number
      offset: number
      clips: Array<{ start: number; duration: number; sourceId: string | null; in?: number }>
    }>
  }>
}

/**
 * Scene / clip names and optional source frame under an output time (seconds).
 * Uses the top-most panel (highest index) that has a clip at that time — same idea as a program monitor.
 */
export function burnInNamesAt(
  a: BurnInArrangementView,
  mediaNames: Map<string, string>,
  timeSec: number,
  fps: Fps
): Pick<BurnInFrameContext, 'sceneName' | 'clipName' | 'sourceFrame'> {
  const t = Math.max(0, Math.min(timeSec, a.duration))
  const scene = a.scenes.find((s) => t >= s.start && t < s.start + s.duration) ?? a.scenes[a.scenes.length - 1]
  if (!scene) return {}
  const local = t - scene.start
  let clipName: string | undefined
  let sourceFrame: number | undefined
  const panels = [...scene.panels].sort((x, y) => y.index - x.index)
  for (const p of panels) {
    const clip = p.clips.find((c) => local >= c.start && local < c.start + c.duration)
    if (!clip?.sourceId) continue
    clipName = mediaNames.get(clip.sourceId) ?? clip.sourceId
    const into = (clip.in ?? 0) + (local - clip.start)
    sourceFrame = Math.max(0, Math.floor((into * fps.num) / fps.den))
    break
  }
  return { sceneName: scene.name?.trim() || `Scene ${a.scenes.indexOf(scene) + 1}`, clipName, sourceFrame }
}
