/**
 * Home custom background images (UX-home-customize-drag-hide-background).
 * Bytes live under thumbsDir as `home-bg-<key>.jpg` (+ `.enc` while app encryption is on).
 * Never written into the project file; never shown on the login/lock screen.
 */
import { createHash, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { customThumbName } from '../shared/customThumb'
import { openImage } from './images'
import { runFfmpeg } from './ffmpeg'
import { ffmpegJpegFile } from './stillFrame'
import { resolveBuildProfile } from '../shared/exportFormats'
import { cachedThumbnail, readThumbnail, sealThumbnail, thumbsDir } from './storage'

const MAX_BYTES = 25 * 1024 * 1024
const MAX_EDGE = 2560
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.heic', '.heif'])
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.m4v'])

const bgJpg = (cacheKey: string): string => path.join(thumbsDir(), `${customThumbName(`home-bg-${cacheKey}`)}.jpg`)

export function homeBgCachePath(cacheKey: string): string | null {
  if (!cacheKey || /[^a-zA-Z0-9_-]/.test(cacheKey)) return null
  return cachedThumbnail(bgJpg(cacheKey))
}

/** Data URL for the renderer (decrypts when sealed). Null if missing. */
export async function readHomeBackgroundDataUrl(cacheKey: string): Promise<string | null> {
  const file = homeBgCachePath(cacheKey)
  if (!file) return null
  try {
    const buf = await readThumbnail(file)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export async function deleteHomeBackground(cacheKey: string): Promise<void> {
  if (!cacheKey || /[^a-zA-Z0-9_-]/.test(cacheKey)) return
  const base = bgJpg(cacheKey)
  await rm(base, { force: true }).catch(() => {})
  await rm(`${base}.enc`, { force: true }).catch(() => {})
}

/** Drop every home-bg-* under thumbs (guest wipe / reset-all). */
export async function clearAllHomeBackgrounds(): Promise<void> {
  const dir = thumbsDir()
  if (!existsSync(dir)) return
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    if (!name.includes('home-bg-')) continue
    await rm(path.join(dir, name), { force: true }).catch(() => {})
  }
}

async function downscaleStill(file: string, outJpg: string): Promise<void> {
  const img = await openImage(file)
  await img
    .resize(MAX_EDGE, MAX_EDGE, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85, mozjpeg: true })
    .toFile(outJpg)
}

async function frameFromVideo(file: string, outJpg: string): Promise<void> {
  await mkdir(thumbsDir(), { recursive: true })
  const part = `${outJpg}.part`
  await rm(part, { force: true }).catch(() => {})
  const input = ['-y', '-ss', '1', '-i', file, '-frames:v', '1', '-vf', `scale='min(${MAX_EDGE},iw)':'min(${MAX_EDGE},ih)':force_original_aspect_ratio=decrease`]
  // Public-safe has no mjpeg encoder: PNG through sharp (stillFrame.ts). Private keeps its own argument order.
  if (resolveBuildProfile() === 'public-safe') await ffmpegJpegFile(input, 3, part)
  else await runFfmpeg([...input, '-q:v', '3', part])
  const { rename } = await import('node:fs/promises')
  await rename(part, outJpg)
}

/**
 * Copies / downscales a user-chosen image (or first frame of a video) into the sealed thumbs cache.
 * Returns a new cacheKey. Refuses oversized or unsupported files.
 */
export async function storeHomeBackgroundFromFile(file: string): Promise<{ cacheKey: string } | { error: string }> {
  if (!file || typeof file !== 'string') return { error: 'Choose a picture or video frame.' }
  const ext = path.extname(file).toLowerCase()
  const isImage = IMAGE_EXTS.has(ext)
  const isVideo = VIDEO_EXTS.has(ext)
  if (!isImage && !isVideo) return { error: 'Use a PNG, JPG, WebP, HEIC picture, or a video frame.' }
  try {
    const { stat } = await import('node:fs/promises')
    const st = await stat(file)
    if (st.size > MAX_BYTES) return { error: 'That file is too large (25 MB limit).' }
  } catch {
    return { error: 'That file could not be read.' }
  }
  await mkdir(thumbsDir(), { recursive: true })
  const cacheKey = randomBytes(8).toString('hex')
  const out = bgJpg(cacheKey)
  const part = `${out}.part`
  try {
    await rm(part, { force: true }).catch(() => {})
    if (isVideo) await frameFromVideo(file, part)
    else {
      await downscaleStill(file, part)
    }
    const { rename } = await import('node:fs/promises')
    await rename(part, out)
    await sealThumbnail(out)
    return { cacheKey }
  } catch (e) {
    await rm(part, { force: true }).catch(() => {})
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
    return { error: e instanceof Error ? e.message : 'Could not prepare that background.' }
  }
}

/** Stable key hint for tests (hash of path); not used for storage. */
export const homeBgKeyHint = (file: string): string => createHash('sha1').update(file).digest('hex').slice(0, 12)

/** Write raw JPEG bytes (tests / library stills already prepared). */
export async function storeHomeBackgroundJpeg(jpeg: Buffer): Promise<{ cacheKey: string } | { error: string }> {
  if (!Buffer.isBuffer(jpeg) || jpeg.length < 32) return { error: 'Invalid image.' }
  if (jpeg.length > MAX_BYTES) return { error: 'That file is too large (25 MB limit).' }
  await mkdir(thumbsDir(), { recursive: true })
  const cacheKey = randomBytes(8).toString('hex')
  const out = bgJpg(cacheKey)
  try {
    await writeFile(out, jpeg)
    await sealThumbnail(out)
    return { cacheKey }
  } catch (e) {
    await rm(out, { force: true }).catch(() => {})
    return { error: e instanceof Error ? e.message : 'Could not store background.' }
  }
}
