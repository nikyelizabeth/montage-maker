import type { BackgroundState } from '../shared/background'
import type { LibraryConformPreview } from '../shared/ingest/conform'
import type { EffectiveMusic, MusicCorrection } from '../shared/music/musicAnalysisStore'
import type { FitRequest, FitResult } from '../shared/music/fitToLengthRequest'
import type { PluginListResult, TrustedScanReply } from '../shared/plugins/scan'
import type { ProjectAdoption, ProjectAdoptionReply } from '../shared/projectLifetime'
import type {
  CloudAskResult,
  CloudConfig,
  CloudProviderId,
  CloudStatus,
  OpenAiCompatModelsResult,
  OpenAiCompatTestResult
} from '../shared/assistant/cloud'
import type { ChangeStatus, ChatExchange, ChatProject, ChatSummary, OpenChat } from '../shared/assistant/chats'
import type { PresetApplyResult, PresetListResult, WorkspacePreset } from '../shared/workspacePreset'
import type { AssistantGuidedResult, AssistantStatus, AssistantSuggestResult, ModelsProgress, ModelsResult, ModelsStatus } from '../shared/ai'
import type { LocalRuntimeKind } from '../shared/models'
import type { Scene3D } from '../shared/scene3d/types'
import { contextBridge, ipcRenderer, webFrame, webUtils } from 'electron'
import { insertPresetBridge } from './insertPresets'
import { fxPresetBridge } from './fxPresets'
import type { FolderCheck } from '../shared/setup'
import type { WindowInfo, WindowState } from '../shared/chrome'
import type { SystemStats } from '../shared/statusStrip'
import type { Appearance } from '../shared/appearance'
import type { PlayerProbe, PlayerTracks } from '../shared/player'
import type { PlayerActionRequest, PlayerActionResult } from '../shared/playerActions'
import type { Profile } from '../shared/profile'
import type { ProfileOp, ProfileRow } from '../shared/profileAdmin'
import type { ChooserTile } from '../shared/loginChooser'
import type { ProfilePrivacyInfo } from '../shared/privacy'
import type { AccountSettings, AddAccountMode } from '../shared/accounts'
import type { Intent, IntentResult } from '../shared/intents'
import type { ReplicaMessage } from '../shared/replica'
import type { UiIntent, UiMessage } from '../shared/uiSync'
import type { BrowserSnapshot } from '../shared/browser'
import type { BrowserMenuEvent } from '../shared/browserMenu'
import type { MonitorMessage, MonitorRef } from '../shared/monitors'
import type { PictureDisplayChoice, PictureOutputClock, PictureOutputOpenResult, PictureOutputState } from '../shared/pictureOutput'
import type { OverlayBurnIn, PictureOutputPrefs } from '../shared/pictureOutputOverlays'
import type { Fps } from '../shared/music/timebase'
import type { RecordOnSignalSettings } from '../shared/music/recordSafe'
import type {
  AppSettings,
  AudioTrack,
  LockedProjectFile,
  LockedSession,
  LockMode,
  MediaItem,
  OpenedProject,
  Project,
  ProxyRequest,
  ProxyResult,
  RelinkMatch,
  ScanPage,
  ScanProgress,
  ScanSummary,
  RetryPolicy,
  SecurityOptions,
  SecurityResult,
  SecurityState,
  SecurityLogEntry,
  AccessSettingsInput,
  SectionName,
  SessionData,
  StorageInfo,
  StorageKind,
  TextJob,
  TextJobResult,
  OverlayJob,
  OverlayJobResult,
  UnlockMethod,
  UnlockResult
} from '../shared/types'
import type { SnapshotInfo } from '../shared/snapshotTypes'
import type { MaintHealthSnapshot } from '../shared/maint'
import type { ExportRequest, ExportTargets } from '../shared/exportFormats'
import type { SmartCollection } from '../shared/smart'
import type {
  AutoLock,
  CollectResult,
  DomainRecord,
  DuplicateGroup,
  ImportProgress,
  LibraryOp,
  LibrarySnapshot,
  ModePlan,
  OpResult,
  PrepPolicy,
  TransferPlan,
  TransferProgress,
  BackupCheck,
  CopyProgress,
  TransferResult
} from '../shared/library'
import type { KnownLibrary, KnownLibraryView } from '../shared/knownLibraries'
import type { ConvertSettings } from '../shared/convert'
import type { InstallResult, UpdateSettings, UpdatesView, WhatsNew } from '../shared/updates'
import type { SplitEstimateReply, SplitSettings, SplitSource } from '../shared/split'
import type { Loudness } from '../shared/montage/audio'
import type { DeletePlan, DeleteResult } from '../shared/jobCleanup'
import type { ConvertRequestItem, EstimateReply, JobProblem, JobSummary, LibraryOutputChoice, RenderCheck, SampleReply } from '../shared/jobs'
import type {
  BenchmarkResult,
  BenchProgress,
  Budget,
  OutputQuality,
  PerformanceSettings,
  PerfSnapshot,
  PerfStatus
} from '../shared/perf'

/** A PIN/password as typed text or as bytes (a keypad or field that already reads bytes). */
type Secret = string | Uint8Array

/** IPC shapes for LA-1 local runtime discover/test (main validates loopback; never secrets). */
type LocalRuntimeDiscoverIpcResult =
  | { ok: true; kind: LocalRuntimeKind; baseUrl: string; models: Array<{ id: string; runtime: LocalRuntimeKind }> }
  | { ok: false; kind: LocalRuntimeKind; code: string; message: string; reason?: string }
type LocalRuntimeTestIpcResult =
  | { ok: true; kind: LocalRuntimeKind; baseUrl: string; status: number; modelCount: number }
  | { ok: false; kind: LocalRuntimeKind; code: string; message: string; reason?: string }
type BuiltinLlamaSnapshotIpc = { kind: 'llama-builtin'; running: boolean; baseUrl: string | null }

/**
 * Invokes a channel whose arguments at `secretAt` are secrets. Text is sent as raw UTF-8 bytes (NOT NFKC: main
 * normalises, so a pre-D10 vault still matches what was typed); null stays null. Every byte array sent, the
 * caller's own included, is zeroed once the call settles. Inlined here: this sandboxed preload imports no runtime code from shared.
 */
async function invokeSecret<T>(channel: string, args: unknown[], secretAt: number[]): Promise<T> {
  const wire = args.slice()
  const sent: Uint8Array[] = []
  for (const i of secretAt) {
    const v = wire[i]
    if (typeof v === 'string') {
      const b = new TextEncoder().encode(v)
      wire[i] = b
      sent.push(b)
    } else if (v instanceof Uint8Array) sent.push(v)
  }
  try {
    return (await ipcRenderer.invoke(channel, ...wire)) as T
  } finally {
    for (const b of sent) b.fill(0)
  }
}

function listen<T>(channel: string, cb: (v: T) => void): () => void {
  const listener = (_e: unknown, v: T): void => cb(v)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api = {
  /** Feature flags decided by the main process (the dev override lives there; a packaged build always reports the shipped defaults). */
  /** `testHooks` is true only in the unpackaged harness (MM_TEST_HOOKS=1 + isolated data); renderer harness globals install only then. */
  flags: (): Promise<{ musicStudio: boolean; liveStudio?: boolean; imageStudio?: boolean; testHooks?: boolean }> => ipcRenderer.invoke('flags:get'),
  /** Null while the settings are encrypted and the app is locked. */
  getSettings: (): Promise<AppSettings | null> => ipcRenderer.invoke('settings:get'),
  setSettings: (s: AppSettings): Promise<void> => ipcRenderer.invoke('settings:set', s),
  chooseOutputDir: (): Promise<string | null> => ipcRenderer.invoke('settings:chooseOutputDir'),
  /** Interface scale of this window (1: 100%). */
  setZoom: (factor: number): void => {
    webFrame.setZoomFactor(factor)
    void ipcRenderer.invoke('window:zoom', factor).catch(() => {})
  },
  /** Theme and accent (UI-1): the editor sends its profile's choice; every window reads and follows it. */
  appearance: {
    apply: (a: Appearance): Promise<Appearance> => ipcRenderer.invoke('appearance:apply', a),
    get: (): Promise<Appearance> => ipcRenderer.invoke('appearance:get'),
    onChanged: (cb: (a: Appearance) => void): (() => void) => listen('appearance:changed', cb)
  },
  /** Crash diagnostics (PQ-1): non-null once per launch when the previous run did not quit cleanly. */
  diagnostics: {
    previousRun: (): Promise<{ endedUncleanly: true; startedAt: string } | null> => ipcRenderer.invoke('diagnostics:previousRun'),
    /** Exact contents of the report (names, sizes, text) for review before saving. */
    bundlePreview: (feedback?: { note: string; workspace: string; screenshot: boolean }): Promise<{ name: string; bytes: number; text?: string; binary: boolean }[]> => ipcRenderer.invoke('diagnostics:bundlePreview', feedback),
    /** Asks where to save the previewed report as a .zip; null if cancelled. */
    bundleSave: (): Promise<string | null> => ipcRenderer.invoke('diagnostics:bundleSave')
  },
  /** CPU ticks and free disk bytes for the shared status strip (numbers only). */
  system: {
    stats: (): Promise<SystemStats> => ipcRenderer.invoke('system:stats')
  },
  /** The editor window's chrome:static facts, fullscreen toggle (F11 / Exit fullscreen) and state changes. */
  window: {
    info: (): Promise<WindowInfo> => ipcRenderer.invoke('window:info'),
    toggleFullscreen: (): Promise<boolean> => ipcRenderer.invoke('window:fullscreen'),
    onState: (cb: (s: WindowState) => void): (() => void) => listen('window:state', cb),
    /** A command chosen in the macOS native menu (never fires elsewhere). */
    onMenuCommand: (cb: (id: string) => void): (() => void) => listen('menu:command', cb)
  },
  /** Generates (once) the demo project's sample media and returns its folder. */
  demo: {
    prepare: (): Promise<{ dir: string; files: string[] }> => ipcRenderer.invoke('demo:prepare')
  },
  setup: {
    checkFolder: (dir: string): Promise<FolderCheck> => ipcRenderer.invoke('setup:checkFolder', dir),
    pickFolder: (title: string, current: string | null): Promise<string | null> => ipcRenderer.invoke('setup:pickFolder', title, current),
    info: (): Promise<{ workDir: string; documents: string; libraryDir: string }> => ipcRenderer.invoke('setup:info')
  },

  getSession: (): Promise<SessionData | LockedSession | null> => ipcRenderer.invoke('session:get'),
  setSession: (s: SessionData): Promise<void> => ipcRenderer.invoke('session:set', s),
  /** The autosaved project has its own password. */
  unlockSession: (password: Secret): Promise<SessionData | LockedSession | { error: string } | null> => invokeSecret('session:unlock', [password], [0]),
  recoverSession: (recoveryKey: string, next: Secret): Promise<SessionData | LockedSession | { error: string } | null> =>
    invokeSecret('session:recover', [recoveryKey, next], [1]),

  pickFiles: (kind: 'media' | 'audio' | 'sampleRelink' | 'watermark' | 'lut'): Promise<string[]> => ipcRenderer.invoke('media:pickFiles', kind),
  pickFolder: (): Promise<string[]> => ipcRenderer.invoke('media:pickFolder'),
  startScan: (paths: string[], recursive: boolean): Promise<number> => ipcRenderer.invoke('scan:start', paths, recursive),
  cancelScan: (scanId: number): Promise<void> => ipcRenderer.invoke('scan:cancel', scanId),
  onScanProgress: (cb: (p: ScanProgress) => void): (() => void) => listen('scan:progress', cb),
  onScanPage: (cb: (p: ScanPage) => void): (() => void) => listen('scan:page', cb),
  onScanDone: (cb: (p: ScanSummary) => void): (() => void) => listen('scan:done', cb),
  thumbnail: (file: string): Promise<string | null> => ipcRenderer.invoke('media:thumbnail', file),
  frameStrip: (file: string, duration: number): Promise<string | null> => ipcRenderer.invoke('media:frameStrip', file, duration),
  setThumbnail: (file: string, image: Uint8Array, sourceProtected: boolean): Promise<string | null> => ipcRenderer.invoke('media:setThumbnail', file, image, sourceProtected),
  setThumbnailFromFile: (file: string): Promise<boolean> => ipcRenderer.invoke('media:setThumbnailFromFile', file),
  resetThumbnail: (file: string): Promise<void> => ipcRenderer.invoke('media:resetThumbnail', file),
  pickPicture: (): Promise<string | null> => ipcRenderer.invoke('media:pickPicture'),
  projectCover: (project: string): Promise<string | null> => ipcRenderer.invoke('cover:project', project),
  setProjectCover: (project: string, image: Uint8Array, sourceProtected: boolean): Promise<string | null> => ipcRenderer.invoke('cover:setProject', project, image, sourceProtected),
  resetProjectCover: (project: string): Promise<void> => ipcRenderer.invoke('cover:resetProject', project),
  embedCover: (file: string, image: Uint8Array, sourceProtected: boolean): Promise<void> => ipcRenderer.invoke('cover:embed', file, image, sourceProtected),
  /** Home card preview (side cache; never inside the project file). */
  projectPreview: (
    project: string,
    mode?: 'video' | 'music' | 'combined'
  ): Promise<{ kind: 'video' | 'music' | 'combined'; stillUrl: string | null; playUrl: string | null; locked: boolean; videoClipId?: string | null }> =>
    ipcRenderer.invoke('homePreview:resolve', project, mode),
  refreshProjectPreview: (project: string, mode?: 'video' | 'music' | 'combined'): Promise<void> =>
    ipcRenderer.invoke('homePreview:refresh', project, mode),
  captureMusicHomePreview: (project: string): Promise<void> => ipcRenderer.invoke('homePreview:captureMusic', project),
  deleteProjectPreview: (project: string): Promise<void> => ipcRenderer.invoke('homePreview:delete', project),
  /** True while planning/QUIET exists (soak); Home must not hover-play. */
  homePreviewQuiet: (): Promise<boolean> => ipcRenderer.invoke('homePreview:quiet'),
  /** Home custom background: pick/store under sealed thumbs; read as data URL; never for login/lock. */
  homeBgPick: (source: 'computer' | 'library'): Promise<{ ok: true; cacheKey: string; source: 'computer' | 'library' } | { ok: false; error?: string }> =>
    ipcRenderer.invoke('homeBg:pick', source),
  homeBgRead: (cacheKey: string): Promise<string | null> => ipcRenderer.invoke('homeBg:read', cacheKey),
  homeBgDelete: (cacheKey: string): Promise<void> => ipcRenderer.invoke('homeBg:delete', cacheKey),
  homeBgClearAll: (): Promise<void> => ipcRenderer.invoke('homeBg:clearAll'),
  saveCapture: (image: Uint8Array): Promise<string | null> => ipcRenderer.invoke('media:saveCapture', image),
  saveNotesText: (text: string): Promise<string | null> => ipcRenderer.invoke('notes:saveText', text),
  saveMarkerList:(kind: 'csv' | 'txt', text: string): Promise<string | null> => ipcRenderer.invoke('markers:saveList', kind, text),
  findMissing: (paths: string[]): Promise<string[]> => ipcRenderer.invoke('media:findMissing', paths),
  findStillGifs: (paths: string[]): Promise<string[]> => ipcRenderer.invoke('media:findStillGifs', paths),
  relink: (items: { id: string; path: string; size?: number }[]): Promise<RelinkMatch[] | null> =>
    ipcRenderer.invoke('media:relink', items),
  pathForFile: (file: File): string => webUtils.getPathForFile(file),

  /** With `filePath` (and not `plain`) saves straight to it; otherwise asks where. */
  saveProject: (p: Project, opts: { plain?: boolean; filePath?: string | null; protection?: DomainRecord | null; name?: string | null } = {}): Promise<string | null> =>
    ipcRenderer.invoke('project:save', p, opts),
  openProject: (): Promise<OpenedProject | LockedProjectFile | null> => ipcRenderer.invoke('project:open'),
  openRecent: (file: string): Promise<OpenedProject | LockedProjectFile | { error: string; gone?: boolean }> => ipcRenderer.invoke('project:openRecent', file),
  listBackups: (file: string): Promise<{ name: string; time: number; bytes: number; sealed: boolean }[] | { error: string }> =>
    ipcRenderer.invoke('project:listBackups', file),
  restoreBackup: (file: string, name: string): Promise<{ filePath: string } | { error: string }> =>
    ipcRenderer.invoke('project:restoreBackup', file, name),
  /** Snapshots of the open project (named versions and automatic history). */
  snapshots: {
    list: (file: string): Promise<SnapshotInfo[] | { error: string }> => ipcRenderer.invoke('project:snapshots:list', file),
    create: (file: string, label: string): Promise<SnapshotInfo | { error: string }> => ipcRenderer.invoke('project:snapshots:create', file, label),
    restore: (file: string, id: string): Promise<SnapshotInfo | { error: string }> => ipcRenderer.invoke('project:snapshots:restore', file, id)
  },
  /** Projects with their own password. */
  project: {
    /** Ephemeral document adoption only; conveys no media/key access or MIDI recording enablement. */
    adopt: (request: ProjectAdoption): Promise<ProjectAdoptionReply> => ipcRenderer.invoke('project:adopt', request),
    audioOriginals: (domain: string | null): Promise<{ source: string; ref: string; hash: string; removedAt?: number }[]> => ipcRenderer.invoke('audio:protection:originals', domain),
    audioMigrationFailure: (domain: string | null): Promise<string | null> => ipcRenderer.invoke('audio:protection:failure', domain),
    pendingAudioProjects: (domain: string | null): Promise<number> => ipcRenderer.invoke('audio:protection:pending', domain),
    showAudioOriginal: (domain: string | null, index: number): Promise<void> => ipcRenderer.invoke('audio:protection:showOriginal', domain, index),
    removeAudioOriginals: (domain: string | null): Promise<{ removed: string[]; retained: string[] }> => ipcRenderer.invoke('audio:protection:removeOriginals', domain),
    unlockFile: (file: string, password: Secret): Promise<OpenedProject | { error: string }> => invokeSecret('project:unlockFile', [file, password], [1]),
    recoverFile: (file: string, recoveryKey: string, next: Secret): Promise<OpenedProject | { error: string }> =>
      invokeSecret('project:recoverFile', [file, recoveryKey, next], [2]),
    protect: (password: Secret, recovery: boolean, filePath: string | null): Promise<{ record: DomainRecord; recoveryKey?: string }> =>
      invokeSecret('project:protect', [password, recovery, filePath], [0]),
    unprotect: (record: DomainRecord, password: Secret, filePath: string | null): Promise<{ ok: true } | { error: string }> =>
      invokeSecret('project:unprotect', [record, password, filePath], [1]),
    forget: (id: string): Promise<void> => ipcRenderer.invoke('project:forget', id),
    changePassword: (record: DomainRecord, current: Secret, next: Secret, filePath: string | null): Promise<{ record: DomainRecord } | { error: string }> =>
      invokeSecret('project:changePassword', [record, current, next, filePath], [1, 2]),
    newRecoveryKey: (record: DomainRecord, filePath: string | null): Promise<{ record: DomainRecord; recoveryKey: string }> =>
      ipcRenderer.invoke('project:newRecoveryKey', record, filePath),
    lock: (id: string): Promise<void> => ipcRenderer.invoke('project:lock', id),
    /** Saves the project to its file, then renames that file (same folder). */
    rename: (
      file: string,
      name: string,
      p: Project,
      protection: DomainRecord | null
    ): Promise<{ filePath: string } | { error: string; suggestion?: string }> => ipcRenderer.invoke('project:rename', file, name, p, protection),
    /** Main asks for the latest autosave before it drops a project key; answer with `flushed`. */
    onFlush: (cb: () => void): (() => void) => listen('project:flush', cb),
    flushed: (s: SessionData | null): Promise<void> => ipcRenderer.invoke('project:flushed', s),
    onLocked: (cb: (ids: string[]) => void): (() => void) => listen('project:locked', cb)
  },
  preview: {
    /** Proxies that are ready now (null = not yet); missing ones are made and reported through onProxy. */
    proxies: (items: ProxyRequest[], priority: 'interactive' | 'background'): Promise<Record<string, string | null>> =>
      ipcRenderer.invoke('preview:proxies', items, priority),
    /** The ready preview copy of a video or GIF, or null; never starts making one (hover previews). */
    peekProxy: (item: ProxyRequest): Promise<string | null> => ipcRenderer.invoke('preview:peekProxy', item),
    waveform: (file: string): Promise<Uint8Array | null> => ipcRenderer.invoke('preview:waveform', file),
    /** Mixes the project's sound in the work folder and measures its loudness (for normalization in the preview). */
    measureLoudness: (p: Project): Promise<Loudness | { error: string }> => ipcRenderer.invoke('audio:measure', p),
    /** CE-clip-normalize: integrated LUFS of a trimmed source window (before clip gain / EQ / gate). */
    measureClipLoudness: (p: {
      path: string
      in?: number
      duration: number
    }): Promise<{ lufs: number | null } | { error: string }> => ipcRenderer.invoke('audio:measureClip', p),
    /** Reads overlay files (size, length, transparency). */
    overlayFiles: (paths: string[]): Promise<{ items: MediaItem[]; failed: string[]; models: { path: string; name: string; scene: Scene3D; notes: string[] }[]; problems: string[] }> => ipcRenderer.invoke('layers:probe', paths),
    onProxy: (cb: (r: ProxyResult) => void): (() => void) => listen('preview:proxy', cb)
  },
  sampler: {
    openPatch: (): Promise<{ name: string; dir: string; sfz: boolean; text: string } | { error: string } | null> => ipcRenderer.invoke('sampler:openPatch'),
    resolveSample: (dir: string, sample: string): Promise<string | null> => ipcRenderer.invoke('sampler:resolveSample', dir, sample),
    savePatch: (suggested: string, text: string): Promise<{ ok: true; name: string } | null> => ipcRenderer.invoke('sampler:savePatch', suggested, text)
  },
  /** COLOUR-SF12: save a baked grade .cube (dialog write only; body built in shared/colour). */
  colour: {
    exportLut: (suggested: string, text: string): Promise<{ ok: true; name: string } | null> =>
      ipcRenderer.invoke('colour:exportLut', suggested, text)
  },
  text: {
    /** Asks for font files; returns their paths. */
    pickFonts: (): Promise<string[]> => ipcRenderer.invoke('fonts:pick'),
    readFont: (file: string): Promise<Uint8Array | null> => ipcRenderer.invoke('fonts:read', file),
    /** Asks for a script (.txt) or subtitle (.srt) file and returns its text. */
    openScript: (kind: 'txt' | 'srt'): Promise<{ name: string; text: string } | { error: string } | null> => ipcRenderer.invoke('text:openScript', kind),
    /** K9: the speech transcript of a Library item as SRT (not for protected items). */
    captionSources: (ids: string[]): Promise<Record<string, string>> => ipcRenderer.invoke('text:captionSources', ids),
    captionsFromAsset: (id: string): Promise<{ srt: string; name: string; source: string; lang: string; by: string } | { error: string }> =>
      ipcRenderer.invoke('text:captionsFromAsset', id),
    /** CA-text-edit: the transcript segments of a Library item (not for protected items). */
    transcriptSegments: (id: string): Promise<{ segments: { start: number; end: number; text: string }[]; name: string; lang: string; by: string } | { error: string }> =>
      ipcRenderer.invoke('text:transcriptSegments', id),
    /** K9: saves captions as .srt or .vtt where the user picks. */
    saveSubtitles: (suggested: string, kind: 'srt' | 'vtt', text: string): Promise<{ ok: true; name: string } | null> =>
      ipcRenderer.invoke('text:saveSubtitles', suggested, kind, text)
  },
  /** Used only by the hidden window that draws texts for exports. */
  textWorker: {
    onJob: (cb: (job: TextJob) => void): (() => void) => listen('text:job', cb),
    done: (r: TextJobResult): void => ipcRenderer.send('text:done', r),
    ready: (): void => ipcRenderer.send('text:ready'),
    onOverlay: (cb: (job: OverlayJob) => void): (() => void) => listen('overlay:job', cb),
    overlayDone: (r: OverlayJobResult): void => ipcRenderer.send('overlay:done', r)
  },
  updates: {
    get: (): Promise<UpdatesView> => ipcRenderer.invoke('updates:get'),
    check: (): Promise<UpdatesView> => ipcRenderer.invoke('updates:check'),
    setSettings: (patch: Partial<UpdateSettings>): Promise<UpdatesView> => ipcRenderer.invoke('updates:setSettings', patch),
    snooze: (): Promise<UpdatesView> => ipcRenderer.invoke('updates:snooze'),
    whatsNew: (): Promise<WhatsNew | null> => ipcRenderer.invoke('updates:whatsNew'),
    download: (): Promise<UpdatesView> => ipcRenderer.invoke('updates:download'),
    cancelDownload: (): Promise<UpdatesView> => ipcRenderer.invoke('updates:cancelDownload'),
    setInstallOnQuit: (on: boolean): Promise<UpdatesView> => ipcRenderer.invoke('updates:setInstallOnQuit', on),
    install: (unsavedWork: boolean, confirmOthers = false): Promise<InstallResult> => ipcRenderer.invoke('updates:install', unsavedWork, confirmOthers),
    installPrevious: (version: string, unsavedWork: boolean, confirmOthers = false): Promise<InstallResult> =>
      ipcRenderer.invoke('updates:installPrevious', version, unsavedWork, confirmOthers),
    installWhenClosed: (on: boolean): Promise<UpdatesView> => ipcRenderer.invoke('updates:installWhenClosed', on),
    reportUnsaved: (unsaved: boolean): Promise<void> => ipcRenderer.invoke('updates:reportUnsaved', unsaved),
    verifySaved: (file: string, media: number, audio: number): Promise<boolean> => ipcRenderer.invoke('updates:verifySaved', file, media, audio),
    openReleases: (): Promise<void> => ipcRenderer.invoke('updates:openReleases'),
    onChanged: (cb: (v: UpdatesView) => void): (() => void) => listen('updates:changed', cb)
  },
  storage: {
    info: (): Promise<StorageInfo> => ipcRenderer.invoke('storage:info'),
    clear: (kind: StorageKind): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('storage:clear', kind)
  },
  /** Maintenance centre (Settings → Maintenance): health + confirm-gated repairs. */
  maint: {
    health: (): Promise<MaintHealthSnapshot> => ipcRenderer.invoke('maint:health'),
    repair: (
      id: string,
      confirmed: boolean
    ): Promise<{ ok: boolean; error?: string; pruned?: string[] }> => ipcRenderer.invoke('maint:repair', id, confirmed),
    openReport: (filePath: string): Promise<string> => ipcRenderer.invoke('maint:openReport', filePath)
  },
  onProjectLoaded: (cb: (p: OpenedProject | LockedProjectFile) => void): (() => void) => listen('project:loaded', cb),

  checkRender: (p: Project): Promise<RenderCheck> => ipcRenderer.invoke('render:check', p),
  /** `protectedBy`: the project's own password id; the job's copy of the project is then saved sealed. */
  addRenderJob: (
    p: Project,
    skippedInputs: string[],
    request?: ExportRequest,
    protectedBy?: string | null,
    projectFile?: string | null,
    library?: LibraryOutputChoice | null
  ): Promise<string> => ipcRenderer.invoke('jobs:addRender', p, skippedInputs, request ?? null, protectedBy ?? null, projectFile ?? null, library ?? null),
  exportTargets: (p: Project, request: ExportRequest): Promise<ExportTargets> => ipcRenderer.invoke('export:targets', p, request),
  /** Timeline interchange: main asks where to save (.otio / .xml / .fcpxml / .edl) and refuses protected projects. */
  exportTimeline: (p: Project, protectedBy: string | null, name: string, preferred?: 'otio' | 'edl' | 'fcpxml' | 'fcpx'): Promise<unknown> =>
    ipcRenderer.invoke('interchange:export', p, protectedBy, name, preferred ?? null),
  /** Timeline interchange import: open dialog, parse, apply; refuses protected projects. */
  importTimeline: (p: Project, protectedBy: string | null): Promise<unknown> => ipcRenderer.invoke('interchange:import', p, protectedBy),
  /** Editors found on this computer (ids and names only). */
  timelineApps: (): Promise<unknown> => ipcRenderer.invoke('interchange:apps'),
  /** Saves the timeline for one of `timelineApps`, starts it and shows the file. */
  sendTimeline: (p: Project, protectedBy: string | null, name: string, appId: string): Promise<unknown> =>
    ipcRenderer.invoke('interchange:send', p, protectedBy, name, appId),
  /** Verified card offload (main picks folders, copies read-only from the card, verifies, reports). */
  ingestPick: (kind: 'source' | 'dest'): Promise<unknown> => ipcRenderer.invoke('ingest:pick', kind),
  ingestRun: (req: { source: string; destinations: string[]; organise?: string; camera?: string | null }, protectedBy: string | null): Promise<unknown> =>
    ipcRenderer.invoke('ingest:run', req, protectedBy),
  ingestCancel: (): Promise<void> => ipcRenderer.invoke('ingest:cancel'),
  ingestEject: (): Promise<unknown> => ipcRenderer.invoke('ingest:eject'),
  /** Clip sync (camera clips + recorder audio). Main picks the files; the window gets ids and names only. */
  ingestSyncPick: (kind: 'video' | 'recorder'): Promise<unknown> => ipcRenderer.invoke('ingest:syncPick', kind),
  ingestSync: (): Promise<unknown> => ipcRenderer.invoke('ingest:sync'),
  ingestSyncCancel: (): Promise<void> => ipcRenderer.invoke('ingest:syncCancel'),
  onIngestProgress: (cb: (p: { file: string; doneFiles: number; totalFiles: number; doneBytes: number; totalBytes: number }) => void): (() => void) =>
    listen('ingest:progress', cb),
  estimateExport: (p: Project, request: ExportRequest | null, token: number): Promise<EstimateReply> => ipcRenderer.invoke('estimate:run', p, request, token),
  sampleExport: (p: Project, request: ExportRequest | null): Promise<SampleReply> => ipcRenderer.invoke('estimate:sample', p, request),
  cancelSample: (): Promise<void> => ipcRenderer.invoke('estimate:cancelSample'),
  onSampleProgress: (cb: (p: { step: string; fraction: number }) => void): (() => void) => listen('estimate:sampleProgress', cb),

  jobs: {
    addConvert: (
      items: ConvertRequestItem[],
      settings: ConvertSettings,
      sample: number | null,
      library?: LibraryOutputChoice | null
    ): Promise<{ ok: boolean; error?: string; id?: string; count?: number }> =>
      ipcRenderer.invoke('jobs:addConvert', items, settings, sample, library ?? null),
    chooseDestination: (): Promise<string | null> => ipcRenderer.invoke('convert:chooseDestination'),
    list: (): Promise<JobSummary[]> => ipcRenderer.invoke('jobs:list'),
    problems: (id: string): Promise<JobProblem[]> => ipcRenderer.invoke('jobs:problems', id),
    outputs: (id: string): Promise<{ src: string; out: string }[]> => ipcRenderer.invoke('jobs:outputs', id),
    pause: (id: string): Promise<void> => ipcRenderer.invoke('jobs:pause', id),
    resume: (id: string): Promise<void> => ipcRenderer.invoke('jobs:resume', id),
    cancel: (id: string): Promise<void> => ipcRenderer.invoke('jobs:cancel', id),
    retry: (id: string): Promise<void> => ipcRenderer.invoke('jobs:retry', id),
    remove: (id: string): Promise<void> => ipcRenderer.invoke('jobs:remove', id),
    removeMany: (ids: string[]): Promise<number> => ipcRenderer.invoke('jobs:removeMany', ids),
    archive: (ids: string[], on: boolean): Promise<number> => ipcRenderer.invoke('jobs:archive', ids, on),
    archiveAllFinished: (): Promise<number> => ipcRenderer.invoke('jobs:archiveAllFinished'),
    clearArchive: (): Promise<number> => ipcRenderer.invoke('jobs:clearArchive'),
    deletePlan: (ids: string[]): Promise<DeletePlan> => ipcRenderer.invoke('jobs:deletePlan', ids),
    /** `permanentPaths`: files the user agreed to delete for good because the Recycle Bin didn't take them. */
    deleteOutputs: (ids: string[], permanentPaths: string[] = []): Promise<DeleteResult> => ipcRenderer.invoke('jobs:deleteOutputs', ids, permanentPaths),
    continueOnCpu: (id: string): Promise<void> => ipcRenderer.invoke('jobs:continueOnCpu', id),
    changeOutputDir: (id: string): Promise<string | null> => ipcRenderer.invoke('jobs:changeOutputDir', id),
    onChanged: (cb: (s: JobSummary[]) => void): (() => void) => listen('jobs:changed', cb)
  },

  /** D11: hide to the tray while jobs run, and what happens when everything has finished. */
  background: {
    state: (): Promise<BackgroundState & { tray: boolean }> => ipcRenderer.invoke('bg:state'),
    hide: (alsoLock: boolean): Promise<{ ok: boolean; reason?: string; minimized?: boolean }> => ipcRenderer.invoke('bg:hide', alsoLock),
    arm: (action: 'nothing' | 'quit' | 'sleep'): Promise<void> => ipcRenderer.invoke('bg:arm', action),
    onChanged: (cb: (s: BackgroundState) => void): (() => void) => listen('bg:changed', cb),
    onShowJobs: (cb: () => void): (() => void) => listen('bg:showJobs', cb),
    onShowLibrary: (cb: () => void): (() => void) => listen('bg:showLibrary', cb)
  },

  split: {
    pick: (): Promise<string | null> => ipcRenderer.invoke('split:pick'),
    chooseDir: (): Promise<string | null> => ipcRenderer.invoke('split:chooseDir'),
    probe: (file: string): Promise<{ source: SplitSource } | { error: string }> => ipcRenderer.invoke('split:probe', file),
    /** One at a time per window: a newer request makes the older one reply `stale`. */
    estimate: (file: string, s: SplitSettings, token: number): Promise<SplitEstimateReply> => ipcRenderer.invoke('split:estimate', file, s, token),
    add: (file: string, s: SplitSettings, library?: LibraryOutputChoice | null): Promise<{ ok: boolean; error?: string; id?: string }> =>
      ipcRenderer.invoke('jobs:addSplit', file, s, library ?? null)
  },

  perf: {
    hardware: (): Promise<PerfSnapshot> => ipcRenderer.invoke('perf:hardware'),
    retest: (): Promise<void> => ipcRenderer.invoke('perf:retest'),
    preview: (p: PerformanceSettings): Promise<Budget> => ipcRenderer.invoke('perf:preview', p),
    status: (): Promise<PerfStatus> => ipcRenderer.invoke('perf:status'),
    onChanged: (cb: (s: PerfSnapshot) => void): (() => void) => listen('perf:changed', cb),
    runBenchmark: (quality: OutputQuality): Promise<BenchmarkResult> => ipcRenderer.invoke('bench:run', quality),
    cancelBenchmark: (): Promise<void> => ipcRenderer.invoke('bench:cancel'),
    lastBenchmark: (): Promise<BenchmarkResult | null> => ipcRenderer.invoke('bench:last'),
    benchmarkProgress: (): Promise<BenchProgress> => ipcRenderer.invoke('bench:progress'),
    onBenchmarkProgress: (cb: (p: BenchProgress) => void): (() => void) => listen('bench:progress', cb)
  },

  /** Assistant (one assistant, many chats). The renderer sends the question and its own project digest; main talks to the model. */
  assistant: {
    status: (): Promise<AssistantStatus> => ipcRenderer.invoke('assistant:status'),
    /** The answer plus an optional batch, to be dry-run by the editor. `chatId` selects the earlier turns main sends along. `repair` sends codes of what failed. */
    suggest: (chatId: string | null, question: string, digest?: string): Promise<AssistantSuggestResult> => ipcRenderer.invoke('assistant:suggest', chatId, question, digest),
    repair: (findings: unknown): Promise<AssistantSuggestResult> => ipcRenderer.invoke('assistant:repair', findings),
    /** Guided creation: the model's style JSON for a request (sanitized in main); the window builds the plan. */
    guidedStyle: (request: string): Promise<AssistantGuidedResult> => ipcRenderer.invoke('assistant:guidedStyle', request),
    /** Loudness numbers (LUFS, peak) of Library items for the pre-export check; open areas only. */
    loudness: (ids: string[]): Promise<Record<string, { lufs: number | null; peak: number | null; silent?: boolean }>> => ipcRenderer.invoke('library:loudness', ids),
    finish: (): Promise<void> => ipcRenderer.invoke('assistant:finish'),
    cancel: (): Promise<void> => ipcRenderer.invoke('assistant:cancel'),
    clear: (): Promise<void> => ipcRenderer.invoke('assistant:clear')
  },
  /** Assistant chats of this profile (stored in main, encrypted when encryption is on). */
  chats: {
    list: (query?: string): Promise<ChatSummary[]> => ipcRenderer.invoke('chats:list', query),
    create: (project?: ChatProject): Promise<string | null> => ipcRenderer.invoke('chats:create', project),
    open: (id: string): Promise<OpenChat | null> => ipcRenderer.invoke('chats:open', id),
    rename: (id: string, title: string): Promise<void> => ipcRenderer.invoke('chats:rename', id, title),
    remove: (id: string): Promise<void> => ipcRenderer.invoke('chats:remove', id),
    append: (id: string, ex: ChatExchange): Promise<{ user: number; assistant: number } | null> => ipcRenderer.invoke('chats:append', id, ex),
    setChange: (id: string, msgId: number, status: ChangeStatus): Promise<void> => ipcRenderer.invoke('chats:setChange', id, msgId, status)
  },
  /** Optional online assistant (L7). Every `ask` opens a confirmation in the main process showing the exact text; the key is write-only. */
  cloud: {
    status: (): Promise<CloudStatus> => ipcRenderer.invoke('cloud:status'),
    setEnabled: (on: boolean): Promise<boolean> => ipcRenderer.invoke('cloud:setEnabled', on),
    saveKey: (config: CloudConfig, key: string): Promise<{ ok: true } | { ok: false; error: string }> => ipcRenderer.invoke('cloud:saveKey', config, key),
    /** Omit provider to clear every key; pass a CloudProviderId to revoke that provider only. */
    removeKey: (provider?: CloudProviderId): Promise<void> => ipcRenderer.invoke('cloud:removeKey', provider),
    /** Saved provider ids for this profile (never keys). */
    listProviders: (): Promise<CloudProviderId[]> => ipcRenderer.invoke('cloud:listProviders'),
    /** Opt-in OpenAI-compatible connection test (SSRF policy in main). Paste key optional when one is already sealed. */
    testOpenAiCompatible: (opts: {
      optIn: boolean
      baseUrl?: string
      key?: string
    }): Promise<OpenAiCompatTestResult> => ipcRenderer.invoke('cloud:testOpenAiCompatible', opts),
    /** Opt-in OpenAI-compatible model list (per-profile cache in main; never keys). */
    listOpenAiModels: (opts: {
      optIn: boolean
      refresh?: boolean
      baseUrl?: string
      key?: string
    }): Promise<OpenAiCompatModelsResult> => ipcRenderer.invoke('cloud:listOpenAiModels', opts),
    ask: (question: string, digest?: string): Promise<CloudAskResult> => ipcRenderer.invoke('cloud:ask', question, digest)
  },
  /** Downloadable models (AI plan 2.3). Downloading and removing need the owner/administrator capability, checked in main. */
  models: {
    status: (): Promise<ModelsStatus> => ipcRenderer.invoke('models:status'),
    download: (id: string): Promise<ModelsResult> => ipcRenderer.invoke('models:download', id),
    cancel: (id: string): Promise<ModelsResult> => ipcRenderer.invoke('models:cancel', id),
    remove: (id: string): Promise<ModelsResult> => ipcRenderer.invoke('models:remove', id),
    onProgress: (cb: (p: ModelsProgress) => void): (() => void) => listen('models:progress', cb),
    /**
     * LA-1 opt-in Ollama + LM Studio discover (loopback only in main). Requires optIn: true from an explicit UI action.
     * Model manager remains the single catalogue — this never installs or replaces catalogue rows.
     */
    discoverLocalRuntimes: (opts: { optIn: boolean }): Promise<{
      ollama: LocalRuntimeDiscoverIpcResult
      lmstudio: LocalRuntimeDiscoverIpcResult
    }> => ipcRenderer.invoke('localRuntime:discover', opts),
    /** Opt-in connection test for one local runtime (loopback policy in main). */
    testLocalRuntime: (opts: {
      kind: LocalRuntimeKind
      optIn: boolean
      baseUrl?: string
    }): Promise<LocalRuntimeTestIpcResult> => ipcRenderer.invoke('localRuntime:test', opts),
    /** Built-in llama-server snapshot (never starts the process; never returns the bearer key). */
    builtinLlamaSnapshot: (): Promise<BuiltinLlamaSnapshotIpc> => ipcRenderer.invoke('localRuntime:builtinSnapshot')
  },

  /**
   * Optional sound packs (REACH-03 / SOUND-PACKS). Renderer never passes write roots.
   * `listLoops` feeds the Loop browser; remote download stays disabled in main until pins + URL exist.
   */
  soundPacks: {
    list: (): Promise<{ ok: true; packs: Array<{ id: string; displayName: string; version: string; state: string; licenceSummary: string; tags: string[]; installedVersion: string | null }>; rootLabel: string; remoteEnabled: boolean } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('soundPacks:list'),
    listLoops: (): Promise<{ ok: true; loops: Array<{ id: string; title: string; src: string; tags: string[]; packId?: string; licenceId?: string; durationSec?: number; bpm?: number }> } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('soundPacks:listLoops'),
    setRoot: (): Promise<{ ok: true; packs: Array<{ id: string; displayName: string; version: string; state: string; licenceSummary: string; tags: string[]; installedVersion: string | null }>; rootLabel: string; remoteEnabled: boolean } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('soundPacks:setRoot'),
    install: (packId: string): Promise<{ ok: true; record?: unknown } | { ok: false; reason: string }> => ipcRenderer.invoke('soundPacks:install', packId),
    cancel: (): Promise<{ ok: true } | { ok: false; reason: string }> => ipcRenderer.invoke('soundPacks:cancel'),
    verify: (packId: string): Promise<{ ok: true; record?: unknown } | { ok: false; reason: string }> => ipcRenderer.invoke('soundPacks:verify', packId),
    remove: (packId: string, confirmed: boolean): Promise<{ ok: true } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('soundPacks:remove', packId, confirmed),
    onProgress: (cb: (p: { jobId: string; packId: string; phase: string; bytesReceived?: number; bytesTotal?: number; reason?: string }) => void): (() => void) =>
      listen('soundPacks:progress', cb)
  },

  profile: {
    get: (): Promise<Profile> => ipcRenderer.invoke('profile:get'),
    set: (patch: Partial<Profile>): Promise<Profile> => ipcRenderer.invoke('profile:set', patch),
    setup: (): Promise<{ ok: true; id: string; backupDir: string } | { ok: false; error: string }> => ipcRenderer.invoke('profile:setup'),
    signOutInfo: (): Promise<{ available: boolean; work: 'none' | 'unprotected' | 'protected'; guest: boolean }> => ipcRenderer.invoke('profile:signOutInfo'),
    takeIntent: (): Promise<'add-account' | null> => ipcRenderer.invoke('profile:takeIntent'),
    signOut: (choice: 'keep' | 'pause', acknowledged: boolean): Promise<{ ok: true; lingering: boolean } | { ok: false; error: string }> =>
      ipcRenderer.invoke('profile:signOut', choice, acknowledged)
  },

  profiles: {
    list: (): Promise<{ available: boolean; rows: ProfileRow[]; hasLock: boolean; hidden?: boolean; accounts: AccountSettings | null }> => ipcRenderer.invoke('profiles:list'),
    accountInfo: (): Promise<{ mode: AddAccountMode; isAdmin: boolean; guestEnabled: boolean }> => ipcRenderer.invoke('profiles:accountInfo'),
    chooser: (): Promise<{ self: string | null; tiles: ChooserTile[] }> => ipcRenderer.invoke('profiles:chooser'),
    guestFromLock: (): Promise<{ ok: true } | { ok: false; error: string }> => ipcRenderer.invoke('profiles:guestFromLock'),
    switchFromLock:(): Promise<{ ok: true } | { ok: false; error: string }> => ipcRenderer.invoke('profiles:switchFromLock'),
    setAccountSettings: (patch: Partial<AccountSettings>, auth: Secret): Promise<ProfileOp<{ settings: AccountSettings }>> => invokeSecret('profiles:setAccountSettings', [patch, auth], [1]),
    selfSignup: (name: string): Promise<ProfileOp<{ id: string }>> => ipcRenderer.invoke('profiles:selfSignup', name),
    create: (input: { displayName: string; username?: string; parent?: string; avatar?: string }, auth: Secret): Promise<ProfileOp<{ id: string; location: string }>> =>
      invokeSecret('profiles:create', [input, auth], [1]),
    rename: (id: string, name: string): Promise<ProfileOp> => ipcRenderer.invoke('profiles:rename', id, name),
    setAvatar: (id: string, avatarBase64: string | null): Promise<ProfileOp> => ipcRenderer.invoke('profiles:setAvatar', id, avatarBase64),
    setUsername: (username: string | null): Promise<ProfileOp> => ipcRenderer.invoke('profiles:setUsername', username),
    setAdmin: (id: string, on: boolean, auth: Secret): Promise<ProfileOp> => invokeSecret('profiles:setAdmin', [id, on, auth], [2]),
    remove: (id: string, typed: string, auth: Secret): Promise<ProfileOp<{ folderKept: boolean }>> => invokeSecret('profiles:remove', [id, typed, auth], [2]),
    deleteSelf: (auth: Secret): Promise<ProfileOp<{ folderKept: boolean }>> => invokeSecret('profiles:deleteSelf', [auth], [0]),
    pickFolder: (title: string): Promise<string | null> => ipcRenderer.invoke('setup:pickFolder', title, null),
    privacyGet: (): Promise<ProfilePrivacyInfo> => ipcRenderer.invoke('profiles:privacyGet'),
    privacySet: (key: string, on: boolean): Promise<ProfileOp> => ipcRenderer.invoke('profiles:privacySet', key, on),
    setVisibility: (visibility: 'always' | 'for-a-while' | 'unlisted', days?: number): Promise<ProfileOp> => ipcRenderer.invoke('profiles:setVisibility', visibility, days),
    createHidden: async (input: { displayName: string; username: string; password: Secret }, auth: Secret): Promise<ProfileOp<{ id: string }>> => {
      // The password sits inside the object, so its bytes are made here and zeroed with the rest once the call settles.
      const pw = typeof input.password === 'string' ? new TextEncoder().encode(input.password) : input.password
      try {
        return await invokeSecret('profiles:createHidden', [{ ...input, password: pw }, auth], [1])
      } finally {
        pw.fill(0)
      }
    },
    makeHidden: (username: string, password: Secret, auth: Secret): Promise<ProfileOp> => invokeSecret('profiles:makeHidden', [username, password, auth], [1, 2]),
    makeVisible: (username: string, password: Secret): Promise<ProfileOp> => invokeSecret('profiles:makeVisible', [username, password], [1]),
    deleteHiddenSelf: (username: string, password: Secret): Promise<ProfileOp<{ folderKept: boolean }>> => invokeSecret('profiles:deleteHiddenSelf', [username, password], [1])
  },

  clipboard: {
    /** Copy text from a protected project/media with timed clear + Windows history exclusion (or refuse when blocked). */
    writeProtected: (text: string): Promise<{ ok: true } | { ok: false; reason: 'blocked' | 'empty' }> =>
      ipcRenderer.invoke('clipboard:writeProtected', text)
  },

  security: {
    get: (): Promise<SecurityState> => ipcRenderer.invoke('security:get'),
    diskEncryption: (): Promise<{ state: 'encrypted' | 'not-encrypted' | 'unknown'; settingsUri: string }> => ipcRenderer.invoke('security:diskEncryption'),
    openDiskEncryptionSettings: (): Promise<boolean> => ipcRenderer.invoke('security:openDiskEncryptionSettings'),
    // A PIN/password/master password crosses IPC as bytes; this side wipes its copy once the call settles (main wipes its own).
    unlock: async (method: UnlockMethod, secret: string | string[] | Uint8Array): Promise<UnlockResult> => {
      // Same as shared/secretBytes secretFromRaw (inlined: this sandboxed preload has no runtime imports from shared).
      const wire = typeof secret === 'string' && (method === 'primary' || method === 'master') ? new TextEncoder().encode(secret) : secret
      try {
        return await ipcRenderer.invoke('security:unlock', method, wire)
      } finally {
        if (wire instanceof Uint8Array) wire.fill(0)
      }
    },
    lock: (): Promise<void> => ipcRenderer.invoke('security:lock'),
    activity: (): Promise<void> => ipcRenderer.invoke('security:activity'),
    loadRecoveryKeyFile: (): Promise<string | null> => ipcRenderer.invoke('security:loadRecoveryKeyFile'),
    // `auth` (the current PIN/password) and any new PIN/password cross IPC as bytes; this side zeroes its copies once the call settles.
    setPrimary: (auth: Secret, mode: LockMode, secret: Secret): Promise<SecurityResult> =>
      invokeSecret('security:setPrimary', [auth, mode, secret], [0, 2]),
    setMaster: (auth: Secret, value: Secret | null): Promise<SecurityResult> =>
      invokeSecret('security:setMaster', [auth, value], [0, 1]),
    newRecoveryKey: (auth: Secret): Promise<SecurityResult> => invokeSecret('security:newRecoveryKey', [auth], [0]),
    removeRecoveryKey: (auth: Secret): Promise<SecurityResult> => invokeSecret('security:removeRecoveryKey', [auth], [0]),
    saveRecoveryKey: (key: string): Promise<string | null> => ipcRenderer.invoke('security:saveRecoveryKey', key),
    setQuestions: (auth: Secret, prompts: string[] | null, answers: string[]): Promise<SecurityResult> =>
      invokeSecret('security:setQuestions', [auth, prompts, answers], [0]),
    setOptions: (opts: SecurityOptions): Promise<void> => ipcRenderer.invoke('security:setOptions', opts),
    captureSurface: (open: boolean): Promise<void> => ipcRenderer.invoke('security:captureSurface', open),
    setPolicy: (auth: Secret, policy: RetryPolicy, confirm: string): Promise<SecurityResult> =>
      invokeSecret('security:setPolicy', [auth, policy, confirm], [0]),
    setEncrypted: (auth: Secret, on: boolean): Promise<SecurityResult> =>
      invokeSecret('security:setEncrypted', [auth, on], [0]),
    unlockSettings: (auth: Secret): Promise<SecurityResult> => invokeSecret('security:unlockSettings', [auth], [0]),
    setAccess: (auth: Secret, next: AccessSettingsInput): Promise<SecurityResult> => invokeSecret('security:setAccess', [auth, next], [0]),
    setDecoy: (auth: Secret, which: 'primary' | 'password', secret: Secret | null): Promise<SecurityResult> =>
      invokeSecret('security:setDecoy', [auth, which, secret], [0, 2]),
    openSection: (name: SectionName, auth: Secret): Promise<SecurityResult> => invokeSecret('security:openSection', [name, auth], [1]),
    closeSection: (name: SectionName): Promise<void> => ipcRenderer.invoke('security:closeSection', name),
    log: (auth: Secret): Promise<{ ok: boolean; entries?: SecurityLogEntry[]; error?: string }> => invokeSecret('security:log', [auth], [0]),
    clearLog: (auth: Secret): Promise<SecurityResult> => invokeSecret('security:clearLog', [auth], [0]),
    dismissAlert: (): Promise<void> => ipcRenderer.invoke('security:dismissAlert'),
    ackClose: (): Promise<void> => ipcRenderer.invoke('security:ackClose'),
    onChanged: (cb: (s: SecurityState) => void): (() => void) => {
      const listener = (_e: unknown, s: SecurityState): void => cb(s)
      ipcRenderer.on('security:changed', listener)
      return () => ipcRenderer.removeListener('security:changed', listener)
    }
  },

  library: {
    snapshot: (): Promise<LibrarySnapshot> => ipcRenderer.invoke('library:snapshot'),
    create: (): Promise<LibrarySnapshot> => ipcRenderer.invoke('library:create'),
    /** Picks the Library folder (opens a Library found there; nothing is moved). */
    chooseDir: (): Promise<string | null> => ipcRenderer.invoke('library:chooseDir'),
    /** SEC: whether Library / projects / app data sit inside OneDrive / Dropbox / Google Drive / iCloud. */
    cloudSyncCheck: (): Promise<{
      findings: { role: string; path: string; summary: string }[]
      warning: string | null
      moveLibraryHint: string
    }> => ipcRenderer.invoke('library:cloudSyncCheck'),
    op: (op: LibraryOp): Promise<Pick<OpResult, 'error' | 'created'>> => ipcRenderer.invoke('library:op', op),
    /** `dupes` 'skip' leaves out files whose exact content is already in that area. */
    import: (paths: string[], how: 'reference' | 'copy', folderId: string | null, recursive: boolean, dupes: 'skip' | 'keep', removeOriginal: 'off' | 'trash' | 'delete' = 'off'): Promise<number> =>
      ipcRenderer.invoke('library:import', paths, how, folderId, recursive, dupes, removeOriginal),
    setPolicy: (p: PrepPolicy): Promise<void> => ipcRenderer.invoke('library:setPolicy', p),
    /** Queues these items again (including ones that need attention), first in line. */
    prepareNow: (ids: string[]): Promise<void> => ipcRenderer.invoke('library:prepareNow', ids),
    setIndexing: (on: boolean): Promise<void> => ipcRenderer.invoke('library:indexSetEnabled', on),
    /** Analyse protected items too (into their own encrypted index, while unlocked). */
    setIndexProtected: (on: boolean): Promise<void> => ipcRenderer.invoke('library:indexSetProtected', on),
    setSmart: (on: boolean): Promise<void> => ipcRenderer.invoke('library:indexSetSmart', on),
    /** Sample pack indexing: main opens the folder dialog and reads only pack.json. */
    packIndexStart: (): Promise<{ jobId: number } | { canceled: true } | { busy: true }> => ipcRenderer.invoke('library:packIndexStart'),
    packIndexCancel: (jobId: number): Promise<boolean> => ipcRenderer.invoke('library:packIndexCancel', jobId),
    onPackIndexDone: (cb: (d: { jobId: number; state: 'done' | 'cancelled' | 'failed'; index?: { name: string; fileCount: number; totalBytes: number; licence: string | null }; reason?: string }) => void): (() => void) =>
      listen('library:packIndexDone', cb),
    /** Loop analysis for one item (DAW-D13c3): the stored loop (no decode), or run the finder now. */
    loopStored: (id: string): Promise<{ loop: { startSample: number; endSample: number; score: number }; sampleRate: number } | null> => ipcRenderer.invoke('library:loopStored', id),
    loopFind: (id: string): Promise<{ ok: true; loop: { startSample: number; endSample: number; score: number } | null; sampleRate: number } | { ok: false; error: string }> => ipcRenderer.invoke('library:loopFind', id),
    /** Detect tempo / Key & chords (NF-6): stored result with the user's correction; positions are samples at `sampleRate`. */
    musicStored: (id: string): Promise<EffectiveMusic | null> => ipcRenderer.invoke('library:musicStored', id),
    musicDetect: (id: string): Promise<{ ok: true; music: EffectiveMusic } | { ok: false; error: string }> => ipcRenderer.invoke('library:musicDetect', id),
    /** null = reset to the detected values. */
    musicCorrect: (id: string, correction: MusicCorrection | null): Promise<{ ok: true; music: EffectiveMusic } | { ok: false; error: string }> => ipcRenderer.invoke('library:musicCorrect', id, correction),
    /** R14 Fit to length: 1-4 plans (sample positions at `sampleRate`) fitting the item, or part of it, to a target length. */
    musicFit: (id: string, request: FitRequest): Promise<FitResult> => ipcRenderer.invoke('library:musicFit', id, request),
    indexStatus: (): Promise<{ enabled: boolean; indexProtected: boolean; done: number; waiting: number }> => ipcRenderer.invoke('library:indexStatus'),
    analyseNow: (ids: string[]): Promise<void> => ipcRenderer.invoke('library:indexAnalyseNow', ids),
    clearAnalysis: (): Promise<void> => ipcRenderer.invoke('library:indexClear'),
    /** Item ids ranked by meaning for the search words (empty when search by meaning is not available). */
    similar: (text: string): Promise<string[]> => ipcRenderer.invoke('library:similar', text),
    /** Folder and title suggestions for the open areas (computed now, never stored). */
    suggestList: (): Promise<{ folders: { folderId: string; folderName: string; ids: string[] }[]; titles: { id: string; title: string }[] }> => ipcRenderer.invoke('library:suggestList'),
    /** Applies the accepted rows (checked again in the main process); one undo step. */
    suggestAccept: (req: { moves: { folderId: string; ids: string[] }[]; titles: { id: string; title: string }[] }): Promise<{ moved: number; titled: number; error?: string }> => ipcRenderer.invoke('library:suggestAccept', req),
    suggestUndo: (): Promise<{ restored: number; error?: string }> => ipcRenderer.invoke('library:suggestUndo'),
    sortNewGet: (): Promise<boolean> => ipcRenderer.invoke('library:sortNewGet'),
    sortNewSet: (on: boolean): Promise<boolean> => ipcRenderer.invoke('library:sortNewSet', on),
    onSorted: (cb: (count: number) => void): (() => void) => listen('library:sorted', cb),
    smartSave: (def: { id?: string; name: string; text?: string; tags?: string[]; quality?: string }): Promise<{ list: SmartCollection[]; error?: string }> => ipcRenderer.invoke('library:smartSave', def),
    smartDelete: (id: string): Promise<SmartCollection[]> => ipcRenderer.invoke('library:smartDelete', id),
    smartMembers: (id: string): Promise<string[]> => ipcRenderer.invoke('library:smartMembers', id),
    smartStarters: (): Promise<Omit<SmartCollection, 'id' | 'createdAt'>[]> => ipcRenderer.invoke('library:smartStarters'),
    prioritize: (ids: string[]): Promise<void> => ipcRenderer.invoke('library:prioritize', ids),
    setPlaying: (on: boolean): Promise<void> => ipcRenderer.invoke('library:playing', on),
    /** Exact duplicates among accessible items; `scope` limits results to groups touching those ids. */
    findDuplicates: (scope: string[] | null): Promise<DuplicateGroup[]> => ipcRenderer.invoke('library:findDuplicates', scope),
    cancelDuplicates: (): Promise<void> => ipcRenderer.invoke('library:cancelDuplicates'),
    onDuplicateProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => listen('library:dupProgress', cb),
    /** Duplicate entries among a project's media (same path, Library item or content); one scan at a time. */
    findMediaDuplicates: (items: { id: string; path: string; size?: number; assetId?: string; missing?: boolean }[]): Promise<{ ids: string[]; reason: 'path' | 'asset' | 'content' }[]> =>
      ipcRenderer.invoke('media:findDuplicates', items),
    cancelMediaDuplicates: (): Promise<void> => ipcRenderer.invoke('media:cancelDuplicates'),
    onMediaDuplicateProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => listen('media:dupProgress', cb),
    /** Groups of identical files among these paths (a project's sources). */
    pathDuplicates: (paths: string[]): Promise<string[][]> => ipcRenderer.invoke('library:pathDuplicates', paths),
    /** COLOUR-K6: Library LUT catalog (built-ins + imported .cube). */
    lutList: (): Promise<{ id: string; title: string; kind: '1d' | '3d'; size: number; sha256: string; builtin?: string; encrypted: boolean }[]> =>
      ipcRenderer.invoke('library:lutList'),
    lutImport: (
      paths: string[]
    ): Promise<({ ok: true; entry: { id: string; title: string; kind: '1d' | '3d'; size: number; sha256: string; encrypted: boolean } } | { ok: false; error: string; code?: string })[]> =>
      ipcRenderer.invoke('library:lutImport', paths),
    lutRemove: (id: string): Promise<{ ok: true } | { ok: false; error: string }> => ipcRenderer.invoke('library:lutRemove', id),
    lutCube: (
      id: string
    ): Promise<{ title: string; kind: '1d' | '3d'; size: number; domainMin: [number, number, number]; domainMax: [number, number, number]; data: number[] } | null> =>
      ipcRenderer.invoke('library:lutCube', id),
    cancelImport: (id: number): Promise<void> => ipcRenderer.invoke('library:cancelImport', id),
    checkMissing: (): Promise<number> => ipcRenderer.invoke('library:checkMissing'),
    relink: (ids: string[]): Promise<{ found: number; total: number } | null> => ipcRenderer.invoke('library:relink', ids),
    conformPreview: (ids: string[]): Promise<LibraryConformPreview | null> => ipcRenderer.invoke('library:conformPreview', ids),
    conformApply: (token: number): Promise<{ changed: number }> => ipcRenderer.invoke('library:conformApply', token),
    conformUndo: (): Promise<boolean> => ipcRenderer.invoke('library:conformUndo'),
    emptyRemoved: (): Promise<number> => ipcRenderer.invoke('library:emptyRemoved'),
    /** Each asks for a folder first; null when that's cancelled. */
    backup: (): Promise<{ dir: string; files: number; bytes: number } | null> => ipcRenderer.invoke('library:backup'),
    checkBackup: (): Promise<BackupCheck | null> => ipcRenderer.invoke('library:checkBackup'),
    restore: (dir: string): Promise<{ dir: string; files: number } | null> => ipcRenderer.invoke('library:restore', dir),
    move: (): Promise<{ dir: string; files: number; bytes: number; from: string } | null> => ipcRenderer.invoke('library:move'),
    /** Opens a known Library, or one just restored or moved (the previous folder is left as it is). */
    switchTo: (dir: string): Promise<string> => ipcRenderer.invoke('library:switchTo', dir),
    /** Remembered libraries for this profile (active + others; missing folders stay listed). */
    known: (): Promise<KnownLibraryView[]> => ipcRenderer.invoke('library:known'),
    /** Remove from the list only; files on disk are never deleted. Closing the active one switches or shows empty. */
    close: (dir: string): Promise<{ closed: string; active: string | null }> => ipcRenderer.invoke('library:close', dir),
    /** Drop a non-active (usually missing) entry from the remembered list. */
    removeKnown: (dir: string): Promise<KnownLibrary[]> => ipcRenderer.invoke('library:removeKnown', dir),
    /** Replace a missing remembered path with a located folder and open it. */
    locate: (dir: string): Promise<string | null> => ipcRenderer.invoke('library:locate', dir),
    /** Pick a folder and create an empty Library there (opens it). */
    newLibrary: (): Promise<string | null> => ipcRenderer.invoke('library:newLibrary'),
    /** Merge another known Library into the active one (Jobs page; cancellable). Protected libraries are refused. */
    combine: (
      sourceRoot: string,
      how: 'reference' | 'copy',
      closeSource: boolean
    ): Promise<{ ok: true; id: string } | { ok: false; error: string }> => ipcRenderer.invoke('library:combine', sourceRoot, how, closeSource),
    combineReport: (id: string): Promise<{ addedIds: string[]; duplicates: number; foldersAdded: number; collectionsAdded: number; smartAdded: number } | null> =>
      ipcRenderer.invoke('library:combineReport', id),
    combineRemoveAdded: (id: string): Promise<{ removed: number; error?: string }> => ipcRenderer.invoke('library:combineRemoveAdded', id),
    cancelCopy: (): Promise<void> => ipcRenderer.invoke('library:cancelCopy'),
    onCopyProgress: (cb: (p: CopyProgress) => void): (() => void) => listen('library:copyProgress', cb),
    protectSetup: (password: Secret, recovery: boolean): Promise<{ recoveryKey?: string }> => invokeSecret('library:protectSetup', [password, recovery], [0]),
    // `domain` null means the shared password's area.
    protectUnlock: (password: Secret, domain: string | null = null): Promise<boolean> => invokeSecret('library:protectUnlock', [password, domain], [0]),
    protectRecover: (recoveryKey: string, next: Secret, domain: string | null = null): Promise<boolean> =>
      invokeSecret('library:protectRecover', [recoveryKey, next, domain], [1]),
    protectChangePassword: (current: Secret, next: Secret, domain: string | null = null): Promise<boolean> =>
      invokeSecret('library:protectChangePassword', [current, next, domain], [0, 1]),
    protectNewRecoveryKey: (domain: string | null = null): Promise<string> => ipcRenderer.invoke('library:protectNewRecoveryKey', domain),
    protectLock: (domains: string[]): Promise<void> => ipcRenderer.invoke('library:protectLock', domains),
    protectLockAll: (): Promise<void> => ipcRenderer.invoke('library:protectLockAll'),
    setAutoLock: (a: AutoLock): Promise<void> => ipcRenderer.invoke('library:setAutoLock', a),
    newProtectedFolder: (name: string, parent: string | null): Promise<string> => ipcRenderer.invoke('library:newProtectedFolder', name, parent),
    newSeparateFolder: (name: string, parent: string | null, password: Secret, recovery: boolean): Promise<{ id: string; recoveryKey?: string }> =>
      invokeSecret('library:newSeparateFolder', [name, parent, password, recovery], [2]),
    /** Protected areas about to lock: drop their pictures, previews and playback now. */
    onLocked: (cb: (domains: string[]) => void): (() => void) => listen('library:locked', cb),
    setStrict: (on: boolean): Promise<void> => ipcRenderer.invoke('library:setStrict', on),
    importInterrupted: (): Promise<number[]> => ipcRenderer.invoke('library:importInterrupted'),
    dismissInterrupted: (): Promise<void> => ipcRenderer.invoke('library:dismissInterrupted'),
    /** Encrypted copies of a project's outside files in a protected folder; originals are only read. */
    collect: (items: (MediaItem | AudioTrack)[], folderId: string): Promise<CollectResult> => ipcRenderer.invoke('library:collect', items, folderId),
    onCollectProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => listen('library:collectProgress', cb),
    planTransfer: (ids: string[], folderId: string | null, kind: 'move' | 'copy'): Promise<TransferPlan> => ipcRenderer.invoke('library:planTransfer', ids, folderId, kind),
    transfer: (ids: string[], folderId: string | null, kind: 'move' | 'copy'): Promise<TransferResult> => ipcRenderer.invoke('library:transfer', ids, folderId, kind),
    planEncrypt: (): Promise<ModePlan> => ipcRenderer.invoke('library:planEncrypt'),
    encrypt: (): Promise<TransferResult> => ipcRenderer.invoke('library:encrypt'),
    leaveEncrypted: (): Promise<void> => ipcRenderer.invoke('library:leaveEncrypted'),
    /** Asks for a folder outside the Library; null when cancelled. */
    saveCopies: (ids: string[]): Promise<TransferResult | { error: string } | null> => ipcRenderer.invoke('library:saveCopies', ids),
    onTransferProgress: (cb: (p: TransferProgress) => void): (() => void) => listen('library:transferProgress', cb),
    onChanged: (cb: () => void): (() => void) => listen('library:changed', cb),
    onImportProgress: (cb: (p: ImportProgress) => void): (() => void) => listen('library:importProgress', cb)
  },

  /** The isolated Browser (D4). Editor only; web pages get no preload at all. */
  browser: {
    get: (): Promise<BrowserSnapshot> => ipcRenderer.invoke('browser:get'),
    do: (action: string, payload?: Record<string, unknown>): Promise<{ ok: boolean; error?: string; [k: string]: unknown }> => ipcRenderer.invoke('browser:do', action, payload ?? {}),
    bounds: (rect: { x: number; y: number; width: number; height: number }, visible: boolean): Promise<void> => ipcRenderer.invoke('browser:bounds', rect, visible),
    /** Chrome overlays (menus/tooltips/dialogs) above the page WebContentsView; does not hide the page. */
    overlay: (payload: import('../shared/browserOverlay').OverlayRequest): Promise<import('../shared/browserOverlay').OverlayResult & { error?: string }> =>
      ipcRenderer.invoke('browser:overlay', payload),
    onState: (cb: (s: BrowserSnapshot) => void): (() => void) => listen('browser:state', cb),
    onMenu: (cb: (e: BrowserMenuEvent) => void): (() => void) => listen('browser:menu', cb)
  },

  /** Pop-out workspace windows (D3.4). Editor only: a pop-out is closed (docked) with its own window. */
  workspace: {
    popOut: (panel: string): Promise<boolean> => ipcRenderer.invoke('workspace:popOut', panel),
    dock: (panel: string): Promise<boolean> => ipcRenderer.invoke('workspace:dock', panel),
    focus: (panel: string): Promise<boolean> => ipcRenderer.invoke('workspace:focus', panel),
    dockAll: (): Promise<void> => ipcRenderer.invoke('workspace:dockAll'),
    reset: (): Promise<void> => ipcRenderer.invoke('workspace:reset'),
    arrange: (): Promise<boolean> => ipcRenderer.invoke('workspace:arrange'),
    resetPositions: (): Promise<boolean> => ipcRenderer.invoke('workspace:resetPositions'),
    state: (): Promise<string[]> => ipcRenderer.invoke('workspace:state'),
    /** Workspace presets (W3): the profile's custom layouts; built-ins are code in the renderer. */
    presets: (): Promise<WorkspacePreset[]> => ipcRenderer.invoke('workspace:presets'),
    presetSave: (input: { name: string; mode: string; layout: unknown; mixer: boolean; assistant: boolean }): Promise<PresetListResult> => ipcRenderer.invoke('workspace:presetSave', input),
    presetRename: (id: string, name: string): Promise<PresetListResult> => ipcRenderer.invoke('workspace:presetRename', id, name),
    presetDelete: (id: string): Promise<PresetListResult> => ipcRenderer.invoke('workspace:presetDelete', id),
    presetApply: (id: string, assistantAllowed: boolean): Promise<PresetApplyResult> => ipcRenderer.invoke('workspace:presetApply', id, assistantAllowed),
    /** The editor loaded a project (open: it has a file or content): windows of the previous one close. */
    projectLoaded: (open: boolean): Promise<void> => ipcRenderer.invoke('workspace:projectLoaded', open),
    onState: (cb: (panels: string[]) => void): (() => void) => listen('workspace:state', cb)
  },

  /** Media player (MP-1). `detach` is editor-only; the player window reads its queue with `take` and probes plain files. */
  player: {
    detach: (q: { items: { path: string; title: string; kind: string }[]; index: number }): Promise<boolean> => ipcRenderer.invoke('player:detach', q),
    take: (): Promise<{ items: { path: string; title: string; kind: 'video' | 'audio' | 'gif' | 'image' }[]; index: number } | null> => ipcRenderer.invoke('player:take'),
    probe: (file: string): Promise<PlayerProbe | null> => ipcRenderer.invoke('player:probe', file),
    tracks: (file: string): Promise<PlayerTracks> => ipcRenderer.invoke('player:tracks', file),
    audioTrack: (file: string, index: number): Promise<{ ok: true; file: string } | { ok: false; message: string }> => ipcRenderer.invoke('player:audioTrack', file, index),
    loudness: (file: string): Promise<{ ok: true; lufs: number | null; peak: number | null } | { ok: false; message: string }> => ipcRenderer.invoke('player:loudness', file),
    loudnessCancel: (): Promise<void> => ipcRenderer.invoke('player:loudnessCancel'),
    /** Player window: forget the saved size/position and return to the default. */
    resetWindow: (): Promise<boolean> => ipcRenderer.invoke('player:resetWindow'),
    subtitle: (file: string, id: string): Promise<{ ok: true; vtt: string } | { ok: false; message: string }> => ipcRenderer.invoke('player:subtitle', file, id),
    /** Queue (MP-3). Editor: add items to the open player window's queue (false when no window is open). */
    enqueue: (items: { path: string; title: string; kind: string }[], where: 'end' | 'next'): Promise<number | false> => ipcRenderer.invoke('player:enqueue', items, where),
    /** Player window: reports its queue after the user reordered or removed items (never adds new ones). */
    sync: (q: { items: { path: string; title: string; kind: string }[]; index: number }): Promise<void> => ipcRenderer.invoke('player:sync', q),
    onQueue: (cb: (q: { items: { path: string; title: string; kind: 'video' | 'audio' | 'gif' | 'image' }[]; index: number }) => void): (() => void) => listen('player:queue', cb),
    /** Editing actions (MP-2): the detached player asks; the editor window runs it and answers with a sentence. */
    act: (req: PlayerActionRequest): Promise<PlayerActionResult> => ipcRenderer.invoke('player:act', req),
    /** Editor only: a forwarded action arrives, and its answer goes back. */
    onAct: (cb: (m: { id: number; req: PlayerActionRequest }) => void): (() => void) => listen('player:act', cb),
    actDone: (id: number, result: PlayerActionResult): Promise<void> => ipcRenderer.invoke('player:actDone', id, result)
  },
  /** Panel monitors (D3.5). Opening and closing are editor-only; a monitor only receives the editor's clock and media urls. */
  monitor: {
    open: (ref: MonitorRef, closeId?: string): Promise<{ result: 'opened' | 'focused' | 'refused' } | { result: 'full'; max: number; open: string[] }> => ipcRenderer.invoke('monitor:open', ref, closeId),
    close: (id: string): Promise<boolean> => ipcRenderer.invoke('monitor:close', id),
    state: (): Promise<string[]> => ipcRenderer.invoke('monitor:state'),
    onState: (cb: (ids: string[]) => void): (() => void) => listen('monitor:state', cb),
    /** Editor to every monitor. */
    publish: (m: MonitorMessage): void => ipcRenderer.send('monitor:publish', m),
    onMessage: (cb: (m: MonitorMessage) => void): (() => void) => listen('monitor:message', cb)
  },

  /** Full-screen picture output (Phase 1a). Open/stop/displays/prefs are editor-only; the sink window only takes config + clock. */
  pictureOutput: {
    displays: (): Promise<PictureDisplayChoice[]> => ipcRenderer.invoke('pictureOutput:displays'),
    open: (opts: {
      displayId: number
      offsetSamples?: number
      fps?: string | Fps
      dropFrame?: boolean
      overlays?: PictureOutputPrefs['overlays']
      markers?: { id: string; sample: number; name?: string }[]
      tempo?: { sampleRate: number; tempo: unknown[]; sig: unknown[] } | null
    }): Promise<PictureOutputOpenResult> => ipcRenderer.invoke('pictureOutput:open', opts),
    stop: (): Promise<boolean> => ipcRenderer.invoke('pictureOutput:stop'),
    state: (): Promise<PictureOutputState> => ipcRenderer.invoke('pictureOutput:state'),
    take: (): Promise<PictureOutputState | null> => ipcRenderer.invoke('pictureOutput:take'),
    prefs: (): Promise<PictureOutputPrefs | null> => ipcRenderer.invoke('pictureOutput:prefs'),
    setPrefs: (p: PictureOutputPrefs): Promise<PictureOutputPrefs | null> => ipcRenderer.invoke('pictureOutput:setPrefs', p),
    applyLastMeasurement: (displayId: number | string): Promise<PictureOutputPrefs | null> =>
      ipcRenderer.invoke('pictureOutput:applyLastMeasurement', displayId),
    recordMeasurement: (displayId: number | string, ms: number): Promise<PictureOutputPrefs | null> =>
      ipcRenderer.invoke('pictureOutput:recordMeasurement', displayId, ms),
    calibrate: (opts?: { repeatSec?: number }): Promise<{ ok: boolean; flashSample?: number; reason?: string }> =>
      ipcRenderer.invoke('pictureOutput:calibrate', opts ?? {}),
    onState: (cb: (s: PictureOutputState) => void): (() => void) => listen('pictureOutput:state', cb),
    onDisplayGone: (cb: (m: { displayId: number }) => void): (() => void) => listen('pictureOutput:displayGone', cb),
    onConfig: (cb: (s: PictureOutputState) => void): (() => void) => listen('pictureOutput:config', cb),
    onClock: (cb: (c: PictureOutputClock & { frameIndex: number; overlay?: OverlayBurnIn }) => void): (() => void) =>
      listen('pictureOutput:clock', cb)
  },

  /**
   * Plugin Browser (DAW-E2, editor only, refused unless the Music Studio flag or the test hooks are on). A scan runs only
   * when `scan()` is called; folders are picked in a main-process dialog. Every reply is `{ ok, ... }`.
   */
  plugins: {
    list: (): Promise<PluginListResult> => ipcRenderer.invoke('plugins:list'),
    scan: (): Promise<PluginListResult> => ipcRenderer.invoke('plugins:scan'),
    cancelScan: (): Promise<{ ok: boolean }> => ipcRenderer.invoke('plugins:cancelScan'),
    /** DAW-E2c: without `nonce` main answers the confirmation to show; with the nonce from it, one Trusted scan runs. */
    scanTrusted: (file: string, nonce?: string): Promise<TrustedScanReply> => ipcRenderer.invoke('plugins:scanTrusted', file, nonce ?? ''),
    clearQuarantine: (file: string): Promise<PluginListResult> => ipcRenderer.invoke('plugins:clearQuarantine', file),
    /** DAW-E6b hosting modes: this profile's settings (validated by the caller); a change (mode / run alone / forget). */
    getHosting: (): Promise<unknown> => ipcRenderer.invoke('plugins:hosting:get'),
    setHosting: (change: unknown): Promise<unknown> => ipcRenderer.invoke('plugins:hosting:set', change),
    addFolder: (): Promise<PluginListResult> => ipcRenderer.invoke('plugins:addFolder'),
    removeFolder: (folder: string): Promise<PluginListResult> => ipcRenderer.invoke('plugins:removeFolder', folder),
    onProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => listen('plugins:progress', cb),
    onChanged: (cb: () => void): (() => void) => listen('plugins:changed', cb),
    /** DAW-E3a2: state/notice of a hosted plugin slot (ids, plugin name, fixed texts; never a path). */
    onSlot: (cb: (n: unknown) => void): (() => void) => listen('plugins:slot', cb),
    /** DAW-E3a2: "Re-enable" a slot bypassed after a crash. */
    reenableSlot: (chain: string, slotId: string): Promise<{ ok: boolean }> => ipcRenderer.invoke('plugins:slot:reenable', chain, slotId),
    /** A running slot's parameters (id + bounded name); [] when it does not run or its plugin did not list them. */
    slotParams: (chain: string, slotId: string): Promise<{ ok: boolean; params?: { id: number; name: string }[] }> => ipcRenderer.invoke('plugins:slot:params', chain, slotId),
    /** DAW-E4a2: save refresh: the current settings of every running hosted slot (base64), or why a slot kept its old ones. */
    captureStates: (): Promise<unknown> => ipcRenderer.invoke('plugins:captureStates'),
    /** DAW-E4a2: this profile's presets of one plugin (names only), one preset's state, save one (main checks the protected rule). */
    listPresets: (uid: string): Promise<unknown> => ipcRenderer.invoke('plugins:presets:list', uid),
    getPreset: (id: string): Promise<unknown> => ipcRenderer.invoke('plugins:presets:get', id),
    savePreset: (uid: string, name: string, blob: unknown, protectedProject: boolean): Promise<unknown> => ipcRenderer.invoke('plugins:presets:save', uid, name, blob, protectedProject),
    /** DAW-E3a2: test hooks only (main refuses otherwise): kills a slot's plugin host for the in-app crash check. */
    testKillSlot: (chain: string, slotId: string): Promise<{ ok: boolean }> => ipcRenderer.invoke('plugins:slot:testKill', chain, slotId),
    /** DAW-E3e test hook: live instrument + slot status for the in-app check (refused without test hooks). */
    testInstrumentStatus: (): Promise<unknown> => ipcRenderer.invoke('plugins:slot:testStatus'),
    /**
     * DAW-E5a plugin editor windows (keys `pluginEditor:master:<slot>` / `pluginEditor:t.<track>:<slot>` only; the native
     * window belongs to the plugin host, the window never gets a handle). open = show (detach), park = dock (hidden).
     */
    editorOpen: (key: string): Promise<{ ok: boolean; reason?: string }> => ipcRenderer.invoke('plugin:editor:open', key),
    editorPark: (key: string): Promise<{ ok: boolean; reason?: string }> => ipcRenderer.invoke('plugin:editor:park', key),
    editorClose: (key: string): Promise<{ ok: boolean; reason?: string }> => ipcRenderer.invoke('plugin:editor:close', key),
    editorList: (): Promise<unknown> => ipcRenderer.invoke('plugin:editor:list'),
    /** The open project file (null = none / unsaved); main only uses files it opened or saved itself. */
    editorProject: (file: string | null): Promise<unknown> => ipcRenderer.invoke('plugin:editor:project', file),
    /** What is open now ({ list, notice }): after every change and every host event. */
    onEditors: (cb: (v: unknown) => void): (() => void) => listen('plugins:editors', cb)
  },

  /** Audio device setup (DAW-B2, editor only, refused unless the Music Studio flag or the test hooks are on). Every reply is `{ ok, ... }`. */
  audio: {
    /** Explicit MIDI discovery only; no port is opened and recording is never started. */
    midi: {
      devices: (): Promise<unknown> => ipcRenderer.invoke('audio:midi:devices'),
      setup: (): Promise<unknown> => ipcRenderer.invoke('audio:midi:setup'),
      selectInputs: (ids: string[]): Promise<unknown> => ipcRenderer.invoke('audio:midi:selectInputs', ids),
      selectOutputs: (ids: string[]): Promise<unknown> => ipcRenderer.invoke('audio:midi:selectOutputs', ids),
      disconnectOutputs: (): Promise<unknown> => ipcRenderer.invoke('audio:midi:disconnectOutputs'),
      outputState: (): Promise<unknown> => ipcRenderer.invoke('audio:midi:outputState'),
      disconnectInputs: (): Promise<unknown> => ipcRenderer.invoke('audio:midi:disconnectInputs'),
      inputState: (): Promise<unknown> => ipcRenderer.invoke('audio:midi:inputState'),
      /** Isolated test hook only; never injects into a real hardware input. */
      debugInput: (messages: number[][]): Promise<unknown> => ipcRenderer.invoke('audio:midi:debugInput', messages),
      screenNote: (events: unknown[]): Promise<unknown> => ipcRenderer.invoke('audio:midi:screenNote', events)
    },
    backends: (): Promise<unknown> => ipcRenderer.invoke('audio:backends'),
    devices: (backend: string, refresh?: boolean): Promise<unknown> => ipcRenderer.invoke('audio:devices', backend, refresh === true),
    open: (choice: unknown): Promise<unknown> => ipcRenderer.invoke('audio:open', choice),
    close: (): Promise<unknown> => ipcRenderer.invoke('audio:close'),
    tone: (on: boolean): Promise<unknown> => ipcRenderer.invoke('audio:tone', on),
    /** Master loudness + scopes analysis on/off (running engine only; never starts it). */
    loudnessTap: (on: boolean): Promise<unknown> => ipcRenderer.invoke('audio:loudnessTap', on),
    /** R14xbb: publish Labs note-repeat settings to a running engine only (never starts it). */
    noteRepeatSet: (settings: unknown): Promise<unknown> => ipcRenderer.invoke('audio:noteRepeat:set', settings),
    controlPanel: (): Promise<unknown> => ipcRenderer.invoke('audio:controlPanel'),
    /** DAW-ASIO2c §5: plays the impulse on output 1 + 2, records input 1, stores the measured round trip for this setup. */
    measureRoundTrip: (inputChannel?: number): Promise<unknown> => ipcRenderer.invoke('audio:measureRoundTrip', inputChannel),
    /** R12b-hardware-inserts: ping a hardware insert (1-based send output pair, return input); { samples, sampleRate, confidence }. */
    pingHardwareInsert: (sendOutput: number, returnInput: number): Promise<unknown> => ipcRenderer.invoke('audio:pingHardwareInsert', sendOutput, returnInput),
    /** DAW-ASIO2d: the stored round trip for the open setup (backend + driver + buffer + rate), or null. Read only. */
    measuredRoundTrip: (): Promise<unknown> => ipcRenderer.invoke('audio:measuredRoundTrip'),
    /**
     * Acoustic Space Designer: measure a room (sweep out, microphone in; the IR stays in main), preview edits on it, save it
     * as project audio (encrypted in a protected project), or forget it. Results are `{ ok, value }` / `{ ok: false, error }`.
     */
    space: {
      measure: (opts?: unknown): Promise<unknown> => ipcRenderer.invoke('audio:space:measure', opts),
      preview: (edit: unknown): Promise<unknown> => ipcRenderer.invoke('audio:space:preview', edit),
      save: (req: unknown): Promise<unknown> => ipcRenderer.invoke('audio:space:save', req),
      clear: (): Promise<unknown> => ipcRenderer.invoke('audio:space:clear')
    },
    /** Saved choice, what would be opened now (with fallback notices), and the live state. */
    setup: (): Promise<unknown> => ipcRenderer.invoke('audio:setup'),
    savePrefs: (choice: unknown): Promise<unknown> => ipcRenderer.invoke('audio:savePrefs', choice),
    diagnostics: (backend: string): Promise<unknown> => ipcRenderer.invoke('audio:diagnostics', backend),
    /** Test hook (null reply unless the main process runs with the test hooks). */
    /** Saved device choice only (reads the file; never starts the engine). */
    savedPrefs: (): Promise<unknown> => ipcRenderer.invoke('audio:savedPrefs'),
    /** "Use low-latency buffer while recording" setting ({ enabled, frames }); junk is refused, never stored. */
    recPresetGet: (): Promise<unknown> => ipcRenderer.invoke('audio:recPreset:get'),
    srcQualityGet: (): Promise<unknown> => ipcRenderer.invoke('audio:srcQuality:get'),
    srcQualitySet: (quality: string): Promise<unknown> => ipcRenderer.invoke('audio:srcQuality:set', quality),
    /** R12b "Sampler memory": { budgetMb } (MiB, one of SAMPLE_STREAM_BUDGET_CHOICES_MB); applies at the next engine start. */
    sampleStreamGet: (): Promise<unknown> => ipcRenderer.invoke('audio:sampleStream:get'),
    sampleStreamSet: (budgetMb: number): Promise<unknown> => ipcRenderer.invoke('audio:sampleStream:set', budgetMb),
    /** DAW-MC2b "Processing threads": { value: 'auto' | 0..15, logicalCores }; applied at the next device open. */
    engineWorkersGet: (): Promise<unknown> => ipcRenderer.invoke('audio:engineWorkers:get'),
    engineWorkersSet: (value: 'auto' | number): Promise<unknown> => ipcRenderer.invoke('audio:engineWorkers:set', value),
    recPresetSet: (preset: { enabled: boolean; frames: number }): Promise<unknown> => ipcRenderer.invoke('audio:recPreset:set', preset),
    /** User presets of the built-in effects (list / save / rename / delete / import / export). */
    insertPresets: insertPresetBridge((channel, ...args) => ipcRenderer.invoke(channel, ...args)),
    /** Track / strip presets (main: trackPresetStore.ts). Replies are `{ ok, reason }`; no path crosses. */
    trackPresets: {
      list: (): Promise<unknown> => ipcRenderer.invoke('trackPresets:list'),
      save: (preset: unknown, overwrite: boolean, protectedProject: boolean): Promise<unknown> => ipcRenderer.invoke('trackPresets:save', preset, overwrite, protectedProject),
      remove: (id: string): Promise<unknown> => ipcRenderer.invoke('trackPresets:delete', id)
    },
    /** MX-8 mix templates (main: mixerSnapshotTemplateStore.ts). Replies are `{ ok, reason }`; no path crosses. */
    mixTemplates: {
      list: (): Promise<unknown> => ipcRenderer.invoke('mixTemplates:list'),
      save: (template: unknown, overwrite: boolean, protectedProject: boolean): Promise<unknown> => ipcRenderer.invoke('mixTemplates:save', template, overwrite, protectedProject),
      remove: (id: string): Promise<unknown> => ipcRenderer.invoke('mixTemplates:delete', id)
    },
    debugUnplug: (plugged: boolean): Promise<unknown> => ipcRenderer.invoke('audio:debugUnplug', plugged),
    /** Test hooks only: manual null clock with a test input of `channels` channels / advance it by `frames`. Optional `loopbackDelayFrames` for Measure round-trip shots. */
    debugNull: (channels: number, opts?: { realtime?: boolean; loopbackDelayFrames?: number }): Promise<unknown> => ipcRenderer.invoke('audio:debugNull', channels, opts),
    debugAdvance: (frames: number): Promise<unknown> => ipcRenderer.invoke('audio:debugAdvance', frames),
    onState: (cb: (s: unknown) => void): (() => void) => listen('audio:state', cb),
    onMeters: (cb: (m: unknown) => void): (() => void) => listen('audio:meters', cb),
    /** Playback (DAW-B7d2). References only; replies are `{ ok, ... }`. */
    playback: {
      sync: (section: unknown, refs: Record<string, string>, metronome?: { clicks: [number, number][]; clickGain?: number }): Promise<unknown> => ipcRenderer.invoke('audio:playback:sync', section, refs, metronome),
      importRefs: (req: { refs: string[]; playhead: number; sampleRate: number }): Promise<unknown> => ipcRenderer.invoke('audio:playback:import', req),
      peaks: (ref: string, mediaId: string, channels: number, sampleRate: number): Promise<unknown> => ipcRenderer.invoke('audio:playback:peaks', ref, mediaId, channels, sampleRate),
      transport: (action: unknown): Promise<unknown> => ipcRenderer.invoke('audio:transport', action),
      setReports: (hz: number): Promise<unknown> => ipcRenderer.invoke('audio:transportReports', hz),
      onTransportState: (cb: (s: unknown) => void): (() => void) => listen('audio:transportState', cb),
      /** The built-in instrument failed while playing (the transport was stopped): `{ message }`. */
      onInstrumentNotice: (cb: (n: unknown) => void): (() => void) => listen('audio:instrument:notice', cb),
      /** DAW-E6-3: the Mix view is open (main polls plugin delay compensation at most 2 Hz) or closed. */
      watchPdc: (open: boolean): Promise<unknown> => ipcRenderer.invoke('audio:pdc:watch', open),
      /** DAW-E6-3: PDC figures (graph track ids and sample counts only). */
      onPdc: (cb: (n: unknown) => void): (() => void) => listen('audio:pdc', cb),
      /** R12b: low-latency record mode for the live (armed / monitored) graph track ids; `{ ok, applied }` or `{ ok: false, error }`. */
      setLowLatency: (on: boolean, tracks: string[]): Promise<unknown> => ipcRenderer.invoke('audio:pdc:lowLatency', on, tracks),
      /** DAW-E6c: the Performance panel is open (main asks the engine for load figures at 2 Hz) or closed. */
      watchPerf: (open: boolean): Promise<unknown> => ipcRenderer.invoke('audio:perf:watch', open),
      /** DAW-E6c: load figures (graph track ids and numbers only). */
      onPerf: (cb: (n: unknown) => void): (() => void) => listen('audio:perf', cb)
    },
    /** MIDI files (DAW-D15b). The dialog runs in main; replies are `{ ok, ... }`. Editor window only. */
    midiFile: {
      import: (): Promise<unknown> => ipcRenderer.invoke('music:midi:import'),
      export: (section: unknown): Promise<unknown> => ipcRenderer.invoke('music:midi:export', section)
    },
    /** Exchange packages (R14-exchange-ui). The dialogs run in main; replies are `{ ok, ... }`. Editor window only. */
    exchange: {
      save: (section: unknown, refs: unknown, options: unknown): Promise<unknown> => ipcRenderer.invoke('music:exchange:save', section, refs, options),
      open: (): Promise<unknown> => ipcRenderer.invoke('music:exchange:open'),
      cancel: (): Promise<unknown> => ipcRenderer.invoke('music:exchange:cancel'),
      onProgress: (cb: (p: { done: number; total: number; name: string }) => void): (() => void) => listen('music:exchange:progress', cb)
    },
    /** Audio CD master image + burn (R12b). Dialogs run in main; the window gets opaque file tokens only. Editor window only. */
    audioCd: {
      addTracks: (): Promise<unknown> => ipcRenderer.invoke('music:cd:addTracks'),
      writeImage: (req: unknown): Promise<unknown> => ipcRenderer.invoke('music:cd:writeImage', req),
      openImage: (): Promise<unknown> => ipcRenderer.invoke('music:cd:openImage'),
      drives: (): Promise<unknown> => ipcRenderer.invoke('music:cd:drives'),
      burn: (req: unknown): Promise<unknown> => ipcRenderer.invoke('music:cd:burn', req),
      cancel: (): Promise<unknown> => ipcRenderer.invoke('music:cd:cancel'),
      /** Burn phases and progress (`{ phase, percent? , message? }`). */
      onBurnEvent: (cb: (e: unknown) => void): (() => void) => listen('music:cd:burnEvent', cb)
    },
    /**
     * Labs track import/export (1.6.13). Open/save dialogs run in main.
     * `copyMedia` never decrypts sealed sources (ciphertext byte copy only).
     */
    trackTransfer: {
      readSource: (): Promise<unknown> => ipcRenderer.invoke('music:track:readSource'),
      copyMedia: (plan: unknown): Promise<unknown> => ipcRenderer.invoke('music:track:copyMedia', plan),
      exportPackage: (bundle: unknown): Promise<unknown> => ipcRenderer.invoke('music:track:exportPackage', bundle)
    },
    /** MIDI take intents (DAW-D3 cp1c). Track ids only; main resolves routes, tempo, project and protection. Editor window only. */
    midiCapture: (request: unknown): Promise<unknown> => ipcRenderer.invoke('midi:capture', request),
    /** R12b Capture MIDI: `{ action: 'state' | 'capture', ... }`; main validates the strict union. */
    midiRetro: (request: unknown): Promise<unknown> => ipcRenderer.invoke('midi:retro', request),
    /** Controller mapping (DAW-E8b). The table is per profile; `onAction` delivers mapped messages read by main. Editor window only. */
    /** Live soundboard MIDI pads (LP-soundboard-padsd): subscribe while the panel is mounted; main forwards raw note/CC bytes. */
    liveSoundboardMidi: {
      subscribe: (on: boolean): Promise<unknown> => ipcRenderer.invoke('liveSoundboard:midi:subscribe', on),
      onMidi: (cb: (bytes: unknown) => void): (() => void) => listen<unknown>('liveSoundboard:midi', cb)
    },
    midiControl: {
      get: (): Promise<unknown> => ipcRenderer.invoke('midiControl:get'),
      set: (map: unknown): Promise<unknown> => ipcRenderer.invoke('midiControl:set', map),
      onAction: (cb: (action: unknown) => void): (() => void) => listen<unknown>('midiControl:action', cb),
      learn: (on: boolean): Promise<unknown> => ipcRenderer.invoke('midiControl:learn', on),
      onLearned: (cb: (bytes: unknown) => void): (() => void) => listen<unknown>('midiControl:learned', cb)
    },
    /** Timecode sync (ST6c). Settings are per profile; `onStep` delivers chase steps (numbers only) for the transport. Editor window only. */
    timecodeSync: {
      get: (): Promise<unknown> => ipcRenderer.invoke('timecodeSync:get'),
      set: (settings: unknown): Promise<unknown> => ipcRenderer.invoke('timecodeSync:set', settings),
      status: (): Promise<unknown> => ipcRenderer.invoke('timecodeSync:status'),
      loopback: (on: boolean): Promise<unknown> => ipcRenderer.invoke('timecodeSync:loopback', on),
      onStep: (cb: (step: unknown) => void): (() => void) => listen<unknown>('timecodeSync:step', cb)
    },
    /** Input recording (DAW-C2b). `available` is false in a normal build until the capture sink exists (DAW-C5): then show no record controls. */
    rec: {
      available: (): Promise<unknown> => ipcRenderer.invoke('audio:rec:available'),
      /** Per recording track: input channels, or (protocol 39) `{ source: 'track' | 'bus', id }` / `{ source: 'master', silence }`. */
      configure: (tracks: (number[] | { source: string; id?: string; silence?: string })[], graphTracks?: (string | null)[]): Promise<unknown> => ipcRenderer.invoke('audio:rec:configure', tracks, graphTracks),
      track: (track: number, change: { armed?: boolean; gain?: number; monitor?: 'off' | 'software'; recordSafe?: boolean; recordOnSignal?: RecordOnSignalSettings }): Promise<unknown> => ipcRenderer.invoke('audio:rec:track', track, change),
      /** `opts`: punch/loop window (timeline samples), `playFrom` (pre-roll) and `play` (default true: the transport runs with the take). */
      start: (opts?: { window?: { punchIn?: number; punchOut?: number; loopStart?: number; loopEnd?: number }; playFrom?: number; play?: boolean }): Promise<unknown> => ipcRenderer.invoke('audio:rec:start', opts),
      stop: (): Promise<unknown> => ipcRenderer.invoke('audio:rec:stop'),
      status: (): Promise<unknown> => ipcRenderer.invoke('audio:rec:status'),
      /** DAW-C5: takes that did not end normally. Reply `{ ok, takes: [{ id, createdAt, seconds, tracks, problems, locked }] }`. */
      recoverable: (): Promise<unknown> => ipcRenderer.invoke('audio:rec:recoverable'),
      keep: (id: string): Promise<unknown> => ipcRenderer.invoke('audio:rec:keep', id),
      discard: (id: string): Promise<unknown> => ipcRenderer.invoke('audio:rec:discard', id),
      onStatus: (cb: (s: unknown) => void): (() => void) => listen('audio:rec:status', cb),
      /** DAW-C9: a take was stopped by lock, logout or device disconnect. `{ reason, message }`; the audio is kept as a recoverable take. */
      onNotice: (cb: (n: unknown) => void): (() => void) => listen('audio:rec:notice', cb)
    },
    /**
     * MX-2i monitor section, cue (headphone) mixes, talkback and feedback guard. Replies `{ ok, state, status? }`; `get` never
     * starts the audio service. `set` takes a patch `{ section?, feedbackAutoMute?, cue?: { index, ... }, talkback? }`.
     */
    monitor: {
      get: (): Promise<unknown> => ipcRenderer.invoke('audio:monitor:get'),
      set: (patch: unknown): Promise<unknown> => ipcRenderer.invoke('audio:monitor:set', patch),
      talkback: (action: 'press' | 'release'): Promise<unknown> => ipcRenderer.invoke('audio:monitor:talkback', action),
      status: (): Promise<unknown> => ipcRenderer.invoke('audio:monitor:status'),
      clearFeedback: (): Promise<unknown> => ipcRenderer.invoke('audio:monitor:clearFeedback')
    },
    /** MU-7b chromatic tuner: analysis of input channel 0, never monitored or stored. `read` replies `{ ok, reading: { pitch, level, sampleRate, frames } }`. */
    tuner: {
      start: (): Promise<unknown> => ipcRenderer.invoke('audio:tuner:start'),
      stop: (): Promise<unknown> => ipcRenderer.invoke('audio:tuner:stop'),
      read: (): Promise<unknown> => ipcRenderer.invoke('audio:tuner:read')
    },
    /** Offline WAV render (DAW-B8): a job in the Jobs list. Main asks for the file (save dialog). Reply `{ ok, id, file }`, `{ ok: false, cancelled: true }` or `{ ok: false, error }`. */
    render: {
      start: (section: unknown, refs: Record<string, string>, request: unknown): Promise<unknown> => ipcRenderer.invoke('audio:render:start', section, refs, request)
    },
    /** POST-delivery-wiring: save the post cue sheet (CSV or text) through the save dialog; sealed `.mmenc` when the project is protected. Reply `{ ok, file, sealed }`, `{ ok: false, cancelled: true }` or `{ ok: false, error }`. */
    saveCueSheet: (kind: 'csv' | 'txt', text: string, base: string): Promise<unknown> => ipcRenderer.invoke('postCue:save', kind, text, base),
    /** POST-spectral-render: render a clip's saved spectral recipe from its real source into a new audio file. Reply `{ ok, made, bytes }` or `{ ok: false, error, stale? }`. */
    spectralRender: (section: unknown, trackId: string, clipId: string, refs: Record<string, string>): Promise<unknown> => ipcRenderer.invoke('audio:spectral:render', section, trackId, clipId, refs),
    /** DAW-D9: freeze / bounce an instrument track into new audio. Reply `{ ok, made, bytes }` or `{ ok: false, error }`; the window applies `derivedCommands` (one undo). */
    derive: {
      /** DAW-D16b: `mode` 'realtime' records the track while the transport plays it (forced by main for real-time-only inserts). */
      instrumentBounce: (section: unknown, trackId: string, freeze: boolean, mode?: 'offline' | 'realtime'): Promise<unknown> => ipcRenderer.invoke('audio:derive:instrumentBounce', section, trackId, freeze, mode),
      /** DAW-D16b: cancels the bounce being made (nothing is saved). */
      cancel: (): Promise<unknown> => ipcRenderer.invoke('audio:derive:cancel'),
      /** DAW-CARRY-4: reverse / consolidate / bounce audio clips into new audio. Reply `{ ok, made, bytes }` or `{ ok: false, error }`. */
      clips: (section: unknown, op: 'reverse' | 'consolidate' | 'bounce', clipIds: string[], refs: Record<string, string>): Promise<unknown> => ipcRenderer.invoke('audio:derive:clips', section, op, clipIds, refs),
      /** DAW-E9: stretch / pitch-shift one clip from its original audio. Reply `{ ok, made?, cached?, reset? }` or `{ ok: false, error }`. */
      stretch: (section: unknown, clipId: string, settings: { ratio: number; semitones: number; quality: 'draft' | 'normal' | 'high'; warp?: Array<{ src: number; dst: number }>; tune?: { scale: 'chromatic' | 'major' | 'minor'; key: number; amount: number; speed: number } }, refs: Record<string, string>): Promise<unknown> => ipcRenderer.invoke('audio:derive:stretch', section, clipId, settings, refs),
      /** R12b: process one clip offline from its original audio through a step history. Reply `{ ok, made?, cached?, reset? }` or `{ ok: false, error }`. */
      offline: (section: unknown, clipId: string, history: unknown, refs: Record<string, string>): Promise<unknown> => ipcRenderer.invoke('audio:derive:offline', section, clipId, history, refs)
    }
  },

  /** Screen recording (CAP-record-ui + CAP-schedule, dark behind the dev flag). */
  capture: {
    state: (): Promise<unknown> => ipcRenderer.invoke('capture:state'),
    start: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('capture:start', userInitiated),
    chunk: (bytes: Uint8Array): Promise<unknown> => ipcRenderer.invoke('capture:chunk', bytes),
    pause: (): Promise<unknown> => ipcRenderer.invoke('capture:pause'),
    resume: (): Promise<unknown> => ipcRenderer.invoke('capture:resume'),
    stop: (): Promise<unknown> => ipcRenderer.invoke('capture:stop'),
    recoverable: (): Promise<unknown> => ipcRenderer.invoke('capture:recoverable'),
    library: (): Promise<unknown> => ipcRenderer.invoke('capture:library'),
    discard: (id: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('capture:discard', id, userInitiated),
    marker: (opts?: { name?: string; color?: string }): Promise<unknown> => ipcRenderer.invoke('capture:marker', opts),
    replayConfig: (seconds: number | null): Promise<unknown> => ipcRenderer.invoke('capture:replay-config', seconds),
    replayPreview: (): Promise<unknown> => ipcRenderer.invoke('capture:replay-preview'),
    replaySave: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('capture:replay-save', userInitiated),
    /** Audio lanes of a capture for 'video' or 'music' studio (Music needs `bpm`). */
    audioOpen: (id: string, studio: 'video' | 'music', bpm?: number): Promise<unknown> => ipcRenderer.invoke('capture:audio-open', id, studio, bpm),
    arm: (body: { mode: 'delay' | 'interval'; everyMs: number; maxFires?: number }, userInitiated: boolean): Promise<unknown> =>
      ipcRenderer.invoke('capture:arm', body, userInitiated),
    armCancel: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('capture:arm-cancel', userInitiated),
    onScheduleFire: (cb: (payload: unknown) => void): (() => void) => listen<unknown>('capture:schedule-fire', cb),
    /** The editor confirms its schedule-fire listener + recording indicator are live; main starts no scheduled capture without it. */
    scheduleAck: (): Promise<unknown> => ipcRenderer.invoke('capture:schedule-ack'),
    scheduleUnack: (): Promise<unknown> => ipcRenderer.invoke('capture:schedule-unack')
  },
  /** Image Studio shell (IMG-core, dark behind the imageStudio dev flag). Export always writes a new file chosen in a save dialog. */
  imageStudio: {
    pick: (): Promise<string | null> => ipcRenderer.invoke('image:studio-pick'),
    /** Multi-select targets for sync edits (IMG-sync-edits). */
    pickMany: (): Promise<string[]> => ipcRenderer.invoke('image:studio-pick-many'),
    /** `edits` = optional quick-edit stack (IMG-quick-edit); the preview then shows it. The file is never changed. */
    open: (file: string, edits?: unknown): Promise<{ ok: true; width: number; height: number; preview: string } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('image:studio-open', file, edits),
    export: (
      src: string,
      options: { format: 'png' | 'jpeg' | 'webp'; quality: number; stripMetadata?: boolean },
      edits?: unknown
    ): Promise<{ ok: true; path: string } | { ok: false; reason: string }> => ipcRenderer.invoke('image:studio-export', src, options, edits),
    /** Queue a sync-edits job (existing Jobs panel); returns applied stacks for local persistence. Originals untouched. */
    sync: (
      source: unknown,
      groups: string[],
      targets: { path: string; stack?: unknown }[]
    ): Promise<
      | { ok: true; id: string; count: number; results: { path: string; stack: unknown; unchanged: boolean }[] }
      | { ok: false; reason: string }
    > => ipcRenderer.invoke('image:studio-sync', source, groups, targets),
    /** Multi-select sources for panorama / HDR / focus merge (IMG-merges). */
    mergePick: (): Promise<string[]> => ipcRenderer.invoke('image:studio-merge-pick'),
    /** Save dialog for the NEW merged file (never overwrites a source). */
    mergeSave: (mode: string, format: 'png' | 'jpeg' | 'webp'): Promise<string | null> =>
      ipcRenderer.invoke('image:studio-merge-save', mode, format),
    /** Queue a photo-merge job on the existing Jobs list; originals untouched. */
    merge: (req: {
      mode: 'panorama' | 'hdr' | 'focus'
      sources: string[]
      dest: string
      format: 'png' | 'jpeg' | 'webp'
    }): Promise<{ ok: true; id: string; dest: string } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('image:studio-merge', req),
    /** Save dialog for a NEW thumbnail file (IMG-thumbnail). */
    thumbnailSave: (spec: unknown): Promise<string | null> => ipcRenderer.invoke('image:studio-thumbnail-save', spec),
    /** Export a template thumbnail (new file only; originals untouched). */
    thumbnail: (
      src: string,
      dest: string,
      spec: unknown,
      edits?: unknown
    ): Promise<{ ok: true; path: string } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('image:studio-thumbnail', src, dest, spec, edits),
    /** Save dialog for a NEW social-template draft/export (IMG-social-templates). */
    socialSave: (doc: unknown): Promise<string | null> => ipcRenderer.invoke('image:studio-social-save', doc),
    /** Materialize a bundled social template as a NEW draft file (open in Image Studio). */
    socialOpen: (doc: unknown, dest: string): Promise<{ ok: true; path: string } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('image:studio-social-open', doc, dest),
    /** Export a social template composition as a NEW file (originals untouched). */
    socialExport: (
      doc: unknown,
      dest: string,
      edits?: unknown
    ): Promise<{ ok: true; path: string } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('image:studio-social-export', doc, dest, edits)
  },
  /** Live Studio (LIVE-scenes-sources-ui cp1, dark behind the liveStudio dev flag). Program record always needs a user click. */
  live: {
    scenesLoad: (): Promise<unknown> => ipcRenderer.invoke('live:scenes-load'),
    scenesSave: (set: unknown, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:scenes-save', set, userInitiated),
    programStart: (set: unknown, sceneId: string | undefined, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:program-start', set, sceneId, userInitiated),
    programStop: (): Promise<unknown> => ipcRenderer.invoke('live:program-stop'),
    /** Auto-framing: one downscaled RGBA frame (<=320 px wide) -> subject box or null. Local only. */
    track: (frame: { rgba: Uint8Array; w: number; h: number; protected?: boolean }): Promise<{ cx: number; cy: number } | null> =>
      ipcRenderer.invoke('live:track', frame),
    trackStop: (): Promise<void> => ipcRenderer.invoke('live:track-stop'),
    browserAuthorize: (set: unknown, sourceId: string, url: string, userInitiated: boolean, limits?: { width?: number; height?: number; fps?: number }): Promise<unknown> =>
      ipcRenderer.invoke('live:browser-authorize', set, sourceId, url, userInitiated, limits),
    browserRevoke: (set: unknown, sourceId: string, userInitiated: boolean): Promise<unknown> =>
      ipcRenderer.invoke('live:browser-revoke', set, sourceId, userInitiated),
    browserStatus: (sourceId?: string): Promise<unknown> => ipcRenderer.invoke('live:browser-status', sourceId),
    privacyGet: (): Promise<unknown> => ipcRenderer.invoke('live:privacy-get'),
    privacySet: (active: boolean, userInitiated: boolean, meta?: { safeSceneId?: string; currentSceneId?: string | null; reason?: string }): Promise<unknown> =>
      ipcRenderer.invoke('live:privacy-set', active, userInitiated, meta ?? {}),
    notificationsSuppress: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:notifications-suppress', userInitiated),
    notificationsRestore: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:notifications-restore', userInitiated),
    broadcastKeyHas: (profileId: string): Promise<unknown> => ipcRenderer.invoke('live:broadcast-key-has', profileId),
    broadcastKeySet: (profileId: string, key: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:broadcast-key-set', profileId, key, userInitiated),
    broadcastKeyRemove: (profileId: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:broadcast-key-remove', profileId, userInitiated),
    goLive: (profile: unknown, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:go-live', profile, userInitiated),
    goLiveFrame: (rgba: Uint8Array): Promise<unknown> => ipcRenderer.invoke('live:go-live-frame', rgba),
    goLiveStop: (): Promise<unknown> => ipcRenderer.invoke('live:go-live-stop'),
    goLiveStatus: (): Promise<unknown> => ipcRenderer.invoke('live:go-live-status'),
    chatProviders: (): Promise<unknown> => ipcRenderer.invoke('live:chat-providers'),
    chatConnect: (provider: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:chat-connect', provider, userInitiated),
    chatDisconnect: (provider: string): Promise<unknown> => ipcRenderer.invoke('live:chat-disconnect', provider),
    chatRevoke: (provider: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:chat-revoke', provider, userInitiated),
    chatModerationSet: (m: { blockedNames: string[]; blockedWords: string[] }): Promise<unknown> => ipcRenderer.invoke('live:chat-moderation-set', m),
    chatHistory: (): Promise<unknown> => ipcRenderer.invoke('live:chat-history'),
    onChatEvent: (cb: (e: unknown) => void): (() => void) => listen<unknown>('live:chat-event', cb),
    setupTest: (req: unknown, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:setup-test', req, userInitiated),
    marker: (opts: unknown, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:marker', opts, userInitiated),
    privateTest: (opts: unknown, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:private-test', opts, userInitiated),
    scheduleList: (): Promise<unknown> => ipcRenderer.invoke('live:schedule-list'),
    scheduleUpsert: (entry: unknown, baseRevision: number, userInitiated: boolean): Promise<unknown> =>
      ipcRenderer.invoke('live:schedule-upsert', entry, baseRevision, userInitiated),
    scheduleCancel: (id: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:schedule-cancel', id, userInitiated),
    scheduleAck: (): Promise<unknown> => ipcRenderer.invoke('live:schedule-ack'),
    onScheduleFire: (cb: (e: unknown) => void): (() => void) => listen<unknown>('live:schedule-fire', cb),
    guestsSnapshot: (): Promise<unknown> => ipcRenderer.invoke('live:guests-snapshot'),
    guestsStart: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:guests-start', userInitiated),
    guestsStop: (): Promise<unknown> => ipcRenderer.invoke('live:guests-stop'),
    guestsInvite: (scope: 'audio' | 'audio-video', ttlMs: number | null, userInitiated: boolean): Promise<unknown> =>
      ipcRenderer.invoke('live:guests-invite', scope, ttlMs, userInitiated),
    guestsAccept: (peerId: string, userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:guests-accept', peerId, userInitiated),
    guestsDecline: (peerId: string): Promise<unknown> => ipcRenderer.invoke('live:guests-decline', peerId),
    guestsLeave: (peerId: string): Promise<unknown> => ipcRenderer.invoke('live:guests-leave', peerId),
    guestsAckNotice: (userInitiated: boolean): Promise<unknown> => ipcRenderer.invoke('live:guests-ack-notice', userInitiated)
  },
  /** Capture profiles (CAP-profiles / CP-9). Apply never starts recording — Start remains a separate action. */
  captureProfiles: {
    list: (): Promise<unknown> => ipcRenderer.invoke('captureProfiles:list'),
    save: (preset: unknown): Promise<unknown> => ipcRenderer.invoke('captureProfiles:save', preset),
    remove: (id: string): Promise<unknown> => ipcRenderer.invoke('captureProfiles:delete', id),
    setActive: (id: string | null): Promise<unknown> => ipcRenderer.invoke('captureProfiles:setActive', id)
  },

  /** FX-W1 effect stacks / transition sets / looks (main: fxPresets.ts). Conflict preview on import; no path crosses. */
  fxPresets: fxPresetBridge((channel, ...args) => ipcRenderer.invoke(channel, ...args)),

  /** Data disc burner (R12b): dialogs run in main; the window gets opaque file tokens only. Editor window only. */
  dataDisc: {
    /** `kind` 'files' or 'folder'; `{ ok, items: { token, name, dir, bytes, files }[], failed }`. */
    add: (kind: 'files' | 'folder'): Promise<unknown> => ipcRenderer.invoke('disc:data:add', { kind }),
    plan: (req: { tokens: string[]; label: string }): Promise<unknown> => ipcRenderer.invoke('disc:data:plan', req),
    drives: (): Promise<unknown> => ipcRenderer.invoke('disc:data:drives'),
    saveIso: (req: { tokens: string[]; label: string }): Promise<unknown> => ipcRenderer.invoke('disc:data:saveIso', req),
    burn: (req: { tokens: string[]; label: string; recorderId: string }): Promise<unknown> => ipcRenderer.invoke('disc:data:burn', req),
    cancel: (): Promise<unknown> => ipcRenderer.invoke('disc:data:cancel'),
    /** Burn phases and progress (`{ phase, percent?, message? }`). */
    onBurnEvent: (cb: (e: unknown) => void): (() => void) => listen('disc:data:burnEvent', cb)
  },

  /** Operation layer audit trail (editor only; content-free entries). */
  ops: {
    audit: (entry: unknown): Promise<void> => ipcRenderer.invoke('ops:audit', entry),
    auditList: (): Promise<unknown[]> => ipcRenderer.invoke('ops:auditList'),
    /** Main's decision on whether the assistant may use protected items (profile setting `ai.allowProtected`). */
    policy: (): Promise<{ allowProtected: boolean }> => ipcRenderer.invoke('ops:policy'),
    /** Single-use approval token for exactly one plan (null: refused). Redeemed once by `redeem`. */
    approve: (binding: unknown, confirmed?: boolean): Promise<string | null> => ipcRenderer.invoke('ops:approve', binding, confirmed === true),
    redeem: (token: string, binding: unknown): Promise<boolean> => ipcRenderer.invoke('ops:redeem', token, binding)
  },

  /** Project replication to view windows (D3.3). The main process only relays; the editor is the authority. */
  replica: {
    publish: (m: ReplicaMessage): void => ipcRenderer.send('replica:publish', m),
    snapshotTo: (to: number, msg: ReplicaMessage): void => ipcRenderer.send('replica:snapshotTo', { to, msg }),
    onViews: (cb: (n: number) => void): (() => void) => listen('replica:views', cb),
    onResync: (cb: (viewId: number) => void): (() => void) => listen('replica:resync', cb),
    request: (): void => ipcRenderer.send('replica:request'),
    /** View to editor: an edit/undo/redo intent (D3.3b); the editor answers with `onResult`. */
    sendIntent: (intent: Intent): void => ipcRenderer.send('replica:intent', intent),
    onIntent: (cb: (arg: { from: number; panel: string | null; intent: unknown }) => void): (() => void) => listen('replica:intent', cb),
    resultTo: (to: number, result: IntentResult): void => ipcRenderer.send('replica:resultTo', { to, result }),
    onResult: (cb: (r: IntentResult) => void): (() => void) => listen('replica:result', cb),
    onResume: (cb: () => void): (() => void) => listen('power:resume', cb),
    onMessage: (cb: (m: ReplicaMessage) => void): (() => void) => listen('replica:message', cb)
  },

  /** Shared UI state for pop-out windows (D3.6): the editor publishes, a view reads and sends intents. */
  ui: {
    publish: (msg: UiMessage, except?: number): void => ipcRenderer.send('ui:publish', { msg, except }),
    snapshotTo: (to: number, msg: UiMessage): void => ipcRenderer.send('ui:snapshotTo', { to, msg }),
    onMessage: (cb: (m: UiMessage) => void): (() => void) => listen('ui:message', cb),
    send: (intent: UiIntent): void => ipcRenderer.send('ui:intent', intent),
    onIntent: (cb: (arg: { from: number; panel: string | null; intent: unknown }) => void): (() => void) => listen('ui:intent', cb),
    focusEditor: (): void => ipcRenderer.send('ui:focusEditor')
  },

  openPath: (p: string): Promise<string> => ipcRenderer.invoke('shell:openPath', p),
  showItem: (p: string): Promise<void> => ipcRenderer.invoke('shell:showItem', p)
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
