import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rm, stat, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath } from '../shared/library'
import { STRIP_FRAMES, STRIP_TILE_H, STRIP_TILE_W, stripTimes } from '../shared/timelineVisual'
import { GIF_EXTS, VIDEO_EXTS } from '../shared/types'
import { runFfmpeg } from './ffmpeg'
import { scheduler } from './scheduler'
import { cachedThumbnail, sealThumbnail, thumbsDir } from './storage'

/*
 * Time-based filmstrips (spec 30): one wide JPEG per plain video/GIF holding STRIP_FRAMES frames spread over
 * its length, cached beside the thumbnails (keyed by path, size and modification time; sealed while app
 * encryption is on; removed by the thumbnail cleaner). Built one at a time at background priority from a
 * few keyframe seeks, never a full decode, and only for items the timeline has in view.
 * Items in protected folders get none (the timeline keeps their single thumbnail).
 */

const inflight = new Map<string, Promise<string | null>>()
let chain: Promise<unknown> = Promise.resolve()

export function frameStrip(file: string, duration: number): Promise<string | null> {
  const ext = path.extname(file).toLowerCase()
  if (isProtectedPath(file) || !(duration > 0.5) || !(VIDEO_EXTS.includes(ext) || GIF_EXTS.includes(ext))) return Promise.resolve(null)
  const key = `${file}|${Math.round(duration * 10)}`
  let p = inflight.get(key)
  if (!p) {
    // One strip at a time, so scrolling a long timeline can't start dozens of decoders.
    const run = chain.then(() => make(file, duration)).catch(() => null)
    chain = run
    p = run.finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

async function make(file: string, duration: number): Promise<string | null> {
  const info = await stat(file).catch(() => null)
  if (!info) return null
  await mkdir(thumbsDir(), { recursive: true })
  const key = createHash('sha1').update(`${file}|${info.mtimeMs}|${info.size}|strip${STRIP_FRAMES}`).digest('hex')
  const out = path.join(thumbsDir(), `strip-${key}.jpg`)
  const cached = cachedThumbnail(out)
  if (cached) return cached
  return scheduler.run({ lane: 'thumb', priority: 'background', threads: 1, memMB: 96 }, async () => {
    const tiles: { input: Buffer; left: number; top: number }[] = []
    const tmp = (k: number): string => path.join(thumbsDir(), `strip-${key}.${k}.part.jpg`)
    try {
      const times = stripTimes(duration)
      for (let k = 0; k < times.length; k++) {
        const part = tmp(k)
        const vf = `scale=${STRIP_TILE_W}:${STRIP_TILE_H}:force_original_aspect_ratio=increase,crop=${STRIP_TILE_W}:${STRIP_TILE_H}`
        try {
          await runFfmpeg(['-ss', times[k].toFixed(3), '-i', file, '-frames:v', '1', '-vf', vf, '-q:v', '5', '-threads', '1', part])
        } catch {
          // A seek past the end gives no frame; the tile is left dark.
        }
        if (existsSync(part)) tiles.push({ input: await readFile(part), left: k * STRIP_TILE_W, top: 0 })
        await rm(part, { force: true })
      }
      if (!tiles.length) return null
      const jpeg = await sharp({ create: { width: STRIP_TILE_W * STRIP_FRAMES, height: STRIP_TILE_H, channels: 3, background: '#1a1d24' } })
        .composite(tiles)
        .jpeg({ quality: 72 })
        .toBuffer()
      await writeFile(out, jpeg)
      return sealThumbnail(out)
    } catch {
      return null
    } finally {
      for (let k = 0; k < STRIP_FRAMES; k++) await rm(tmp(k), { force: true }).catch(() => {})
    }
  })
}
