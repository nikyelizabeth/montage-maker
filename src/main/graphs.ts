import { keyActive } from '../shared/montage/keyOps'
import { masksActive } from '../shared/montage/maskOps'
import { barBlurRadius, croppedSize, fitRect, resolveFit } from '../shared/montage/resolve'
import { dissolveExpr, fadeInExpr, fadeOutExpr, type Join } from '../shared/montage/transitions'
import { isShaped } from '../shared/montage/txmath'
import type { Clip, Lane } from '../shared/timeline'
import type { FitMode, Letterbox } from '../shared/types'
import type { HdrSettings } from '../shared/color'
import { graphicsToOutput, HDR_PIX } from './hdr'
import { shapedGraph } from './txgraph'

/**
 * FFmpeg filter graphs shared by clip segments and background segments (pure string building, no
 * files or processes, so it can be tested on its own).
 */

export const BLACK = '#000000'

/** FFmpeg colour for a #rrggbb background (black keeps its old spelling, so keys and graphs stay the same). */
export const ffColor = (hex: string): string => (hex.toLowerCase() === BLACK ? 'black' : `0x${hex.slice(1)}`)

/** A still or gif that may have transparent pixels (`item.alpha`, filled from the scan cache at export time). */
export const seeThroughClip = (clip: Clip): boolean => !!clip.item?.alpha && (clip.item.kind === 'image' || clip.item.kind === 'gif')

/** SDR picture laid on a background slice: its alpha plane survives to the slice composite (every other route flattens it first). */
export const keepsAlpha = (clip: Clip, onSlice: boolean, hdrExport?: HdrSettings | null): boolean =>
  (seeThroughClip(clip) || keyActive(clip.key) || masksActive(clip.masks)) && onSlice && !hdrExport

/**
 * Whether a scene can use the original single-pass xstack graph: a built-in grid with no gap, on
 * black, no media background, equal cells, every panel composed and fully shown. xstack packs and
 * centres the lanes it is given, so a scene with a hidden panel (left out of `lanes`) or a
 * see-through one goes through the overlay path, which puts each panel at its own rectangle.
 */
export function plainStack(o: {
  mediaBackground: boolean
  plainGrid: boolean
  background: string
  rects: { w: number; h: number }[]
  lanes: Pick<Lane, 'opacity' | 'z' | 'edges' | 'bg' | 'key' | 'masks'>[]
  panels: number
}): boolean {
  const r = o.rects
  return (
    !o.mediaBackground &&
    o.plainGrid &&
    o.background === BLACK &&
    r.every((x) => x.w === r[0].w && x.h === r[0].h) &&
    o.lanes.every(
      (l) => l.opacity === undefined && l.z === undefined && l.edges === undefined && l.bg === undefined && !keyActive(l.key) && !masksActive(l.masks)
    ) &&
    o.lanes.length === o.panels
  )
}

/** How a panel's pictures are framed: its size, framing and what fills the bars. */
export interface Look {
  cw: number
  ch: number
  fit: FitMode
  focusX: number
  focusY: number
  letterbox: Letterbox
  background: string
}

/** Fit or Fill for this clip in this panel (Adaptive decided from the item's shape). */
export function clipFit(clip: Clip, look: Look): 'contain' | 'cover' {
  if (!clip.item) return look.fit === 'cover' ? 'cover' : 'contain'
  const size = croppedSize(clip.item.width, clip.item.height, clip.crop)
  return resolveFit(look.fit, size.w, size.h, look.cw, look.ch)
}

/** A segment's filters for a picture of w x h pixels, as a chain suffix (`,a,b`). */
export type Fx = (w: number, h: number) => string

/**
 * Filters run on the picture at the size it is shown (sizes matter for chromatic aberration and
 * the vignette's shape), never on coloured bars. `original` looks (one first-version filter) keep
 * their old graphs, so their cached segments stay valid.
 */
/** `unpadded`: contain fit with coloured bars stops at the fitted picture (the caller lays it on its own background). */
export function framedGraph(clip: Clip, look: Look, fx: Fx, original: boolean, unpadded = false, hdr?: HdrSettings | null, keepAlpha = false): string {
  // HDR export, an HDR clip that runs natively (no looks, black bars): every picture stays 10-bit in the output signal.
  // A see-through picture on a background slice keeps its alpha plane until the slice composite (`keepAlpha`).
  const pf = hdr ? HDR_PIX : keepAlpha ? 'yuva420p' : 'yuv420p'
  const { cw, ch } = look
  const fit = clipFit(clip, look)
  // Same pixel size as the panel (after crop): skip scale/pad/crop — same output, much cheaper at 4K.
  const size = clip.item ? croppedSize(clip.item.width, clip.item.height, clip.crop) : { w: cw, h: ch }
  const sameSize = size.w === cw && size.h === ch
  if (fit === 'cover') {
    if (sameSize) return `[0:v]format=${pf}${fx(cw, ch)}`
    const centred = look.focusX === 0.5 && look.focusY === 0.5
    const crop = centred
      ? `crop=${cw}:${ch}`
      : `format=${pf},crop=${cw}:${ch}:floor((iw-ow)*${look.focusX.toFixed(3)}/2)*2:floor((ih-oh)*${look.focusY.toFixed(3)}/2)*2`
    return `[0:v]scale=${cw}:${ch}:force_original_aspect_ratio=increase,${crop},format=${pf}${fx(cw, ch)}`
  }
  if (sameSize && look.letterbox !== 'blur') {
    return `[0:v]format=${pf}${fx(cw, ch)}`
  }
  const fitted = `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:force_divisible_by=2`
  const shown = fitRect(size.w, size.h, cw, ch, 'contain')
  const [fw, fh] = [Math.max(2, Math.round(shown.dw)), Math.max(2, Math.round(shown.dh))]
  if (look.letterbox === 'blur') {
    const r = barBlurRadius(cw, ch)
    // Chroma planes are half size, so half the radius blurs colour as far as brightness.
    const blur = `boxblur=${r}:2:${Math.floor(r / 2)}:2`
    const cover = `scale=${cw}:${ch}:force_original_aspect_ratio=increase,crop=${cw}:${ch}`
    const overlay = `[bg][fg]overlay=x='floor((W-w)/4)*2':y='floor((H-h)/4)*2'${hdr ? ':format=yuv420p10' : ''},format=${pf}`
    // A still is a single frame, which overlay emits without a duration and fps then drops; one cloned frame keeps it.
    if (original) {
      return `[0:v]format=${pf}${fx(cw, ch)},tpad=stop=1:stop_mode=clone,split[a][b];[a]${cover},${blur},setsar=1[bg];[b]${fitted},setsar=1[fg];${overlay}`
    }
    // The blurred bars are the picture's own, so they get its filters too.
    return `[0:v]format=${pf},tpad=stop=1:stop_mode=clone,split[a][b];[a]${cover}${fx(cw, ch)},${blur},setsar=1[bg];[b]${fitted}${fx(fw, fh)},setsar=1[fg];${overlay}`
  }
  // Filters run before padding so letterbox bars keep their colour (e.g. under invert).
  if (unpadded) return `[0:v]${fitted},format=${pf}${fx(fw, fh)}`
  return `[0:v]${fitted},format=${pf}${fx(fw, fh)},pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=${ffColor(look.background)}`
}

/**
 * Background-slice padding (D2 backgrounds plan §2.3): in a scene whose gaps and bars show a media
 * background, a contain-fit segment (or a filler) is laid on the part of the scene's background
 * segment behind its panel, so the cell is the picture over its own background and transitions
 * between cells mix the right pixels. No alpha anywhere.
 */
export interface SlicePad {
  /** The scene's background segment (exactly the scene's frames). */
  file: string
  /** Its cache key (part of the segment key). */
  key: string
  /** The panel's rectangle in the frame. */
  x: number
  y: number
  /** Scene frame of the segment's first frame (negative: before the scene starts, never shown). */
  from: number
  /** The lane's flip as a filter suffix: the slice is flipped here so the composite flips it back. */
  flip: string
}

const s6 = (v: number): string => v.toFixed(6)

/** Input arguments reading the slice's frames from `from` (seeked to the frame, not decoded from the start). */
export function sliceInput(p: SlicePad, count: number, fps: number): string[] {
  const at = Math.max(0, p.from)
  const n = Math.max(1, count - (at - p.from))
  // Half a frame early: the frame at `at` is the first one kept, the one before it is dropped.
  return [...(at > 0 ? ['-ss', s6((at - 0.5) / fps)] : []), '-t', s6((n + 1) / fps), '-i', p.file]
}

/** Frames numbered on one grid, so the picture and its slice pair up frame by frame at any rate. */
const grid = (fps: number): string => `settb=AVTB,setpts=N/(${fps}*TB)`

/** The slice of input `input`: cropped to the panel, flipped like the lane, exactly `count` frames. */
export function sliceGraph(p: SlicePad, input: number, cw: number, ch: number, count: number, fps: number): string {
  const lead = Math.max(0, -p.from)
  return (
    `[${input}:v]setpts=PTS-STARTPTS,crop=${cw}:${ch}:${p.x}:${p.y}:exact=1${p.flip},setsar=1` +
    `${lead ? `,tpad=start=${lead}:start_mode=clone` : ''},tpad=stop=-1:stop_mode=clone,trim=end_frame=${count},${grid(fps)}`
  )
}

/** A fitted picture (`picture`: a chain from `[0:v]`, unlabelled) centred on its slice, as `pad` would centre it. */
export function onSliceGraph(picture: string, slice: string, fps: number, hdr?: HdrSettings | null): string {
  return `${picture},${grid(fps)}[fg];${slice}[bs];[bs][fg]overlay=x='floor((W-w)/4)*2':y='floor((H-h)/4)*2':eof_action=repeat${hdr ? ':format=yuv420p10' : ''},format=${hdr ? HDR_PIX : 'yuv420p'}[v]`
}

/**
 * A transition's frames from its two handles (input 0 outgoing, input 1 incoming), with the
 * weights the preview uses: a dissolve blends them; a fade veils the outgoing one with the colour,
 * then unveils the incoming one.
 */
export function joinGraph(j: Join, cw: number, ch: number, fps: number, hdr?: HdrSettings | null): string {
  const n = j.before + j.after
  // HDR export: the handles are in the output signal, so the colour a fade goes through is converted from SDR.
  const pf = hdr ? HDR_PIX : 'yuv420p'
  if (isShaped(j.kind)) return shapedGraph(j, cw, ch, '[2:v]', hdr).graph
  if (j.kind === 'dissolve') return `[0:v]setsar=1[a];[1:v]setsar=1[b];[a][b]blend=all_expr='${dissolveExpr(n)}',format=${pf}[v]`
  const color = `color=c=${ffColor(j.color)}:s=${cw}x${ch}:r=${fps},format=yuv420p${hdr ? `,${graphicsToOutput(hdr)}` : ''},setsar=1`
  return (
    `${color},trim=end_frame=${j.before},setpts=PTS-STARTPTS[ca];${color},trim=end_frame=${j.after},setpts=PTS-STARTPTS[cb];` +
    `[0:v]setsar=1,trim=end_frame=${j.before},setpts=PTS-STARTPTS[a];[a][ca]blend=all_expr='${fadeOutExpr(j.before)}'[x];` +
    `[1:v]setsar=1,trim=start_frame=${j.before},setpts=PTS-STARTPTS[b];[b][cb]blend=all_expr='${fadeInExpr(j.after)}'[y];` +
    `[x][y]concat=n=2:v=1:a=0,format=${pf}[v]`
  )
}
