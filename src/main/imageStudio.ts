/**
 * Image Studio core, main side (IMG-core, dark behind `imageStudio`). Electron-free. Extends `images.ts` (openImage: sharp/libvips,
 * HEIC rules, protected media in RAM): never a second decoder. Preview is an in-memory JPEG data URL (nothing is written to disk).
 * Export writes a NEW file through a temp name + rename and never to the source path; protected stills are refused (a plain file
 * would put decrypted pictures on disk).
 */
import { access, rename, rm, mkdir } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import sharp, { type Sharp } from 'sharp'
import { checkImageBudget, exportTimeBudgetMs, IMAGE_SLICE_PIXELS, runInSlices } from '../shared/imageBudget'
import { applyImageFilters, imageFiltersActive } from '../shared/imageFilters'
import { applyImageRetouch, imageRetouchActive } from '../shared/imageRetouch'
import { localAdjustmentRenderer, localAdjustmentsActive } from '../shared/imageMasks'
import { isProtectedPath } from '../shared/library'
import { applyQuickEditColourRgba8, cleanQuickEdit, cropToPixels, isIdentityQuickEdit } from '../shared/imageQuickEdit'
import { checkImageExportTarget, cleanImageExportOptions, isImageStudioStill, type ImageExportOptions } from '../shared/imageStudio'

export const IMAGE_STUDIO_CHANNELS = [
  'image:studio-pick',
  'image:studio-pick-many',
  'image:studio-open',
  'image:studio-export',
  'image:studio-sync',
  'image:studio-merge',
  'image:studio-merge-pick',
  'image:studio-merge-save',
  'image:studio-thumbnail',
  'image:studio-thumbnail-save',
  'image:studio-social-save',
  'image:studio-social-open',
  'image:studio-social-export'
] as const

/** The biggest side of the preview; the original is never resized by opening it. */
export const PREVIEW_MAX_SIDE = 1600

export interface ImageStudioOpened { width: number; height: number; preview: string }
export type ImageStudioResult<T> = ({ ok: true } & T) | { ok: false; reason: string }

/** How a picture is opened. Default is the shared decoder in images.ts, loaded lazily (it needs the electron-vite worker import); tests inject sharp. */
export type StillOpener = (file: string) => Promise<Sharp>
const defaultOpener: StillOpener = async (file) => (await import('./images')).openImage(file)

/** Memory the budget may count on: the shared perf budget's memoryMB when set via setImageMemoryMB, else this computer's RAM. */
let memoryMBOverride: number | null = null
export const setImageMemoryMB = (mb: number | null): void => { memoryMBOverride = mb }
const imageMemoryMB = (): number => memoryMBOverride ?? Math.floor(os.totalmem() / (1024 * 1024))

const exists =(p: string): Promise<boolean> => access(p).then(() => true, () => false)

/**
 * Quick-edit render (IMG-quick-edit): turn, crop, then the shared colour maths over RGBA8. The decoded picture is the only input;
 * the source file is never touched. An identity stack returns the picture unchanged (same pipeline as before quick-edit).
 */
export async function applyQuickEdit(img: Sharp, stackRaw: unknown): Promise<Sharp> {
  const stack = cleanQuickEdit(stackRaw)
  if (isIdentityQuickEdit(stack)) return img
  const first = await img.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let cur = sharp(first.data, { raw: { width: first.info.width, height: first.info.height, channels: 4 } })
  if (stack.turn) cur = cur.rotate(stack.turn)
  if (stack.crop) {
    const turned = stack.turn === 90 || stack.turn === 270 ? { w: first.info.height, h: first.info.width } : { w: first.info.width, h: first.info.height }
    const r = cropToPixels(stack.crop, turned.w, turned.h)
    cur = cur.extract(r)
  }
  const out = await cur.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // Sliced with event-loop yields: a 100 MP still must not freeze the main process (IMG-large-budget).
  await runInSlices(out.data, (s) => applyQuickEditColourRgba8(s, stack))
  if (localAdjustmentsActive(stack.local)) {
    // Local adjustments (IMG-masks): row bands of about one slice each, yielding between bands like runInSlices.
    const { width: w, height: h } = out.info
    const render = localAdjustmentRenderer(stack.local, w, h)
    const rows = Math.max(1, Math.floor(IMAGE_SLICE_PIXELS / Math.max(1, w)))
    for (let y = 0; y < h; y += rows) {
      render(out.data, y, Math.min(h, y + rows))
      await new Promise<void>((r) => setImmediate(r))
    }
  }
  // Retouch strokes (IMG-retouch): after colour and local adjustments, before the filters; normalised coordinates, so preview and export agree.
  if (imageRetouchActive(stack.retouch)) await applyImageRetouch(out.data, out.info.width, out.info.height, stack.retouch)
  // Filters (IMG-filters): ratios of the shorter side, so preview and export agree; band-sliced with yields.
  if (imageFiltersActive(stack.filters)) await applyImageFilters(out.data, out.info.width, out.info.height, stack.filters)
  return sharp(out.data, { raw: { width: out.info.width, height: out.info.height, channels: 4 } })
}

/**
 * The edited picture is rebuilt from raw RGBA, which has no EXIF/ICC/XMP. To keep them (strip is opt-in), the edited pixels are
 * composited ('source') onto the original resized to the edited size: the pipeline keeps the ORIGINAL's metadata block. openImage
 * already applied the EXIF turn, so Orientation is forced to 1 (never turned twice). Nothing is written to disk here.
 */
async function carryMetadata(base: Sharp, edited: Sharp): Promise<Sharp> {
  const px = await edited.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = px.info
  return base.clone()
    .resize(width, height, { fit: 'fill' })
    .composite([{ input: px.data, raw: { width, height, channels: 4 }, left: 0, top: 0, blend: 'source' }])
    .withMetadata({ orientation: 1 })
}

export async function openStill(file: unknown, openImage: StillOpener = defaultOpener, edits?: unknown): Promise<ImageStudioResult<ImageStudioOpened>> {
  if (typeof file !== 'string' || !isImageStudioStill(file)) return { ok: false, reason: 'This file is not a picture Image Studio can open.' }
  try {
    const img = await openImage(file)
    const meta = await img.metadata()
    const gate = checkImageBudget(meta.width ?? 0, meta.height ?? 0, imageMemoryMB(), edits !== undefined)
    if (!gate.ok) return { ok: false, reason: gate.reason }
    // The preview is edited at preview size (cheap); the crop and colour maths are resolution independent.
    const small = img.clone().resize({ width: PREVIEW_MAX_SIDE, height: PREVIEW_MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    const shown = edits === undefined ? small : await applyQuickEdit(sharp(await small.png().toBuffer()), edits)
    const buf = await shown.clone().flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer()
    return { ok: true, width: meta.width ?? 0, height: meta.height ?? 0, preview: `data:image/jpeg;base64,${buf.toString('base64')}` }
  } catch {
    return { ok: false, reason: 'The picture could not be opened.' }
  }
}

export async function exportStill(src: unknown, dest: unknown, options: unknown, openImage: StillOpener = defaultOpener, edits?: unknown): Promise<ImageStudioResult<{ path: string }>> {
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
    // openImage applied the EXIF turn. Budget gate before heavy work (IMG-large-budget).
    let img = (await openImage(src)).clone()
    const meta = await img.metadata()
    const gate = checkImageBudget(meta.width ?? 0, meta.height ?? 0, imageMemoryMB(), edits !== undefined, edits !== undefined && (imageFiltersActive(cleanQuickEdit(edits).filters) || imageRetouchActive(cleanQuickEdit(edits).retouch)))
    if (!gate.ok) return { ok: false, reason: gate.reason }
    const started = performance.now()
    // Quick-edit rematerialises RGBA8. Keep path copies EXIF/IPTC/XMP via keepMetadata when there are no
    // colour/geometry edits; strip is opt-in (IMG-metadata-privacy). Never writes EXIF dumps or sidecars; never touches the source.
    const hasEdits = edits !== undefined && !isIdentityQuickEdit(cleanQuickEdit(edits))
    if (hasEdits) {
      const base = img
      const edited = await applyQuickEdit(base, edits)
      img = o.stripMetadata ? edited : await carryMetadata(base, edited)
    } else if (!o.stripMetadata) img = img.keepMetadata()
    if (o.format === 'png') await img.png().toFile(tmp)
    else if (o.format === 'webp') await img.webp({ quality: o.quality }).toFile(tmp)
    else await img.flatten({ background: '#ffffff' }).jpeg({ quality: o.quality }).toFile(tmp)
    await rename(tmp, out)
    const ms = performance.now() - started
    const budgetMs = exportTimeBudgetMs((meta.width ?? 0) * (meta.height ?? 0))
    if (ms > budgetMs) console.warn(`[image-budget] export took ${Math.round(ms)} ms, over the ${budgetMs} ms budget`)
    return { ok: true, path: out }
  } catch {
    await rm(tmp, { force: true }).catch(() => undefined)
    return { ok: false, reason: 'The picture could not be exported.' }
  }
}
