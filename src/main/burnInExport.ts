/**
 * Export burn-in (CE-burn-in) as an OverlayPlan: the review-copy labels rendered once per distinct image and
 * laid on the FULL montage timeline. The range / equal-parts cut (`withCut`) comes after the overlays, so the
 * burn input is shifted to start at the export's first timeline frame (FIX-REVIEW-1.6.16 H1).
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, stat, statfs, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {
  burnInActive,
  burnInConcatList,
  burnInFps,
  burnInFrameSvg,
  burnInImageOverlayXY,
  burnInNamesAt,
  burnInRuns,
  burnInTimelineShift,
  cleanBurnIn,
  isBurnInImagePath,
  type BurnInSettings
} from '../shared/montage/burnIn'
import type { Project } from '../shared/types'
import { mapLimit } from './limits'
import type { OverlayPlan } from './overlays'

/** Most distinct burn-in images one export renders (a running timecode needs one per frame: 2 h at 30 fps). */
export const BURN_IN_MAX_IMAGES = 216_000

/** Appends a frame-exact cut to a graph whose output is `[v]` (frames `f0..f1` of the montage go into the file). */
export const withCut = (graph: string, cut: { f0: number; f1: number } | undefined): string =>
  cut ? `${graph.replace(/\[v\]$/, '[vfull]')};[vfull]trim=start_frame=${cut.f0}:end_frame=${cut.f1},setpts=PTS-STARTPTS[v]` : graph

/** Stack a burn-in OverlayPlan on top of an existing plan (or alone). */
export function withBurnInPlan(base: OverlayPlan | null, burn: OverlayPlan | null): OverlayPlan | null {
  if (!burn) return base
  if (!base) return burn
  return {
    inputs: [...base.inputs, ...burn.inputs],
    count: base.count + burn.count,
    ...(base.pipe ? { pipe: base.pipe } : {}),
    graph: (inLabel, outLabel, start, hdr) => {
      const mid = '[vburnbase]'
      return `${base.graph(inLabel, mid, start, hdr)};${burn.graph(mid, outLabel, start + base.count, hdr)}`
    }
  }
}

/**
 * Writes one PNG per distinct burn-in image (SVG → sharp) and returns an OverlayPlan that overlays them on the
 * full montage timeline. Null when burn-in is off. `frameCount` frames from timeline frame `f0` are labelled.
 */
export async function prepareBurnInOverlay(
  settings: BurnInSettings | undefined,
  project: Pick<Project, 'media' | 'arrangement' | 'render'>,
  work: string,
  W: number,
  H: number,
  frameCount: number,
  f0: number,
  signal: AbortSignal
): Promise<OverlayPlan | null> {
  const burn = cleanBurnIn(settings)
  if (!burnInActive(burn) || frameCount <= 0) return null
  const dir = path.join(work, 'burnin')
  await mkdir(dir, { recursive: true })
  const fps = burnInFps(project.render.fps, project.render.fpsRational)
  const names = new Map(project.media.map((m) => [m.id, m.name]))
  const F = project.render.fps
  const svgAt = (i: number): string => {
    const frame = f0 + i
    const named = burnInNamesAt(project.arrangement, names, frame / F, fps)
    return burnInFrameSvg(burn, { frame, fps, ...named }, W, H)
  }
  // M6: one image per change, not per frame; identical images (by SVG hash) are written once.
  const runs = burnInRuns(frameCount, (i) => createHash('sha1').update(svgAt(i)).digest('hex'))
  const firstOf = new Map<string, number>()
  for (const r of runs) if (!firstOf.has(r.key)) firstOf.set(r.key, r.from)
  const unique = [...firstOf.entries()]
  if (unique.length > BURN_IN_MAX_IMAGES) {
    const minutes = Math.floor(BURN_IN_MAX_IMAGES / F / 60)
    throw new Error(`Burn-in with a running timecode is limited to about ${minutes} minutes per export at this frame rate. Export a shorter range, or turn the timecode off.`)
  }
  const fileOf = new Map(unique.map(([key], n) => [key, `burn_${String(n + 1).padStart(6, '0')}.png`]))
  const write = (key: string, at: number): Promise<unknown> => sharp(Buffer.from(svgAt(at))).png().toFile(path.join(dir, fileOf.get(key)!))
  // Free space: the first image's size times the image count (+25 %) must fit in the work folder.
  const [firstKey, firstFrame] = unique[0]
  await write(firstKey, firstFrame)
  if (unique.length > 1) {
    const one = (await stat(path.join(dir, fileOf.get(firstKey)!))).size
    const fs = await statfs(dir).catch(() => null)
    const need = one * unique.length * 1.25
    if (fs && fs.bavail * fs.bsize < need) {
      throw new Error(`Not enough free disk space for the burn-in images (about ${(need / 1e9).toFixed(1)} GB in the temp folder). Free some space, export a shorter range, or turn the timecode off.`)
    }
  }
  await mapLimit(unique.slice(1), 4, async ([key, at]) => {
    if (signal.aborted) throw new Error('cancelled')
    await write(key, at)
  })
  if (signal.aborted) throw new Error('cancelled')
  const list = path.join(dir, 'burn.ffconcat')
  await writeFile(list, burnInConcatList(runs.map((r) => ({ file: fileOf.get(r.key)!, from: r.from, to: r.to })), fps))
  // Optional still watermark image on top of the text stack (same opacity for every frame).
  const wmPath = burn.watermark.imagePath.trim()
  // `-safe 0`: the list sets the image rate per entry (`option framerate`); every entry is a file we just wrote.
  const inputs = ['-f', 'concat', '-safe', '0', '-i', list.replace(/\\/g, '/')]
  let count = 1
  if (wmPath && isBurnInImagePath(wmPath) && existsSync(wmPath)) {
    inputs.push('-loop', '1', '-i', wmPath)
    count = 2
  }
  const opacity = burn.watermark.opacity
  const size = burn.watermark.size
  const shift = burnInTimelineShift(f0, fps)
  return {
    inputs,
    count,
    graph: (inLabel, outLabel, base) => {
      const burnIn = `[${base}:v]${shift}[burnseq];`
      if (count === 1) return `${burnIn}${inLabel}[burnseq]overlay=x=0:y=0:format=auto${outLabel}`
      const side = Math.max(8, Math.round(Math.min(W, H) * size))
      // Watermark image: `size` of the short side, in the chosen corner (M7; same rect as burnInImageRect in preview).
      const wm = `[${base + 1}:v]`
      return (
        burnIn +
        `${wm}scale=${side}:-1:flags=lanczos,format=rgba,colorchannelmixer=aa=${opacity.toFixed(3)}[burnwm];` +
        `[burnseq][burnwm]overlay=${burnInImageOverlayXY(burn.watermark.position, W, H)}:format=auto[burnfull];` +
        `${inLabel}[burnfull]overlay=x=0:y=0:format=auto${outLabel}`
      )
    }
  }
}
