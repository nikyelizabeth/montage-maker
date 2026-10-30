import { extOf } from './filter'
import type { OutputQuality } from './perf'
import type { MediaItem } from './types'

export type ConvertOp =
  | 'heicToJpeg'
  | 'imageFormat'
  | 'videoToMp4'
  | 'gifToMp4'
  | 'videoToGif'
  | 'resizeImage'
  | 'resizeVideo'
  | 'extractAudio'

export interface ConvertSettings {
  op: ConvertOp
  /** JPEG quality 1-100. */
  quality: number
  /** Target for WebP/AVIF conversion. PNG keeps transparency. */
  imageFormat: 'jpeg' | 'png'
  /** Output format when resizing photos; HEIC always becomes JPEG. */
  resizeFormat: 'keep' | 'jpeg' | 'png'
  maxWidth: number | null
  maxHeight: number | null
  allowUpscale: boolean
  /** Quality level for every video encoder (mapped per encoder). */
  videoQuality: OutputQuality
  /** CPU (x264) fine-tune: lower is better, 18-28 is typical. Set from `videoQuality` unless changed. */
  crf: number
  gifWidth: number
  gifFps: number
  /** Videos longer than this are skipped unless a trim length is set. */
  gifMaxDuration: number
  trimStart: number
  trimDuration: number | null
  audioFormat: 'm4a' | 'mp3' | 'wav'
  /** Null uses `<output folder>/Converted/<preset>_<date>`. */
  destination: string | null
  /** Recreate the source subfolders under the destination. */
  keepFolders: boolean
}

export const DEFAULT_CONVERT: ConvertSettings = {
  op: 'heicToJpeg',
  quality: 90,
  imageFormat: 'jpeg',
  resizeFormat: 'keep',
  maxWidth: 1920,
  maxHeight: 1920,
  allowUpscale: false,
  videoQuality: 'standard',
  crf: 20,
  gifWidth: 480,
  gifFps: 12,
  gifMaxDuration: 10,
  trimStart: 0,
  trimDuration: null,
  audioFormat: 'm4a',
  destination: null,
  keepFolders: true
}

export interface ConvertPreset {
  name: string
  settings: ConvertSettings
}

const VIDEO_TO_MP4 = ['.mov', '.webm', '.mkv', '.avi', '.m4v', '.wmv', '.flv', '.mpg', '.mpeg', '.3gp', '.ts']
const HEIF = ['.heic', '.heif']

interface OpInfo {
  label: string
  short: string
  description: string
  accepts: (m: MediaItem) => boolean
  acceptsLabel: string
}

export const OPS: Record<ConvertOp, OpInfo> = {
  heicToJpeg: {
    label: 'HEIC/HEIF → JPEG',
    short: 'HEIC-to-JPEG',
    description: 'iPhone photos to JPEG, upright, with adjustable quality.',
    accepts: (m) => HEIF.includes(extOf(m.path)),
    acceptsLabel: 'HEIC/HEIF photos'
  },
  imageFormat: {
    label: 'WebP/AVIF → JPEG or PNG',
    short: 'WebP-AVIF',
    description: 'PNG keeps transparency; JPEG puts transparent areas on white.',
    accepts: (m) => ['.webp', '.avif'].includes(extOf(m.path)),
    acceptsLabel: 'WebP/AVIF images'
  },
  videoToMp4: {
    label: 'MOV/WebM/MKV/AVI → MP4',
    short: 'Video-to-MP4',
    description: 'H.264 video and AAC audio, playable almost everywhere.',
    accepts: (m) => m.kind === 'video' && VIDEO_TO_MP4.includes(extOf(m.path)),
    acceptsLabel: 'non-MP4 videos'
  },
  gifToMp4: {
    label: 'GIF → MP4',
    short: 'GIF-to-MP4',
    description: 'Much smaller files that play smoothly.',
    accepts: (m) => m.kind === 'gif',
    acceptsLabel: 'GIFs'
  },
  videoToGif: {
    label: 'MP4/video → GIF',
    short: 'Video-to-GIF',
    description: 'Short clips to GIF with a generated palette for better colors.',
    accepts: (m) => m.kind === 'video',
    acceptsLabel: 'videos'
  },
  resizeImage: {
    label: 'Resize photos',
    short: 'Resized-photos',
    description: 'Fits photos inside a maximum size, keeping the aspect ratio.',
    accepts: (m) => m.kind === 'image',
    acceptsLabel: 'photos'
  },
  resizeVideo: {
    label: 'Resize videos',
    short: 'Resized-videos',
    description: 'Fits videos inside a maximum size (H.264 MP4), keeping the aspect ratio.',
    accepts: (m) => m.kind === 'video',
    acceptsLabel: 'videos'
  },
  extractAudio: {
    label: 'Extract audio',
    short: 'Audio',
    description: 'Saves the soundtrack of each video as M4A, MP3 or WAV.',
    accepts: (m) => m.kind === 'video',
    acceptsLabel: 'videos'
  }
}

/** Output extension (with dot) for a source under these settings. */
export function outputExt(s: ConvertSettings, src: string): string {
  switch (s.op) {
    case 'heicToJpeg':
      return '.jpg'
    case 'imageFormat':
      return s.imageFormat === 'png' ? '.png' : '.jpg'
    case 'resizeImage': {
      if (s.resizeFormat === 'jpeg') return '.jpg'
      if (s.resizeFormat === 'png') return '.png'
      const ext = extOf(src)
      return HEIF.includes(ext) ? '.jpg' : ext === '.jpeg' || ext === '.jfif' ? '.jpg' : ext
    }
    case 'videoToGif':
      return '.gif'
    case 'extractAudio':
      return `.${s.audioFormat}`
    default:
      return '.mp4'
  }
}

export type UnitPlan = { ok: true; length?: number } | { ok: false; reason: string }

/** Decides up front whether a file will be converted, so skips are shown before starting. */
export function planUnit(m: MediaItem, s: ConvertSettings): UnitPlan {
  const op = OPS[s.op]
  if (m.missing) return { ok: false, reason: 'File is missing' }
  if (!op.accepts(m)) return { ok: false, reason: `Not one of: ${op.acceptsLabel}` }
  if (s.op === 'extractAudio' && m.hasAudio === false) return { ok: false, reason: 'Has no audio track' }
  if (s.op === 'videoToGif') {
    const dur = m.naturalDuration ?? 0
    const available = Math.max(0, dur - s.trimStart)
    if (s.trimDuration == null) {
      if (dur > s.gifMaxDuration) return { ok: false, reason: `Longer than ${s.gifMaxDuration}s (set a trim or raise the limit)` }
      return { ok: true, length: available }
    }
    if (available <= 0) return { ok: false, reason: 'Trim starts after the end' }
    const length = Math.min(s.trimDuration, available)
    if (length > s.gifMaxDuration) return { ok: false, reason: `Trimmed length is over ${s.gifMaxDuration}s` }
    return { ok: true, length }
  }
  return { ok: true }
}

/** Rough output size relative to the source, used for the disk-space check. */
export function sizeFactor(s: ConvertSettings): number {
  switch (s.op) {
    case 'heicToJpeg':
      return 2
    case 'imageFormat':
      return s.imageFormat === 'png' ? 4 : 2
    case 'videoToGif':
      return 4
    case 'extractAudio':
      return 0.3
    case 'gifToMp4':
      return 0.6
    default:
      return 1.3
  }
}

export function stamp(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
}
