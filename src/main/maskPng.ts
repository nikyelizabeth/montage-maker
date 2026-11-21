// Polygon/Bezier vector masks for export: the same `drawMaskGray` coverage as the preview, written once as a gray PNG
// (geometry only, never media) and applied with `alphamerge` (see `ffDrawnMaskSteps`). Split out of overlays.ts so the
// filter-plan tests can load it (overlays.ts needs the Electron image worker).

import { createHash, randomUUID } from 'node:crypto'
import { copyFile, mkdir, rename, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import type { KeyframeMap } from '../shared/montage/keyframes'
import {
  drawMaskGray,
  drawnMaskKey,
  drawnMaskSize,
  ffDrawnMaskSteps,
  masksCachePart,
  sampleMasksAt,
  type VectorMask
} from '../shared/montage/maskOps'

/** The gray PNG of `list` for a w x h picture, in `dir`; named by its key so identical masks share one file. */
export async function ensureMaskPng(dir: string, list: VectorMask[], w: number, h: number): Promise<string> {
  const key = drawnMaskKey(list, w, h)
  const file = path.join(dir, `mask_${createHash('sha1').update(key).digest('hex').slice(0, 16)}.png`)
  if (((await stat(file).catch(() => null))?.size ?? 0) > 0) return file
  const d = drawnMaskSize(w, h)
  const gray = drawMaskGray(d.w, d.h, list)
  await mkdir(dir, { recursive: true })
  const part = `${file}.${randomUUID().slice(0, 8)}.part`
  await sharp(Buffer.from(gray.buffer, gray.byteOffset, gray.byteLength), { raw: { width: d.w, height: d.h, channels: 1 } })
    .toColourspace('b-w')
    .png()
    .toFile(part)
  await rename(part, file)
  return file
}

/**
 * Per-frame gray PNG sequence for animated mask values: frame i is the mask sampled at clip-local i/fps (the preview's
 * `sampleMasksAt`). Identical frames are drawn once and copied. Returns the `%05d` pattern path for ffmpeg.
 */
export async function ensureMaskSequence(
  dir: string,
  list: VectorMask[],
  kf: KeyframeMap | undefined,
  frames: number,
  fps: number,
  w: number,
  h: number
): Promise<string> {
  const d = drawnMaskSize(w, h)
  const sig = `${d.w}x${d.h}|${fps}|${frames}|${JSON.stringify(kf ?? {})}|${masksCachePart(list)}`
  const sub = path.join(dir, `maskseq_${createHash('sha1').update(sig).digest('hex').slice(0, 16)}`)
  const pattern = path.join(sub, 'mask_%05d.png')
  const last = path.join(sub, `mask_${String(Math.max(0, frames - 1)).padStart(5, '0')}.png`)
  if (((await stat(last).catch(() => null))?.size ?? 0) > 0) return pattern
  await mkdir(sub, { recursive: true })
  const seen = new Map<string, string>()
  for (let i = 0; i < Math.max(1, frames); i++) {
    const sampled = sampleMasksAt(list, kf, i / fps) ?? list
    const k = masksCachePart(sampled)
    const file = path.join(sub, `mask_${String(i).padStart(5, '0')}.png`)
    const first = seen.get(k)
    if (first) await copyFile(first, file)
    else {
      const gray = drawMaskGray(d.w, d.h, sampled)
      await sharp(Buffer.from(gray.buffer, gray.byteOffset, gray.byteLength), { raw: { width: d.w, height: d.h, channels: 1 } })
        .toColourspace('b-w')
        .png()
        .toFile(file)
      seen.set(k, file)
    }
  }
  return pattern
}

/** Filter steps (no leading comma) that multiply a w x h picture's alpha by the drawn mask of `list`. */
export async function drawnMaskSteps(dir: string, list: VectorMask[], w: number, h: number, tag: string): Promise<string> {
  return ffDrawnMaskSteps(await ensureMaskPng(dir, list, w, h), w, h, tag)
}
