/** Still (1-frame) GIFs: decided by the number of frames, never by the extension. */

export type ProbedKind = 'image' | 'gif' | 'video' | 'audio'

/** A GIF with one frame is a still picture and is handled like a photo; every other kind stays as it was. */
export function kindFromFrames<K extends ProbedKind>(kind: K, frames: number | null | undefined): K | 'image' {
  return kind === 'gif' && frames === 1 ? 'image' : kind
}

/** A usable length in seconds: finite and above zero, otherwise null (never a zero-length clip or a divide by zero). */
export function usableDuration(d: number | null | undefined): number | null {
  return typeof d === 'number' && Number.isFinite(d) && d > 0 ? d : null
}

/** Natural length for an animated GIF whose frame delays add up to nothing (0 or missing): browsers show these at 10 fps. */
export const GIF_FALLBACK_FPS = 10

export function gifDuration(duration: number | null | undefined, frames: number | null | undefined): number | null {
  const d = usableDuration(duration)
  if (d !== null) return d
  return typeof frames === 'number' && frames > 1 ? frames / GIF_FALLBACK_FPS : null
}

/**
 * ffmpeg input for a picture file; a .gif is forced through the still-image reader with the GIF decoder.
 * `-pattern_type none` makes the reader take the name literally (a `%` or `[` in it is not a pattern).
 */
export function stillImageInput(file: string, fps: number): string[] {
  return /\.gif$/i.test(file)
    ? ['-f', 'image2', '-pattern_type', 'none', '-c:v', 'gif', '-framerate', String(fps), '-i', file]
    : ['-framerate', String(fps), '-i', file]
}

/**
 * Image formats FFmpeg can't read (HEIC, AVIF) or reads unevenly across builds (WebP: animated, alpha, extended); these go
 * through sharp. JPEG 2000 too: decoded once by our FFmpeg into sharp (images.ts), so a protected .jp2 is never a file.
 */
export const DECODE_EXTS = ['.heic', '.heif', '.avif', '.webp', '.tif', '.tiff', '.jp2', '.j2k', '.j2c']

/** Picture formats neither sharp (as built here) nor the importer reads; the import says so by name. */
export const UNSUPPORTED_IMAGE_EXTS: Record<string, string> = { '.jxl': 'JPEG XL', '.ico': 'icon (.ico)', '.svg': 'SVG', '.psd': 'Photoshop', '.raw': 'camera RAW', '.cr2': 'camera RAW', '.nef': 'camera RAW', '.arw': 'camera RAW', '.dng': 'camera RAW' }

/** One sentence naming the unsupported picture formats among skipped files ('' when there are none). */
export function unsupportedImageNote(files: string[]): string {
  const names = new Set<string>()
  for (const f of files) {
    const m = /\.[a-z0-9]+$/i.exec(f)
    const n = m ? UNSUPPORTED_IMAGE_EXTS[m[0].toLowerCase()] : undefined
    if (n) names.add(n)
  }
  return names.size ? `${[...names].join(', ')} pictures aren't supported: convert them to PNG or JPEG first` : ''
}

/** True when FFmpeg shouldn't read the picture directly: a format above, or an EXIF rotation to apply. */
export const needsImagePipeFor = (ext: string, orientation = 1): boolean => DECODE_EXTS.includes(ext.toLowerCase()) || orientation > 1

/** A saved gif item that is really a still picture (one frame): the same item as a plain image. */
export function asStillImageItem<T extends { kind: string; naturalDuration: number | null }>(m: T): T {
  return m.kind === 'gif' ? { ...m, kind: 'image', naturalDuration: null } : m
}

/**
 * HEIC/HEIF decode routing (COLOUR-HEIC / owner codec decision 2026-11-12): prefer the OS decoder when present,
 * else bundled heic-decode/libheif. Pure selection helpers — no I/O. Not a patent or licence clearance.
 */
export type HeicDecoderId = 'os' | 'libheif'

export interface HeicDecoderInfo {
  id: HeicDecoderId
  /** Short badge / status chip. */
  badge: string
  /** One-line summary under Convert / import. */
  summary: string
  /** Longer InfoTip / help wording. */
  detail: string
}

export const HEIC_DECODER_INFO: Record<HeicDecoderId, HeicDecoderInfo> = {
  os: {
    id: 'os',
    badge: 'Windows HEIF',
    summary: 'Decoded by Windows HEIF (operating system).',
    detail:
      'This computer’s Windows HEIF decoder (WIC / Microsoft HEIF Image Extensions) is used for HEIC and HEIF photos. HEVC-in-HEIC may also need Microsoft’s HEVC Video Extensions. This is a routing choice, not a patent clearance.'
  },
  libheif: {
    id: 'libheif',
    badge: 'libheif (bundled)',
    summary: 'Decoded by the bundled libheif decoder.',
    detail:
      'HEIC and HEIF photos are decoded with the bundled heic-decode / libheif path. On Windows, Montage Mirage prefers the operating system HEIF decoder when it is installed; this fallback is used when that path is missing or fails. Not a patent clearance.'
  }
}

/** Windows is the only platform with an OS HEIF path in this release; macOS/Linux keep libheif and say so. */
export function heicPrefersOs(platform: string): boolean {
  return platform === 'win32'
}

/**
 * Pick the decoder id for labelling / routing. `osAvailable` is null when not probed yet: on Windows we still
 * advertise the OS preference; elsewhere we keep libheif.
 */
export function selectHeicDecoder(platform: string, osAvailable: boolean | null): HeicDecoderId {
  if (!heicPrefersOs(platform)) return 'libheif'
  if (osAvailable === false) return 'libheif'
  return 'os'
}

/** User-facing info for the active (or preferred) decoder. */
export function heicDecoderInfo(platform: string, osAvailable: boolean | null): HeicDecoderInfo {
  return HEIC_DECODER_INFO[selectHeicDecoder(platform, osAvailable)]
}
