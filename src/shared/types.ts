export type MediaKind = 'image' | 'gif' | 'video'

export type FilterName = 'none' | 'colorBoost' | 'contrastSharpen' | 'invert'
export type FilterMode = FilterName | 'alternate'

/**
 * media     - video length = total media length; music is cut (faded) at the end
 * audio     - media durations are stretched/shrunk so the video ends with the music
 * loopMedia - media sequence repeats until the music ends
 */
export type LengthMode = 'media' | 'audio' | 'loopMedia'

export type Layout = 1 | 2 | 3 | 4 | 8
export type FitMode = 'contain' | 'cover'
export type Resolution = '1920x1080' | '1280x720' | '3840x2160' | '1080x1920' | '1080x1080'

export interface MediaItem {
  id: string
  path: string
  name: string
  kind: MediaKind
  /** Natural playback length for gifs and videos, null for stills or unknown. */
  naturalDuration: number | null
  width: number
  height: number
  /** Per-item length in seconds; null uses the global setting for this kind. */
  durationOverride: number | null
  filter: FilterName | 'inherit'
}

export interface AudioTrack {
  id: string
  path: string
  name: string
  duration: number
}

export interface RenderSettings {
  photoDuration: number
  gifUseNatural: boolean
  gifDuration: number
  /** Short gifs loop until they reach at least this length when using natural length. */
  gifMinDuration: number
  videoUseNatural: boolean
  videoDuration: number
  layout: Layout
  lengthMode: LengthMode
  loopAudio: boolean
  audioFadeOut: number
  filterMode: FilterMode
  alternateFilters: FilterName[]
  resolution: Resolution
  fps: number
  fitMode: FitMode
  shuffleEachRender: boolean
  batchCount: number
}

export interface AppSettings {
  outputDir: string
  render: RenderSettings
}

export interface Project {
  version: 1
  media: MediaItem[]
  audio: AudioTrack[]
  render: RenderSettings
}

export interface ImportResult {
  media: MediaItem[]
  audio: AudioTrack[]
  skipped: string[]
}

export interface RenderProgress {
  batchIndex: number
  batchCount: number
  stage: 'segments' | 'final' | 'done'
  /** 0..1 across the whole batch. */
  fraction: number
  /** Seconds of output video processed so far in the current render. */
  videoTime: number
  videoDuration: number
  segmentIndex: number
  segmentCount: number
  elapsed: number
  eta: number | null
}

export interface RenderResult {
  ok: boolean
  cancelled?: boolean
  error?: string
  outputs: string[]
}

export const DEFAULT_RENDER_SETTINGS: RenderSettings = {
  photoDuration: 3,
  gifUseNatural: true,
  gifDuration: 4,
  gifMinDuration: 2,
  videoUseNatural: true,
  videoDuration: 6,
  layout: 1,
  lengthMode: 'media',
  loopAudio: false,
  audioFadeOut: 2,
  filterMode: 'none',
  alternateFilters: ['colorBoost', 'contrastSharpen', 'invert'],
  resolution: '1920x1080',
  fps: 30,
  fitMode: 'contain',
  shuffleEachRender: false,
  batchCount: 1
}

export const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff', '.jfif']
export const GIF_EXTS = ['.gif']
export const VIDEO_EXTS = ['.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.wmv', '.flv', '.mpg', '.mpeg', '.3gp', '.ts']
export const AUDIO_EXTS = ['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma']

export const FILTER_LABELS: Record<FilterName, string> = {
  none: 'None',
  colorBoost: 'Color boost',
  contrastSharpen: 'Contrast + sharpen',
  invert: 'Inverted colors'
}
