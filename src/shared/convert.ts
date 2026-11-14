import { audioBitrate, cleanAudio, type AudioFileFormat, type AudioQuality, type AudioSource } from './audioQuality'
import { resolveBuildProfile, type BuildProfileId } from './codecBackends'
import { extOf } from './filter'
import type { OutputQuality } from './perf'
import type { MediaItem, MediaKind } from './types'

/** Convert also takes audio files (the project's music tracks), which are not library media. */
export type ConvertKind = MediaKind | 'audio'

/** One file Convert can work on: a library item, or an audio file seen the same way. */
export type ConvertSource = Pick<MediaItem, 'path' | 'name' | 'title' | 'missing' | 'naturalDuration' | 'hasAudio' | 'size' | 'width' | 'height' | 'root'> & {
  id: string
  kind: ConvertKind
}

export type ConvertOp =
  | 'heicToJpeg'
  | 'imageFormat'
  | 'videoToMp4'
  | 'gifToMp4'
  | 'videoToGif'
  | 'resizeImage'
  | 'resizeVideo'
  | 'extractAudio'
  | 'videoToWebm'
  | 'videoToMov'
  | 'imageConvert'

export interface ConvertSettings {
  op: ConvertOp
  /** JPEG / WebP quality 1-100. */
  quality: number
  /** Target for WebP/AVIF conversion (and `imageConvert`). PNG keeps transparency. */
  imageFormat: 'jpeg' | 'png' | 'webp'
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
  audioFormat: AudioFileFormat
  /** Audio encoding; unset or not valid for `audioFormat` is that format's default. */
  audioQuality?: AudioQuality | null
  /** Copy the sound unchanged when it is already in the target codec and no rate or channel change is asked for. */
  audioCopy?: boolean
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
  audioCopy: true,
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
  accepts: (m: ConvertSource) => boolean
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
    label: 'Audio: extract or convert',
    short: 'Audio',
    description: 'Saves the sound of videos, or converts audio files, as MP3, M4A (AAC), WAV or FLAC.',
    accepts: (m) => m.kind === 'video' || m.kind === 'audio',
    acceptsLabel: 'videos and audio files'
  },
  videoToWebm: {
    label: 'Video → WebM (VP9)',
    short: 'Video-to-WebM',
    description: 'VP9 video and Opus audio in a WebM file.',
    accepts: (m) => m.kind === 'video' || m.kind === 'gif',
    acceptsLabel: 'videos and GIFs'
  },
  videoToMov: {
    label: 'Video → MOV (H.264)',
    short: 'Video-to-MOV',
    description: 'H.264 video and AAC audio in a QuickTime MOV file.',
    accepts: (m) => m.kind === 'video' || m.kind === 'gif',
    acceptsLabel: 'videos and GIFs'
  },
  imageConvert: {
    label: 'Photos → PNG, JPEG or WebP',
    short: 'Photo-format',
    description: 'Saves photos in the format you pick (PNG keeps transparency; JPEG puts transparent areas on white).',
    accepts: (m) => m.kind === 'image',
    acceptsLabel: 'photos'
  }
}

/**
 * Shown wherever GIF output is offered but the build has no GIF encoder. Must equal main/encoderArgs GIF_NOT_IN_BUILD
 * (the run-time refusal), so the UI reason and the job error read the same; a test pins that.
 */
export const GIF_NOT_IN_BUILD = "GIF conversion isn't available in this build. Convert to MP4 or WebM instead."

/** Public-safe builds ship no GIF encoder (not on the public allow-list); private builds make GIFs as before. */
export const gifConvertAvailable = (profile: BuildProfileId = resolveBuildProfile()): boolean => profile !== 'public-safe'

/** Null when this op can run in the build, otherwise the reason to show next to it. */
export const convertOpUnavailable = (op: ConvertOp, profile: BuildProfileId = resolveBuildProfile()): string | null =>
  op === 'videoToGif' && !gifConvertAvailable(profile) ? GIF_NOT_IN_BUILD : null

/** Op used instead of one the build can't run: WebM (VP9) takes every video and is allowed in every profile. */
const FALLBACK_OP: ConvertOp = 'videoToWebm'

/**
 * Settings the build can actually run. Saved settings or presets naming GIF in a public-safe build switch to WebM and
 * return the notice to show; everything else is returned unchanged with `notice: null`.
 */
export function convertSettingsForBuild(s: ConvertSettings, profile: BuildProfileId = resolveBuildProfile()): { settings: ConvertSettings; notice: string | null } {
  const reason = convertOpUnavailable(s.op, profile)
  return reason ? { settings: { ...s, op: FALLBACK_OP }, notice: `${reason} Switched to ${OPS[FALLBACK_OP].label}.` } : { settings: s, notice: null }
}

/** The audio settings Convert will use: valid for the chosen file format. */
export const convertAudio = (s: Pick<ConvertSettings, 'audioFormat' | 'audioQuality'>): AudioQuality => cleanAudio(s.audioFormat, s.audioQuality)

/** Source codec names (FFprobe) that are already in each target codec. */
const SAME_CODEC: Record<AudioQuality['codec'], string[]> = { aac: ['aac'], mp3: ['mp3'], flac: ['flac'], opus: ['opus'], pcm: [] }

/** True when the sound can be copied as it is instead of re-encoded. */
export function canCopyAudio(s: Pick<ConvertSettings, 'audioFormat' | 'audioQuality' | 'audioCopy'>, sourceCodec: string | null): boolean {
  const q = convertAudio(s)
  return s.audioCopy !== false && !!sourceCodec && SAME_CODEC[q.codec].includes(sourceCodec) && q.rate == null && q.channels == null && q.depth == null
}

/** Output extension (with dot) for a source under these settings. */
export function outputExt(s: ConvertSettings, src: string): string {
  switch (s.op) {
    case 'heicToJpeg':
      return '.jpg'
    case 'imageFormat':
    case 'imageConvert':
      return s.imageFormat === 'png' ? '.png' : s.imageFormat === 'webp' ? '.webp' : '.jpg'
    case 'videoToWebm':
      return '.webm'
    case 'videoToMov':
      return '.mov'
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
export function planUnit(m: ConvertSource, s: ConvertSettings): UnitPlan {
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

/** Expected output bytes of one file: from the audio settings for audio output, else relative to the source. */
export function unitBytes(m: Pick<ConvertSource, 'size' | 'naturalDuration'>, s: ConvertSettings, src: AudioSource = {}): number {
  if (s.op === 'extractAudio' && m.naturalDuration) return (audioBitrate(convertAudio(s), { rate: src.rate ?? 48000, channels: src.channels ?? 2, bits: src.bits ?? 16 }).bps * m.naturalDuration) / 8
  return (m.size ?? 0) * sizeFactor(s)
}

/** Rough seconds to convert one file's sound: decoding plus encoding, per second of audio. */
export function audioSeconds(s: ConvertSettings, duration: number): number {
  const encode = { aac: 0.003, opus: 0.004, mp3: 0.004, pcm: 0.0005, flac: 0.002 }[convertAudio(s).codec]
  return 0.15 + duration * (0.002 + encode)
}

/** Rough output size relative to the source, used for the disk-space check. */
export function sizeFactor(s: ConvertSettings): number {
  switch (s.op) {
    case 'heicToJpeg':
      return 2
    case 'imageFormat':
    case 'imageConvert':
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
