// FFmpeg filter strings for panel borders, rounded corners and shadows (G3). Pure string building, shared by
// `sceneGraph.ts` and the tests. The coverage maths is `roundedCoverage` / `ringCoverage` in
// `shared/montage/panelEdges.ts`, written out as `geq` expressions on the alpha plane (full resolution).

import { alpha8 } from '../shared/montage/panelOpacity'
import { edgeAlpha, effBorderWidth, effRadius, shadowMargin, type PanelEdges, type PanelShadow } from '../shared/montage/panelEdges'
import { ffColor } from './graphs'

export interface EdgeEnv {
  fps: number
  /** HDR output: 10-bit planes (alpha 0..1023) and the conversion from the SDR colour sources. */
  hdr: boolean
  /** The `,filters` that take an SDR colour source to the output signal (empty in SDR). */
  gfx: string
}

const num = (v: number): string => String(Math.round(v * 1000) / 1000)
const pix = (env: EdgeEnv): string => (env.hdr ? 'yuva420p10le' : 'yuva420p')
/** An 8-bit alpha (0..255) in the plane's own range. */
const scaled = (a8: number, env: EdgeEnv): number => (env.hdr ? Math.round((a8 * 1023) / 255) : a8)

/** Signed distance of the pixel centre from a rounded rectangle (centre cx, cy; half sizes hw, hh; corner radius rr). */
function sd(cx: number, cy: number, hw: number, hh: number, rr: number): string {
  const r = Math.max(0, Math.min(rr, hw, hh))
  const qx = `(abs(X+0.5-${num(cx)})-${num(hw - r)})`
  const qy = `(abs(Y+0.5-${num(cy)})-${num(hh - r)})`
  return `(hypot(max(${qx},0),max(${qy},0))+min(max(${qx},${qy}),0)-${num(r)})`
}

const cover = (cx: number, cy: number, hw: number, hh: number, rr: number): string => `clip(0.5-${sd(cx, cy, hw, hh, rr)},0,1)`

/** Distance of the pixel centre from the nearest edge of a w x h cell. */
const edgeDist = (w: number, h: number): string => `min(min(X+0.5,${w}-X-0.5),min(Y+0.5,${h}-Y-0.5))`

const IDENTITY = `lum='p(X,Y)':cb='p(X,Y)':cr='p(X,Y)'`

/** The `geq` filter that leaves the picture alone and sets the alpha plane to `expr`. */
const alphaOnly = (expr: string): string => `geq=${IDENTITY}:a='${expr}'`

/** True when the panel's own picture needs the border overlay. */
export const hasBorder = (e: PanelEdges, w: number, h: number): boolean => effBorderWidth(e.border, w, h) > 0

/**
 * The border as a stream the size of the cell: a solid colour whose alpha is the ring (the rounded rectangle minus the
 * one inset by the border width) times the border's opacity. Overlaid on the panel's picture.
 */
export function ringSource(w: number, h: number, e: PanelEdges, env: EdgeEnv): string {
  const b = e.border!
  const bw = effBorderWidth(b, w, h)
  const r = effRadius(e.radius, w, h)
  const a = scaled(alpha8(edgeAlpha(b)), env)
  // (The ring reaches further than `bw` from the edges around a rounded corner.)
  const ring = `if(lt(${edgeDist(w, h)},${Math.max(bw, r) + 1}),${a}*max(0,${cover(w / 2, h / 2, w / 2, h / 2, r)}-${cover(w / 2, h / 2, w / 2 - bw, h / 2 - bw, Math.max(0, r - bw))}),0)`
  return `color=c=${ffColor(b.color)}:s=${w}x${h}:r=${env.fps},format=yuv420p${env.gfx},format=${pix(env)},${alphaOnly(ring)}`
}

/** True when the panel has rounded corners in a w x h cell. */
export const isRounded = (e: PanelEdges, w: number, h: number): boolean => effRadius(e.radius, w, h) > 0

/**
 * Rounded corners (and the panel's opacity, `a8` 0..255) as a gray mask stream the size of the cell: the opacity
 * times the coverage of the rounded rectangle. It becomes the picture's alpha with `alphamerge`. (A `geq` that
 * reads the picture cannot be used: its pixel reads stop one pixel short of the right and bottom edges.)
 */
export function cornerMask(w: number, h: number, radius: number | undefined, a8: number, env: EdgeEnv): string {
  const r = effRadius(radius, w, h)
  const a = scaled(a8, env)
  const mask = `if(lt(${edgeDist(w, h)},${r + 1}),${cover(w / 2, h / 2, w / 2, h / 2, r)},1)`
  return `color=c=black:s=${w}x${h}:r=${env.fps},format=${env.hdr ? 'gray10le' : 'gray'},geq=lum='${a}*${mask}'`
}

/** The shadow as its own stream, and where it goes relative to the panel's top-left corner. */
export function shadowSource(w: number, h: number, s: PanelShadow, radius: number | undefined, env: EdgeEnv): { source: string; x: number; y: number } {
  const m = shadowMargin(s)
  const sw = w + 2 * m
  const sh = h + 2 * m
  const r = effRadius(radius, w, h)
  const a = scaled(alpha8(edgeAlpha(s)), env)
  const shape = `${a}*${cover(sw / 2, sh / 2, w / 2, h / 2, r)}`
  const blur = s.blur > 0 ? `,boxblur=luma_radius=0:chroma_radius=0:alpha_radius=${s.blur}:alpha_power=2` : ''
  return {
    source: `color=c=${ffColor(s.color)}:s=${sw}x${sh}:r=${env.fps},format=yuv420p${env.gfx},format=${pix(env)},${alphaOnly(shape)}${blur}`,
    x: s.dx - m,
    y: s.dy - m
  }
}
