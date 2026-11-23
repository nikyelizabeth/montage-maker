import type { AiSettings, IndexLevel } from './ai'
import type { BackgroundSettings } from './background'
import type { ConvertPreset, ConvertSettings } from './convert'
import type { Arrangement, Layer, LayoutRef, OverlayPreset, Sequence, TextStyle } from './montage/model'
import type { EffectScopes } from './montage/effects'
import type { OutputQuality, PerformanceSettings } from './perf'
import type { ExportFormatId } from './exportFormats'
import type { HdrSettings } from './color'
import type { AudioQuality } from './audioQuality'
import type { StageId } from './estimate'
import type { DomainRecord, LibraryGroupBy, LibrarySort, PrepPolicy } from './library'
import type { KnownLibrary } from './knownLibraries'
import type { SetupState } from './setup'
import type { TooltipPrefs } from './help'
import type { FirstUsePrefs } from './firstUseTips'
import type { Appearance } from './appearance'
import type { MediaOrderPrefs } from './mediaOrder'
import type { ProjectKind } from './projectKind'
import type { StartupPref } from './startup'
import type { WorkspaceMode } from './workspaceMode'
import type { InspectorPrefs } from './inspector'
import type { KeymapState } from './keymap'
import { J2K_EXTS } from './jpeg2000'
import type { GameAudioProject, GameMetadata } from './gameMetadata'
import type { PanelMotionDefaults } from './montage/panelMotion'

export type MediaKind = 'image' | 'gif' | 'video' | 'model3d'

export type FilterName = 'none' | 'contrastSharpen' | 'colorBoost' | 'sepia' | 'invert' | 'vignette' | 'bwContrast' | 'warm' | 'cool' | 'chromatic' | 'grain' | 'softGlow'
export type FilterMode = FilterName | 'alternate'

/**
 * media     - video length = total media length; music is cut (faded) at the end
 * audio     - media durations are stretched/shrunk so the video ends with the music
 * loopMedia - media sequence repeats until the music ends
 */
export type LengthMode = 'media' | 'audio' | 'loopMedia'

/** Panel counts of the original layout picker; their grids turn sideways for portrait output. */
export type Layout = 1 | 2 | 3 | 4 | 8
export const LEGACY_LAYOUTS: readonly number[] = [1, 2, 3, 4, 8]
/** Most panels one layout may have. */
export const MAX_PANELS = 64
/**
 * contain  - Fit: the whole picture, with bars
 * cover    - Fill: fills the panel, cropping the overflow (framing adjustable per panel)
 * adaptive - Fill when little would be cropped, otherwise Fit
 */
export type FitMode = 'contain' | 'cover' | 'adaptive'
/** What fills the bars around a fitted picture. */
export type Letterbox = 'color' | 'blur'
/** Width x height in pixels, e.g. '1920x1080'. */
export type Resolution = `${number}x${number}`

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
  /** Framing for this panel; unset uses the montage's. Output-only: never regenerates. */
  fit?: FitMode | null
  /** Fill framing: which part of a cropped picture stays visible, 0..1 (0.5 = centre). */
  focusX?: number
  focusY?: number
  /** Sound from this panel's videos (output-only): gain in dB, mute and solo. */
  gain?: number
  mute?: boolean
  solo?: boolean
  /** EQ of this panel's sound (applied to each of its clips after the clip's own EQ). */
  eq?: Eq | null
  /** A name for this panel (display only; never regenerates). Unset shows "Panel N". */
  name?: string
}

export type TransitionKind = 'cut' | 'dissolve' | 'fade' | 'spiral' | 'pulseZoom' | 'radialWipe' | 'breathe' | 'tunnel' | 'lumaWipe' | 'lumaWipeInverse'

/** How one picture gives way to the next. Fades go through `color` (#rrggbb, black by default). */
export interface Transition {
  kind: TransitionKind
  /** Seconds, centred on the join; neither clip's timing changes. */
  duration: number
  color?: string
  /** Sweep direction of the radial wipe and the spiral (clockwise by default). */
  direction?: 'cw' | 'ccw'
  /** 0..1 (0.5 by default): zoom amount, or the spiral's number of turns. */
  intensity?: number
  /** 0..1 (0.3 by default): width of a wipe's edge, or of a pulse zoom's crossfade. */
  softness?: number
}

export const CUT: Transition = { kind: 'cut', duration: 0 }

/** Default transitions (output-only: they never change what plays when). */
export interface TransitionDefaults {
  /** Between clips in every panel. */
  clips: Transition
  /** Between scenes of an automatic layout. */
  scenes: Transition
}

export type EqBandType = 'lowshelf' | 'peaking' | 'highshelf' | 'highpass' | 'lowpass'

/** One equalizer band (an RBJ biquad: FFmpeg's filter of the same name and Web Audio's BiquadFilterNode). */
export interface EqBand {
  type: EqBandType
  /** Hz. */
  freq: number
  /** dB (shelves and peaking only). */
  gain: number
  /** Width of a peaking band, resonance of a pass filter (linear Q). Shelves have a fixed slope. */
  q: number
}

/**
 * An equalizer: one band list, edited by both the basic (bass / mid / treble) and the advanced
 * view, so the two can't stack. `output` is a gain in dB after the bands.
 */
export interface Eq {
  bands: EqBand[]
  bypass?: boolean
  output?: number
}

/**
 * The sound mix. Gains are in dB and multiply in order: clip, panel, all panels, master for video
 * sound; music clip, track, music, master for music. Output-only.
 */
export interface AudioMix {
  /** Video sound from every panel. Off by default, as older versions exported silent clips. */
  panelsGain: number
  panelsMute: boolean
  musicGain: number
  musicMute: boolean
  musicSolo: boolean
  master: number
  /** Keeps peaks below full scale (FFmpeg `alimiter`). */
  limiter: boolean
  /** The same video playing in several panels at once (mirrors) is heard once. */
  sharedOnce: boolean
  /** Seconds consecutive music clips overlap and crossfade (0 = off). */
  autoCrossfade: number
  /** Master EQ (after the sum, before the master gain). */
  eq?: Eq | null
  /** Loudness normalization of the whole mix to `target` LUFS (one measured gain, before the master gain). Off when unset. */
  normalize?: { target: number } | null
  /** The "Backgrounds" strip: sound of background videos whose rule has `sound` (D2 plan §2.2). Unset = 0 dB, not muted, not soloed, flat. */
  bgGain?: number
  bgMute?: boolean
  bgSolo?: boolean
  bgEq?: Eq | null
}

export const DEFAULT_AUDIO_MIX: AudioMix = {
  panelsGain: 0,
  panelsMute: true,
  musicGain: 0,
  musicMute: false,
  musicSolo: false,
  master: 0,
  limiter: false,
  sharedOnce: true,
  autoCrossfade: 0
}

/** Settings for automatically generated scene layouts. */
export interface AutoLayout {
  enabled: boolean
  /** Template ids the generator may pick from. */
  templates: string[]
  minPanels: number
  maxPanels: number
  /** Seconds per scene. */
  sceneLength: number
  /** Prefer templates whose panels suit this shape ('match' follows the media's own shapes). */
  orientation: 'any' | 'landscape' | 'portrait' | 'match'
  /** fixed: one template for every scene; changing: a new template at each scene. */
  geometry: 'fixed' | 'changing'
  /** A clip cut by a scene change carries on in the same panel of the next scene. */
  continueClips: boolean
}

export const DEFAULT_AUTO_LAYOUT: AutoLayout = {
  enabled: false,
  templates: ['2x1', '1x2', '2x2', 'tall-2', 'big-3'],
  minPanels: 1,
  maxPanels: 4,
  sceneLength: 8,
  orientation: 'any',
  geometry: 'changing',
  continueClips: false
}

/** A layout saved from the designer. Kept in app settings, not the project. */
export interface LayoutPreset {
  id: string
  name: string
  layout: LayoutRef
}

export interface MediaItem {
  id: string
  path: string
  /** File name (from the path); kept when a title is given. */
  name: string
  /** Title shown in this project instead of the file name (see `displayTitle`). */
  title?: string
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
  /** Overlay files: the picture has transparency (an alpha channel). */
  alpha?: boolean
  /** Overlay videos: the video codec (explains missing transparency). */
  codec?: string
  /** Library asset this item uses (stable across projects); absent for files added from disk. */
  assetId?: string
  /** HDR transfer of a video, filled by scanning; only for the badge and notes (planning reads the file's colour at export). */
  hdr?: 'pq' | 'hlg'
  /** Optional game-audio metadata (see `gameMetadata.ts`). Absent unless used. */
  game?: GameMetadata
  /** Source-monitor In/Out marks in source seconds (see `montage/sourceMarks.ts`). Absent until a mark is set. */
  marks?: { in?: number; out?: number }
  /** Named non-destructive ranges of this item (see `montage/subclip.ts`). Absent until one is created. */
  subclips?: Array<{ id: string; name: string; in: number; out: number }>
}

export interface AudioTrack {
  id: string
  path: string
  /** Library asset this track uses; absent for files added from disk. */
  assetId?: string
  /** File name (from the path); kept when a title is given. */
  name: string
  /** Title shown in this project instead of the file name (see `displayTitle`). */
  title?: string
  duration: number
  size?: number
  mtime?: number
  missing?: boolean
  /** Track gain in dB (between its clips' gain and the music gain). */
  gain?: number
  mute?: boolean
  /** EQ of every piece of this track (after the piece's own EQ). */
  eq?: Eq | null
  /** Narration is listed apart in the mixer; it plays on the music track like any other. */
  role?: 'narration'
  /** Podcast interview mode (CA-podcast): which speaker slot (1 or 2) this track holds. Additive optional field. */
  speaker?: 1 | 2
  /** Optional game-audio metadata (see `gameMetadata.ts`). Absent unless used. */
  game?: GameMetadata
}

export interface RenderSettings {
  photoDuration: number
  gifUseNatural: boolean
  gifDuration: number
  /** Short gifs loop until they reach at least this length when using natural length. */
  gifMinDuration: number
  videoUseNatural: boolean
  videoDuration: number
  /** Panel count (1..MAX_PANELS). Without a `template`, one of the original grids. */
  layout: number
  /** The fixed layout's shape; unset means the original grid for `layout`. */
  template?: LayoutRef | null
  /** Automatic scene layouts; used instead of the fixed layout when enabled. */
  autoLayout?: AutoLayout | null
  panelTiming: PanelTiming
  unevenMode: UnevenMode
  videoEnd: VideoEnd
  lengthMode: LengthMode
  loopAudio: boolean
  audioFadeOut: number
  filterMode: FilterMode
  alternateFilters: FilterName[]
  resolution: Resolution
  /** Legacy float rate; stays authoritative for existing code and older builds. */
  fps: number
  /** Exact rational form of `fps` (e.g. 30000/1001 for 29.97), derived on load; never edited alone. */
  fpsRational?: { num: number; den: number }
  fitMode: FitMode
  /** Bars around fitted pictures: the background colour, or a blurred copy of the picture. */
  letterbox?: Letterbox
  /** Colour behind the panels (gutters, bars, empty space), as #rrggbb. */
  background?: string
  /** Space between panels, in percent of the output's shorter side. */
  gutter?: number
  shuffleEachRender: boolean
  batchCount: number
  /** Final encode quality; mapped separately for each encoder. */
  quality: OutputQuality
  /** Container and codecs of the exported video; unset is MP4 H.264 + AAC, as before. */
  format?: ExportFormatId
  /** Opt-in HDR output (HLG or PQ, 10-bit); unset or null is SDR exactly as before. */
  hdr?: HdrSettings | null
  /** Audio encoding of the export; unset (or not valid for the format) is the format's own default, as before. */
  audioQuality?: AudioQuality | null
  /** Unset: cuts everywhere, as before. */
  transitions?: TransitionDefaults | null
  /** Unset: music only, at full level, as before. */
  audioMix?: AudioMix | null
  /**
   * Project-wide effects (filters, transitions). Unset categories follow the older `filterMode`,
   * `alternateFilters` and `transitions` settings. Output-only.
   */
  effects?: EffectScopes | null
}

export type LockMode = 'off' | 'pin' | 'password'

export interface SecurityOptions {
  lockOnMinimize: boolean
  /** Lock after this many minutes without mouse or keyboard input in the app; 0 disables. */
  idleMinutes: number
  /** PIN keypads (lock screen, Browser) unlock by themselves once the full PIN is typed. Missing = on (owner default). */
  autoUnlockPin?: boolean
  /** When on, digit keys are crypto-shuffled each time a PIN keypad is shown. Missing = off (owner default). */
  shuffleKeypad?: boolean
  /**
   * Clear clipboard text copied from protected projects/media after this many seconds (default 60; 0 = only on lock).
   * Missing = 60.
   */
  protectedClipboardClearSeconds?: number
  /** When true, refuse copying anything out of protected projects/media. Missing = false. */
  blockProtectedCopy?: boolean
  /** Hide the lock screen and the Security settings from screenshots/screen sharing (Windows content protection). Missing = on. */
  hideFromCapture?: boolean
  /** Also hide windows from capture while a protected area is unlocked. Missing = off. */
  hideProtectedFromCapture?: boolean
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
  /** Digits in the PIN (4-8; never the PIN itself), when known: PIN locks set or unlocked by this version, and no decoy PIN of
   * another length. Undefined = the keypad submits only with ✓ / Enter. */
  pinLength?: number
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
  /** The PIN/password stopped working after too many wrong tries; the password, master password or recovery key re-enables it. */
  pinDisabled: boolean
  /** A PIN would be refused right now because the app was locked longer than the "password after" rule allows. */
  passwordRequired: boolean
  passwordAfter: 'always' | 'never' | number
  projectClose: { mode: 'never' | 'lock' | 'after'; minutes: number }
  /** Which sections are behind a lock and which are open right now. */
  sections: Record<SectionName, { on: boolean; open: boolean }>
  /** Failed unlock attempts since the last real unlock (shown once after unlocking). */
  alert: { count: number; lastAt: number; lastMethod: string } | null
  /** The editor should save and close the open project now (an unlock after the auto-close rule came due). */
  closeProject: boolean
  /** A decoy session: the window shows a blank workspace and no security detail. */
  decoy: boolean
  hasDecoy: { primary: boolean; password: boolean }
  /** Key derivation of each stored credential: Argon2id or the older scrypt form (upgraded the next time it is used). */
  kdf: Partial<Record<UnlockMethod, 'argon2id' | 'scrypt'>>
}

export type SectionName = 'library' | 'jobs'

/** One line of the security log as the settings page shows it (no secrets, names or paths ever). */
export interface SecurityLogEntry {
  t: number
  kind: string
  method?: string
  detail?: string
  n?: number
}

export interface AccessSettingsInput {
  passwordAfter: 'always' | 'never' | number
  projectClose: { mode: 'never' | 'lock' | 'after'; minutes: number }
  sections: Record<SectionName, boolean>
}

export interface UnlockResult {
  ok: boolean
  passwordRequired?: boolean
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
  /** When the session was autosaved (ms since 1970). */
  savedAt?: number
  /** The project's own password (its wrapped key); the autosave is then sealed with that key. */
  protection?: DomainRecord | null
}

/** The autosaved project has its own password and is locked. */
export interface LockedSession {
  lockedProject: { recovery: boolean }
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

/** What one workspace (Video / Music / Combined Studio) remembers of the window layout, per profile (SH-2). View state only. */
export interface StudioLayout {
  mode: EditorMode
  quick: ModeLayout
  advanced: ModeLayout
  /** Panels/sections that were in windows of their own in this workspace (window keys); reopened on switching back. */
  detached?: string[]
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
  /** Studio and time of the last save/open per recent file (Home cards). Missing = Video, unknown time. */
  recentMeta?: Record<string, { kind: 'video' | 'music' | 'combined'; at: number }>
  /** Listening volume of the preview (dB). Never part of a project or an export. */
  monitor?: { db: number; mute: boolean }
  /** How the Library tab was last shown. */
  library?: LibraryPrefs
  /** How the project's Media tab is sorted and grouped (view only). */
  media?: MediaOrderPrefs
  /** Interface scale (1: 100%). */
  zoom?: number
  /** Unset follows Windows' "Animation effects" setting. */
  motion?: 'system' | 'reduce' | 'full'
  /** Theme and accent (UI-1; unset: Follow system, purple). Profile-owned: shown only after the profile is open. */
  appearance?: Appearance
  /** Hover and focus tooltips (unset: shown after 0.5 s). Info buttons and the Help panel work either way. */
  tips?: TooltipPrefs
  /** First-use tip dismissals (UQ-5). Profile-owned; reset from Preferences → Help and previews. */
  firstUse?: FirstUsePrefs
  /** Inspector view state: open sections, pins, search, scroll (UI-7a). Per profile; never part of a project. */
  inspector?: InspectorPrefs
  /** Muted previews when the pointer rests on a video or GIF card (unset: on). The ▶ button works either way. */
  hoverPreview?: 'on' | 'off'
  /** A short snippet plays when the pointer rests on an audio card (unset: off; never while the transport plays or records). */
  hoverSnippet?: 'on' | 'off'
  /** Home project-card hover play (music / music video; unset: on). Delay is fixed at 700 ms. */
  homeHoverPreview?: 'on' | 'off'
  /**
   * Show bookmark / Home tile favicons and custom images while the Browser is locked (unset/false: hide).
   * Preferences → Browser. Never applies to locked or hidden profiles.
   */
  showBrowserPreviewsWhileLocked?: boolean
  /** Bring pop-out windows back at the next start (unset: yes). Bounds only, never project names. */
  rememberPopouts?: boolean
  /** Panel monitor windows open at once (unset: 4, at most 8). */
  maxMonitors?: number
  /** Contextual toolbar: optional tools the user switched off (unset: the defaults of the mode). */
  toolbar?: { hidden: string[] }
  /** Window & Workspace: how the editor window opens (profile-owned, like the other preferences). */
  window?: { startup: 'last' | 'fullscreen' | 'maximized' | 'windowed'; autoPlace?: boolean; restoreHidden?: boolean; restoreFullscreen?: boolean }
  /** What the app shows at launch (SH-1; unset: restore the last session, as before). Profile-owned. */
  launch?: StartupPref
  /** The workspace view (Video / Music / Combined Studio) the profile's main window was last in (SH-1b). A view only; never part of a project. Unset: video. */
  workspaceMode?: WorkspaceMode
  /** Each workspace's own saved layout (panels, sizes, Quick/Advanced), restored when it is switched back to (SH-2). */
  studios?: Partial<Record<WorkspaceMode, StudioLayout>>
  /**
   * Saved Media tools recipes (Convert + Split/Trim merge). Profile-owned; never part of a project.
   * Shape is cleaned by `cleanMediaToolsRecipes` in shared/mediaTools.ts (kept untyped here to avoid a cycle).
   */
  mediaToolsRecipes?: unknown[]
  /**
   * Shortcut keymap overlay (UQ-3). Profile-owned; cleaned by `parseKeymapState` in shared/keymap.ts.
   * Absent = Default (Mirage). Never read from renderer localStorage after migration.
   */
  keymap?: KeymapState
  /**
   * Remembered Browser download / Extract & Convert options (UX-download-options-defaults-sticky).
   * Cleaned by `cleanBrowserDownload` in shared/extract.ts. Absent = Library on, Downloads off.
   */
  browserDownload?: BrowserDownloadPrefs
}

/** Per-profile sticky Browser download destination + optional convert format memory. */
export interface BrowserDownloadPrefs {
  keepFile: boolean
  library: boolean
  folderId: string | null
  format?: string
  quality?: OutputQuality
  maxSize?: number | null
}

export interface LibraryPrefs {
  view: 'grid' | 'table' | 'list'
  /** Thumbnail width in the grid (CSS pixels). */
  thumb: number
  sort: LibrarySort
  desc: boolean
  /** Grouping: by month (date sorts only), type, folder, favourites or tag. */
  groupBy: LibraryGroupBy
  /** Folders show what's in their subfolders too. */
  deep: boolean
}

export const DEFAULT_LIBRARY_PREFS: LibraryPrefs = { view: 'grid', thumb: 160, sort: 'imported', desc: true, groupBy: 'none', deep: true }

/** The listening volume's lowest setting; at or below it the preview is silent. */
export const MONITOR_MIN_DB = -40

export const DEFAULT_MODE_LAYOUT: ModeLayout = {
  sections: {},
  left: 420,
  right: 340,
  bottom: 170,
  hidden: { left: false, right: false, bottom: false }
}

/** Advanced layout per the VideoEditor board (1440x900): Library 300, Properties 340, timeline about 42 % of the height. */
export const DEFAULT_ADVANCED_LAYOUT: ModeLayout = { ...DEFAULT_MODE_LAYOUT, left: 300, right: 340, bottom: 360 }

export const DEFAULT_UI: UiPrefs = {
  mode: 'quick',
  startMode: 'last',
  quick: DEFAULT_MODE_LAYOUT,
  advanced: DEFAULT_ADVANCED_LAYOUT,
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
  /** Layouts saved from the designer. */
  layoutPresets?: LayoutPreset[]
  /** Overlay looks saved from the layer inspector. */
  layerPresets?: LayerPreset[]
  /** Text styles saved from the text inspector. */
  textPresets?: TextPreset[]
  exportPresets?: ExportPreset[]
  /** Export window view last used (3511c). Missing or unknown = Normal; older builds ignore it. */
  exportView?: 'normal' | 'advanced'
  /** Filter looks (one filter or several in order) saved from the effect editors. */
  filterPresets?: FilterPreset[]
  /** Library folder; unset uses the default (Documents, or the test data folder). */
  libraryDir?: string
  /**
   * Libraries this profile has opened (path, display name, last opened).
   * The active one is still `libraryDir`; missing folders stay listed until Locate or Remove.
   */
  knownLibraries?: KnownLibrary[]
  /** Background preparation of Library items; unset means Balanced. */
  preparation?: PrepPolicy
  /** Local media analysis of Library items: 'off', 'basic' (shots, loudness, silence) or 'smart' (adds model-based search). Unset means 'basic'. Older versions saved a boolean. */
  indexing?: IndexLevel
  /** Index protected items too, into their own encrypted index while unlocked; unset means yes. */
  indexProtected?: boolean
  /** "Sort new items automatically" (AI plan S2): set to the time it was switched on; only items imported after it are sorted. Unset means off. */
  sortNewSince?: string
  /** Assistant and model switches of this profile (AI plan 2.4). */
  ai?: AiSettings
  /** Default folders chosen in setup; unset ones keep the original places (inside the output folder, Documents). */
  folders?: {
    projects?: string
    convert?: string
    split?: string
    /** Where files saved from the Browser's "Media on this page" go; unset uses `Downloads` in the output folder. */
    extract?: string
    /** Offered when importing into the Library; nothing in them is imported until you choose to. */
    favorites?: string[]
  }
  /** Rolling project backups to keep (1-50); unset means 10. */
  backupKeep?: number
  /** Seconds after the last edit before the session autosave is written (5-600); unset means 60. */
  autosaveSeconds?: number
  /** New projects ask for a password of their own. */
  protectNewProjects?: boolean
  /**
   * Preferences → Security: lock open password-protected projects when the app locks.
   * Absent / true = ON (default for new and existing profiles). Explicit false = OFF.
   */
  lockOpenProjectsWhenAppLocks?: boolean
  /** What a new export does when its file exists; unset adds a number. */
  exportCollision?: 'number' | 'replace'
  /** First-run setup progress and choices (never passwords). */
  setup?: SetupState
  /** D11: background work, hide/restore and completion actions; absent = defaults. */
  background?: BackgroundSettings
}

export interface FilterPreset {
  id: string
  name: string
  steps: { name: FilterName; strength?: number }[]
}

/** Saved output choices from the Export dialog. */
export interface ExportPreset {
  id: string
  name: string
  format: ExportFormatId
  quality: OutputQuality
  resolution: Resolution
  fps: number
  /** Unset in presets saved before audio settings existed: the format's default. */
  audio?: AudioQuality
  /** HDR output; unset is SDR (presets saved before HDR export). */
  hdr?: HdrSettings | null
}

export interface TextPreset {
  id: string
  name: string
  style: TextStyle
}

/** A saved overlay look: placement and style, never a file. */
export interface LayerPreset {
  id: string
  name: string
  look: Pick<Layer, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'opacity' | 'fadeIn' | 'fadeOut' | 'shape' | 'preset' | 'blend'>
}

/**
 * A montage project. `media`, `audio`, `render`, `panels` and `seed` are the recipe the
 * arrangement is generated from; the arrangement itself is stored so reopening never reshuffles.
 */
export interface Project {
  version: 4
  media: MediaItem[]
  audio: AudioTrack[]
  render: RenderSettings
  panels: PanelConfig[]
  /** Seeds per-panel shuffles and random stagger so the preview matches the render. */
  seed: number
  arrangement: Arrangement
  /** Additional independent sequences (4846); `arrangement` is the primary one. Absent for projects with one timeline. */
  sequences?: Sequence[]
  /** Display name of the primary sequence (absent: "Sequence 1"). */
  mainSequenceName?: string
  /** Extra media: files used by overlay layers and backgrounds (not part of the montage's clips). */
  layerMedia?: MediaItem[]
  /**
   * Features this file needs (`KNOWN_FEATURES`). Builds that don't know one of them refuse to save
   * over the file. Older versions ignore it.
   */
  requires?: string[]
  /** App version that last saved the file (stamped by the main process on every save, PQ-2); informational, never gates anything. */
  writerVersion?: string
  /** DERIVED description of the content (`shared/projectKind.ts`), recomputed on load and save; never gates anything. Absent means video. */
  kinds?: ProjectKind[]
  /**
   * Optional music data (tracks, MIDI, instruments, plugin state, automation). Owned by the DAW
   * releases; until then it is an opaque section that every load, save, undo and workspace switch
   * keeps byte-for-byte.
   */
  music?: Record<string, unknown>
  /** Font files imported for texts (installed fonts are used by name and aren't listed). */
  fonts?: ImportedFont[]
  /** Free-text planning/production notes (`shared/montage/notes.ts`). Absent when empty; never exported into the video. */
  notes?: string
  /**
   * Optional Documents workspace block (`shared/documents/projectDocuments.ts`). Absent until the user
   * creates a text document; stamps `requires: documents-workspace`. Bodies ride project encryption when protected.
   */
  documents?: import('./documents/projectDocuments').ProjectDocumentsBlock
  /**
   * Optional game-audio project block (export-profile selection + defaults). Absent unless used;
   * see `gameMetadata.ts`. Older builds ignore it; this build stamps `requires: game-metadata` when present.
   */
  gameAudio?: GameAudioProject
  /**
   * Project default for panel entrance/exit recipes (M2; see `montage/panelMotion.ts`). Per-scene
   * `arrangement.scenes[].panelMotion` overrides this. Older builds ignore it.
   */
  panelMotion?: PanelMotionDefaults
  /**
   * Linked variations (VAR-core; `shared/variations/`): overlays on this master with per-item inherit/override.
   * Absent until the user creates a variation; stamps `requires: linked-variations`. Sealed with the project file.
   */
  variations?: import('./variations/model').VariationsBlock
  /**
   * Project branches (BRANCH-core; `shared/branches/`): named whole-document alternatives. The active branch is this
   * project itself; other branches keep their head here, inside the sealed file. Absent until a branch is created;
   * stamps `requires: project-branches`.
   */
  branches?: import('./branches/model').BranchesBlock
}

/** Text blocks for the export's hidden text window to draw into PNGs. */
export interface TextJob {
  id: number
  fonts: { family: string; size: number; data: Uint8Array }[]
  /** Families the blocks use; any that isn't available fails the job instead of drawing with a fallback. */
  families: string[]
  /** `scroll`: drawn by `drawScrollBlock` (a canvas larger than w × h). */
  items: { key: string; text: string; style: TextStyle; w: number; h: number; scale: number; scroll?: 'up' | 'left' }[]
}

export interface TextJobResult {
  id: number
  images?: { key: string; png: Uint8Array }[]
  missing?: string[]
  error?: string
}

/** Frames [from, from + count) of an n-frame loop of an overlay preset at w×h, for the export. */
export interface OverlayJob {
  id: number
  preset: OverlayPreset
  w: number
  h: number
  n: number
  from: number
  count: number
}

export interface OverlayJobResult {
  id: number
  /** Raw RGBA, straight alpha. */
  frames?: Uint8Array[]
  error?: string
}

/** A font file the project's texts use; `family` is the name texts refer to it by. */
export interface ImportedFont {
  family: string
  path: string
}

/** A file the live preview wants a proxy (small stand-in) for. */
export interface ProxyRequest {
  path: string
  /** 'audio': the sound of a video, for the preview's mixer. 'alpha': a GIF or video overlay with transparency, kept. */
  kind: MediaKind | 'audio' | 'alpha' | 'alphaMotion'
}

/** Proxies and their results are keyed by path, or `audio|path` / `alpha|path`. */
export const proxyKey = (r: ProxyRequest): string => (r.kind === 'audio' || r.kind === 'alpha' || r.kind === 'alphaMotion' ? `${r.kind}|${r.path}` : r.path)
export type ProxyResult = { path: string; file: string } | { path: string; error: string }

export type StorageKind = 'renderCache' | 'proxies' | 'thumbnails' | 'backups'

export interface StorageInfo {
  usage: Record<StorageKind | 'work', { bytes: number; files: number }>
  encrypted: boolean
}

export interface OpenedProject {
  project: Project
  filePath: string
  protection?: DomainRecord | null
  /** Why this build must not save over the file (made by a newer version); it opens read-only. */
  readOnly?: string
}

/** A project file with its own password that needs unlocking first. */
export interface LockedProjectFile {
  locked: { filePath: string; recovery: boolean }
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
  /** The estimate's stage (finer than `stage`) and how far through it the current video is, 0..1. */
  phase?: StageId
  phaseFraction?: number
  /** Seconds of rendering in this stage so far (pauses excluded). */
  phaseElapsed?: number
  /** Clock time the job is expected to finish (ms), once there is an estimate. */
  finishAt?: number | null
  /** Why the remaining time changed noticeably (encoder switch, resumed job…). */
  etaNote?: string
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

export const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff', '.jfif', '.heic', '.heif', '.avif', ...J2K_EXTS]
/** Photo formats the preview (Chromium) can't decode itself: shown through a JPEG proxy. */
export const PROXY_IMAGE_EXTS: readonly string[] = ['.heic', '.heif', '.tif', '.tiff', ...J2K_EXTS]
export const GIF_EXTS = ['.gif']
export const VIDEO_EXTS = ['.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.wmv', '.flv', '.mpg', '.mpeg', '.3gp', '.ts', '.mxf']
/** 3D models (glTF/GLB/OBJ). Imported as a library item, placed as a 3D overlay layer (see main/scene3dImport). */
export const MODEL3D_EXTS = ['.glb', '.gltf', '.obj'] as const
export const AUDIO_EXTS = ['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma']

export const FILTER_LABELS: Record<FilterName, string> = {
  none: 'None',
  contrastSharpen: 'Contrast + sharpen',
  colorBoost: 'Color boost',
  sepia: 'Sepia',
  invert: 'Inverted colors',
  vignette: 'Vignette',
  bwContrast: 'B&W high contrast',
  warm: 'Warm grade',
  cool: 'Cool grade',
  chromatic: 'Chromatic aberration',
  grain: 'Grain',
  softGlow: 'Soft glow'
}
