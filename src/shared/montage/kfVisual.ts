/**
 * Visual keyframes of a clip -> one FFmpeg `perspective` transform of the framed cell picture (K1c). Pure.
 *
 * The clip's picture is first framed to its cell exactly as without keyframes; the keyed properties then move that
 * cell picture (position x/y as a fraction of the cell, scale and rotation about the cell centre, crop box as a zoom
 * of the cell picture, opacity against the cell's background). Every value is `kfExpr` (the same piecewise function
 * as `sampleKeys`), so Preview and export read one sampler. `perspective` keeps the output size constant (a
 * `scale` with a per-frame size would change the frame size mid-graph) and takes the frame number as `in`.
 */
import { kfExpr } from './kfExpr'
import { KF_PROPS, sampleProp, type Keyframe, type KeyframeMap, type KfProp } from './keyframes'

/** Properties that move or fade the clip's picture (the volume and effect-strength keys are not part of it). */
export const VISUAL_KF_PROPS: readonly KfProp[] = ['x', 'y', 'scale', 'rotation', 'opacity', 'cropX', 'cropY', 'cropW', 'cropH']

/** Only the picture's keys of a clip's map, or undefined when none. */
export function visualKeyframes(kf: KeyframeMap | undefined): KeyframeMap | undefined {
  if (!kf) return undefined
  const out: KeyframeMap = {}
  for (const p of VISUAL_KF_PROPS) if (kf[p]?.length) out[p] = kf[p]
  return Object.keys(out).length ? out : undefined
}

/** The value a property has when it is not keyed. */
export const VISUAL_DEFAULT: Record<string, number> = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
  cropX: 0,
  cropY: 0,
  cropW: 1,
  cropH: 1
}

/** What the picture does at clip-local time `t`: the sampler's answer for every property (for tests and the Preview). */
export interface VisualState {
  x: number
  y: number
  scale: number
  rotation: number
  opacity: number
  cropX: number
  cropY: number
  cropW: number
  cropH: number
}
export function visualAt(kf: KeyframeMap | undefined, t: number): VisualState {
  const o: Record<string, number> = {}
  for (const p of VISUAL_KF_PROPS) o[p] = sampleProp(kf, p, t, VISUAL_DEFAULT[p])
  return o as unknown as VisualState
}

/**
 * Where the four corners of a W x H picture land (top-left, top-right, bottom-left, bottom-right) for a state:
 * crop zoom, then scale and rotation about the centre, then the offset. Used by the tests as the expected rectangle.
 */
export function visualCorners(st: VisualState, W: number, H: number): [number, number][] {
  const a = (st.rotation * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H]
  ].map(([u, v]) => {
    const dx = ((u - st.cropX * W) / st.cropW - W / 2) * st.scale
    const dy = ((v - st.cropY * H) / st.cropH - H / 2) * st.scale
    return [W / 2 + dx * cos - dy * sin + st.x * W, H / 2 + dx * sin + dy * cos + st.y * H]
  })
}

/** Transparent margin (px) around the picture while it is transformed. */
const MARGIN = 2

const num = (v: number): string => String(Number(v.toFixed(5)))
const par = (e: string): string => `(${e})`

/**
 * The 4 corner x/y expressions of the `perspective` filter (sense=destination, `in` = frame number) for a W x H cell.
 * Unkeyed properties are numbers. `fps` turns the frame number into clip-local seconds.
 */
export function perspectiveOptions(kf: KeyframeMap, W: number, H: number, fps: number): string {
  // `perspective` counts `in` from 1 (frame_count_out + 1), unlike `N`: subtract 1 so frame 0 is clip time 0 as in the Preview.
  const tv = `((in-1)/${num(fps)})`
  const P = {} as Record<(typeof VISUAL_KF_PROPS)[number], string>
  for (const p of VISUAL_KF_PROPS) {
    P[p] = par(kf[p]?.length ? kfExpr(kf[p] as Keyframe[], tv, KF_PROPS[p]) : num(VISUAL_DEFAULT[p]))
  }
  const rot = kf.rotation?.length ? `${P.rotation}*PI/180` : num((VISUAL_DEFAULT.rotation * Math.PI) / 180)
  const cos = `cos(${rot})`
  const sin = `sin(${rot})`
  const opts: string[] = []
  // The picture carries a transparent margin of MARGIN px (`perspective` repeats the edge pixels outside the picture,
  // so the margin is what makes the outside transparent); corners are the margin's, results are in the margin's frame.
  ;[
    [-MARGIN, -MARGIN],
    [W + MARGIN, -MARGIN],
    [-MARGIN, H + MARGIN],
    [W + MARGIN, H + MARGIN]
  ].forEach(([u, v], i) => {
    const dx = `(((${u}-${P.cropX}*${W})/${P.cropW}-${W / 2})*${P.scale})`
    const dy = `(((${v}-${P.cropY}*${H})/${P.cropH}-${H / 2})*${P.scale})`
    opts.push(`x${i}='${W / 2 + MARGIN}+${dx}*${cos}-${dy}*${sin}+${P.x}*${W}'`, `y${i}='${H / 2 + MARGIN}+${dx}*${sin}+${dy}*${cos}+${P.y}*${H}'`)
  })
  return opts.join(':')
}

/**
 * The filters (a chain part ending in a comma) that follow the framed cell picture. The picture has the cell's size, even
 * sizes, `fps` frames per second counted from the clip's first frame. `background` is the cell colour (#rrggbb).
 * The result is opaque yuv420p (yuva420p when `transparent`). Returns '' when no visual property is keyed.
 */
export function visualChain(kf: KeyframeMap | undefined, W: number, H: number, fps: number, background: string, transparent = false): string {
  const v = visualKeyframes(kf)
  if (!v) return ''
  const geometry = ['x', 'y', 'scale', 'rotation', 'cropX', 'cropY', 'cropW', 'cropH'].some((p) => v[p as KfProp]?.length)
  const tv = `(N/${num(fps)})`
  // The whole chain stays in YUV (the framed cell picture already is yuv420p): an rgba detour is two lossy swscale
  // conversions that shifted every colour by about 3 levels against an un-keyed clip (KP).
  // Worked in 10 bit: `perspective` and `blend` truncate, which at 8 bit left the picture about 1-2 levels darker.
  const col = `color=c=${transparent ? 'black@0' : `0x${background.replace('#', '')}`}:s=${W}x${H}:r=${num(fps)},format=${transparent ? 'yuva420p10le' : 'yuv420p10le'}`
  const back = `format=${transparent ? 'yuva420p' : 'yuv420p'},`
  let pic = 'format=yuva420p10le'
  if (geometry) {
    pic += `,pad=${W + 2 * MARGIN}:${H + 2 * MARGIN}:${MARGIN}:${MARGIN}:color=${transparent ? 'black' : `0x${background.replace('#', '')}`}@0`
    pic += `,perspective=${perspectiveOptions(v, W, H, fps)}:sense=destination:eval=frame:interpolation=linear,crop=${W}:${H}:${MARGIN}:${MARGIN}`
  }
  // The moved picture (transparent where it does not reach) over the cell colour; opacity blends that with the plain colour.
  if (!v.opacity?.length) return `${pic}[kp];${col}[kc];[kc][kp]overlay=format=auto:shortest=1,${back}`
  const op = kfExpr(v.opacity, tv, KF_PROPS.opacity)
  return `${pic}[kp];${col},split[kc][kd];[kc][kp]overlay=format=auto:shortest=1[ko];[kd][ko]blend=all_expr='A+(B-A)*(${op})':shortest=1,${back}`
}

export { KF_PROPS }
