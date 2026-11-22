// The pure parts of a clip segment: its cache key and the picture part of its filter graph. Split out
// of render.ts (which reaches a bundler-only worker) so the SDR goldens and HDR tests can load them.

import { createHash } from 'node:crypto'
import { gradeKeyPart, hasGrade } from '../shared/colour/clipGrade'
import { hasLens, lensKeyPart } from '../shared/colour/clipLens'
import { userLutKeyPart } from '../shared/colour/clipUserLut'
import { lookKey, type FilterStep } from '../shared/montage/effects'
import { ffLook, FILTER_PIPELINE, originalLook } from '../shared/montage/filters'
import { keyCachePart } from '../shared/montage/keyOps'
import { hasMaskKeyframes, masksCachePart } from '../shared/montage/maskOps'
import type { Clip } from '../shared/timeline'
import type { Flip, RenderSettings } from '../shared/types'
import type { HdrSettings } from '../shared/color'
import { generatorKeyPart } from '../shared/montage/generators'
import { visualChain, visualKeyframes } from '../shared/montage/kfVisual'
import { activeRamp, clipSpeed, isRemapped, sourceSpan, type SpeedKey } from '../shared/montage/speed'
import { BLACK, clipFit, framedGraph, keepsAlpha, seeThroughClip, type Fx, type Look, type SlicePad } from './graphs'
import { graphicsToOutput, HDR_PIX, needsConversion, segmentKeyPart, shrinkForTonemap, toOutput, toSdr, type ColorInfo } from './hdr'

export const FLIPS: Record<Flip, string> = { none: '', h: ',hflip', v: ',vflip', hv: ',hflip,vflip' }

/** Bump when segment encoding changes so old cache entries aren't reused. */
export const SEGMENT_VERSION = 2
export const SEGMENT_CRF = 18
/** Bump when the visual-keyframe transform (`kfVisual.ts`) changes. */
export const KFV_VERSION = 2
/** Bump when the speed/reverse/freeze time mapping (`timeRemap`) changes. */
export const REMAP_VERSION = 2

/**
 * FFmpeg `setpts` expression (output PTS in time-base units) for a speed ramp: the inverse of `rampSourceAt`, so a
 * frame at source time S (seconds from the start of the used stretch) lands at the output time the preview engine
 * (`remapTime`) assumes. Speed is linear per interval (source = src0 + a·τ + (b−a)·τ²/(2·dt)), constant before the
 * first and after the last key; the `fps` filter then picks the nearest frames, like the constant-speed path.
 */
export function rampSetptsExpr(ramp: readonly SpeedKey[]): string {
  const n = (v: number): string => v.toFixed(9)
  const parts: Array<{ end: number; expr: string }> = []
  let tOut = 0
  let src = 0
  const constant = (speed: number, dur: number): void => {
    const expr = `${n(tOut)}+(S-${n(src)})/${n(speed)}`
    src += speed * dur
    tOut += dur
    parts.push({ end: src, expr })
  }
  if (ramp[0].t > 0) constant(ramp[0].speed, ramp[0].t)
  for (let i = 1; i < ramp.length; i++) {
    const a = ramp[i - 1]
    const b = ramp[i]
    const dt = b.t - a.t
    if (!(dt > 0)) continue
    const c = (b.speed - a.speed) / (2 * dt)
    const gain = ((a.speed + b.speed) / 2) * dt
    const expr =
      Math.abs(c) < 1e-12
        ? `${n(tOut)}+(S-${n(src)})/${n(a.speed)}`
        : `${n(tOut)}+(sqrt(max(0,${n(a.speed * a.speed)}+4*${n(c)}*(S-${n(src)})))-${n(a.speed)})/(2*${n(c)})`
    src += gain
    tOut += dt
    parts.push({ end: src, expr })
  }
  const last = ramp[ramp.length - 1]
  let out = `${n(tOut)}+(S-${n(src)})/${n(last.speed)}`
  for (let i = parts.length - 1; i >= 0; i--) out = `if(lt(S,${n(parts[i].end)}),${parts[i].expr},${out})`
  // S = seconds of source since the first frame; the result is converted to the stream time base.
  // `S` is the only uppercase-S token in `out` (function names are lowercase).
  return `(${out.split('S').join('((PTS-STARTPTS)*TB)')})/TB`
}

/**
 * Boomerang (ends in a comma): the same whole-frame ping-pong as `remapTime` (frames 0..n-1, then n-2..1, period 2n-2,
 * turn-around frames shown once), at the project frame rate, looped for as long as the segment needs (the later
 * `trim=end_frame` ends it). The leg is held in memory at no more than twice the panel width.
 */
function boomerangChain(clip: Clip, playFrames: number, fps: number, cw: number): string {
  const span = sourceSpan(clip, playFrames / fps, clip.item?.naturalDuration ?? null)
  const n = Math.max(1, Math.round(span * fps))
  const stamp = `setpts=N/(${fps}*TB)`
  const head = `fps=${fps},scale=w='min(iw,${Math.max(2, Math.round(cw * 2))})':h=-2,trim=end_frame=${n},${stamp}`
  if (n <= 2) return `${head},loop=loop=-1:size=${n},${stamp},`
  const back = `[bm_b]trim=start_frame=1:end_frame=${n - 1},${stamp},reverse[bm_c]`
  return `${head},split[bm_a][bm_b];${back};[bm_a][bm_c]concat=n=2:v=1:a=0,${stamp},loop=loop=-1:size=${2 * n - 2},${stamp},`
}

/**
 * First filters of a remapped moving clip (ends in a comma, '' for normal playback): a freeze keeps the first
 * decoded frame; a reversed clip reverses the used stretch of source (scaled to at most twice the panel first, so the
 * frames held in memory stay small); a speed divides the timestamps (the `fps` filter later picks the frames).
 */
export function timeRemap(clip: Clip, playFrames: number, fps: number, cw: number): string {
  if (!clip.item || clip.item.kind !== 'video' || !isRemapped(clip)) return ''
  if (clip.freeze) return 'trim=end_frame=1,setpts=PTS-STARTPTS,'
  if (clip.boomerang) return boomerangChain(clip, playFrames, fps, cw)
  const ramp = activeRamp(clip)
  const s = clipSpeed(clip)
  const retime = ramp ? `setpts='${rampSetptsExpr(ramp)}',` : `setpts=(PTS-STARTPTS)/${s},`
  if (!clip.reverse) return retime
  const span = sourceSpan(clip, playFrames / fps, clip.item.naturalDuration ?? null)
  // Whole source frames (a time bound such as 0.7667 s would let the next frame in by rounding).
  const frames = Math.max(1, Math.round(span * fps))
  return `scale=w='min(iw,${Math.max(2, Math.round(cw * 2))})':h=-2,trim=end_frame=${frames},setpts=PTS-STARTPTS,reverse,${retime}`
}

/** FFmpeg crop for a clip's crop rectangle (even sizes for 4:2:0), or ''. */
export function cropFilter(clip: Clip): string {
  const c = clip.crop
  if (!c) return ''
  const n = (v: number): string => v.toFixed(4)
  return `crop=w='max(2,floor(iw*${n(c.w)}/2)*2)':h='max(2,floor(ih*${n(c.h)}/2)*2)':x='floor(iw*${n(c.x)})':y='floor(ih*${n(c.y)})',`
}

/** The filters a clip's segment applies: its item's own filter, then the clip's look. */
export const segmentSteps = (clip: Clip): FilterStep[] => [
  ...(clip.item && clip.item.filter !== 'inherit' && clip.item.filter !== 'none' ? [{ name: clip.item.filter }] : []),
  ...(clip.look ?? [])
]

/** Seconds into the source a clip starts at (moving media only). */
export const inPoint = (clip: Clip): number => (clip.item && clip.item.kind !== 'image' && clip.in && clip.in > 0 ? clip.in : 0)

/** The colour description that matters to a clip's segment: only moving sources can be HDR. */
export const clipColor = (clip: Clip, colors: Map<string, ColorInfo>): ColorInfo | undefined =>
  clip.item && clip.item.kind === 'video' ? colors.get(clip.item.path) : undefined

/** Key parts of a clip that has a source (same order as before they were split out of `segmentKey`). */
function itemKeyParts(clip: Clip, color?: ColorInfo): string[] {
  const out: string[] = []
  // Speed, reverse and freeze (K4): the time mapping decides which source frames are used.
  if (isRemapped(clip)) out.push(`remap:${REMAP_VERSION}:${clipSpeed(clip)},${clip.reverse ? 1 : 0},${clip.freeze ? 1 : 0}${clip.boomerang ? `,b${clip.boomerang}` : ''}${activeRamp(clip) ? `,r${activeRamp(clip)!.map((k) => `${k.t}@${k.speed}`).join(';')}` : ''}`)
  if (clip.crop) out.push(`crop:${[clip.crop.x, clip.crop.y, clip.crop.w, clip.crop.h].map((v) => v.toFixed(4)).join(',')}`)
  if (clip.flip && clip.flip !== 'none') out.push(`flip:${clip.flip}`)
  if (clip.dynamic || !originalLook(segmentSteps(clip))) out.push(`fx:${FILTER_PIPELINE}`)
  if (clip.dynamic) out.push(`dyn:${JSON.stringify(clip.dynamic)}`)
  // COLOUR-K5: non-identity grade changes the picture (lut3d after SDR tonemap).
  const gk = gradeKeyPart(clip.grade)
  if (gk) out.push(gk)
  // COLOUR-K6: user Library LUT after looks (or before grade when order is lut-then-grade).
  const uk = userLutKeyPart(clip.userLut)
  if (uk) out.push(uk)
  // COLOUR-lens: optical correction before grade.
  const lk = lensKeyPart(clip.lens)
  if (lk) out.push(lk)
  // LAY-luma-key: keyed clips must not share an unkeyed segment cache entry.
  const kk = keyCachePart(clip.key)
  if (kk) out.push(`key:${kk}`)
  // LAY-masks: masked clips must not share an unmasked segment cache entry.
  const mk = masksCachePart(clip.masks)
  if (mk) out.push(`masks:${mk}`)
  // Animated mask values export one PNG per frame: the keys are part of the picture.
  if (mk && hasMaskKeyframes(clip.kf)) {
    const mkf = Object.fromEntries(Object.entries(clip.kf ?? {}).filter(([k]) => k.startsWith('mask')))
    out.push(`maskkf:${JSON.stringify(mkf)}`)
  }
  // Visual keyframes (K1c): the keys and the transform's version decide the picture.
  const vk = visualKeyframes(clip.kf)
  if (vk) out.push(`kfv:${KFV_VERSION}:${JSON.stringify(vk)}`)
  const hdr = segmentKeyPart(color)
  if (hdr) out.push(hdr)
  return out
}

/**
 * `tag` is empty for CPU segments, so their keys (and existing caches) are unchanged. Newer
 * properties (framing focus, blurred or coloured bars, in point) are only added when set.
 * `color`: the source's colour; only HDR (or BT.2020) sources add to the key.
 */
export function segmentKey(
  clip: Clip,
  frames: number,
  play: number,
  s: RenderSettings,
  look: Look,
  sig: string,
  tag: string,
  range?: { skip: number; lead: number; count: number },
  pad?: SlicePad,
  color?: ColorInfo
): string {
  const fit = clipFit(clip, look)
  const extra: string[] = []
  // Show-through: the bars are a slice of the scene's background segment (which frames, where, flipped how).
  if (pad) extra.push(`bgpad:${pad.key},${pad.from},${pad.x},${pad.y},${pad.flip}`)
  // A see-through picture is laid on the cell colour (or kept for the slice) instead of dropping its alpha.
  if (seeThroughClip(clip)) extra.push(`alpha:2,${look.background}`)
  if (range && (range.skip || range.lead || range.count !== frames)) extra.push(`range:${range.skip},${range.lead},${range.count}`)
  if (fit === 'cover' && clip.item && (look.focusX !== 0.5 || look.focusY !== 0.5)) extra.push(`focus:${look.focusX.toFixed(3)},${look.focusY.toFixed(3)}`)
  if (fit === 'contain' && clip.item && look.letterbox === 'blur') extra.push('bars:blur2')
  else if ((fit === 'contain' || !clip.item) && look.background !== BLACK) extra.push(`bg:${look.background}`)
  if (inPoint(clip)) extra.push(`in:${inPoint(clip).toFixed(4)}`)
  if (clip.item) extra.push(...itemKeyParts(clip, color))
  // CE-generators: null-item segments with a generator must not share the plain black cache key.
  const gen = !clip.item && clip.generator ? generatorKeyPart(clip.generator) : ''
  if (gen) extra.push(`gen:${gen}`)
  const parts = [
    SEGMENT_VERSION,
    clip.item ? `${clip.item.path}|${sig}|${clip.item.kind}|${clip.item.filter}` : gen ? `gen:${gen}` : 'black',
    lookKey(clip.look),
    frames,
    play,
    fit,
    look.cw,
    look.ch,
    s.fps,
    SEGMENT_CRF,
    ...extra,
    ...(tag ? [tag] : [])
  ]
  return createHash('sha1').update(parts.join('\n')).digest('hex')
}

/**
 * Filter graph of a null-item segment (black filler or CE generator; input 0 = lavfi / PNG frames,
 * input 1 = the bars label PNG for `overlay`). Ends 8-bit yuv420p and, in an HDR export, maps the
 * graphics to the HDR output like the black filler always did (REVIEW-1.6.17 M3).
 */
export function nullItemGraph(kind: 'plain' | 'overlay', hdr: HdrSettings | null | undefined): string {
  const tail = hdr ? `format=yuv420p,${graphicsToOutput(hdr)}` : 'format=yuv420p'
  return kind === 'overlay'
    ? `[0:v]format=yuv420p[base];[1:v]format=rgba[lab];[base][lab]overlay=x=0:y=0:format=auto,${tail}[v]`
    : `[0:v]${tail}[v]`
}

/**
 * Right after decoding an HDR (or BT.2020) source: shrink very large pictures to about twice the panel
 * (the tone map costs about ten times a plain scale), then convert to SDR BT.709. Empty for SDR sources.
 * A cropped clip keeps its full size (the crop picks the detail it needs). Ends with a comma.
 */
export function sdrPrefix(clip: Clip, look: Look, color: ColorInfo | undefined): string {
  if (!needsConversion(color)) return ''
  return `${clip.crop ? '' : shrinkForTonemap(look.cw, look.ch)}${toSdr(color)},`
}

/**
 * The picture part of a segment's filter graph: cropped (when the clip says so), scaled, framed and
 * filtered to exactly the panel, then mirrored for a flipped clip.
 * `pre` goes first (before the crop): what the dynamic filters need to count output frames.
 */
export function frameGraph(clip: Clip, look: Look, fx: Fx, original: boolean, pre = '', unpadded = false, hdr?: HdrSettings | null, keepAlpha = false): string {
  // A see-through still or gif is laid on the cell's background colour first, as the Preview fills the cell and draws the picture over it.
  const flat = seeThroughClip(clip) && !keepAlpha ? flattenOn(look.background, clip.item!.kind === 'image') : ''
  const framed = framedGraph(clip, look, fx, original, unpadded, hdr, keepAlpha).replace(/^\[0:v\]/, `[0:v]${pre}${cropFilter(clip)}${flat}`)
  return `${framed}${FLIPS[clip.flip ?? 'none']}`
}

/**
 * Chain part (ending in a comma) that lays an RGBA picture over a solid colour of its own size and drops the alpha plane.
 * A still gets one cloned frame first: `overlay` of a single frame has no duration and a later `fps` would drop it.
 */
export const flattenOn = (background: string, still: boolean): string => {
  // `lutrgb` sets the copy's channels exactly (`drawbox` goes through YUV and shifts the colour).
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16))
  return `format=rgba,${still ? 'tpad=stop=1:stop_mode=clone,' : ''}split[fa][fb];[fa]lutrgb=r=${r}:g=${g}:b=${b}:a=255[fc];[fc][fb]overlay=format=auto,`
}

/** Leaves out `skip` frames and puts `lead` copies of the first remaining one before them. */
export const rangeFilters = (seg: { skip: number; lead: number }): string =>
  (seg.skip ? `,trim=start_frame=${seg.skip},setpts=PTS-STARTPTS` : '') + (seg.lead ? `,tpad=start=${seg.lead}:start_mode=clone` : '')

/**
 * HDR export: whether an HDR clip's segment runs natively in the output signal (10-bit from the first filter to the
 * file). It does when the clip has no look (the audited 8-bit effects can't run on 10-bit pictures without a hidden
 * conversion) and its bars are black or blurred; otherwise the clip is tone-mapped to SDR like today, framed and
 * filtered there, and converted to the output signal at the end of the segment ("SDR-limited"). SDR clips always take
 * the second route (plan §7.8).
 */
export function hdrNative(
  clip: Clip,
  look: Look,
  color: ColorInfo | undefined,
  hdr: HdrSettings | null | undefined,
  padded = false
): boolean {
  if (!hdr || !clip.item || clip.item.kind !== 'video' || !color || color.transfer === 'sdr') return false
  if (clip.dynamic || ffLook(segmentSteps(clip), 16, 16) || visualKeyframes(clip.kf) || hasGrade(clip) || hasLens(clip)) return false
  const coloredBars = clipFit(clip, look) === 'contain' && look.letterbox !== 'blur' && !padded && look.background !== BLACK
  return !coloredBars
}

/** Why an HDR clip is limited to SDR in an HDR export (for the export dialog), or null. */
export function hdrLimit(clip: Clip, look: Look, color: ColorInfo | undefined, hdr: HdrSettings | null | undefined): string | null {
  if (!hdr || !clip.item || clip.item.kind !== 'video' || !color || color.transfer === 'sdr') return null
  if (clip.dynamic || ffLook(segmentSteps(clip), 16, 16) || hasGrade(clip) || hasLens(clip)) return 'effects'
  if (visualKeyframes(clip.kf)) return 'keyframes'
  return hdrNative(clip, look, color, hdr) ? null : 'coloured bars'
}

/** A moving-media segment's whole picture chain (ends in `format=yuv420p`, or the 10-bit output signal for HDR export, before any show-through composing). */
export function segmentPicture(
  seg: { clip: Clip; look: Look; play: number; skip: number; lead: number; pad?: SlicePad; color?: ColorInfo },
  fps: number,
  fx: Fx,
  hdr?: HdrSettings | null
): string {
  const { clip, look } = seg
  const item = clip.item!
  const steps = segmentSteps(clip)
  const d = clip.dynamic
  // Flashing filters count output frames from the clip's first one: the frame rate is set first, and a still repeats.
  // Visual keyframes read the clip-local frame number, so they count from the first frame too.
  const vk = visualKeyframes(clip.kf)
  const dyn = d || vk ? (item.kind === 'image' || clip.freeze ? `loop=loop=${seg.play}:size=1,setpts=N/(${fps}*TB),` : `fps=${fps},`) : ''
  // Speed, reverse, freeze: before everything else, so crop, framing and the keyed moves see the remapped frames.
  const remap = timeRemap(clip, seg.play, fps, look.cw)
  // After the framed cell picture: the keyed move/scale/rotation/crop/opacity. Transparent canvas where the picture goes on a show-through background.
  const vis = (transparent: boolean): string => (vk ? `,${visualChain(clip.kf, look.cw, look.ch, fps, look.background, transparent).slice(0, -1)}` : '')
  if (hdr) {
    const native = hdrNative(clip, look, seg.color, hdr, !!seg.pad)
    const tail = `setsar=1,fps=${fps},trim=end_frame=${seg.play},tpad=stop_mode=clone:stop=-1${rangeFilters(seg)}`
    if (native) {
      // The clip's own HDR frames: converted to the output's curve only when it differs, then framed in 10-bit.
      const convert = toOutput(seg.color!, hdr)
      const shrink = convert === `format=${HDR_PIX}` || clip.crop ? '' : shrinkForTonemap(look.cw, look.ch)
      return `${frameGraph(clip, look, fx, true, `${remap}${shrink}${convert},`, !!seg.pad, hdr)},${tail},format=${HDR_PIX}`
    }
    // SDR route: exactly today's 8-bit chain, then one conversion into the output signal.
    const pre8 = `${remap}${sdrPrefix(clip, look, seg.color)}${dyn}`
    return `${frameGraph(clip, look, fx, !d && originalLook(steps), pre8, !!seg.pad)}${vis(false)},${tail},format=yuv420p,${graphicsToOutput(hdr)}`
  }
  const pre = `${remap}${sdrPrefix(clip, look, seg.color)}${dyn}`
  const keep = keepsAlpha(clip, !!seg.pad)
  // Play `play` frames, then hold the last frame; `-frames:v` makes the length exact.
  return `${frameGraph(clip, look, fx, !d && originalLook(steps), pre, !!seg.pad, undefined, keep)}${vis(keep)},setsar=1,fps=${fps},trim=end_frame=${seg.play},tpad=stop_mode=clone:stop=-1${rangeFilters(seg)},format=${keep ? 'yuva420p' : 'yuv420p'}`
}
