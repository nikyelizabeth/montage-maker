import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import { runFfmpeg } from './ffmpeg'
import { cacheDir, resolveProtected, stagingTemp, writeEncrypted } from './library/access'
import { openImage } from './images'
import { scheduler, type Priority } from './scheduler'
import { cachedThumbnail, sealThumbnail, thumbsDir } from './storage'
import { IMAGE_EXTS } from '../shared/types'

const SIZE = 320
const inflight = new Map<string, Promise<string | null>>()

/**
 * A small JPEG preview for any library file, cached on disk by path, size and
 * modification time (so edited files get a fresh one). Never returns the original.
 */
export function thumbnail(file: string, priority: Priority = 'interactive'): Promise<string | null> {
  let p = inflight.get(file)
  if (!p) {
    p = make(file, priority).finally(() => inflight.delete(file))
    inflight.set(file, p)
  }
  return p
}

/** Bump to remake every thumbnail after a change in how they're made (1 = the original key). */
const THUMB_VERSION = 1

async function make(file: string, priority: Priority): Promise<string | null> {
  if (isProtectedPath(file)) return makeProtected(file, priority)
  const info = await stat(file).catch(() => null)
  if (!info) return null
  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  const key = createHash('sha1')
    .update(`${file}|${info.mtimeMs}|${info.size}${THUMB_VERSION > 1 ? `|v${THUMB_VERSION}` : ''}`)
    .digest('hex')
  const out = path.join(dir, `${key}.jpg`)
  const cached = cachedThumbnail(out)
  if (cached) return cached

  // Thumbnails someone is looking at get the interactive reserve; background preparation doesn't.
  return scheduler.run({ lane: 'thumb', priority, threads: 1, memMB: 64 }, async () => {
    const part = `${out}.part.jpg`
    try {
      if (IMAGE_EXTS.includes(path.extname(file).toLowerCase())) {
        const img = await openImage(file)
        await img.resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#1a1d24' }).jpeg({ quality: 72 }).toFile(part)
      } else {
        for (const seek of ['1', '0']) {
          try {
            await runFfmpeg(['-ss', seek, '-i', file, '-frames:v', '1', '-vf', `scale=${SIZE}:-2`, '-q:v', '5', '-threads', '1', part])
            if (existsSync(part)) break
          } catch {
            // Clips shorter than the seek point produce no frame; retry from the start.
          }
        }
      }
      if (!existsSync(part)) return null
      await rename(part, out)
      return sealThumbnail(out)
    } catch {
      await rm(part, { force: true })
      return null
    }
  })
}

/** Deletes the cached thumbnail of an unencrypted file (its item now lives encrypted). */
export async function forgetThumbnail(file: string): Promise<void> {
  const info = await stat(file).catch(() => null)
  if (!info) return
  const key = createHash('sha1')
    .update(`${file}|${info.mtimeMs}|${info.size}${THUMB_VERSION > 1 ? `|v${THUMB_VERSION}` : ''}`)
    .digest('hex')
  const out = path.join(thumbsDir(), `${key}.jpg`)
  await rm(out, { force: true }).catch(() => {})
  await rm(`${out}.enc`, { force: true }).catch(() => {})
}

/**
 * Thumbnails of encrypted Library items are kept encrypted with their area's key inside the Library,
 * keyed by item and version. Photos are decoded in memory; videos need a temporary decrypted copy
 * (none in strict mode, so they get no thumbnail).
 */
async function makeProtected(file: string, priority: Priority): Promise<string | null> {
  const r = await resolveProtected(file)
  if (!r) return null
  const key = createHash('sha1').update(`${r.a.id}|${r.a.version}|v${THUMB_VERSION}`).digest('hex')
  const out = path.join(cacheDir(r.s, r.domain, 'thumbs'), `${key}.jpg.mmenc`)
  if (existsSync(out)) return out
  return scheduler.run({ lane: 'thumb', priority, threads: 1, memMB: 64 }, async () => {
    let jpeg: Buffer | null = null
    if (IMAGE_EXTS.includes(path.extname(file).toLowerCase())) {
      const img = await openImage(file).catch(() => null)
      jpeg = img ? await img.resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#1a1d24' }).jpeg({ quality: 72 }).toBuffer().catch(() => null) : null
    } else {
      const part = await stagingTemp(r.domain, '.jpg').catch(() => null)
      if (!part) return null
      try {
        for (const seek of ['1', '0']) {
          await runFfmpeg(['-ss', seek, '-i', file, '-frames:v', '1', '-vf', `scale=${SIZE}:-2`, '-q:v', '5', '-threads', '1', part]).catch(() => {})
          if (existsSync(part)) break
        }
        jpeg = existsSync(part) ? await readFile(part) : null
      } finally {
        await rm(part, { force: true }).catch(() => {})
      }
    }
    if (!jpeg?.length) return null
    await writeEncrypted(out, r.domain, jpeg)
    jpeg.fill(0)
    return out
  })
}
