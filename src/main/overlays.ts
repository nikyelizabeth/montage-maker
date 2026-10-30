import { randomUUID } from 'node:crypto'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { alphaDecoder, probeMedia } from './ffmpeg'
import { imageMeta, openImage } from './images'
import { classify } from './scan'
import { parseResolution } from '../shared/montage/layouts'
import { clipToPanel, placeLayers, rotatedOrigin, shapeScale, shapeSvg, type PlacedLayer } from '../shared/montage/layers'
import type { Arrangement } from '../shared/montage/model'
import type { MediaItem, Project } from '../shared/types'

/**
 * Overlay layers in the export: stills and shapes are drawn once at their box size (sharp), moving
 * ones are decoded with their transparency; each is sized, turned, cut to its panel, faded and laid
 * over the finished picture for exactly the frames the preview shows it on.
 */

export interface OverlayPlan {
  /** Input arguments, in order after the inputs before them. */
  inputs: string[]
  count: number
  /** Graph from `[in]` to `[out]`, with the overlays' inputs numbered from `base`. */
  graph: (inLabel: string, outLabel: string, base: number) => string
}

const n6 = (v: number): string => v.toFixed(6).replace(/\.?0+$/, '') || '0'

/** Reads overlay files into library-style items (with transparency and codec). Unreadable files come back in `failed`. */
export async function probeOverlayFiles(paths: string[]): Promise<{ items: MediaItem[]; failed: string[] }> {
  const items: MediaItem[] = []
  const failed: string[] = []
  for (const file of paths) {
    const kind = classify(file)
    const st = await stat(file).catch(() => null)
    if (!st?.isFile() || !kind || kind === 'audio') {
      failed.push(file)
      continue
    }
    const base = { id: randomUUID(), path: file, name: path.basename(file), durationOverride: null, filter: 'inherit' as const, panels: [], size: st.size, mtime: Math.round(st.mtimeMs) }
    try {
      if (kind === 'image') {
        const m = await imageMeta(file)
        const alpha = m.hasAlpha && !(await sharp(file, { failOn: 'none' }).stats()).isOpaque
        items.push({ ...base, kind, naturalDuration: null, width: m.width, height: m.height, orientation: m.orientation, hasAudio: false, alpha })
      } else {
        const p = await probeMedia(file)
        if (!p.hasVideo || !p.duration) throw new Error('no picture')
        let alpha = p.alpha
        // GIFs always decode with an alpha channel; only some use it.
        if (kind === 'gif') alpha = !(await sharp(file, { failOn: 'none', animated: true, limitInputPixels: false }).stats()).isOpaque
        items.push({ ...base, kind, naturalDuration: p.duration, width: p.width, height: p.height, orientation: 1, hasAudio: p.hasAudio, alpha, codec: p.videoCodec ?? undefined })
      }
    } catch {
      failed.push(file)
    }
  }
  return { items, failed }
}

/**
 * Prepares the overlays of an arrangement for the export: writes the stills and shapes to `work`
 * and returns their inputs and filter graph. Null when no layer shows.
 */
export async function prepareOverlays(project: Pick<Project, 'layerMedia' | 'render' | 'arrangement'>, a: Arrangement, work: string): Promise<OverlayPlan | null> {
  const placed = placeLayers(project, a)
  if (!placed.length) return null
  const s = project.render
  const F = s.fps
  const [W, H] = parseResolution(s.resolution)
  const inputs: string[] = []
  const chains: { chain: (k: number) => string; x: number; y: number; f0: number; f1: number }[] = []
  for (const pl of placed) {
    const r = await layerInput(pl, F, W, H, work)
    if (!r) continue
    inputs.push(...r.input)
    chains.push(r)
  }
  if (!chains.length) return null
  return {
    inputs,
    count: chains.length,
    graph: (inLabel, outLabel, base) => {
      const parts: string[] = []
      let cur = inLabel
      chains.forEach((c, i) => {
        parts.push(`${c.chain(base + i)}[ol${i}]`)
        const next = i === chains.length - 1 ? '[olv]' : `[olb${i}]`
        // `n` isn't the main picture's frame number inside overlay; times half a frame either side are exact.
        const on = `between(t\\,${n6((c.f0 - 0.5) / F)}\\,${n6((c.f1 - 0.5) / F)})`
        parts.push(`${cur}[ol${i}]overlay=x=${c.x}:y=${c.y}:eof_action=pass:repeatlast=0:enable='${on}'${next}`)
        cur = next
      })
      parts.push(`[olv]format=yuv420p,setsar=1${outLabel}`)
      return parts.join(';')
    }
  }
}

async function layerInput(
  pl: PlacedLayer,
  F: number,
  W: number,
  H: number,
  work: string
): Promise<{ input: string[]; chain: (k: number) => string; x: number; y: number; f0: number; f1: number } | null> {
  const { layer: l, box, item } = pl
  const n = pl.f1 - pl.f0
  const D = n / F
  const rot = ((l.rotation ?? 0) % 360 + 360) % 360
  const o = rotatedOrigin(box, rot)
  let x = o.x
  let y = o.y
  let crop = ''
  if (pl.clip) {
    const c = clipToPanel(o.x, o.y, o.w, o.h, pl.clip)
    if (!c) return null
    if (c.w !== o.w || c.h !== o.h) crop = `,crop=${c.w}:${c.h}:${c.sx}:${c.sy}`
    x = c.x
    y = c.y
  }
  const steps: string[] = []
  let input: string[]
  const moving = item && item.kind !== 'image'
  if (!moving) {
    const png = path.join(work, `layer_${pl.index}.png`)
    if (l.shape) {
      const svg = shapeSvg(l.shape, box.w, box.h, shapeScale(W, H))
      await sharp(Buffer.from(svg), { density: 72 }).resize(box.w, box.h, { fit: 'fill' }).png().toFile(png)
    } else {
      const img = await openImage(item!.path)
      await img.ensureAlpha().resize(box.w, box.h, { fit: 'fill' }).png().toFile(png)
    }
    input = ['-loop', '1', '-framerate', String(F), '-t', n6(D + 1 / F), '-i', png]
    steps.push('setpts=PTS-STARTPTS', `trim=end_frame=${n}`, 'format=rgba')
  } else {
    const end = l.end ?? 'loop'
    const inPoint = l.in ?? 0
    const gif = item.kind === 'gif'
    const decoder = alphaDecoder({ videoCodec: item.codec ?? null, alpha: !!item.alpha })
    const seek = !gif && inPoint > 0 ? ['-ss', n6(inPoint)] : []
    input = [...(end === 'loop' ? ['-stream_loop', '-1'] : []), ...(gif ? ['-ignore_loop', '1'] : []), ...seek, ...decoder, '-i', item.path]
    steps.push('setpts=PTS-STARTPTS')
    if (gif && inPoint > 0) steps.push(`trim=start=${n6(inPoint)}`, 'setpts=PTS-STARTPTS')
    // Nearest rounding, as for clips: frame k shows the clip at layerSourceTime(k).
    steps.push(`fps=${F}`)
    if (end === 'freeze') steps.push('tpad=stop=-1:stop_mode=clone')
    steps.push(`trim=end_frame=${n}`, 'format=rgba', `scale=${box.w}:${box.h}:flags=bicubic`)
  }
  steps.push('setsar=1')
  if (rot) steps.push(`rotate=${n6((rot * Math.PI) / 180)}:ow=${o.w}:oh=${o.h}:c=none:bilinear=1`)
  if (crop) steps.push(crop.slice(1))
  const op = l.opacity ?? 1
  if (op < 1) steps.push(`colorchannelmixer=aa=${n6(Math.max(0, op))}`)
  if (l.fadeIn && l.fadeIn > 0) steps.push(`fade=t=in:st=0:d=${n6(l.fadeIn)}:alpha=1`)
  if (l.fadeOut && l.fadeOut > 0) steps.push(`fade=t=out:st=${n6(Math.max(0, D - l.fadeOut))}:d=${n6(l.fadeOut)}:alpha=1`)
  steps.push(`setpts=PTS+${pl.f0}/(${F}*TB)`)
  return { input, chain: (k) => `[${k}:v]${steps.join(',')}`, x, y, f0: pl.f0, f1: pl.f1 }
}

/** Overlay files a render reads (layers that show). */
export function overlayPaths(project: Pick<Project, 'layerMedia' | 'arrangement'>): string[] {
  const ids = new Set((project.arrangement.layers ?? []).filter((l) => !l.hidden && l.sourceId).map((l) => l.sourceId!))
  return (project.layerMedia ?? []).filter((m) => ids.has(m.id)).map((m) => m.path)
}
