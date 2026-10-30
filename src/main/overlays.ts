import { randomUUID } from 'node:crypto'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { alphaDecoder, probeMedia } from './ffmpeg'
import { imageMeta, openImage } from './images'
import { classify } from './scan'
import { renderTextImages } from './textRender'
import { parseResolution } from '../shared/montage/layouts'
import { clipToPanel, placeLayers, rotatedOrigin, shapeScale, shapeSvg, type PlacedLayer } from '../shared/montage/layers'
import type { Arrangement } from '../shared/montage/model'
import { placeTexts, textScale, type PlacedText } from '../shared/montage/text'
import type { MediaItem, Project, TextJob } from '../shared/types'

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
export async function prepareOverlays(
  project: Pick<Project, 'layerMedia' | 'render' | 'arrangement' | 'fonts'>,
  a: Arrangement,
  work: string,
  signal: AbortSignal = new AbortController().signal
): Promise<OverlayPlan | null> {
  const placed = placeLayers(project, a)
  const texts = placeTexts(project, a)
  if (!placed.length && !texts.length) return null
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
  // Texts go above the overlays: drawn by the hidden window into this job's work folder only.
  if (texts.length) {
    const dir = path.join(work, 'text')
    await mkdir(dir, { recursive: true })
    const scale = textScale(W, H)
    const items: TextJob['items'] = []
    for (const pt of texts) {
      const used = new Set(pt.cues.map((c) => c.block))
      for (const b of used) items.push({ key: `t${pt.index}_b${b}`, text: pt.script.blocks[b].text, style: pt.script.style, w: pt.box.w, h: pt.box.h, scale })
    }
    const families = [...new Set(texts.map((t) => t.script.style.font))]
    const files = await renderTextImages(items, families, project.fonts ?? [], dir, signal)
    for (const pt of texts) {
      const r = await textInput(pt, F, dir, files)
      if (!r) continue
      inputs.push(...r.input)
      chains.push(r)
    }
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
): Promise<{ input: string[]; chain: (k: number) => string; x: number; y: number; f0: number; f1: number } | null> {
  const { script: s, cues, box } = pt
  const first = cues[0].f0
  const last = cues[cues.length - 1].f1
  const n = last - first
  const blank = `blank_${pt.index}.png`
  await sharp({ create: { width: box.w, height: box.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .png()
    .toFile(path.join(dir, blank))
  const lines = ['ffconcat version 1.0']
  const entry = (file: string, f0: number, f1: number): void => {
    lines.push(`file '${file}'`, `option framerate ${F}`, `duration ${n6(at6(f1 - first, F) - at6(f0 - first, F))}`)
  }
  let t = first
  for (const c of cues) {
    if (c.f0 > t) entry(blank, t, c.f0)
    const png = files.get(`t${pt.index}_b${c.block}`)
    if (!png) return null
    entry(path.basename(png), c.f0, c.f1)
    t = c.f1
  }
  // A last blank frame lets the final block keep its whole length.
  entry(blank, last, last + 1)
  lines.push(`file '${blank}'`, `option framerate ${F}`)
  const list = path.join(dir, `text_${pt.index}.txt`)
  await writeFile(list, lines.join('\n') + '\n')

  let x = box.x
  let y = box.y
  const steps = ['setpts=PTS-STARTPTS', `fps=${F}`, `trim=end_frame=${n}`, 'format=rgba', 'setsar=1']
  if (pt.clip) {
    const c = clipToPanel(box.x, box.y, box.w, box.h, pt.clip)
    if (!c) return null
    if (c.w !== box.w || c.h !== box.h) steps.push(`crop=${c.w}:${c.h}:${c.sx}:${c.sy}`)
    x = c.x
    y = c.y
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
  return { input: ['-f', 'concat', '-safe', '0', '-i', list], chain: (k) => `[${k}:v]${steps.join(',')}`, x, y, f0: first, f1: last }
}

/** Overlay files a render reads (layers that show). */
export function overlayPaths(project: Pick<Project, 'layerMedia' | 'arrangement'>): string[] {
  const ids = new Set((project.arrangement.layers ?? []).filter((l) => !l.hidden && l.sourceId).map((l) => l.sourceId!))
  return (project.layerMedia ?? []).filter((m) => ids.has(m.id)).map((m) => m.path)
}
