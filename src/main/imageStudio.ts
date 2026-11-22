/**
 * Image Studio core, main side (IMG-core, dark behind `imageStudio`). Electron-free. Extends `images.ts` (openImage: sharp/libvips,
 * HEIC rules, protected media in RAM): never a second decoder. Preview is an in-memory JPEG data URL (nothing is written to disk).
 * Export writes a NEW file through a temp name + rename and never to the source path; protected stills are refused (a plain file
 * would put decrypted pictures on disk).
 */
import { access, rename, rm, mkdir } from 'node:fs/promises'
import path from 'node:path'
import type { Sharp } from 'sharp'
import { isProtectedPath } from '../shared/library'
import { checkImageExportTarget, cleanImageExportOptions, isImageStudioStill, type ImageExportOptions } from '../shared/imageStudio'

export const IMAGE_STUDIO_CHANNELS = ['image:studio-open', 'image:studio-export'] as const

/** The biggest side of the preview; the original is never resized by opening it. */
export const PREVIEW_MAX_SIDE = 1600

export interface ImageStudioOpened { width: number; height: number; preview: string }
export type ImageStudioResult<T> = ({ ok: true } & T) | { ok: false; reason: string }

/** How a picture is opened. Default is the shared decoder in images.ts, loaded lazily (it needs the electron-vite worker import); tests inject sharp. */
export type StillOpener = (file: string) => Promise<Sharp>
const defaultOpener: StillOpener = async (file) => (await import('./images')).openImage(file)

const exists = (p: string): Promise<boolean> => access(p).then(() => true, () => false)

export async function openStill(file: unknown, openImage: StillOpener = defaultOpener): Promise<ImageStudioResult<ImageStudioOpened>> {
  if (typeof file !== 'string' || !isImageStudioStill(file)) return { ok: false, reason: 'This file is not a picture Image Studio can open.' }
  try {
    const img = await openImage(file)
    const meta = await img.metadata()
    const buf = await img.clone().resize({ width: PREVIEW_MAX_SIDE, height: PREVIEW_MAX_SIDE, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer()
    return { ok: true, width: meta.width ?? 0, height: meta.height ?? 0, preview: `data:image/jpeg;base64,${buf.toString('base64')}` }
  } catch {
    return { ok: false, reason: 'The picture could not be opened.' }
  }
}

export async function exportStill(src: unknown, dest: unknown, options: unknown, openImage: StillOpener = defaultOpener): Promise<ImageStudioResult<{ path: string }>> {
  if (typeof src !== 'string' || !isImageStudioStill(src)) return { ok: false, reason: 'This file is not a picture Image Studio can export.' }
  if (isProtectedPath(src)) return { ok: false, reason: 'Pictures in a protected area are not exported to a plain file here.' }
  const o: ImageExportOptions = cleanImageExportOptions(options)
  const target = checkImageExportTarget(src, typeof dest === 'string' ? dest : '', o.format)
  if (!target.ok) return target
  const out = dest as string
  if (await exists(out)) return { ok: false, reason: 'A file with that name already exists. Choose another name; nothing is overwritten.' }
  const tmp = `${out}.part`
  try {
    await mkdir(path.dirname(out), { recursive: true })
    const img = (await openImage(src)).clone() // openImage applied the EXIF turn; no metadata is copied to the new file
    if (o.format === 'png') await img.png().toFile(tmp)
    else if (o.format === 'webp') await img.webp({ quality: o.quality }).toFile(tmp)
    else await img.flatten({ background: '#ffffff' }).jpeg({ quality: o.quality }).toFile(tmp)
    await rename(tmp, out)
    return { ok: true, path: out }
  } catch {
    await rm(tmp, { force: true }).catch(() => undefined)
    return { ok: false, reason: 'The picture could not be exported.' }
  }
}
