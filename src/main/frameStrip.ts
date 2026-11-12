import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rm, stat, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath } from '../shared/library'
import { STRIP_FRAMES, STRIP_TILE_H, STRIP_TILE_W, stripTimes } from '../shared/timelineVisual'
import { GIF_EXTS, VIDEO_EXTS } from '../shared/types'
import { runFfmpeg } from './ffmpeg'
import { cacheDir, resolveProtected, stagingTemp, writeEncrypted } from './library/access'
import { COLOR_VERSION, needsConversion, toSdr } from './hdr'
import { scheduler } from './scheduler'
import { cachedThumbnail, sealThumbnail, thumbsDir } from './storage'

/*
 * Time-based filmstrips (spec 30): one wide JPEG per plain video/GIF holding STRIP_FRAMES frames spread over
 * its length, cached beside the thumbnails (keyed by path, size and modification time; sealed while app
 * encryption is on; removed by the thumbnail cleaner). Built one at a time at background priority from a
 * few keyframe seeks, never a full decode, and only for items the timeline has in view.
 * Items in protected folders get a strip too: frames go through the area's protected staging and are only
 * ever stored encrypted with the area key inside the Library (never plain, never in the app thumbnail cache);
 * a locked area gives none, and the renderer forgets the picture on lock like any other protected thumbnail.
 */

const inflight = new Map<string, Promise<string | null>>()
let chain: Promise<unknown> = Promise.resolve()

export function frameStrip(file: string, duration: number): Promise<string | null> {
  const ext = path.extname(file).toLowerCase()
  if (!(duration > 0.5) || !(VIDEO_EXTS.includes(ext) || GIF_EXTS.includes(ext))) return Promise.resolve(null)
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

const tileFilter = `scale=${STRIP_TILE_W}:${STRIP_TILE_H}:force_original_aspect_ratio=increase,crop=${STRIP_TILE_W}:${STRIP_TILE_H}`

async function composeStrip(tiles: { input: Buffer; left: number; top: number }[]): Promise<Buffer> {
  return sharp({ create: { width: STRIP_TILE_W * STRIP_FRAMES, height: STRIP_TILE_H, channels: 3, background: '#1a1d24' } })
    .composite(tiles)
    .jpeg({ quality: 72 })
    .toBuffer()
}

/** Protected item: staging frames, an encrypted result in the area's Library cache; null while locked or in strict mode. */
async function makeProtected(file: string, duration: number): Promise<string | null> {
  const r = await resolveProtected(file)
  if (!r) return null
  const key = createHash('sha1').update(`${r.a.id}|${r.a.version}|strip${STRIP_FRAMES}`).digest('hex')
  const out = path.join(cacheDir(r.s, r.domain, 'thumbs'), `strip-${key}.jpg.mmenc`)
  if (existsSync(out)) return out
  const color = r.a.colorV === COLOR_VERSION ? r.a.color : undefined
  const vf = needsConversion(color) ? `${tileFilter},${toSdr(color)}` : tileFilter
  return scheduler.run({ lane: 'thumb', priority: 'background', threads: 1, memMB: 96 }, async () => {
    const tiles: { input: Buffer; left: number; top: number }[] = []
    try {
      const times = stripTimes(duration)
      for (let k = 0; k < times.length; k++) {
        const part = await stagingTemp(r.domain, '.jpg')
        try {
          await runFfmpeg(['-ss', times[k].toFixed(3), '-i', file, '-frames:v', '1', '-vf', vf, '-q:v', '5', '-threads', '1', '-update', '1', part]).catch(() => {})
          if (existsSync(part)) tiles.push({ input: await readFile(part), left: k * STRIP_TILE_W, top: 0 })
        } finally {
          await rm(part, { force: true }).catch(() => {})
        }
      }
      if (!tiles.length) return null
      const jpeg = await composeStrip(tiles)
      await writeEncrypted(out, r.domain, jpeg)
      return out
    } catch {
      return null
    }
  })
}

async function make(file: string, duration: number): Promise<string | null> {
  if (isProtectedPath(file)) return makeProtected(file, duration)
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
        const vf = tileFilter
        try {
          await runFfmpeg(['-ss', times[k].toFixed(3), '-i', file, '-frames:v', '1', '-vf', vf, '-q:v', '5', '-threads', '1', '-update', '1', part])
        } catch {
          // A seek past the end gives no frame; the tile is left dark.
        }
        if (existsSync(part)) tiles.push({ input: await readFile(part), left: k * STRIP_TILE_W, top: 0 })
        await rm(part, { force: true })
      }
      if (!tiles.length) return null
      const jpeg = await composeStrip(tiles)
      await writeFile(out, jpeg)
      return sealThumbnail(out)
    } catch {
      return null
    } finally {
      for (let k = 0; k < STRIP_FRAMES; k++) await rm(tmp(k), { force: true }).catch(() => {})
    }
  })
}
