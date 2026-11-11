import { createHash } from 'node:crypto'
import path from 'node:path'
import { areaPx } from '../shared/montage/bgAreas'
import { bgCoversScene, bgJoins, itemsCoverScene, singleColorBackground, type BgItem, type BgLayer } from '../shared/montage/background'
import { lookKey } from '../shared/montage/effects'
import { ffLook, FILTER_PIPELINE } from '../shared/montage/filters'
import type { BlendMode, Layer, Scene } from '../shared/montage/model'
import { alpha8 } from '../shared/montage/panelOpacity'
import type { PlacedLayer } from '../shared/montage/layers'
import { OVERLAY_PRESETS } from '../shared/montage/overlayPresets'
import { sceneFrames } from '../shared/montage/resolve'
import type { Join } from '../shared/montage/transitions'
import type { Clip } from '../shared/timeline'
import type { MediaItem } from '../shared/types'
import type { HdrSettings } from '../shared/color'
import { stillImageInput } from '../shared/stillGif'
import { graphicsToOutput, needsConversion, segmentKeyPart, toSdr, type ColorInfo } from './hdr'
import { sdrPrefix } from './segmentGraph'
import { segmentExt } from './encoderArgs'
import { ffColor, framedGraph, joinGraph, type Look, type SlicePad } from './graphs'
import { maskInput, shapedKey } from './txgraph'

/**
 * Background segments (D2 backgrounds plan §2.1): for a scene whose background is not a single
 * colour, a W×H picture of exactly the scene's frames, made from its background items and cached
 * like clip segments. The scene composite uses it instead of a `color=` input. Pure planning and
 * graph building; `render.ts` encodes them.
 */

/** Bump when background segments change, so old cache entries aren't reused. */
export const BG_VERSION = 1
const BG_CRF = 18

/** One stretch of one background item: `count` output frames from `from`. */
export interface BgPiece {
  key: string
  file: string
  item: BgItem
  /** Size of the picture (the frame, or a panel's cell for a panel background). */
  w: number
  h: number
  /** The file shown, or null for a colour (`color`). */
  media: MediaItem | null
  /** Colour items: their colour. Media: the base colour (bars of `fit`, after a trimmed end). */
  color: string
  from: number
  count: number
  /** Copies of the first picture before the source starts (the incoming side of a transition). */
  lead: number
  /** Source seconds at the first frame after `lead` (videos and GIFs). */
  start: number
  /** The video's colour description when it needs converting to SDR (HDR or BT.2020). */
  sdrIn?: ColorInfo
  /** A transition between two items: mixes two handle pieces (encoded first) instead of reading a source. */
  join?: { a: BgPiece; b: BgPiece; j: Join }
  /** Stacked layers: laid over each other from the plans of the layers (made first), bottom first. */
  comp?: { layers: StackLayer[] }
}

/** One layer of a composite: its finished picture, how it is laid on what lies under it, and (G5) where. */
export interface StackLayer {
  plan: BgPlan
  opacity: number
  blend: BlendMode
  /** Pixels of the frame the layer fills (its picture is exactly this size); none = the whole frame. */
  area?: { x: number; y: number; w: number; h: number }
}

/** A scene's background segment: its pieces in order (joined without re-encoding when more than one). */
export interface BgPlan {
  key: string
  file: string
  frames: number
  pieces: BgPiece[]
}

export interface BgContext {
  W: number
  H: number
  fps: number
  /** The scene's base colour (`sceneBaseColor`). */
  base: string
  /** `Project.layerMedia` by id. */
  media: Map<string, MediaItem>
  /** Source path -> "size|mtime". */
  signatures: Map<string, string>
  /** Source path -> colour description (HDR sources get tone-mapped; read from the pre-render check). */
  colors: Map<string, ColorInfo>
  /** Segment encoder tag ('' for the CPU). */
  tag: string
  cache: string
}

const hash = (parts: unknown[]): string => createHash('sha1').update(JSON.stringify(parts)).digest('hex')
const moving = (m: MediaItem | null): boolean => !!m && m.kind !== 'image'
const durationOf = (m: MediaItem): number | null => (m.naturalDuration && m.naturalDuration > 0 ? m.naturalDuration : null)

/** The file of a media item, or null (colour, unknown id, missing or skipped file: the base colour). */
function mediaOf(it: BgItem, ctx: BgContext): MediaItem | null {
  if (it.source?.kind !== 'media') return null
  const m = ctx.media.get(it.source.sourceId)
  return m && !m.missing ? m : null
}

function piece(it: BgItem, from: number, count: number, ctx: BgContext): BgPiece {
  const media = mediaOf(it, ctx)
  const color = it.source?.kind === 'color' ? it.source.color : ctx.base
  const lead = moving(media) ? Math.max(0, Math.min(count, it.f0 - from)) : 0
  const start = moving(media) ? it.inPoint + Math.max(0, from - it.f0) / ctx.fps : 0
  const parts: unknown[] = ['bg', BG_VERSION, ctx.W, ctx.H, ctx.fps, BG_CRF, ctx.tag, count]
  if (media) {
    parts.push(`${media.path}|${ctx.signatures.get(media.path) ?? ''}|${media.kind}|${media.width}x${media.height}|${media.naturalDuration ?? ''}`, it.fit)
    if (it.fit === 'fill') parts.push(it.focusX.toFixed(3), it.focusY.toFixed(3))
    if (it.fit === 'fit' || (moving(media) && it.end === 'trim')) parts.push(color)
    if (moving(media)) parts.push(it.end, lead, start.toFixed(4))
  } else parts.push(`color:${color}`)
  if (it.look.length) parts.push(FILTER_PIPELINE, lookKey(it.look))
  // Presets run on the montage's clock, so where the piece is matters.
  if (it.overlays.length) parts.push(it.overlays, from)
  // An HDR (or BT.2020) video is tone-mapped to SDR: its pieces get their own keys; SDR keys stay as they were.
  const found = media && media.kind === 'video' ? ctx.colors.get(media.path) : undefined
  const sdrIn = needsConversion(found) ? found : undefined
  if (sdrIn) parts.push(segmentKeyPart(sdrIn))
  const key = hash(parts)
  return { key, file: path.join(ctx.cache, `bg_${key}${segmentExt()}`), item: it, w: ctx.W, h: ctx.H, media, color, from, count, lead, start, ...(sdrIn ? { sdrIn } : {}) }
}

/**
 * The background segment of a scene, or undefined when its background is a single colour (the
 * composite keeps its `color=` input and its old key) or the items don't cover the scene.
 */
export function planBackground(scene: Scene, ctx: BgContext): BgPlan | undefined {
  if (scene.bgLayers?.length) return planStack(scene, scene.bgLayers, ctx)
  // The preview draws a picture under exactly the same conditions (`preview/backgrounds.ts`).
  if (!scene.bg?.length || singleColorBackground(scene) || !bgCoversScene(scene, ctx.fps)) return undefined
  return planItems(scene.bg, scene, ctx)
}

/**
 * Stacked or see-through layers: each layer is a background segment of its own (colour layers
 * too), and one more piece lays them bottom-up over the base colour with their opacity and blend
 * (FFmpeg's `blend` filter in RGB, `all_opacity` the 8-bit alpha the panels use). A lone layer at
 * opacity 1 never gets here, so single backgrounds keep their keys.
 */
function planStack(scene: Scene, layers: BgLayer[], ctx: BgContext): BgPlan | undefined {
  const subs = layers
    .filter((l) => itemsCoverScene(l.items, scene, ctx.fps))
    .map((l) => {
      // An area layer is made at the size of its area and laid at its place by the composite.
      const area = l.area ? areaPx(l.area, ctx.W, ctx.H) : undefined
      return { plan: planItems(l.items, scene, area ? { ...ctx, W: area.w, H: area.h } : ctx), opacity: l.opacity, blend: l.blend, ...(area ? { area } : {}) }
    })
    .filter((l): l is StackLayer => !!l.plan)
  if (!subs.length) return undefined
  if (subs.length === 1 && alpha8(subs[0].opacity) === 255 && subs[0].blend === 'normal' && !subs[0].area) return subs[0].plan
  const { f0: S0, f1: S1 } = sceneFrames(scene, ctx.fps)
  const frames = S1 - S0
  const key = hash(['bgstack', BG_VERSION, ctx.W, ctx.H, ctx.fps, BG_CRF, ctx.tag, frames, ctx.base, ...subs.map((l) => (l.area ? [l.plan.key, alpha8(l.opacity), l.blend, l.area.x, l.area.y, l.area.w, l.area.h] : [l.plan.key, alpha8(l.opacity), l.blend]))])
  const file = path.join(ctx.cache, `bg_${key}${segmentExt()}`)
  const first = layers[0].items[0]
  const comp: BgPiece = { key, file, item: first, w: ctx.W, h: ctx.H, media: null, color: ctx.base, from: S0, count: frames, lead: 0, start: 0, comp: { layers: subs } }
  return { key, file, frames, pieces: [comp] }
}

/**
 * A panel's own background (G4) as a segment the size of the panel (`ctx.W` x `ctx.H` are the panel's cell), exactly
 * the scene's frames: a colour or a file (`panelBgItem`). Below full opacity it is laid over the scene's base colour
 * with the layer machinery (`planStack`), so the panel's bars are that mix.
 */
export function planPanelBackground(item: BgItem, opacity: number, scene: Scene, ctx: BgContext): BgPlan | undefined {
  if (alpha8(opacity) === 255) return planItems([item], scene, ctx)
  return planStack(scene, [{ items: [item], opacity, blend: 'normal' }], ctx)
}

function planItems(items: BgItem[], scene: Scene, ctx: BgContext): BgPlan | undefined {
  const { f0: S0, f1: S1 } = sceneFrames(scene, ctx.fps)
  const joins = bgJoins(items, ctx.fps)
  const into = new Map(joins.map((j) => [j.index, j]))
  const pieces: BgPiece[] = []
  items.forEach((it, i) => {
    const j = into.get(i)
    if (j) {
      const n = j.before + j.after
      const a = piece(items[i - 1], it.f0 - j.before, n, ctx)
      const b = piece(it, it.f0 - j.before, n, ctx)
      const key = hash(['bgjoin', BG_VERSION, a.key, b.key, j.kind, j.before, j.after, j.color, ctx.tag, ...shapedKey(j)])
      pieces.push({ ...b, key, file: path.join(ctx.cache, `bg_${key}${segmentExt()}`), join: { a, b, j } })
    }
    const head = j?.after ?? 0
    const tail = into.get(i + 1)?.before ?? 0
    const count = it.f1 - it.f0 - head - tail
    if (count > 0) pieces.push(piece(it, it.f0 + head, count, ctx))
  })
  const frames = S1 - S0
  if (pieces.length === 1) return { key: pieces[0].key, file: pieces[0].file, frames, pieces }
  const key = hash(['bgscene', BG_VERSION, ...pieces.map((p) => p.key)])
  return { key, file: path.join(ctx.cache, `bg_${key}${segmentExt()}`), frames, pieces }
}

/**
 * Where a panel segment of a show-through scene takes its bars from: its slice of the scene's
 * background segment. `from` is the segment's first scene frame (its place in the stream minus the
 * lane's offset); a segment the scene never shows (wholly before or after it) keeps the colour.
 */
export function slicePadAt(bg: BgPlan, rect: { x: number; y: number }, flip: string, from: number, count: number): SlicePad | undefined {
  if (from + count <= 0 || from >= bg.frames) return undefined
  return { file: bg.file, key: bg.key, x: rect.x, y: rect.y, from, flip }
}

/** Every piece a plan needs encoded, handles of transitions included (before the transitions). */
export function bgPiecesToMake(plans: BgPlan[], isCached: (p: BgPiece) => boolean): BgPiece[] {
  const seen = new Map<string, BgPiece>()
  for (const plan of plans) for (const p of plan.pieces) if (!seen.has(p.key)) seen.set(p.key, p)
  // Stacked layers: the pieces of each layer's plan come first (a composite is laid over finished layers).
  const addPlan = (pl: BgPlan): void => {
    for (const p of pl.pieces) {
      if (!seen.has(p.key)) seen.set(p.key, p)
      if (p.comp && !isCached(p)) for (const l of p.comp.layers) addPlan(l.plan)
    }
  }
  for (const plan of plans) addPlan(plan)
  for (const p of [...seen.values()]) {
    if (!p.join || isCached(p)) continue
    for (const h of [p.join.a, p.join.b]) if (!seen.has(h.key)) seen.set(h.key, h)
  }
  const rank = (p: BgPiece): number => (p.comp ? 2 : p.join ? 1 : 0)
  return [...seen.values()].filter((p) => !isCached(p)).sort((x, y) => rank(x) - rank(y))
}

/** Every layer plan a composite piece lays together (their joined files must exist before it is encoded). */
export const stackLayers = (plans: BgPlan[]): BgPlan[] => plans.flatMap((pl) => pl.pieces.flatMap((p) => p.comp?.layers.map((l) => l.plan) ?? []))

/** Overlay presets of a piece as whole-frame layers on the montage's clock (laid over by `layersPlan`). */
export function bgOverlayLayers(p: BgPiece, W: number, H: number, fps: number): PlacedLayer[] {
  return p.item.overlays.map((look, i) => {
    const layer: Layer = {
      id: `bg:${p.item.unit}:${i}`,
      name: OVERLAY_PRESETS[look.preset.kind]?.label ?? 'Overlay',
      preset: look.preset,
      target: 'frame',
      start: p.from / fps,
      duration: p.count / fps,
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      ...(look.opacity !== undefined ? { opacity: look.opacity } : {}),
      ...(look.blend ? { blend: look.blend } : {})
    }
    return { layer, index: -1, f0: p.from, f1: p.from + p.count, box: { x: 0, y: 0, w: W, h: H }, clip: null }
  })
}

export interface BgJob {
  /** Input arguments (`pipe:0` for photos that need decoding by the app: `pipe` is then set). */
  inputs: string[]
  graph: string
  /** The photo is piped in upright (HEIC/AVIF or EXIF-rotated); the caller supplies stdin. */
  pipe?: boolean
  /** Stdin of a shaped transition's mask. */
  input?: AsyncIterable<Uint8Array>
}

/** Graph from the overlay plan of a piece's presets (see `OverlayPlan`). */
export interface BgOverlays {
  inputs: string[]
  graph: (inLabel: string, outLabel: string, base: number) => string
}

/**
 * The FFmpeg inputs and graph of one piece, ending in `[v]` with exactly `count` frames. Source
 * time follows `bgSourceTime`: frame k after `lead` shows `start + k / fps`, looped, trimmed (base
 * colour after) or frozen at the source's end.
 */
export function bgPieceJob(p: BgPiece, W: number, H: number, F: number, opts: { pipeImage?: boolean; overlays?: BgOverlays | null; hdr?: HdrSettings | null } = {}): BgJob {
  if (p.comp) return stackJob(p, p.comp.layers, W, H, F)
  if (p.join) {
    const { a, b, j } = p.join
    const mask = maskInput(j, W, H, F)
    return { inputs: ['-i', a.file, '-i', b.file, ...mask.args], graph: joinGraph(j, W, H, F, opts.hdr), input: mask.input }
  }
  const job = sourceJob(p, W, H, F, !!opts.pipeImage)
  // HDR export: a background is made in SDR like today (looks, blurs, overlays, tone-mapped HDR sources) and converted
  // into the output signal once, at the end of the piece.
  const toHdr = (g: BgJob): BgJob => (opts.hdr ? { ...g, graph: g.graph.replace(/\[v\]$/, `,${graphicsToOutput(opts.hdr)}[v]`) } : g)
  const o = opts.overlays
  if (!o) return toHdr(job)
  // Overlay layers are timed in output frames: the piece is laid at its place in the montage, then back to zero.
  const base = job.inputs.filter((x) => x === '-i').length
  const graph =
    `${job.graph.replace(/\[v\]$/, '[bgp]')};[bgp]setpts=PTS-STARTPTS+${p.from}/(${F}*TB)[bgq];` +
    `${o.graph('[bgq]', '[bgo]', base)};[bgo]setpts=PTS-STARTPTS,format=yuv420p[v]`
  return toHdr({ ...job, inputs: [...job.inputs, ...o.inputs], graph })
}

export const FF_BLEND: Record<BlendMode, string> = { normal: 'normal', screen: 'screen', multiply: 'multiply', overlay: 'overlay', add: 'addition' }

/**
 * Layers laid bottom-up over the base colour, in RGB: each step is `blend` with the layer's mode
 * and an `all_opacity` of its 8-bit alpha, i.e. `(a·blended + (255 − a)·under) / 255` as the panels
 * (`blendChannel`). A bottom layer that is opaque and normal is the starting picture itself.
 * Layers are made first (already in the output signal, so HDR exports blend in that space).
 */
export function stackJob(p: BgPiece, layers: StackLayer[], W: number, H: number, F: number): BgJob {
  const solid = alpha8(layers[0].opacity) === 255 && layers[0].blend === 'normal' && !layers[0].area
  const inputs = solid ? [] : ['-f', 'lavfi', '-i', `color=c=${ffColor(p.color)}:s=${W}x${H}:r=${F}`]
  for (const l of layers) inputs.push('-i', l.plan.file)
  const over = solid ? layers.slice(1) : layers
  const rgb = (i: number, tag: string): string => `[${i}:v]format=gbrp,setsar=1,setpts=PTS-STARTPTS[${tag}]`
  const parts = [rgb(0, 'c0')]
  over.forEach((l, i) => {
    parts.push(rgb(i + 1, `t${i}`))
    // FFmpeg's `normal` mixes its first input over the second by the opacity; the other modes mix the
    // first input with the blended picture, so the picture under the layer goes first there.
    const mix = (under: string, out: string): string => {
      const [x, y] = l.blend === 'normal' ? [`[t${i}]`, under] : [under, `[t${i}]`]
      return `${x}${y}blend=all_mode=${FF_BLEND[l.blend]}:all_opacity=${(alpha8(l.opacity) / 255).toFixed(6)}:shortest=1${out}`
    }
    if (!l.area) {
      parts.push(`${mix(`[c${i}]`, `[c${i + 1}]`)}`)
      return
    }
    // A layer with an area (G5) mixes with just that part of the picture under it, then is put back in its place.
    const a = l.area
    parts.push(`[c${i}]split[u${i}][k${i}]`, `[u${i}]crop=${a.w}:${a.h}:${a.x}:${a.y}[v${i}]`, mix(`[v${i}]`, `[m${i}]`), `[k${i}][m${i}]overlay=${a.x}:${a.y}:format=gbrp:shortest=1[c${i + 1}]`)
  })
  parts.push(`[c${over.length}]trim=end_frame=${p.count},fps=${F},format=yuv420p[v]`)
  return { inputs, graph: parts.join(';') }
}

function sourceJob(p: BgPiece, W: number, H: number, F: number, pipeImage: boolean): BgJob {
  const it = p.item
  const fx = (w: number, h: number): string => ffLook(it.look, w, h)
  const m = p.media
  const dur = m ? durationOf(m) : null
  const playable = p.count - p.lead
  // Trimmed past its end: only the base colour is left.
  const trimmedOut = m && moving(m) && it.end === 'trim' && dur !== null && p.start >= dur - 0.5 / F
  if (!m || trimmedOut) {
    // A colour item is the picture (its filters apply); the base colour after a trimmed end is not.
    return {
      inputs: ['-f', 'lavfi', '-i', `color=c=${ffColor(p.color)}:s=${W}x${H}:r=${F}`],
      graph: `[0:v]format=yuv420p${m ? '' : fx(W, H)},setsar=1,trim=end_frame=${p.count}[v]`
    }
  }
  const clip: Clip = { item: m, start: 0, duration: p.count / F, hold: 0, filter: 'none' }
  const look: Look = {
    cw: W,
    ch: H,
    fit: it.fit === 'fill' ? 'cover' : 'contain',
    focusX: it.focusX,
    focusY: it.focusY,
    letterbox: it.fit === 'blur' ? 'blur' : 'color',
    background: p.color
  }
  // Stretch (areas): the picture is squeezed to the whole area, whatever its shape.
  const framed = it.fit === 'stretch' ? `[0:v]scale=${W}:${H},format=yuv420p${fx(W, H)}` : framedGraph(clip, look, fx, false)
  const tail = `,setsar=1,fps=${F}`
  const finish = (pre: string, play: number | null): string => {
    const lead = p.lead ? `,tpad=start=${p.lead}:start_mode=clone` : ''
    const stop = it.end === 'trim' && play !== null ? `,trim=end_frame=${play}${lead},tpad=stop=-1:stop_mode=add:color=${ffColor(p.color)}` : `${lead},tpad=stop=-1:stop_mode=clone`
    return `${pre}${tail}${stop},trim=end_frame=${p.count},format=yuv420p[v]`
  }
  if (m.kind === 'image') {
    const inputs = pipeImage ? ['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(F), '-i', 'pipe:0'] : stillImageInput(m.path, F)
    return { inputs, graph: finish(framed, null), pipe: pipeImage || undefined }
  }
  const s6 = (v: number): string => v.toFixed(6).replace(/\.?0+$/, '') || '0'
  // Both inputs of a looped video go through the same conversion (HDR sources only).
  const restamp = `${sdrPrefix(clip, look, p.sdrIn)}setpts=PTS-STARTPTS,fps=${F}`
  const onPicture = (src: string): string => `${src};${framed.replace(/^\[0:v\]/, '[src]')}`
  const gif = m.kind === 'gif'
  const loop = it.end === 'loop' && dur !== null
  const t0 = loop ? p.start % dur : p.start
  const frozenAtEnd = it.end === 'freeze' && dur !== null && t0 >= dur - 0.5 / F
  if (frozenAtEnd) {
    // Its last picture from then on.
    const seek = !gif && dur > 1 ? ['-ss', s6(dur - 1)] : []
    return {
      inputs: [...(gif ? ['-ignore_loop', '1'] : []), ...seek, '-i', m.path],
      graph: finish(onPicture(`[0:v]setpts=PTS-STARTPTS,reverse,trim=end_frame=1,setpts=PTS-STARTPTS${p.sdrIn ? `,${toSdr(p.sdrIn)}` : ''}[src]`), null)
    }
  }
  const play = it.end === 'trim' && dur !== null ? Math.max(1, Math.min(playable, Math.round((dur - t0) * F))) : null
  if (gif) {
    // GIFs aren't seekable: they are decoded from the start and cut (they are short).
    const skip = Math.round(t0 * F)
    const cut = skip ? `,trim=start_frame=${skip},setpts=PTS-STARTPTS` : ''
    return { inputs: ['-ignore_loop', loop ? '0' : '1', '-i', m.path], graph: finish(onPicture(`[0:v]${restamp}${cut}[src]`), play) }
  }
  const seek = t0 > 0 ? ['-ss', s6(t0)] : []
  if (loop && t0 > 0 && playable > Math.round((dur - t0) * F)) {
    // From the in-point to the end, then the whole file over and over.
    const first = Math.max(1, Math.round((dur - t0) * F))
    return {
      inputs: [...seek, '-i', m.path, '-stream_loop', '-1', '-i', m.path],
      graph: finish(onPicture(`[0:v]${restamp},trim=end_frame=${first}[s0];[1:v]${restamp}[s1];[s0][s1]concat=n=2:v=1:a=0[src]`), play)
    }
  }
  return { inputs: [...(loop ? ['-stream_loop', '-1'] : []), ...seek, '-i', m.path], graph: finish(onPicture(`[0:v]${restamp}[src]`), play) }
}
