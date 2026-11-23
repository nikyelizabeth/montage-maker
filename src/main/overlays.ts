import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { alphaDecoder, probeMedia, runFfmpeg } from './ffmpeg'
import type { HdrSettings } from '../shared/color'
import { graphicsToOutput, HDR_PIX, needsConversion, outputToSdr, shrinkForTonemap, toSdr, type ColorInfo } from './hdr'
import { imageMeta, openImage, sharpInput } from './images'
import { mediaStat } from './protectedPaths'
import { isProtectedPath, protectedDisplayName } from '../shared/library'
import { blendGroups, mergeChains, mergeKey, presetClipName, shownAt, spansOf, type Timed } from './overlayMerge'
import { classify } from './scan'
import { stageOverlayModel } from './scene3dImport'
import { FBX_REFUSE_MESSAGE } from '../shared/scene3d/import'
import { renderCacheDir } from './storage'
import { presetFrames, renderTextImages } from './textRender'
import { extraMediaPaths } from '../shared/montage/background'
import {
  adjustmentGradeOf,
  isAdjustmentLayer
} from '../shared/montage/adjustmentLayers'
import { FF_BLEND } from '../shared/montage/blendOps'
import { filterPath } from '../shared/jpeg2000'
import { ffLumaKeySuffix, keyActive } from '../shared/montage/keyOps'
import { ffMasksSuffix, masksActive, masksGeQCapable, masksNeedDrawn } from '../shared/montage/maskOps'
import { drawnMaskSteps } from './maskPng'
import { parseResolution } from '../shared/montage/layouts'
import { blendOf, clipToPanel, placeLayers, rotatedOrigin, shapeScale, shapeSvg, type PlacedLayer } from '../shared/montage/layers'
import type { Arrangement, BlendMode, OverlayPreset } from '../shared/montage/model'
import { presetLoopFrames } from '../shared/montage/overlayPresets'
import { placeTexts, scrollCropExpr, scrollOf, textScale, type PlacedText } from '../shared/montage/text'
import { MULTIPLE_3D_REFUSED, threeDFrames, threeDInputArgs, threeDSteps } from './overlay3d'
import type { Scene3D } from '../shared/scene3d/types'
import type { MediaItem, Project, TextJob } from '../shared/types'
import { ensureGradeCube } from './gradeCubes'

/**
 * Overlay layers in the export: stills and shapes are drawn once at their box size (sharp), moving
 * ones are decoded with their transparency; each is sized, turned, cut to its panel, faded and laid
 * over the finished picture for exactly the frames the preview shows it on.
 */

export interface OverlayPlan {
  /** Input arguments, in order after the inputs before them. */
  inputs: string[]
  /** Number of inputs in `inputs`. */
  count: number
  /** Graph from `[in]` to `[out]`, with the overlays' inputs numbered from `base`. */
  /** `hdr`: the picture is in the HDR output signal; the (SDR) layers are converted to it before they are laid over. */
  graph: (inLabel: string, outLabel: string, base: number, hdr?: HdrSettings | null) => string
  /**
   * 3D layer frames for the plan's `-i pipe:0` input: a fresh RGBA sequence per FFmpeg run (versions run it again). Frames
   * are made in memory and go straight to FFmpeg's stdin: no file in `work`, so nothing from a protected project is on disk.
   * Callers pass it as the run's `input`; a run that cannot take stdin (sealed output) must refuse the plan.
   */
  pipe?: () => AsyncIterable<Uint8Array>
}


const n6 = (v: number): string => v.toFixed(6).replace(/\.?0+$/, '') || '0'

/** A staged 3D model ready to become an overlay layer's `threeD` scene; `notes` are what the import changed or dropped. */
export interface OverlayModel {
  path: string
  name: string
  scene: Scene3D
  notes: string[]
}

/** Reads overlay files into library-style items (with transparency and codec). Unreadable files come back in `failed`. */
export async function probeOverlayFiles(paths: string[]): Promise<{ items: MediaItem[]; failed: string[]; models: OverlayModel[]; problems: string[] }> {
  const items: MediaItem[] = []
  const failed: string[] = []
  const models: OverlayModel[] = []
  /** Why a 3D model file was refused (FBX, compressed, unreadable), ready to show the user. */
  const problems: string[] = []
  for (const file of paths) {
    const kind = classify(file)
    const st = await mediaStat(file)
    if (!st?.isFile() || !kind || kind === 'audio') {
      if (st?.isFile() && path.extname(file).toLowerCase() === '.fbx') problems.push(FBX_REFUSE_MESSAGE)
      failed.push(file)
      continue
    }
    if (kind === 'model3d') {
      // A 3D model becomes a layer's own scene (no media item). Siblings (.bin, textures, .mtl) are only the other files the user picked.
      const m = await stageOverlayModel(file, paths, (msg) => problems.push(msg))
      if (m) models.push(m)
      else failed.push(file)
      continue
    }
    const base = { id: randomUUID(), path: file, name: isProtectedPath(file) ? protectedDisplayName(file) : path.basename(file), durationOverride: null, filter: 'inherit' as const, panels: [], size: st.size, mtime: Math.round(st.mtimeMs) }
    try {
      if (kind === 'image') {
        const m = await imageMeta(file)
        const alpha = m.hasAlpha && !(await sharp(await sharpInput(file), { failOn: 'none' }).stats()).isOpaque
        items.push({ ...base, kind, naturalDuration: null, width: m.width, height: m.height, orientation: m.orientation, hasAudio: false, alpha })
      } else {
        const p = await probeMedia(file)
        if (!p.hasVideo) throw new Error('no picture')
        if (kind === 'gif' && p.frames === 1) {
          // A one-frame GIF is a still: kept as a picture, with its transparency.
          const m = await imageMeta(file)
          const alpha = m.hasAlpha && !(await sharp(await sharpInput(file), { failOn: 'none' }).stats()).isOpaque
          items.push({ ...base, kind: 'image', naturalDuration: null, width: m.width, height: m.height, orientation: m.orientation, hasAudio: false, alpha })
          continue
        }
        if (!p.duration) throw new Error('no picture')
        let alpha = p.alpha
        // GIFs always decode with an alpha channel; only some use it.
        if (kind === 'gif') alpha = !(await sharp(await sharpInput(file), { failOn: 'none', animated: true, limitInputPixels: false }).stats()).isOpaque
        items.push({ ...base, kind, naturalDuration: p.duration, width: p.width, height: p.height, orientation: 1, hasAudio: p.hasAudio, alpha, codec: p.videoCodec ?? undefined })
      }
    } catch {
      failed.push(file)
    }
  }
  return { items, failed, models, problems: [...new Set(problems)] }
}

/**
 * Prepares the overlays of an arrangement for the export: writes the stills and shapes to `work`
 * and returns their inputs and filter graph. Null when no layer shows.
 */
export async function prepareOverlays(
  project: Pick<Project, 'layerMedia' | 'render' | 'arrangement' | 'fonts'>,
  a: Arrangement,
  work: string,
  signal: AbortSignal = new AbortController().signal,
  colors?: Map<string, ColorInfo>
): Promise<OverlayPlan | null> {
  return layersPlan(placeLayers(project, a), placeTexts(project, a), project, work, signal, colors)
}

/**
 * The inputs and graph that lay these layers and texts over a picture whose timestamps are output
 * times (background segments use it for their overlay presets). Null when nothing shows.
 */
export async function layersPlan(
  placed: PlacedLayer[],
  texts: PlacedText[],
  project: Pick<Project, 'render' | 'fonts'>,
  work: string,
  signal: AbortSignal = new AbortController().signal,
  /** Source path -> colour description; HDR video layers are tone-mapped to SDR. */
  colors?: Map<string, ColorInfo>
): Promise<OverlayPlan | null> {
  if (!placed.length && !texts.length) return null
  const s = project.render
  const F = s.fps
  const [W, H] = parseResolution(s.resolution)
  let chains: Chain[] = []
  const clips = new Map<string, Promise<string>>()
  for (const pl of placed) {
    let preset: string | undefined
    if (pl.layer.preset) {
      const p = pl.layer.preset
      const name = presetClipName(p, pl.box.w, pl.box.h, F)
      let file = clips.get(name)
      if (!file) clips.set(name, (file = presetClip(p, pl.box.w, pl.box.h, F, name, signal)))
      preset = await file
    }
    const r = await layerInput(pl, F, W, H, work, preset, colors)
    if (r) chains.push(r)
  }
  // Texts go above the overlays: drawn by the hidden window into this job's work folder only.
  if (texts.length) {
    const dir = path.join(work, 'text')
    await mkdir(dir, { recursive: true })
    const scale = textScale(W, H)
    const items: TextJob['items'] = []
    for (const pt of texts) {
      const used = new Set(pt.cues.map((c) => c.block))
      const scroll = scrollOf(pt) ?? undefined
      for (const b of used) items.push({ key: `t${pt.key}_b${b}`, text: pt.script.blocks[b].text, style: pt.script.style, w: pt.box.w, h: pt.box.h, scale, scroll })
    }
    const families = [...new Set(texts.map((t) => t.script.style.font))]
    const files = await renderTextImages(items, families, project.fonts ?? [], dir, signal)
    for (const pt of texts) {
      const r = await textInput(pt, F, dir, files)
      if (r) chains.push(r)
    }
  }
  if (!chains.length) return null
  chains = mergeChains(chains)
  // A preset clip is opened once however many layers show it (overlay rules repeat one in every
  // panel); each layer takes the frames of its own time from the shared loop.
  const inputs: string[] = []
  const at: number[] = []
  const shared = new Map<string, { k: number; users: number[] }>()
  let count = 0
  chains.forEach((c, i) => {
    if (c.adjustment) {
      // No media input — graph grades a crop of the picture beneath.
      at[i] = -1
      return
    }
    if (typeof c.input === 'string') {
      let sh = shared.get(c.input)
      if (!sh) {
        shared.set(c.input, (sh = { k: count++, users: [] }))
        inputs.push('-stream_loop', '-1', '-i', c.input)
      }
      sh.users.push(i)
    } else {
      at[i] = count++
      inputs.push(...c.input)
    }
  })
  const threeDs = chains.filter((c) => c.threeD)
  if (threeDs.length > 1) throw new Error(MULTIPLE_3D_REFUSED)
  const t3 = threeDs[0]?.threeD
  return {
    inputs,
    count,
    ...(t3 ? { pipe: () => threeDFrames(t3.scene, t3.w, t3.h, F, t3.frames, signal) } : {}),
    graph: (inLabel, outLabel, base, hdr) => {
      const parts: string[] = []
      for (const sh of shared.values()) {
        const outs = sh.users.map((i) => `[ols${i}]`).join('')
        parts.push(`[${base + sh.k}:v]setpts=PTS-STARTPTS,fps=${F},${sh.users.length > 1 ? `split=${sh.users.length}` : 'null'}${outs}`)
      }
      const index = new Map(chains.map((c, i) => [c, i]))
      const laid = (c: Chain): string => {
        const i = index.get(c)!
        parts.push(`${c.chain(typeof c.input === 'string' ? `[ols${i}]` : `[${base + at[i]}:v]`)}[ol${i}]`)
        return `[ol${i}]`
      }
      // `n` isn't the main picture's frame number inside overlay, so the times are used.
      const shown = (c: Timed): string => shownAt(spansOf(c), F)
      const groups = blendGroups(chains)
      let cur = inLabel
      groups.forEach((group, g) => {
        const next = g === groups.length - 1 ? '[olv]' : `[olb${g}]`
        let c: Timed & { blend: BlendMode } = group[0]
        let top: string
        // LAY-adjustment: crop under → lut3d → opacity/mask alpha → overlay back (below-only).
        if (group.length === 1 && group[0].adjustment) {
          const adj = group[0]
          const a = adj.adjustment!
          const on = shown(adj)
          parts.push(`${cur}split[olu${g}][olk${g}]`)
          cur = `[olu${g}]`
          const op = Math.max(0, Math.min(1, a.opacity))
          const steps = [
            `trim=start_frame=${adj.f0}:end_frame=${adj.f1}`,
            `crop=${adj.w}:${adj.h}:${adj.x}:${adj.y}`,
            ...(hdr ? [outputToSdr(hdr)] : []),
            'format=gbrp',
            ...(a.cube ? [`lut3d=file=${filterPath(a.cube)}`] : []),
            'format=rgba',
            ...(op < 1 ? [`colorchannelmixer=aa=${n6(op)}`] : [])
          ]
          const maskBody = a.maskSuffix.startsWith(',') ? a.maskSuffix.slice(1) : a.maskSuffix
          if (maskBody) steps.push(maskBody)
          parts.push(`[olk${g}]${steps.join(',')}[olx${g}]`)
          top = `[olx${g}]`
          if (hdr) {
            parts.push(`${top}${graphicsToOutput(hdr, 'yuva444p10le')}[olh${g}]`)
            top = `[olh${g}]`
          }
          parts.push(
            `${cur}${top}overlay=x=${adj.x}:y=${adj.y}:eof_action=pass:repeatlast=0${hdr ? ':format=yuv420p10' : ''}:enable='${on}'${next}`
          )
          cur = next
          return
        }
        if (group.length === 1) top = laid(group[0])
        else {
          // Chains that don't touch, drawn on one transparent canvas over their bounds.
          const x = Math.min(...group.map((m) => m.x))
          const y = Math.min(...group.map((m) => m.y))
          const w = Math.max(...group.map((m) => m.x + m.w)) - x
          const h = Math.max(...group.map((m) => m.y + m.h)) - y
          c = { x, y, w, h, f0: Math.min(...group.map((m) => m.f0)), f1: Math.max(...group.map((m) => m.f1)), blend: c.blend }
          top = `[olq${g}_0]`
          parts.push(`color=c=black@0:s=${w}x${h}:r=${F},format=rgba,trim=start_frame=${c.f0}:end_frame=${c.f1}${top}`)
          group.forEach((m, j) => {
            const into = `[olq${g}_${j + 1}]`
            parts.push(`${top}${laid(m)}overlay=x=${m.x - x}:y=${m.y - y}:eof_action=pass:repeatlast=0:format=rgb:enable='${shown(m)}'${into}`)
            top = into
          })
        }
        const on = shown(c)
        if (c.blend !== 'normal') {
          // The picture under the layer, blended with the layer's colour in RGB, then laid back
          // through the layer's own transparency: under × (1 − a) + blend(under, layer) × a.
          parts.push(`${cur}split[olu${g}][olk${g}]`)
          cur = `[olu${g}]`
          parts.push(`[olk${g}]trim=start_frame=${c.f0}:end_frame=${c.f1},crop=${c.w}:${c.h}:${c.x}:${c.y}${hdr ? `,${outputToSdr(hdr)}` : ''},format=gbrp[olr${g}]`)
          parts.push(`${top}split[olc${g}][ola${g}]`, `[ola${g}]alphaextract[olm${g}]`, `[olc${g}]format=gbrp[olg${g}]`)
          if (c.blend === 'add') {
            // Canvas 'lighter': the layer's light weighted by its transparency, added (clipped at white).
            parts.push(`[olg${g}][olm${g}]alphamerge,premultiply=inplace=1,format=gbrp[olp${g}]`, `[olr${g}][olp${g}]blend=all_mode=${FF_BLEND.add}:enable='${on}',format=rgba[olx${g}]`)
          } else {
            // Shared FF_BLEND map (LAY-blend): same names as background stackJob.
            parts.push(`[olr${g}][olg${g}]blend=all_mode=${FF_BLEND[c.blend]}:enable='${on}',format=gbrap[olx0${g}]`, `[olx0${g}][olm${g}]alphamerge,format=rgba[olx${g}]`)
          }
          top = `[olx${g}]`
        }
        if (hdr) {
          parts.push(`${top}${graphicsToOutput(hdr, 'yuva444p10le')}[olh${g}]`)
          top = `[olh${g}]`
        }
        parts.push(`${cur}${top}overlay=x=${c.x}:y=${c.y}:eof_action=pass:repeatlast=0${hdr ? ':format=yuv420p10' : ''}:enable='${on}'${next}`)
        cur = next
      })
      parts.push(`[olv]format=${hdr ? HDR_PIX : 'yuv420p'},setsar=1${outLabel}`)
      return parts.join(';')
    }
  }
}

/** One overlay input laid at (x, y), `w`×`h` after rotation and cutting, for frames [f0, f1). */
interface Chain extends Timed {
  /** Its own input arguments, or a preset clip shared with other layers (looped, frame n at time n). */
  input: string[] | string
  /** The chain from the input's label. */
  chain: (src: string) => string
  blend: BlendMode
  /**
   * LAY-adjustment: grade the picture under the box (no media input). `cube` may be '' for
   * identity grade (opacity/mask still apply). Graph builder must not call `chain`/`laid`.
   */
  adjustment?: { cube: string; opacity: number; maskSuffix: string }
  /** A 3D layer: `input` reads stdin; these are the frames written to it. */
  threeD?: { scene: Scene3D; w: number; h: number; frames: number }
}

/**
 * One loop of a preset as a clip with transparency (PNG frames, lossless), drawn by the hidden
 * drawing window and kept in the render cache. Same settings and size: the same file. PNG rather
 * than QuickTime Animation: canvas gradients are dithered, which run-length coding cannot shrink
 * (a 1080p VHS loop was 870 MB as Animation, 250 MB as PNG).
 */
async function presetClip(p: OverlayPreset, w: number, h: number, F: number, name: string, signal: AbortSignal): Promise<string> {
  const file = path.join(renderCacheDir(), name)
  if (((await stat(file).catch(() => null))?.size ?? 0) > 0) {
    const now = new Date()
    await utimes(file, now, now).catch(() => {})
    return file
  }
  const part = path.join(renderCacheDir(), name.replace(/\.mov$/, '.part.mov'))
  const n = presetLoopFrames(p, F)
  await mkdir(renderCacheDir(), { recursive: true })
  try {
    await runFfmpeg(
      ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(F), '-i', 'pipe:0', '-frames:v', String(n), '-c:v', 'png', '-pix_fmt', 'rgba', '-y', part],
      { signal, input: presetFrames(p, w, h, n, signal) }
    )
    await rename(part, file)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    throw err
  }
  return file
}

/** LAY-adjustment: no media — the graph grades a crop of the picture beneath. */
async function adjustmentInput(pl: PlacedLayer, W: number, H: number, work: string): Promise<Chain | null> {
  const { layer: l, box } = pl
  const cut = pl.clip ?? { x: 0, y: 0, w: W, h: H }
  const c = clipToPanel(box.x, box.y, box.w, box.h, cut)
  if (!c) return null
  const cube = await ensureGradeCube(work, adjustmentGradeOf(l))
  const op = l.opacity ?? 1
  const maskSuffix = masksNeedDrawn(l.masks)
    ? `,${await drawnMaskSteps(work, l.masks!, c.w, c.h, `o${pl.index}`)}`
    : masksActive(l.masks) && masksGeQCapable(l.masks)
      ? ffMasksSuffix(l.masks)
      : ''
  // Identity grade + full opacity + no mask: skip (no picture change).
  if (!cube && op >= 1 && !maskSuffix) return null
  return {
    input: [],
    chain: () => '',
    x: c.x,
    y: c.y,
    w: c.w,
    h: c.h,
    f0: pl.f0,
    f1: pl.f1,
    blend: 'normal',
    adjustment: { cube, opacity: Math.max(0, Math.min(1, op)), maskSuffix }
  }
}

/** Luma-key then vector-mask filter steps (same params as the preview), in graph order. */
function keyMaskSteps(l: PlacedLayer['layer'], drawn?: string): string[] {
  const out: string[] = []
  // LAY-luma-key: shared softstep on alpha before opacity/fades.
  if (keyActive(l.key)) {
    const key = ffLumaKeySuffix(l.key)
    if (key) out.push(key.slice(1))
  }
  // LAY-masks vector shapes (distinct from panel-exclusion drawbox holes).
  if (masksActive(l.masks) && masksGeQCapable(l.masks)) {
    const mask = ffMasksSuffix(l.masks)
    if (mask) out.push(mask.slice(1))
  }
  // Polygon/Bezier: drawn gray mask multiplied into alpha (`drawn` = the steps built by `layerInput`).
  if (drawn) out.push(drawn)
  return out
}

/** Steps that read a still image or a drawn shape from a PNG written into `work`. */
async function stillSteps(pl: PlacedLayer, F: number, W: number, H: number, work: string): Promise<{ input: string[]; steps: string[] }> {
  const { layer: l, box, item } = pl
  const n = pl.f1 - pl.f0
  const png = path.join(work, `layer_${pl.index}.png`)
  if (l.shape) {
    const svg = shapeSvg(l.shape, box.w, box.h, shapeScale(W, H))
    await sharp(Buffer.from(svg), { density: 72 }).resize(box.w, box.h, { fit: 'fill' }).png().toFile(png)
  } else {
    const img = await openImage(item!.path)
    await img.ensureAlpha().resize(box.w, box.h, { fit: 'fill' }).png().toFile(png)
  }
  return {
    input: ['-loop', '1', '-framerate', String(F), '-t', n6(n / F + 1 / F), '-i', png],
    steps: ['setpts=PTS-STARTPTS', `trim=end_frame=${n}`, 'format=rgba']
  }
}

/** Steps that decode a video / GIF layer file (alpha decoder, HDR to SDR, loop / freeze, fps). */
function movingSteps(pl: PlacedLayer, F: number, colors?: Map<string, ColorInfo>): { input: string[]; steps: string[] } {
  const { layer: l, box } = pl
  const item = pl.item!
  const n = pl.f1 - pl.f0
  const steps: string[] = []
  const end = l.end ?? 'loop'
  const inPoint = l.in ?? 0
  const gif = item.kind === 'gif'
  const decoder = alphaDecoder({ videoCodec: item.codec ?? null, alpha: !!item.alpha })
  const seek = !gif && inPoint > 0 ? ['-ss', n6(inPoint)] : []
  const input = [...(end === 'loop' ? ['-stream_loop', '-1'] : []), ...(gif ? ['-ignore_loop', '1'] : []), ...seek, ...decoder, '-i', item.path]
  steps.push('setpts=PTS-STARTPTS')
  // An HDR video layer is converted to SDR before it is cut to its box (SDR layers: nothing added).
  const hdrIn = !gif ? colors?.get(item.path) : undefined
  if (needsConversion(hdrIn)) steps.push(`${shrinkForTonemap(box.w, box.h)}${toSdr(hdrIn)}`)
  if (gif && inPoint > 0) steps.push(`trim=start=${n6(inPoint)}`, 'setpts=PTS-STARTPTS')
  // Nearest rounding, as for clips: frame k shows the clip at layerSourceTime(k).
  steps.push(`fps=${F}`)
  if (end === 'freeze') steps.push('tpad=stop=-1:stop_mode=clone')
  steps.push(`trim=end_frame=${n}`, 'format=rgba', `scale=${box.w}:${box.h}:flags=bicubic`)
  return { input, steps }
}

async function layerInput(pl: PlacedLayer, F: number, W: number, H: number, work: string, preset?: string, colors?: Map<string, ColorInfo>): Promise<Chain | null> {
  const { layer: l, box, item } = pl
  const n = pl.f1 - pl.f0
  const D = n / F
  const blend = blendOf(l)
  if (isAdjustmentLayer(l)) return adjustmentInput(pl, W, H, work)
  const rot = ((l.rotation ?? 0) % 360 + 360) % 360
  const o = rotatedOrigin(box, rot)
  let x = o.x
  let y = o.y
  let w = o.w
  let h = o.h
  let crop = ''
  // Blends read the picture under the layer, so the layer is cut to the frame as well.
  const cut = pl.clip ?? (blend !== 'normal' ? { x: 0, y: 0, w: W, h: H } : null)
  if (cut) {
    const c = clipToPanel(o.x, o.y, o.w, o.h, cut)
    if (!c) return null
    if (c.w !== o.w || c.h !== o.h) crop = `,crop=${c.w}:${c.h}:${c.sx}:${c.sy}`
    x = c.x
    y = c.y
    w = c.w
    h = c.h
  }
  const steps: string[] = []
  // Polygon/Bezier masks: the PNG is drawn at the layer's final (cut) size, multiplied into alpha with the key/geq masks.
  const drawn = masksNeedDrawn(l.masks) ? await drawnMaskSteps(work, l.masks!, w, h, `o${pl.index}`) : undefined
  let input: string[] | string
  let threeD: Chain['threeD']
  const moving = item && item.kind !== 'image'
  const merge = preset ? mergeKey(pl, F) : null
  if (preset && merge) {
    // Times stay the loop's (frame n at time n): layers differing only in time share one chain.
    input = preset
    steps.push('format=rgba', 'setsar=1')
    if (rot) steps.push(`rotate=${n6((rot * Math.PI) / 180)}:ow=${o.w}:oh=${o.h}:c=none:bilinear=1`)
    if (crop) steps.push(crop.slice(1))
    steps.push(...keyMaskSteps(l, drawn))
    const op = l.opacity ?? 1
    if (op < 1) steps.push(`colorchannelmixer=aa=${n6(Math.max(0, op))}`)
    const c: Chain = {
      input,
      chain: (src) => `${src}trim=start_frame=${c.f0}:end_frame=${c.f1},${steps.join(',')}`,
      x,
      y,
      w,
      h,
      f0: pl.f0,
      f1: pl.f1,
      blend,
      merge,
      spans: [[pl.f0, pl.f1]]
    }
    return c
  }
  if (preset) {
    // The loop runs on the montage's clock (as in the preview), so the layer starts mid-loop.
    input = preset
    steps.push(`trim=start_frame=${pl.f0}:end_frame=${pl.f1}`, 'setpts=PTS-STARTPTS', 'format=rgba')
  } else if (l.threeD) {
    // RGBA frames from stdin at the layer's box size, one per output frame from the layer's start.
    threeD = { scene: l.threeD, w: box.w, h: box.h, frames: n }
    input = threeDInputArgs(box.w, box.h, F)
    steps.push(...threeDSteps(n))
  } else {
    const src = !moving ? await stillSteps(pl, F, W, H, work) : movingSteps(pl, F, colors)
    input = src.input
    steps.push(...src.steps)
  }
  steps.push('setsar=1')
  if (rot) steps.push(`rotate=${n6((rot * Math.PI) / 180)}:ow=${o.w}:oh=${o.h}:c=none:bilinear=1`)
  if (crop) steps.push(crop.slice(1))
  steps.push(...keyMaskSteps(l, drawn))
  const op = l.opacity ?? 1
  if (op < 1) steps.push(`colorchannelmixer=aa=${n6(Math.max(0, op))}`)
  if (l.fadeIn && l.fadeIn > 0) steps.push(`fade=t=in:st=0:d=${n6(l.fadeIn)}:alpha=1`)
  if (l.fadeOut && l.fadeOut > 0) steps.push(`fade=t=out:st=${n6(Math.max(0, D - l.fadeOut))}:d=${n6(l.fadeOut)}:alpha=1`)
  steps.push(`setpts=PTS+${pl.f0}/(${F}*TB)`)
  // Clips set to mask whole-frame overlays: their panels are cut out of the layer while they show.
  for (const m of pl.masks ?? []) {
    const on = `between(t\\,${n6((m.f0 - 0.5) / F)}\\,${n6((m.f1 - 0.5) / F)})`
    steps.push(`drawbox=x=${m.rect.x - x}:y=${m.rect.y - y}:w=${m.rect.w}:h=${m.rect.h}:color=black@0:t=fill:replace=1:enable='${on}'`)
  }
  return { input, chain: (src) => `${src}${steps.join(',')}`, x, y, w, h, f0: pl.f0, f1: pl.f1, blend, ...(threeD ? { threeD } : {}) }
}

/** µs-exact seconds for frame `f`, so concat durations add up to exact frame times. */
const at6 = (f: number, F: number): number => Math.round((f / F) * 1e6) / 1e6

/**
 * One script as one input: a concat list of its block PNGs (transparent between blocks), each held
 * for its frames, faded per block, cut to its panel and laid over its frames.
 */
async function textInput(
  pt: PlacedText,
  F: number,
  dir: string,
  files: Map<string, string>
): Promise<Chain | null> {
  const { script: s, cues, box } = pt
  const first = cues[0].f0
  const last = cues[cues.length - 1].f1
  const n = last - first
  const scroll = scrollOf(pt)
  // A scrolling block is a canvas larger than its box (`drawScrollBlock`); all of a text's images
  // are padded to one size for the concat list, and a moving crop shows the box's part of each.
  const blocks = new Map<number, string>()
  const travel = new Map<number, number>()
  let cw = box.w
  let ch = box.h
  for (const b of new Set(cues.map((c) => c.block))) {
    const png = files.get(`t${pt.key}_b${b}`)
    if (!png) return null
    blocks.set(b, png)
    if (!scroll) continue
    const m = await sharp(png).metadata()
    travel.set(b, scroll === 'up' ? (m.height ?? box.h) - box.h : (m.width ?? box.w) - box.w)
    cw = Math.max(cw, m.width ?? 0)
    ch = Math.max(ch, m.height ?? 0)
  }
  if (scroll) {
    for (const [b, png] of blocks) {
      const m = await sharp(png).metadata()
      if (m.width === cw && m.height === ch) continue
      const padded = path.join(dir, `t${pt.key}_b${b}_s.png`)
      await sharp(png)
        .extend({ right: cw - (m.width ?? cw), bottom: ch - (m.height ?? ch), background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(padded)
      blocks.set(b, padded)
    }
  }
  const blank = `blank_${pt.key}.png`
  await sharp({ create: { width: cw, height: ch, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .png()
    .toFile(path.join(dir, blank))
  const lines = ['ffconcat version 1.0']
  const entry = (file: string, f0: number, f1: number): void => {
    lines.push(`file '${file}'`, `option framerate ${F}`, `duration ${n6(at6(f1 - first, F) - at6(f0 - first, F))}`)
  }
  let t = first
  for (const c of cues) {
    if (c.f0 > t) entry(blank, t, c.f0)
    entry(path.basename(blocks.get(c.block)!), c.f0, c.f1)
    t = c.f1
  }
  // A last blank frame lets the final block keep its whole length.
  entry(blank, last, last + 1)
  lines.push(`file '${blank}'`, `option framerate ${F}`)
  const list = path.join(dir, `text_${pt.key}.txt`)
  await writeFile(list, lines.join('\n') + '\n')

  let x = box.x
  let y = box.y
  let w = box.w
  let h = box.h
  const steps = ['setpts=PTS-STARTPTS', `fps=${F}`, `trim=end_frame=${n}`, 'format=rgba', 'setsar=1']
  if (scroll) {
    const expr = scrollCropExpr(cues, first, F, (b) => travel.get(b) ?? 0)
    steps.push(`crop=${box.w}:${box.h}:${scroll === 'left' ? `'${expr}'` : 0}:${scroll === 'up' ? `'${expr}'` : 0}`)
  }
  if (pt.clip) {
    const c = clipToPanel(box.x, box.y, box.w, box.h, pt.clip)
    if (!c) return null
    if (c.w !== box.w || c.h !== box.h) steps.push(`crop=${c.w}:${c.h}:${c.sx}:${c.sy}`)
    x = c.x
    y = c.y
    w = c.w
    h = c.h
  }
  const op = s.opacity ?? 1
  if (op < 1) steps.push(`colorchannelmixer=aa=${n6(Math.max(0, op))}`)
  for (const c of cues) {
    const a = c.f0 - first
    const b = c.f1 - first
    const on = `enable='between(t\\,${n6((a - 0.5) / F)}\\,${n6((b - 0.5) / F)})'`
    const d = (b - a) / F
    if (s.fadeIn && s.fadeIn > 0) steps.push(`fade=t=in:st=${n6(a / F)}:d=${n6(Math.min(s.fadeIn, d))}:alpha=1:${on}`)
    if (s.fadeOut && s.fadeOut > 0) steps.push(`fade=t=out:st=${n6(b / F - Math.min(s.fadeOut, d))}:d=${n6(Math.min(s.fadeOut, d))}:alpha=1:${on}`)
  }
  steps.push(`setpts=PTS+${first}/(${F}*TB)`)
  return { input: ['-f', 'concat', '-safe', '0', '-i', list], chain: (src) => `${src}${steps.join(',')}`, x, y, w, h, f0: first, f1: last, blend: 'normal' }
}

/**
 * Extra media files a render reads: overlay files of layers that show, and background files.
 * Input checks and estimate signatures use it, so background files get both.
 */
export function overlayPaths(project: Pick<Project, 'layerMedia' | 'arrangement' | 'render'>): string[] {
  return extraMediaPaths(project)
}
