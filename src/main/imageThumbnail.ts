/**
 * Thumbnail maker export (IMG-thumbnail). Extends Image Studio still pipeline (sharp) — never a second decoder.
 * Writes a NEW file only; protected sources refused (no plaintext drafts on disk); no network.
 */
import { access, mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath } from '../shared/library'
import { checkImageExportTarget, imageExportExt } from '../shared/imageStudio'
import {
  cleanImageThumbnailSpec,
  thumbnailOverlaySvg,
  type ImageThumbnailSpec
} from '../shared/imageThumbnail'
import { imagePlatformSizeById } from '../shared/imagePlatformSizes'
import { applyQuickEdit, type StillOpener } from './imageStudio'

const exists = (p: string): Promise<boolean> => access(p).then(() => true, () => false)

export const IMAGE_THUMBNAIL_CHANNELS = ['image:studio-thumbnail', 'image:studio-thumbnail-save'] as const

export type ImageThumbnailResult = { ok: true; path: string } | { ok: false; reason: string }

const defaultOpener: StillOpener = async (file) => (await import('./images')).openImage(file)

/**
 * Cover-fit the (optionally quick-edited) still to the platform size, composite licence-clean text overlay, write NEW file.
 */
export async function exportThumbnail(
  src: unknown,
  dest: unknown,
  specRaw: unknown,
  openImage: StillOpener = defaultOpener,
  edits?: unknown
): Promise<ImageThumbnailResult> {
  const cleaned = cleanImageThumbnailSpec(specRaw)
  if (!cleaned.ok) return cleaned
  const spec: ImageThumbnailSpec = cleaned.value
  const size = imagePlatformSizeById(spec.sizeId)
  if (!size) return { ok: false, reason: 'Choose a platform size from the dated table.' }
  if (typeof src !== 'string' || !src) return { ok: false, reason: 'Open a picture first.' }
  if (isProtectedPath(src)) return { ok: false, reason: 'Pictures in a protected area are not exported to a plain file here.' }
  if (typeof dest !== 'string' || !dest) return { ok: false, reason: 'Choose where to save the new thumbnail.' }
  const target = checkImageExportTarget(src, dest, spec.format)
  if (!target.ok) return target
  if (await exists(dest)) return { ok: false, reason: 'A file with that name already exists. Choose another name; nothing is overwritten.' }

  const tmp = `${dest}.part`
  try {
    await mkdir(path.dirname(dest), { recursive: true })
    let img = (await openImage(src)).clone()
    if (edits !== undefined) img = await applyQuickEdit(img, edits)
    const cover = await img
      .resize(size.width, size.height, { fit: 'cover', position: 'centre' })
      .ensureAlpha()
      .png()
      .toBuffer()
    const svg = Buffer.from(thumbnailOverlaySvg(spec, size.width, size.height))
    let out = sharp(cover).composite([{ input: svg, top: 0, left: 0 }])
    if (spec.format === 'png') out = out.png()
    else if (spec.format === 'webp') out = out.webp({ quality: spec.quality })
    else out = out.jpeg({ quality: spec.quality, mozjpeg: true })
    await out.toFile(tmp)
    await rename(tmp, dest)
    return { ok: true, path: dest }
  } catch {
    await rm(tmp, { force: true }).catch(() => undefined)
    return { ok: false, reason: 'The thumbnail could not be written.' }
  }
}

export function thumbnailDefaultFileName(spec: ImageThumbnailSpec): string {
  const size = imagePlatformSizeById(spec.sizeId)
  const tag = size ? `${size.width}x${size.height}` : 'thumb'
  const variant = spec.variant === 'B' ? '-B' : '-A'
  return `thumbnail-${tag}${variant}${imageExportExt(spec.format)}`
}
