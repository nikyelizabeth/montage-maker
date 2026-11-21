// Polygon/Bezier vector masks for export: the same `drawMaskGray` coverage as the preview, written once as a gray PNG
// (geometry only, never media) and applied with `alphamerge` (see `ffDrawnMaskSteps`). Split out of overlays.ts so the
// filter-plan tests can load it (overlays.ts needs the Electron image worker).

import { createHash, randomUUID } from 'node:crypto'
import { mkdir, rename, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { drawMaskGray, drawnMaskKey, drawnMaskSize, ffDrawnMaskSteps, type VectorMask } from '../shared/montage/maskOps'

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

/** Filter steps (no leading comma) that multiply a w x h picture's alpha by the drawn mask of `list`. */
export async function drawnMaskSteps(dir: string, list: VectorMask[], w: number, h: number, tag: string): Promise<string> {
  return ffDrawnMaskSteps(await ensureMaskPng(dir, list, w, h), w, h, tag)
}
