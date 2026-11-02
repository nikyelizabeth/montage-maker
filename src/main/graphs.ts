import { barBlurRadius, croppedSize, fitRect, resolveFit } from '../shared/montage/resolve'
import { dissolveExpr, fadeInExpr, fadeOutExpr, type Join } from '../shared/montage/transitions'
import { isShaped } from '../shared/montage/txmath'
import type { Clip } from '../shared/timeline'
import type { FitMode, Letterbox } from '../shared/types'
import { shapedGraph } from './txgraph'

/**
 * FFmpeg filter graphs shared by clip segments and background segments (pure string building, no
 * files or processes, so it can be tested on its own).
 */

export const BLACK = '#000000'

/** FFmpeg colour for a #rrggbb background (black keeps its old spelling, so keys and graphs stay the same). */
export const ffColor = (hex: string): string => (hex.toLowerCase() === BLACK ? 'black' : `0x${hex.slice(1)}`)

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
export function framedGraph(clip: Clip, look: Look, fx: Fx, original: boolean): string {
  const { cw, ch } = look
  const fit = clipFit(clip, look)
  if (fit === 'cover') {
    const centred = look.focusX === 0.5 && look.focusY === 0.5
    const crop = centred
      ? `crop=${cw}:${ch}`
      : `format=yuv420p,crop=${cw}:${ch}:floor((iw-ow)*${look.focusX.toFixed(3)}/2)*2:floor((ih-oh)*${look.focusY.toFixed(3)}/2)*2`
    return `[0:v]scale=${cw}:${ch}:force_original_aspect_ratio=increase,${crop},format=yuv420p${fx(cw, ch)}`
  }
  const fitted = `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:force_divisible_by=2`
  const size = clip.item ? croppedSize(clip.item.width, clip.item.height, clip.crop) : { w: cw, h: ch }
  const shown = fitRect(size.w, size.h, cw, ch, 'contain')
  const [fw, fh] = [Math.max(2, Math.round(shown.dw)), Math.max(2, Math.round(shown.dh))]
  if (look.letterbox === 'blur') {
    const r = barBlurRadius(cw, ch)
    // Chroma planes are half size, so half the radius blurs colour as far as brightness.
    const blur = `boxblur=${r}:2:${Math.floor(r / 2)}:2`
    const cover = `scale=${cw}:${ch}:force_original_aspect_ratio=increase,crop=${cw}:${ch}`
    const overlay = `[bg][fg]overlay=x='floor((W-w)/4)*2':y='floor((H-h)/4)*2',format=yuv420p`
    // A still is a single frame, which overlay emits without a duration and fps then drops; one cloned frame keeps it.
    if (original) {
      return `[0:v]format=yuv420p${fx(cw, ch)},tpad=stop=1:stop_mode=clone,split[a][b];[a]${cover},${blur},setsar=1[bg];[b]${fitted},setsar=1[fg];${overlay}`
    }
    // The blurred bars are the picture's own, so they get its filters too.
    return `[0:v]format=yuv420p,tpad=stop=1:stop_mode=clone,split[a][b];[a]${cover}${fx(cw, ch)},${blur},setsar=1[bg];[b]${fitted}${fx(fw, fh)},setsar=1[fg];${overlay}`
  }
  // Filters run before padding so letterbox bars keep their colour (e.g. under invert).
  return `[0:v]${fitted},format=yuv420p${fx(fw, fh)},pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=${ffColor(look.background)}`
}

/**
 * A transition's frames from its two handles (input 0 outgoing, input 1 incoming), with the
 * weights the preview uses: a dissolve blends them; a fade veils the outgoing one with the colour,
 * then unveils the incoming one.
 */
export function joinGraph(j: Join, cw: number, ch: number, fps: number): string {
  const n = j.before + j.after
  if (isShaped(j.kind)) return shapedGraph(j, cw, ch).graph
  if (j.kind === 'dissolve') return `[0:v]setsar=1[a];[1:v]setsar=1[b];[a][b]blend=all_expr='${dissolveExpr(n)}',format=yuv420p[v]`
  const color = `color=c=${ffColor(j.color)}:s=${cw}x${ch}:r=${fps},format=yuv420p,setsar=1`
  return (
    `${color},trim=end_frame=${j.before},setpts=PTS-STARTPTS[ca];${color},trim=end_frame=${j.after},setpts=PTS-STARTPTS[cb];` +
    `[0:v]setsar=1,trim=end_frame=${j.before},setpts=PTS-STARTPTS[a];[a][ca]blend=all_expr='${fadeOutExpr(j.before)}'[x];` +
    `[1:v]setsar=1,trim=start_frame=${j.before},setpts=PTS-STARTPTS[b];[b][cb]blend=all_expr='${fadeInExpr(j.after)}'[y];` +
    `[x][y]concat=n=2:v=1:a=0,format=yuv420p[v]`
  )
}
