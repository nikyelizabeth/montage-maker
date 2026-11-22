/**
 * Social templates materialize / export (IMG-social-templates).
 * Extends Image Studio still pipeline (sharp) — never a second decoder.
 * Writes NEW draft/export files only; protected paths refuse plaintext; no network / no logos.
 */
import { access, mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Sharp } from 'sharp'
import { isProtectedPath } from '../shared/library'
import { checkImageExportTarget, imageExportExt } from '../shared/imageStudio'
import { imagePlatformSizeById } from '../shared/imagePlatformSizes'
import {
  STARTER_BG_RGB,
  cleanSocialTemplateEditDoc,
  socialTemplateOverlaySvg,
  type SocialTemplateEditDoc
} from '../shared/imageSocialTemplates'
import { applyQuickEdit, type StillOpener } from './imageStudio'

const exists = (p: string): Promise<boolean> => access(p).then(() => true, () => false)

export const IMAGE_SOCIAL_CHANNELS = [
  'image:studio-social-save',
  'image:studio-social-open',
  'image:studio-social-export'
] as const

export type ImageSocialResult = { ok: true; path: string } | { ok: false; reason: string }

const defaultOpener: StillOpener = async (file) => (await import('./images')).openImage(file)

async function buildSocialCanvas(
  doc: SocialTemplateEditDoc,
  openImage: StillOpener
): Promise<{ ok: true; img: Sharp; width: number; height: number } | { ok: false; reason: string }> {
  const size = imagePlatformSizeById(doc.sizeId)
  if (!size) return { ok: false, reason: 'Choose a platform size from the dated table.' }
  const bg = STARTER_BG_RGB[doc.starterBg]
  let base = sharp({
    create: {
      width: size.width,
      height: size.height,
      channels: 3,
      background: bg
    }
  })

  if (doc.coverSrc) {
    if (isProtectedPath(doc.coverSrc)) {
      return { ok: false, reason: 'Pictures in a protected area are not copied into a plain template draft.' }
    }
    try {
      const cover = await (await openImage(doc.coverSrc))
        .clone()
        .resize(size.width, size.height, { fit: 'cover', position: 'centre' })
        .ensureAlpha()
        .png()
        .toBuffer()
      base = sharp(cover)
    } catch {
      return { ok: false, reason: 'The cover picture could not be opened.' }
    }
  }

  const svg = Buffer.from(socialTemplateOverlaySvg(doc, size.width, size.height))
  const composited = base.ensureAlpha().composite([{ input: svg, top: 0, left: 0 }])
  return { ok: true, img: composited, width: size.width, height: size.height }
}

/**
 * Materialize a non-destructive edit document as a NEW draft file, then openable in Image Studio.
 * Protected destinations are refused (no plaintext drafts under a protected path).
 */
export async function materializeSocialTemplateDraft(
  docRaw: unknown,
  dest: unknown,
  openImage: StillOpener = defaultOpener
): Promise<ImageSocialResult> {
  const cleaned = cleanSocialTemplateEditDoc(docRaw)
  if (!cleaned.ok) return cleaned
  const doc = cleaned.value
  if (typeof dest !== 'string' || !dest) return { ok: false, reason: 'Choose where to save the template draft.' }
  if (isProtectedPath(dest)) {
    return {
      ok: false,
      reason: 'Template drafts are not written as plaintext in a protected area. Choose another folder, or export after editing in Image Studio.'
    }
  }
  // New-file only: refuse overwriting the cover (if any) and enforce export extension.
  const guardSrc = doc.coverSrc ?? path.join(path.dirname(dest), `__social_src__${imageExportExt(doc.format)}`)
  const target = checkImageExportTarget(guardSrc, dest, doc.format)
  if (!target.ok) return target
  if (await exists(dest)) return { ok: false, reason: 'A file with that name already exists. Choose another name; nothing is overwritten.' }

  const built = await buildSocialCanvas(doc, openImage)
  if (!built.ok) return built
  const tmp = `${dest}.part`
  try {
    await mkdir(path.dirname(dest), { recursive: true })
    let out = built.img
    if (doc.format === 'png') out = out.png()
    else if (doc.format === 'webp') out = out.webp({ quality: doc.quality })
    else out = out.jpeg({ quality: doc.quality, mozjpeg: true })
    await out.toFile(tmp)
    await rename(tmp, dest)
    return { ok: true, path: dest }
  } catch {
    await rm(tmp, { force: true }).catch(() => undefined)
    return { ok: false, reason: 'The template draft could not be written.' }
  }
}

/**
 * Export a finished social template composition as a NEW file (optional quick-edit stack).
 * Cover/source originals are never modified.
 */
export async function exportSocialTemplate(
  docRaw: unknown,
  dest: unknown,
  openImage: StillOpener = defaultOpener,
  edits?: unknown
): Promise<ImageSocialResult> {
  const cleaned = cleanSocialTemplateEditDoc(docRaw)
  if (!cleaned.ok) return cleaned
  const doc = cleaned.value
  if (typeof dest !== 'string' || !dest) return { ok: false, reason: 'Choose where to save the new picture.' }
  if (isProtectedPath(dest)) {
    return { ok: false, reason: 'Pictures in a protected area are not exported to a plain file here.' }
  }
  if (doc.coverSrc && isProtectedPath(doc.coverSrc)) {
    return { ok: false, reason: 'Pictures in a protected area are not exported to a plain file here.' }
  }
  const guardSrc = doc.coverSrc ?? path.join(path.dirname(dest), `__social_src__${imageExportExt(doc.format)}`)
  const target = checkImageExportTarget(guardSrc, dest, doc.format)
  if (!target.ok) return target
  if (await exists(dest)) return { ok: false, reason: 'A file with that name already exists. Choose another name; nothing is overwritten.' }

  const built = await buildSocialCanvas(doc, openImage)
  if (!built.ok) return built
  const tmp = `${dest}.part`
  try {
    await mkdir(path.dirname(dest), { recursive: true })
    let img = built.img
    if (edits !== undefined) img = await applyQuickEdit(img, edits)
    if (doc.format === 'png') img = img.png()
    else if (doc.format === 'webp') img = img.webp({ quality: doc.quality })
    else img = img.jpeg({ quality: doc.quality, mozjpeg: true })
    await img.toFile(tmp)
    await rename(tmp, dest)
    return { ok: true, path: dest }
  } catch {
    await rm(tmp, { force: true }).catch(() => undefined)
    return { ok: false, reason: 'The social template could not be written.' }
  }
}
