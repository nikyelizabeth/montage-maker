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

/**
 * auto     - assigned items plus a share of the unassigned (shared) items
 * assigned - only items assigned to this panel
 * mirror   - shows another panel's lane, optionally flipped
 */
export type PanelSource = 'auto' | 'assigned' | 'mirror'
export type Flip = 'none' | 'h' | 'v' | 'hv'

/**
 * independent - each panel switches when its own item ends
 * synced      - all panels switch together; each slot lasts as long as its longest item
 * cascade     - synced, but staggered so panel 1 switches first, then panel 2, ...
 * random      - synced, with a random stagger per panel
 */
export type PanelTiming = 'independent' | 'synced' | 'cascade' | 'random'

/** What a panel does when its media runs out before the video ends. */
export type UnevenMode = 'loop' | 'hold' | 'black' | 'stretch'
export type VideoEnd = 'longest' | 'shortest'
export type AssignMode = 'equal' | 'blocks' | 'random' | 'copy' | 'unassign'

export interface PanelConfig {
  source: PanelSource
  mirrorOf: number
  flip: Flip
  /** Null values fall back to the global settings. */
  photoDuration: number | null
  gifUseNatural: boolean | null
  gifDuration: number | null
  videoUseNatural: boolean | null
  videoDuration: number | null
  /** Seconds this panel runs ahead of the others, so it switches at different moments. */
  offset: number
  shuffle: boolean
}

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
  /** Panel indexes this item plays in; empty means shared across Auto panels. */
  panels: number[]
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
  panelTiming: PanelTiming
  unevenMode: UnevenMode
  videoEnd: VideoEnd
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

export type LockMode = 'off' | 'pin' | 'password'

export interface SecurityOptions {
  lockOnMinimize: boolean
  /** Lock after this many minutes without mouse or keyboard input in the app; 0 disables. */
  idleMinutes: number
}

export interface SecurityState extends SecurityOptions {
  mode: LockMode
  locked: boolean
}

export interface UnlockResult {
  ok: boolean
  attemptsLeft?: number
  /** Seconds until another attempt is allowed after too many failures. */
  retryIn?: number
}

export interface AppSettings {
  outputDir: string
  render: RenderSettings
}

export interface Project {
  version: 2
  media: MediaItem[]
  audio: AudioTrack[]
  render: RenderSettings
  panels: PanelConfig[]
  /** Seeds per-panel shuffles and random stagger so the preview matches the render. */
  seed: number
}

export interface ImportResult {
  media: MediaItem[]
  audio: AudioTrack[]
  skipped: string[]
}

export interface RenderProgress {
  batchIndex: number
  batchCount: number
  stage: 'lanes' | 'compose' | 'done'
  /** 0..1 across the whole batch. */
  fraction: number
  /** Seconds processed in the current step (the current panel, or the final video while composing). */
  videoTime: number
  videoDuration: number
  laneIndex: number
  laneCount: number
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
  panelTiming: 'independent',
  unevenMode: 'loop',
  videoEnd: 'longest',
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
