import type { ConvertPreset, ConvertSettings } from './convert'
import type { Arrangement } from './montage/model'
import type { OutputQuality, PerformanceSettings } from './perf'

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
  /** File size and modification time when scanned; used to spot changed files. */
  size?: number
  mtime?: number
  /** EXIF orientation for photos (1 = upright). */
  orientation?: number
  hasAudio?: boolean
  /** Folder this item was scanned from, so conversions can keep its subfolders. */
  root?: string
  /** Set when the file couldn't be found on the last check. */
  missing?: boolean
}

export interface AudioTrack {
  id: string
  path: string
  name: string
  duration: number
  size?: number
  mtime?: number
  missing?: boolean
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
  /** Final encode quality; mapped separately for each encoder. */
  quality: OutputQuality
}

export type LockMode = 'off' | 'pin' | 'password'

export interface SecurityOptions {
  lockOnMinimize: boolean
  /** Lock after this many minutes without mouse or keyboard input in the app; 0 disables. */
  idleMinutes: number
}

export type UnlockMethod = 'primary' | 'master' | 'recovery' | 'questions'

/** What happens when the PIN/password retry limit runs out. */
export type RetryAction = 'wait' | 'master' | 'wipe'

/**
 * appData           - vault, settings, saved library, thumbnails and known project files
 * appDataAndOutputs - plus rendered videos and converted files
 * everything        - plus the original media used by the library and known projects
 */
export type WipeScope = 'appData' | 'appDataAndOutputs' | 'everything'

export interface RetryPolicy {
  /** 0 means no limit (escalating waits only). */
  maxAttempts: number
  action: RetryAction
  wipeScope: WipeScope
  requireMasterForSettings: boolean
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 0,
  action: 'wait',
  wipeScope: 'appData',
  requireMasterForSettings: false
}

export interface SecurityState extends SecurityOptions {
  mode: LockMode
  locked: boolean
  /** Unlocked with a backup method; a new PIN or password must be set before continuing. */
  needsNewSecret: boolean
  hasMaster: boolean
  hasRecoveryKey: boolean
  /** Security question prompts (answers never leave the vault). */
  questions: string[]
  /** PIN/password attempts left before the retry action, or null when there is no limit. */
  attemptsLeft: number | null
  /** The retry limit was reached; only the master password or recovery key can unlock. */
  lockedOut: boolean
  encrypted: boolean
  policy: RetryPolicy
}

export interface UnlockResult {
  ok: boolean
  attemptsLeft?: number | null
  /** Seconds until another attempt is allowed after too many failures. */
  retryIn?: number
  lockedOut?: boolean
  error?: string
}

export interface SecurityResult {
  ok: boolean
  error?: string
  /** Newly generated recovery key (shown once). */
  key?: string
}

/** Autosaved working state. Older versions saved `LegacySession` instead. */
export interface SessionData {
  version: 3
  project: Project
  /** Project file the session was opened from or last saved to. */
  filePath: string | null
  /** Changed since it was last saved to `filePath`. */
  dirty: boolean
}

export interface LegacySession {
  media: MediaItem[]
  audio: AudioTrack[]
  panels: PanelConfig[]
  seed: number
}

export type EditorMode = 'quick' | 'advanced'

/** Workspace layout of one mode: which sections are open and how big the regions are. */
export interface ModeLayout {
  /** Section id -> expanded. Missing ids use the section's default. */
  sections: Record<string, boolean>
  /** Advanced Mode region sizes in CSS pixels. */
  left: number
  right: number
  bottom: number
  /** Regions folded down to a thin bar. */
  hidden: { left: boolean; right: boolean; bottom: boolean }
}

/** Interface preferences. Kept out of projects and the undo history. */
export interface UiPrefs {
  mode: EditorMode
  /** Which mode new windows open in: the last one used, or always one of them. */
  startMode: 'last' | EditorMode
  quick: ModeLayout
  advanced: ModeLayout
  /** Most recently opened or saved project files, newest first. */
  recent: string[]
}

export const DEFAULT_MODE_LAYOUT: ModeLayout = {
  sections: {},
  left: 420,
  right: 340,
  bottom: 170,
  hidden: { left: false, right: false, bottom: false }
}

export const DEFAULT_UI: UiPrefs = {
  mode: 'quick',
  startMode: 'last',
  quick: DEFAULT_MODE_LAYOUT,
  advanced: DEFAULT_MODE_LAYOUT,
  recent: []
}

export interface AppSettings {
  outputDir: string
  ui: UiPrefs
  render: RenderSettings
  /** Kept for older versions; `performance` decides how much work runs at once. */
  taskConcurrency: number
  convertPresets: ConvertPreset[]
  /** Last used converter settings. */
  convert: ConvertSettings
  performance: PerformanceSettings
}

/**
 * A montage project. `media`, `audio`, `render`, `panels` and `seed` are the recipe the
 * arrangement is generated from; the arrangement itself is stored so reopening never reshuffles.
 */
export interface Project {
  version: 3
  media: MediaItem[]
  audio: AudioTrack[]
  render: RenderSettings
  panels: PanelConfig[]
  /** Seeds per-panel shuffles and random stagger so the preview matches the render. */
  seed: number
  arrangement: Arrangement
}

/** A file the live preview wants a proxy (small stand-in) for. */
export interface ProxyRequest {
  path: string
  kind: MediaKind
}
export type ProxyResult = { path: string; file: string } | { path: string; error: string }

export type StorageKind = 'renderCache' | 'proxies' | 'thumbnails' | 'backups'

export interface StorageInfo {
  usage: Record<StorageKind | 'work', { bytes: number; files: number }>
  encrypted: boolean
}

export interface OpenedProject {
  project: Project
  filePath: string
}

/** Version 1 and 2 project files: no stored arrangement. */
export interface LegacyProject {
  version?: 1 | 2
  media?: MediaItem[]
  audio?: AudioTrack[]
  render?: Partial<RenderSettings>
  panels?: PanelConfig[]
  seed?: number
}

export interface ImportResult {
  media: MediaItem[]
  audio: AudioTrack[]
  skipped: string[]
}

export interface ScanProgress {
  scanId: number
  /** Files seen by the folder walk so far. */
  found: number
  /** Files whose metadata is known (probed or from cache). */
  probed: number
  cached: number
  added: number
  skipped: number
  failed: number
  done: boolean
  cancelled?: boolean
  elapsed: number
}

/** A batch of scan results, delivered in folder order. */
export interface ScanPage {
  scanId: number
  media: MediaItem[]
  audio: AudioTrack[]
}

export interface ScanSummary {
  scanId: number
  added: number
  audio: number
  /** Unsupported, unreadable or corrupt files (first 500). */
  skipped: string[]
  skippedCount: number
  cancelled: boolean
}

export interface RelinkMatch {
  id: string
  from: string
  to: string | null
  /** How the match was made: same name and size, or name only. */
  how: 'name+size' | 'name' | null
}

export interface RenderProgress {
  batchIndex: number
  batchCount: number
  /**
   * segments - encoding each clip at panel size (cached ones are reused)
   * assemble - joining segments into one stream per panel (no re-encode)
   * audio    - mixing the music track
   * compose  - encoding the final video
   */
  stage: 'segments' | 'assemble' | 'audio' | 'compose' | 'done'
  /** 0..1 across all videos in the job. */
  fraction: number
  segmentsDone: number
  segmentsTotal: number
  segmentsCached: number
  /** Seconds of the final video encoded so far. */
  encodeTime: number
  encodeDuration: number
  elapsed: number
  eta: number | null
  paused?: boolean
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
  batchCount: 1,
  quality: 'standard'
}

export const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff', '.jfif', '.heic', '.heif', '.avif']
export const GIF_EXTS = ['.gif']
export const VIDEO_EXTS = ['.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.wmv', '.flv', '.mpg', '.mpeg', '.3gp', '.ts']
export const AUDIO_EXTS = ['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma']

export const FILTER_LABELS: Record<FilterName, string> = {
  none: 'None',
  colorBoost: 'Color boost',
  contrastSharpen: 'Contrast + sharpen',
  invert: 'Inverted colors'
}
