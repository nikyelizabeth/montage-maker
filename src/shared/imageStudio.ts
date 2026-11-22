/**
 * Image Studio core (IMG-core, dark behind the `imageStudio` dev flag). Pure: no I/O, no Electron.
 * Shell contract only: which stills open, which formats export, and the "Edit in Image Studio" hand-off request.
 * Decoding and encoding stay in `src/main/images.ts` (sharp/libvips); this is never a second image pipeline.
 */

/** Stills the shell opens: the formats the shared decoder already handles (no RAW/PSD/JXL: those stay deferred). */
export const IMAGE_STUDIO_OPEN_EXTS = ['.jpg', '.jpeg', '.jfif', '.png', '.webp', '.bmp', '.tif', '.tiff', '.heic', '.heif', '.avif'] as const

/** Export formats of the first slice: licence-clean, encoded by the already shipped libvips build. TIFF is left out until it is verified. */
export const IMAGE_STUDIO_EXPORT_FORMATS = ['png', 'jpeg', 'webp'] as const
export type ImageExportFormat = (typeof IMAGE_STUDIO_EXPORT_FORMATS)[number]

export interface ImageExportOptions {
  format: ImageExportFormat
  /** 1..100; used by jpeg and webp, ignored by png. */
  quality: number
  /**
   * IMG-metadata-privacy: opt-in-clear strip of camera/device + GPS (+ EXIF/IPTC/XMP) on the NEW export only.
   * Default false = keep source metadata. True only when the person ticks the export control.
   */
  stripMetadata: boolean
}

export const DEFAULT_IMAGE_EXPORT: ImageExportOptions = { format: 'jpeg', quality: 90, stripMetadata: false }

const extOf = (p: string): string => {
  const i = p.lastIndexOf('.')
  const s = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'))
  return i > s ? p.slice(i).toLowerCase() : ''
}

export function isImageStudioStill(file: string): boolean {
  return (IMAGE_STUDIO_OPEN_EXTS as readonly string[]).includes(extOf(file))
}

/** Defensive parse of renderer input: unknown format falls back to the default, quality is clamped to 1..100; strip is opt-in only. */
export function cleanImageExportOptions(v: unknown): ImageExportOptions {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const format = (IMAGE_STUDIO_EXPORT_FORMATS as readonly unknown[]).includes(o.format) ? (o.format as ImageExportFormat) : DEFAULT_IMAGE_EXPORT.format
  const q = typeof o.quality === 'number' && Number.isFinite(o.quality) ? Math.round(o.quality) : DEFAULT_IMAGE_EXPORT.quality
  const stripMetadata = o.stripMetadata === true
  return { format, quality: Math.min(100, Math.max(1, q)), stripMetadata }
}

export const imageExportExt = (f: ImageExportFormat): string => (f === 'jpeg' ? '.jpg' : `.${f}`)

const norm = (p: string): string => p.replace(/\//g, '\\').toLowerCase()

/** An export always makes a NEW file: the destination may not be the source (any case or slash style) and must be a still extension that matches the format. */
export function checkImageExportTarget(src: string, dest: string, format: ImageExportFormat): { ok: true } | { ok: false; reason: string } {
  if (!dest || typeof dest !== 'string') return { ok: false, reason: 'Choose where to save the new picture.' }
  if (norm(src) === norm(dest)) return { ok: false, reason: 'The original picture is never overwritten. Choose a different file name.' }
  const ext = extOf(dest)
  const okExt = format === 'jpeg' ? ext === '.jpg' || ext === '.jpeg' : ext === imageExportExt(format)
  if (!okExt) return { ok: false, reason: `The file name must end in ${imageExportExt(format)}.` }
  return { ok: true }
}

export type ImageHandoffResult = { ok: true; request: { studio: 'image'; path: string } } | { ok: false; reason: string }

/**
 * "Edit in Image Studio" from Library/Player/Capture. The hand-off carries only the still's path: nothing is copied, nothing is
 * linked back and no round trip is faked: the Studio opens the same file, and any result is a NEW export.
 */
export function requestImageHandoff(path: unknown): ImageHandoffResult {
  if (typeof path !== 'string' || !path) return { ok: false, reason: 'No picture was given.' }
  if (!isImageStudioStill(path)) return { ok: false, reason: 'Image Studio opens pictures only (JPEG, PNG, WebP, BMP, TIFF, HEIC, AVIF).' }
  return { ok: true, request: { studio: 'image', path } }
}
