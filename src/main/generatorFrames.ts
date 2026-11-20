/**
 * Inputs and filter graph for a CE generator segment (moved out of render.ts so it can be tested).
 *
 * Solid / gradient / unlabelled bars are pure lavfi. Labelled bars, countdown, credits and the
 * missing card draw SVG → PNG (vendor FFmpeg has no drawtext). Those PNGs go in a fresh `gen-*`
 * folder next to the segment (the cache or, for a private project, its private dir) and are removed
 * by `dispose()` right after the segment encode, so no frame (e.g. credits text) stays on disk
 * (REVIEW-1.6.17 M8). In an HDR export the graph maps graphics to the HDR output like the black
 * filler (M3).
 */
import { mkdtemp, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import type { HdrSettings } from '../shared/color'
import { cleanGenerator, generatorFrameSvg, lavfiVideoSource, type ClipGenerator } from '../shared/montage/generators'
import { nullItemGraph } from './segmentGraph'

export interface GeneratorInputs {
  input: string[]
  graph: string
  /** Removes the frame folder (no-op for pure lavfi). Call after the encode, also on failure. */
  dispose: () => Promise<void>
}

const none = async (): Promise<void> => {}

export async function prepareGeneratorVideo(
  raw: ClipGenerator | undefined,
  cw: number,
  ch: number,
  fps: number,
  frames: number,
  skip: number,
  workParent: string,
  signal: AbortSignal,
  clipDurationSec?: number,
  hdr?: HdrSettings | null
): Promise<GeneratorInputs> {
  const g = cleanGenerator(raw)
  const size = { w: cw, h: ch, fps }
  const clipDur = clipDurationSec && clipDurationSec > 0 ? clipDurationSec : (skip + frames) / Math.max(1, fps)

  if (g && (g.kind === 'solid' || g.kind === 'gradient' || (g.kind === 'bars' && g.label === false))) {
    return { input: ['-f', 'lavfi', '-i', lavfiVideoSource(g, size)!], graph: nullItemGraph('plain', hdr), dispose: none }
  }

  const dir = await mkdtemp(path.join(workParent, g?.kind === 'bars' ? 'gen-bars-' : 'gen-seq-'))
  const dispose = (): Promise<void> => rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(() => {})
  try {
    if (g?.kind === 'bars') {
      // Bars lavfi + labelled SVG overlay (same string as preview label).
      const overlay = path.join(dir, 'label.png')
      if (signal.aborted) throw new Error('cancelled')
      await sharp(Buffer.from(generatorFrameSvg(g, size, 0, clipDur))).png().toFile(overlay)
      return { input: ['-f', 'lavfi', '-i', lavfiVideoSource(g, size)!, '-i', overlay], graph: nullItemGraph('overlay', hdr), dispose }
    }
    // Countdown / credits / missing: one PNG per output frame from the shared SVG.
    for (let i = 0; i < frames; i++) {
      if (signal.aborted) throw new Error('cancelled')
      const localSec = (skip + i) / fps
      const svg = generatorFrameSvg(g, size, localSec, clipDur) || generatorFrameSvg(null, size, localSec, clipDur)
      await sharp(Buffer.from(svg)).png().toFile(path.join(dir, `f_${String(i + 1).padStart(6, '0')}.png`))
    }
    return {
      input: ['-framerate', String(fps), '-start_number', '1', '-i', path.join(dir, 'f_%06d.png').replace(/\\/g, '/')],
      graph: nullItemGraph('plain', hdr),
      dispose
    }
  } catch (err) {
    await dispose()
    throw err
  }
}
