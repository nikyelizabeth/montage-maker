import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import { CUSTOM_THUMB_SIDE, customThumbName, thumbnailRefusal } from '../shared/customThumb'
import { IMAGE_EXTS } from '../shared/types'
import { runFfmpeg } from './ffmpeg'
import { cacheDir, resolveProtected, writeEncrypted } from './library/access'
import { openImage } from './images'
import { cachedThumbnail, sealThumbnail, thumbsDir } from './storage'
import sharp from 'sharp'

/*
 * Where custom thumbnails live (additive: no project/Library format change):
 *  - plain file:     <userData>/thumbs/custom-<sha1(path)>.jpg (.enc while app encryption is on)
 *  - protected item: <Library>/cache/<area>/thumbs/custom-<item id>.jpg.mmenc (encrypted with the area key)
 * The path-keyed plain entry is not removed when a file is edited (the picture is the user's choice) and
 * the "clear thumbnails" cleaner skips custom-* files.
 */

const plainOut = (file: string): string => path.join(thumbsDir(), `${customThumbName(createHash('sha1').update(file).digest('hex'))}.jpg`)

/** The stored custom picture of an item (readable through the media protocol), or null when it has none. */
export async function customThumbnail(file: string): Promise<string | null> {
  if (isProtectedPath(file)) {
    const r = await resolveProtected(file)
    if (!r) return null
    const out = path.join(cacheDir(r.s, r.domain, 'thumbs'), `${customThumbName(r.a.id)}.jpg.mmenc`)
    return existsSync(out) ? out : null
  }
  return cachedThumbnail(plainOut(file))
}

/** Scales a captured picture (any image format) to a stored JPEG. */
async function toJpeg(data: Buffer): Promise<Buffer> {
  return sharp(data, { failOn: 'none' })
    .rotate()
    .resize(CUSTOM_THUMB_SIDE, CUSTOM_THUMB_SIDE, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#1a1d24' })
    .jpeg({ quality: 85 })
    .toBuffer()
}

/** Stores `image` as the item's thumbnail; refuses per the protection rules. Returns the stored path. */
export async function setCustomThumbnail(file: string, image: Buffer, sourceProtected: boolean): Promise<string> {
  const targetProtected = isProtectedPath(file)
  const r = targetProtected ? await resolveProtected(file) : null
  const why = thumbnailRefusal({ targetProtected, targetLocked: targetProtected && !r, sourceProtected })
  if (why) throw new Error(why)
  const jpeg = await toJpeg(image)
  if (r) {
    const out = path.join(cacheDir(r.s, r.domain, 'thumbs'), `${customThumbName(r.a.id)}.jpg.mmenc`)
    await writeEncrypted(out, r.domain, jpeg)
    jpeg.fill(0)
    return out
  }
  await mkdir(thumbsDir(), { recursive: true })
  const out = plainOut(file)
  await rm(`${out}.enc`, { force: true })
  await writeFile(out, jpeg)
  return sealThumbnail(out)
}

/** A still from a picked file: images as they are, GIFs and videos at `atSec`. Protected sources are flagged. */
export async function frameOfFile(file: string, atSec = 0): Promise<{ data: Buffer; sourceProtected: boolean }> {
  const sourceProtected = isProtectedPath(file)
  if (IMAGE_EXTS.includes(path.extname(file).toLowerCase())) {
    const img = await openImage(file)
    return { data: await img.jpeg({ quality: 92 }).toBuffer(), sourceProtected }
  }
  if (sourceProtected) {
    // A video inside a protected folder would need a decrypted copy; keep it simple and use its own thumbnail source.
    throw new Error('Pick a photo for protected video items, or use a frame from the preview.')
  }
  const tmp = path.join(thumbsDir(), `capture-${Date.now()}.jpg`)
  await mkdir(thumbsDir(), { recursive: true })
  try {
    await runFfmpeg(['-ss', String(Math.max(0, atSec)), '-i', file, '-frames:v', '1', '-q:v', '2', '-threads', '1', '-update', '1', tmp])
    if (!existsSync(tmp)) throw new Error('No picture could be read from that file.')
    return { data: await readFile(tmp), sourceProtected: false }
  } finally {
    await rm(tmp, { force: true }).catch(() => {})
  }
}

/** Removes an item's custom thumbnail (the automatic one shows again). Refused while its folder is locked. */
export async function resetCustomThumbnail(file: string): Promise<void> {
  if (isProtectedPath(file)) {
    const r = await resolveProtected(file)
    if (!r) throw new Error(thumbnailRefusal({ targetProtected: true, targetLocked: true, sourceProtected: false })!)
    await rm(path.join(cacheDir(r.s, r.domain, 'thumbs'), `${customThumbName(r.a.id)}.jpg.mmenc`), { force: true })
    return
  }
  const out = plainOut(file)
  await rm(out, { force: true })
  await rm(`${out}.enc`, { force: true })
}

