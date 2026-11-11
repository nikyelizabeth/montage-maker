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
import { COLOR_VERSION, needsConversion, previewKeySuffix, toSdr, type ColorInfo } from './hdr'
import { getMeta } from './metaCache'
import { customThumbnail } from './customThumb'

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

/** Cache key of a plain file's thumbnail; `suffix` is empty for SDR sources (their keys are unchanged). */
const plainKey = (file: string, info: { mtimeMs: number; size: number }, suffix = ''): string =>
  createHash('sha1')
    .update(`${file}|${info.mtimeMs}|${info.size}${THUMB_VERSION > 1 ? `|v${THUMB_VERSION}` : ''}${suffix}`)
    .digest('hex')

/** Cache key of a protected item's thumbnail. */
const protectedKey = (a: { id: string; version: number }, suffix = ''): string => createHash('sha1').update(`${a.id}|${a.version}|v${THUMB_VERSION}${suffix}`).digest('hex')

/** Only videos can be HDR (GIFs and photos are SDR here). */
const mayBeHdr = (file: string): boolean => !IMAGE_EXTS.includes(path.extname(file).toLowerCase()) && path.extname(file).toLowerCase() !== '.gif'

/** The colour already recorded for a plain file (never probed here: plan §7.6). */
async function knownColor(file: string, info: { mtimeMs: number; size: number }): Promise<ColorInfo | undefined> {
  if (!mayBeHdr(file)) return undefined
  const e = await getMeta(file, info.size, Math.round(info.mtimeMs))
  return e?.colorV === COLOR_VERSION ? e.color : undefined
}

/** Scale to the thumbnail size, then (HDR or BT.2020 sources) to SDR BT.709. */
const thumbFilter = (color: ColorInfo | undefined): string => `scale=${SIZE}:-2${needsConversion(color) ? `,${toSdr(color)}` : ''}`

async function make(file: string, priority: Priority): Promise<string | null> {
  // A picture the user chose wins over the automatic one (spec 25).
  const custom = await customThumbnail(file).catch(() => null)
  if (custom) return custom
  if (isProtectedPath(file)) return makeProtected(file, priority)
  const info = await stat(file).catch(() => null)
  if (!info) return null
  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  const color = await knownColor(file, info)
  const key = plainKey(file, info, previewKeySuffix(color))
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
            // FFmpeg 6 image2 needs -update for a fixed .jpg name (self-built 6.1.1-montage-mirage).
            await runFfmpeg(['-ss', seek, '-i', file, '-frames:v', '1', '-vf', thumbFilter(color), '-q:v', '5', '-threads', '1', '-update', '1', part])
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
  // Both variants: the plain key and the tone-mapped (HDR) one.
  for (const suffix of ['', previewKeySuffix(ANY_HDR)]) {
    const out = path.join(thumbsDir(), `${plainKey(file, info, suffix)}.jpg`)
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
  }
}

const ANY_HDR: ColorInfo = { transfer: 'pq', wide: true, bits: 10, range: 'tv' }

/**
 * Thumbnails of encrypted Library items are kept encrypted with their area's key inside the Library,
 * keyed by item and version. Photos are decoded in memory; videos need a temporary decrypted copy
 * (none in strict mode, so they get no thumbnail).
 */
async function makeProtected(file: string, priority: Priority): Promise<string | null> {
  const r = await resolveProtected(file)
  if (!r) return null
  const color = mayBeHdr(file) && r.a.colorV === COLOR_VERSION ? r.a.color : undefined
  const key = protectedKey(r.a, previewKeySuffix(color))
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
          await runFfmpeg(['-ss', seek, '-i', file, '-frames:v', '1', '-vf', thumbFilter(color), '-q:v', '5', '-threads', '1', '-update', '1', part]).catch(() => {})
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
