import { castDraft } from 'immer'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toggleFocus, type FocusSnapshot } from '../../shared/focusMode'
import { getSelection, subscribeSelection } from './store/selection'
import { fitPreviewRunning } from './store/fitToLength'
import { addModelFromPicker } from './store/layers'
import { focusPanel, useDeriveInspectorKind } from './store/inspectorKind'
import { assignItems } from '../../shared/assign'
import type { PerformanceSettings } from '../../shared/perf'
import type { UiPresets } from '../../shared/uiSync'
import { DEFAULT_INSPECTOR, normalizeInspector, type InspectorPrefs } from '../../shared/inspector'
import { montageTimeline } from '../../shared/montage/generate'
import { layoutLabel, parseResolution } from '../../shared/montage/layouts'
import { renderDefaults } from '../../shared/montage/renderDefaults'
import { insertedLabel } from '../../shared/montage/scenes'
import { maxPanelsShown } from './components/LayoutPanel'
import { shuffle } from '../../shared/timeline'
import { asStillImageItem, unsupportedImageNote } from '../../shared/stillGif'
import {
  DEFAULT_LIBRARY_PREFS,
  DEFAULT_MODE_LAYOUT,
  DEFAULT_ADVANCED_LAYOUT,
  type AppSettings,
  type AssignMode,
  type AudioTrack,
  type EditorMode,
  type ModeLayout,
  type MediaItem,
  type LockedProjectFile,
  type LockedSession,
  type OpenedProject,
  type PanelConfig,
  type Project,
  type RelinkMatch,
  type RenderSettings,
  type ScanProgress,
  type SecurityState,
  type SessionData
} from '../../shared/types'
import * as store from './store/project'
import { refreshPluginStatesForSave } from './store/plugins'
import { createDebouncedSave, type DebouncedSave } from './store/debouncedSave'
import { autosaveDelayMs, autosaveSecondsFor } from '../../shared/autosavePolicy'
import { classifyPath } from '../../shared/filter'
import { jobPercent, type JobSummary } from '../../shared/jobs'
import {
  LazyConvertView as ConvertView,
  LazyMediaToolsView as MediaToolsView,
  LazyMusicWorkspace as MusicWorkspace,
  LazySplitView as SplitView
} from './components/lazyViews'
import { openSplitFile } from './store/split'
import { JobsPanel } from './components/JobsPanel'
import { DocumentsWorkspace } from './components/documents/DocumentsWorkspace'
import { LiveWorkspace } from './components/live/LiveWorkspace'
import { useLiveStudioFlag } from './store/liveStudioFlag'
import { useImageStudioFlag } from './store/imageStudioFlag'
import { ImageWorkspace } from './components/image/ImageWorkspace'
import { newMathDocument, newMindMapDocument, newPdfDocument, newStoryboardDocument, newTextDocument } from './store/documentsEdits'
import { RelinkDialog } from './components/RelinkDialog'
import { FailedUnlockNotice, LockScreen, formatFailedUnlockAlert } from './components/LockScreen'
import { HomePage, NamePrompt } from './components/HomePage'
import { FALLBACK_NAME, needsNamePrompt, startRoute, type Profile } from '../../shared/profile'
import { type Tab as SecurityTab } from './components/SecurityDialog'
import { queuePrefsJump } from './components/prefsSectionMemory'
import { requestApplyCaptureProfile } from './store/captureProfileActions'
import { toggleTimecodeLeader, toggleClockLeader } from './store/timecodeSync'
import { SectionLock } from './components/SectionLock'
import { PerformanceDialog } from './components/PerformanceDialog'
import { AssignDialog } from './components/AssignDialog'
import { PanelAddDialog, type PanelAddChoice } from './components/PanelAddDialog'
import { PanelMediaList } from './components/PanelMediaList'
import { addFilesToPanel, panelAddKey, rebuildPanelNow } from './store/panelMedia'
import { GENERATOR_PRESETS, insertGeneratorAtPlayhead } from './store/generators'
import { panelAddRefusal, type PanelAddMode } from '../../shared/montage/panelAdd'
import { normalizePanels } from '../../shared/project'
import { TitlesDialog } from './components/TitlesDialog'
import { renameAdded } from './store/titles'
import { AudioPanel } from './components/AudioPanel'
import { MediaLibrary } from './components/MediaLibrary'
import { RenderDialog } from './components/RenderDialog'
import { TimelineView } from './components/TimelineView'
import { BrowserView, requestBrowserPanel, requestBrowserSaveToLibrary, requestBrowserSendToProject } from './components/BrowserView'
import { setBrowserSendToProjectHost } from './store/browserSendToProject'
import { normalizeBackground } from '../../shared/background'
import { entryOf, forgetAfter, pendingAfter, projectKey } from './store/afterExport'
import { Header } from './components/Header'
import { musicShown as isMusicShown, shownStudio, useNavigation } from './navigation'
import { StatusStrip } from './components/StatusStrip'
import type { StripSave } from '../../shared/statusStrip'
import { HubView } from './components/HubView'
import { rememberTodayStep, type TodayStepEntry } from './store/todaySteps'
import { nextStepInputFromProject, projectNextStep } from '../../shared/projectNextStep'
import { recordEditMs } from './store/weekEditTime'
import { applyResumePosition, requestResumeAfterOpen, snapshotResumePosition, takePendingResume } from './store/homeResume'
import { FLAGS, resolveLaunch } from '../../shared/startup'
import { runDetachedUiCommand, type DetachedUiDeps } from './components/appDetachedUiRun'
import { resolveAppGate } from './store/appGate'
import { markUnlockedOnce } from './store/lockSession'
import { AppStartupGate } from './components/AppStartupGate'
import { recentProjectMenuItems } from './components/mediaLibraryToolbar'
import { appLockTitle, hubContinueName, montageExportProps } from './store/appHubProps'
import { addProjectToHome } from './store/homeProjects'
import { touchRecentMeta } from '../../shared/recentMeta'
import { normalizeDevicePrefs } from '../../shared/audioDevices'
import { starterMusicSection, type StarterOptions } from '../../shared/music/starter'
import { demoMusicSection } from '../../shared/music/demoProject'
import { INPUT_PRESETS_LABS_ID } from '../../shared/music/inputPresets'
import { PICTURE_MOD_LABS_ID } from '../../shared/music/visualModulationModel'
import { labsFlagEnabled } from './components/LabsSettingsSection'
import { WhatsNewDialog } from './components/WhatsNewDialog'
import { CombinedMusicLanes } from './components/music/CombinedMusicLanes'
import { CombinedAudioStatus } from './components/music/CombinedAudioStatus'
import { readMusic } from '../../shared/music/model'
import { CombinedPlayhead } from './components/CombinedPlayhead'
import { MusicVideoAssists } from './components/musicVideo/MusicVideoAssists'
import { AutoMontageHost } from './components/musicVideo/AutoMontageHost'
import { CutToBeatVideoHost } from './components/musicVideo/CutToBeatVideoHost'
import { pickAndImportAudio } from './store/musicImport'
import { MUSIC_RECORD_EVENT, playStopMusic } from './store/musicShortcuts'
import { runClipEdit, runDeleteSelectedClips } from './store/musicEdits'
import { runDuplicateClipWithFollow } from './store/automationFollow'
import { focusAutomationFollow, focusAutomationWriteSelection, focusClipField, focusClipStretch, focusClipTune, focusNoteRepeat, focusPanLaw, focusRecordSafe, focusSamplePencil } from './components/music/focusFields'
import { RenderMixDialog } from './components/music/RenderMixDialog'
import { MidiFileDialog } from './components/music/MidiFileDialog'
import { exportMidiFile, importMidiFile, type MidiFileOutcome } from './store/midiFiles'
import { openExchangePackageIntoSong } from './store/exchangeImport'
import { ExchangeSaveDialog } from './components/music/ExchangeSaveDialog'
import { BurnAudioCdDialog } from './components/music/burnAudioCdDialog'
import { BurnDataDiscDialog } from './components/burnDataDiscDialog'
import { exportTimelineFile, importTimelineFile, sendTimelineTo } from './store/timelineInterchange'
import { IngestOffloadDialog } from './components/ingest/IngestOffloadDialog'
import { IngestSyncPanel } from './components/ingest/IngestSyncPanel'
import { SendTimelineDialog } from './components/SendTimelineDialog'
import { NewMusicDialog } from './components/music/NewMusicDialog'
import { AudioDeviceSetup } from './components/music/AudioDeviceSetup'
import { PluginBrowser } from './components/music/PluginBrowser'
import { FxPresetBrowser } from './components/FxPresetBrowser'
import { PerformancePanel } from './components/music/PerformancePanel'
import { parseWorkspaceMode, studioWindowPlan, switchStudioLayouts, workspaceView, type WorkspaceMode } from '../../shared/workspaceMode'
import { StudioNotice } from './components/StudioNotice'
import { AudioOriginalsNotice } from './components/AudioOriginalsNotice'
import { CrashNotice } from './components/CrashNotice'
import { DiagnosticsReportDialog } from './components/DiagnosticsReportDialog'
import { t } from './store/i18n'
import { sourcesOf } from '../../shared/music/sources'
import { isProtectedAudioRef } from '../../shared/protectedAudio'
import type { MenuItem } from './components/Menu'
import { registerCommands, runCommand } from './store/commands'
import { MenuBarBindings } from './components/MenuBarBindings'
import type { BarMenu } from './components/MenuBar'
import { cancelInstrumentBounce, getBounceUi, subscribeBounceUi } from './store/instrumentBounce'
import { useShortcuts } from './useShortcuts'
import { getLibrarySelection } from './store/librarySelection'
import { requestImageCommand } from './store/imageCommands'
import { openSourceMonitor } from './store/sourceMonitor'
import { APP_COMMAND_IDS, resolveMenu, type AppCommand } from './store/menuItems'
import { MENU_MODEL } from '../../shared/menuModel'
import { commandById, isCommandId, type CommandContext } from '../../shared/commands'
import { CommandContextMirror } from './components/CommandContextMirror'
import { QuickView } from './components/QuickView'
import { AdvancedView } from './components/AdvancedView'
import { SECTION_IDS, type MontageCtx } from './components/montageSections'
import { StorageDialog } from './components/StorageDialog'
import { UpdatesDialog } from './components/UpdatesDialog'
import { UpdateNotice } from './components/UpdateNotice'
import { InstallUpdateFlow, type ProjectInfo, type SaveOutcome } from './components/InstallUpdateFlow'
import { PreferencesDialog } from './components/PreferencesDialog'
import { PictureOutputDialog } from './components/PictureOutputDialog'
import { backupPolicyFor } from '../../shared/backupPolicy'
import { SetupIntro, SetupWizard } from './components/SetupWizard'
import { TutorialPanel, type HelpTab } from './help/TutorialPanel'
import { useWhatsThis } from './help/WhatsThis'
import { FirstUseTipCard } from './help/FirstUseTip'
import { NotificationCentre, type NotificationHandlers } from './components/NotificationCentre'
import {
  pushNotification,
  pushToastNotification,
  seedDemoNotifications,
  setNotificationsOpen,
  syncJobNotifications,
  syncUpdateNotification,
  toggleNotificationsOpen,
  useNotificationState
} from './store/notifications'
import { shouldSuppressToast } from '../../shared/notifications'
import { musicPlaying } from './store/musicTransport'
import { getRecStrips } from './store/recStrips'
import { isAnythingPlaying } from './store/playback'
import { NOTIFICATION_STRIP_HINT } from '../../shared/statusStrip'
import { dismissTip } from '../../shared/firstUseTips'
import { helpScreenOf } from '../../shared/screenHelp'
import { appFirstUseWhere, appStripSaveStatus, appStudioStripLine } from './store/appComplexityHelpers'
import { getMusicViewMode, setMusicViewMode } from './components/music/musicViewMode'
import { registerCombinedActions } from './store/combined'
import { registerSendTo } from './store/sendToRegister'
import { getMusicSelection } from './store/music'
import type { HelpTopicId } from '../../shared/helpTopics'
import { AssistantPanel } from './components/AssistantPanel'
import { NotesPanel, createNotesDocument, insertCurrentTimeInNotes } from './components/notes/NotesPanel'
import { getTrackNotesView, openTrackNotesForSelection, toggleTrackNoteBadges } from './store/trackNotes'
import { getTimelineNotesView, jumpToNextTimelineNote, notesLaneShown, requestAddTimelineNote, timelineNoteCount, toggleNotesLane } from './store/timelineNotes'
import { musicSelection } from './store/musicSelection'
import { getNotesPanel, notesDockAttr, showAllNotes, toggleNotesPanel, useNotesPanel } from './store/notesPanel'
import { clearChat } from './store/assistant'
import type { AssistantStatus } from '../../shared/ai'
import { TourOverlay, reducedMotion } from './help/TourOverlay'
import { useAppearance } from './appearance'
import { setHoverAutoplay, stopHoverPreviews } from './hover/hoverPreview'
import { setHoverSnippetSetting } from './hover/scrubRuntime'
import { tourFor, type TourId } from '../../shared/tours'
import { setExportDefaults } from './store/exportRequest'
import { installTooltips, setTooltipPrefs } from './help/tooltips'
import { DEFAULT_TOOLTIPS } from '../../shared/help'
import { initialSetup, startupPrompt } from '../../shared/setup'
import { UnsavedDialog } from './components/UnsavedDialog'
import { SignOutDialog } from './components/SignOutDialog'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { initKeymapFromStorage } from './store/keymap'
import { CommandSearch } from './components/CommandSearch'
import { EverythingSearch } from './components/EverythingSearch'
import type { Cx1Open } from './components/cx1Search'
import { requestReveal } from './store/revealRequest'
import { LyricsHost } from './components/LyricsHost'
import { AddAccountDialog } from './components/AddAccountDialog'
import { ACCOUNT_SETTINGS_CHANGED } from '../../shared/accounts'
import { PreviewPlayer } from './components/PreviewPlayer'
import { VariationsHost } from './components/VariationsHost'
import { BranchesHost } from './components/BranchesHost'
import { MixerPanel } from './components/MixerPanel'
import { PodcastHost } from './components/podcast/PodcastDialog'
import { HistoryPanel } from './components/HistoryPanel'
import { EditIndexPanel } from './components/EditIndexPanel'
import { VideoScopesPanel } from './components/VideoScopesPanel'
import { LibraryPickerDialog, LibraryView, type LibraryPicker } from './components/LibraryView'
import { assetToMedia, assetToTrack, forgetLibrary, movedAssets, refreshLibrary, useLibrary, useLibraryTitles } from './store/library'
import {
  isProtectedPath,
  pointAtCollected,
  protectedDisplayName,
  protectedId,
  type AssetView,
  type CollectResult,
  type DomainRecord
} from '../../shared/library'
import {
  CollectSourcesDialog,
  externalSources,
  LockedProjectPanel,
  ProjectPasswordDialog,
  ProjectRecoveryKeyDialog,
  ProjectUnlockDialog,
  ProtectProjectDialog,
  RemoveProjectPasswordDialog
} from './components/ProjectProtection'
import { displayTitle } from '../../shared/titles'
import { startProjectLifetime } from './store/projectLifetime'
import { projectBaseName, projectNameOf, projectNameProblem, renamedRecent, samePath } from '../../shared/projectName'
import { lockOpenProjectsWhenAppLocks as lockProjectsOnAppLockPref } from '../../shared/lockOpenProjectsWhenAppLocks'
import { setMixerOpen, useMixerOpen } from './store/mixer'
import { captureHistoryLocation, jumpHistory, setHistoryOpen, setHistoryStudioHooks, useHistoryOpen } from './store/historyPanel'
import { setEditIndexOpen, useEditIndexOpen } from './store/editIndexPanel'
import { setVideoScopesOpen, useVideoScopesOpen } from './store/videoScopesPanel'
import { setHistoryLocationProvider } from './store/project'
import { HISTORY_MENU_LIMIT } from '../../shared/history'
import { setAdvancedMode } from './store/editorMode'
import { addTitle, forgetProtectedText } from './store/texts'
import { addTransitionToSelection, normalizeSelectedLoudness, resetSelectedColourGrade, toggleSelectedClipGate } from './store/clipEdits'
import { toggleGradeBeforeAfter } from './preview/gradePreview'
import { onMonitor, setMonitor } from './preview/monitor'
import { activePreview } from './preview/active'
import { forgetProtectedThumbs } from './components/Thumb'
import { PlayerDock } from './components/PlayerDock'
import { ContextMenu } from './components/ContextMenu'
import type { PlayerHost } from './store/playerActions'
import { notePlayerView, openPlayer, pickAndPlay, usePlayerPageAsk, usePlayerQueue } from './store/player'
import { displayTitle as playerItemTitle } from '../../shared/player'
import { PlayerPage } from './components/PlayerPage'
import { queueFrom } from '../../shared/player'
import { forgetProtectedSceneShots } from './preview/sceneShots'
import { forgetCapture } from './preview/capture'
import { ThumbnailDialog } from './components/ThumbnailDialog'
import { Dialog as UiDialog } from './ui/Dialog'
import { Button as UiButton } from './ui/Button'
import { closeThumbnailDialog, openThumbnailDialog } from './store/thumbDialog'
import { applyIntent } from './store/intents'
import { startReplication } from './store/replication'
import { SETTING_LABELS, editMedia, editAudio, editPanel, editRender } from './store/renderEdits'
import { DetachedRail } from './components/DetachedRail'
import { startUiSync, type UiSync } from './store/uiSync'
import { startMonitorFeed, useOpenMonitors } from './store/monitors'
import { startRecordMonitor } from './store/monitorRecord'
import { clampMaxMonitors, nextMaxMonitors } from '../../shared/monitors'
import { startWorkspaceState, useDetached } from './store/workspace'
import { WorkspacePresetDialog } from './components/WorkspacePresetDialog'
import { RestoreBackupDialog } from './components/RestoreBackupDialog'
import { SnapshotsDialog } from './components/SnapshotsDialog'
import { applyLayout, builtinPresets, layoutOf, type WorkspacePreset } from '../../shared/workspacePreset'
import { mediaUrl, unloadProtectedMedia } from './util'

/** Undo labels for settings changes. */
/** Stable empty list (the shared UI state compares by identity). */
const NO_PRESETS: never[] = []


interface AssignRequest {
  ids: string[]
  title: string
}

/** "Add files to panel N…" (task T22): the panel and what to start with. */
interface PanelAddRequest {
  panel: number
  ids?: string[]
  assets?: AssetView[]
}

/** Files read from disk for one panel: where they go, and whether the panel is rebuilt when reading is done. */
interface ScanTarget {
  panel: number
  mode: PanelAddMode
  rebuild: boolean
  /** Undo key shared with the rest of the same add. */
  key: string
}

const RENAME_TIP =
  'Rename the project (F2). A saved project’s file is renamed in its folder; rename it again to undo. Exports already made keep their names.'

/** What the autosave writes; a project with its own password is sealed with it in the main process. */
const sessionOf = (s: store.ProjectState): SessionData => ({
  version: 3,
  project: s.canonical,
  filePath: s.filePath,
  dirty: s.dirty,
  savedAt: Date.now(),
  protection: s.protection
})

type ProjectDialog = 'protect' | 'change' | 'remove' | 'recovery' | 'collect'
/** The autosaved project, or a file being opened, asks for its own password. */
type UnlockAsk = { kind: 'session'; recovery: boolean } | { kind: 'file'; filePath: string; recovery: boolean }

/** A section is usable unless its lock is on and it is not unlocked right now (no security state: usable). */
function sectionIsOpen(section: { on: boolean; open: boolean } | undefined): boolean {
  return section?.on !== true || section.open
}

/** Unlocked: no lock configured, or the lock is open and needs no new secret. */
function isSessionUnlocked(security: { mode: string; locked: boolean; needsNewSecret: boolean } | null | undefined): boolean {
  return !!security && (security.mode === 'off' || (!security.locked && !security.needsNewSecret))
}

/** A fresh install (not a guest) that has not been asked yet is offered the setup. */
function willAskSetup(settings: { setup?: Parameters<typeof startupPrompt>[0] } | null | undefined, guest: boolean | null | undefined, alreadyPrompted: boolean): boolean {
  return !!settings && guest === false && startupPrompt(settings.setup) === 'setup' && !alreadyPrompted
}

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const doc = store.useProjectState()
  const documentSerial = store.getDocumentSerial()
  const project = doc.project
  useLibraryTitles()
  const { media, audio, panels } = project
  const [selectedPanel, setSelectedPanel] = useState(0)
  const [assign, setAssign] = useState<AssignRequest | null>(null)
  const [panelAdd, setPanelAdd] = useState<PanelAddRequest | null>(null)
  const [scan, setScan] = useState<ScanProgress | null>(null)
  const scanRef = useRef<{ id: number; newIds: string[]; newAudio?: string[]; target?: ScanTarget }>({ id: 0, newIds: [] })
  /** Files the last scan added, until they are titled or the offer is dismissed. */
  const [added, setAdded] = useState<{ media: string[]; audio: string[]; open: boolean } | null>(null)
  const [relinkMatches, setRelinkMatches] = useState<RelinkMatch[] | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** Unsaved changes brought back from the last session's autosave. */
  const [recovered, setRecovered] = useState<{ filePath: string | null; savedAt: number | null } | null>(null)
  /** A file made by a newer version (or needing unknown features): it can't be saved over, only under a new name. */
  const [readOnly, setReadOnly] = useState<{ file: string; reason: string } | null>(null)
  const readOnlyRef = useRef(readOnly)
  const saveErrorRef = useRef<string | null>(null)
  const [installing, setInstalling] = useState(false)
  readOnlyRef.current = readOnly
  const [rendering, setRendering] = useState<false | { details: boolean }>(false)
  // Navigation store (ARCH-navigation-store): the only place page and session studio change. App renders by its state.
  const nav = useNavigation(FLAGS)
  const liveStudio = useLiveStudioFlag()
  const imageStudio = useImageStudioFlag()
  const { openPage, enterEditor } = nav
  const view = nav.state.page
  const playerQ = usePlayerQueue()
  const playerNow = playerQ ? playerQ.items[playerQ.index] : null
  // OP-2: the Player is a page. Every "Play" (lists, jobs, Open file…) asks for it; the player store learns the shown page
  // so the floating player (queue actions only) stays on the page where it started.
  const playerPageAsk = usePlayerPageAsk()
  useEffect(() => {
    if (playerPageAsk) openPage('player')
  }, [playerPageAsk, openPage])
  useEffect(() => notePlayerView(view), [view])
  const [jobs, setJobs] = useState<JobSummary[]>([])
  const [security, setSecurity] = useState<SecurityState | null>(null)
  const [prefsEpoch, setPrefsEpoch] = useState(0)
  const [securityTab, setSecurityTab] = useState<SecurityTab | undefined>(undefined)
  const [showPerf, setShowPerf] = useState(false)
  const [showStorage, setShowStorage] = useState(false)
  const [showUpdates, setShowUpdates] = useState(false)
  const [showPrefs, setShowPrefs] = useState(false)
  /** New Music Project: the first-run sheet is open (with the saved sample rate, if any). */
  const [newMusicAsk, setNewMusicAsk] = useState<{ sampleRate?: number } | null>(null)
  const [showAudioSetup, setShowAudioSetup] = useState(false)
  const [showPlugins, setShowPlugins] = useState(false)
  const [showFxPresetBrowser, setShowFxPresetBrowser] = useState(false)
  const [showPerformance, setShowPerformance] = useState(false) // DAW-E6c
  const [showRenderMix, setShowRenderMix] = useState(false)
  const [showPictureOutput, setShowPictureOutput] = useState(false)
  const [midiFile, setMidiFile] = useState<{ title: string; outcome: MidiFileOutcome } | null>(null)
  const [showExchangeSave, setShowExchangeSave] = useState(false)
  const [showAudioCd, setShowAudioCd] = useState(false)
  const [showDataDisc, setShowDataDisc] = useState(false)
  const [showIngestOffload, setShowIngestOffload] = useState(false)
  const [showIngestSync, setShowIngestSync] = useState(false)
  const [sendTimeline, setSendTimeline] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  /** The home page is showing (null: not decided yet at start). Locking while in the app keeps this false, so the unlock screen shows. */
  const [atHome, setAtHome] = useState<boolean | null>(null)
  const [showSetup, setShowSetup] = useState(false)
  const [showIntro, setShowIntro] = useState(false)
  const [showTutorial, setShowTutorial] = useState(false)
  const [helpTopic, setHelpTopic] = useState<HelpTopicId | null>(null)
  const [helpOfflinePage, setHelpOfflinePage] = useState<string | null>(null)
  const [helpTab, setHelpTab] = useState<HelpTab>('screen')
  const [showAssistant, setShowAssistant] = useState(false)
  const notesPanel = useNotesPanel()
  const [assistantStatus, setAssistantStatus] = useState<AssistantStatus | null>(null)
  const refreshAssistant = useCallback(() => {
    void window.api.assistant
      .status()
      .then(setAssistantStatus)
      .catch(() => setAssistantStatus(null))
  }, [])
  // Workspace presets (W3): the profile's custom layouts (names and numbers only), loaded once the app is unlocked.
  const [presets, setPresets] = useState<WorkspacePreset[]>([])
  const [presetDialog, setPresetDialog] = useState<'save' | 'manage' | null>(null)
  const [demoBusy, setDemoBusy] = useState(false)
  const [tour, setTour] = useState<{ id: TourId; run: number } | null>(null)
  const [saving, setSaving] = useState(false)
  /** Bumped by Project ▾ → Rename…: the top bar opens the name for editing. */
  const [renameAsk, setRenameAsk] = useState(0)
  const [backupAsk, setBackupAsk] = useState<string | null>(null)
  const [snapshotsAsk, setSnapshotsAsk] = useState<string | null>(null)
  const [pending, setPending] = useState<{ action: string; run: () => void } | null>(null)
  const [showSignOut, setShowSignOut] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showReportProblem, setShowReportProblem] = useState(false)
  const [showWhatsNew, setShowWhatsNew] = useState(false)
  const [showSendFeedback, setShowSendFeedback] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showEverythingSearch, setShowEverythingSearch] = useState(false)
  /** Focus before Command Search opened; Dialogs opened from a command restore to this (not body). */
  const searchReturnFocus = useRef<HTMLElement | null>(null)
  // Accounts: what the Home page's "Add account" does here, whether this is a guest session, and the pending request to open it.
  const [addMode, setAddMode] = useState<string | null>(null)
  const [guest, setGuest] = useState<boolean | null>(null)
  const [showAddAccount, setShowAddAccount] = useState(false)
  const wantAdd = useRef(false)
  const [guestOn, setGuestOn] = useState(false)
  useEffect(() => {
    const refresh = (): void => void window.api.profiles.accountInfo().then((i) => { setAddMode(i.mode); setGuestOn(i.guestEnabled) }).catch(() => {})
    refresh()
    void window.api.profile.signOutInfo().then((i) => setGuest(i.guest))
    // Account settings can change while the app is open (Manage profiles…): re-read them then, and when the window regains focus.
    window.addEventListener(ACCOUNT_SETTINGS_CHANGED, refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener(ACCOUNT_SETTINGS_CHANGED, refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  const [focusPreview, setFocusPreview] = useState(false)
  const [picker, setPicker] = useState<LibraryPicker | null>(null)
  const unlockedRef = useRef(false)
  const isUnlocked = useCallback(() => unlockedRef.current, [])
  const studioRef = useRef<WorkspaceMode>('video')
  const getStudio = useCallback(() => studioRef.current, [])
  const openStudioRef = useRef<(s: WorkspaceMode) => void>(() => undefined)
  useEffect(() => {
    // UX-cross-app-handoff: "Edit audio in Music Studio" asks App to show the Music Studio.
    const h = (e: Event): void => {
      const want = parseWorkspaceMode((e as CustomEvent<string>).detail)
      openStudioRef.current(want)
    }
    window.addEventListener('mm:open-studio', h)
    return () => window.removeEventListener('mm:open-studio', h)
  }, [])
  const [sessionLoaded, setSessionLoaded] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  const sessionSave = useRef<DebouncedSave | null>(null)
  if (!sessionSave.current) {
    const interval = (): number => autosaveDelayMs(settingsRef.current?.autosaveSeconds)
    // maxWait: continuous editing is still written once per interval (a crash loses at most that much), never starved.
    sessionSave.current = createDebouncedSave(() => {
      // While locked the workspace holds an empty stand-in; the sealed autosave must stay as it is.
      if (projectLockRef.current) return
      // FIX-REVIEW-1.6.16 L12: a Fit to length preview is never autosaved (a crash must not recover the previewed pieces);
      // ending the preview restores the project and schedules the save again.
      if (fitPreviewRunning()) return
      window.api.setSession(sessionOf(store.getState())).catch(() => {})
    }, interval, { maxWait: interval })
  }
  const projectLoaded = useRef(false)
  /** The project in the workspace is locked: none of it is loaded and nothing is autosaved. */
  const [projectLock, setProjectLock] = useState<{ recovery: boolean } | null>(null)
  const projectLockRef = useRef<{ recovery: boolean } | null>(null)
  const [unlockAsk, setUnlockAsk] = useState<UnlockAsk | null>(null)
  const [projectDialog, setProjectDialog] = useState<ProjectDialog | null>(null)
  const lib = useLibrary()
  // Protected Library items that can be read right now (a locked area's items aren't listed).
  const openProtected = useMemo(() => new Set((lib?.assets ?? []).flatMap((a) => (isProtectedPath(a.src) ? [protectedId(a.src)] : []))), [lib])
  const mediaProblem = useCallback(
    (m: MediaItem): string | null => (m.missing ? 'Missing' : isProtectedPath(m.path) && !openProtected.has(protectedId(m.path)) ? 'Locked' : null),
    [openProtected]
  )
  const layoutRef = useRef(1)
  const settingsRef = useRef<AppSettings | null>(null)
  settingsRef.current = settings

  useEffect(() => {
    void window.api.profile.get().then(setProfile)
  }, [])

  // Views (D3.3) follow the project through the main process; nothing is sent while there are none.
  // Pop-out windows (D3.4): which panels are detached; a loaded project closes the previous project's windows.
  useEffect(() => {
    const off = startWorkspaceState()
    const offLifetime = startProjectLifetime()
    const offLoad = store.onLoad((p, filePath) => {
      // DAW-CARRY-5b: a music project with clips (audio or MIDI) has content too, so its remembered music pop-outs come back.
      const m = readMusic(p.music)
      const musicContent = m.status === 'ok' && (m.section.tracks.some((t) => (t.clips ?? []).length > 0) || (m.section.midi?.clips.length ?? 0) > 0)
      void window.api.workspace.projectLoaded(!!filePath || p.media.length > 0 || musicContent)
      // A new/opened/closed project ends any MIDI take: main bumps its project generation (DAW-D3 cp1c3). Failure is harmless.
      // When it has settled, the music transport re-checks for finished takes of this project that were never placed.
      void Promise.resolve(window.api.audio.midiCapture({ action: 'projectChanged' })).catch(() => undefined).then(() => window.dispatchEvent(new Event('mm:midi-project-changed')))
    })
    return () => {
      off()
      offLifetime()
      offLoad()
    }
  }, [])
  const detached = useDetached()
  const monitors = useOpenMonitors()
  // Only the yes/no is subscribed, so a changing selection re-renders App when it becomes empty or non-empty, not on every click.
  const clipSelected = useSyncExternalStore(subscribeSelection, () => getSelection().keys.size > 0)
  const instrumentBounce = useSyncExternalStore(subscribeBounceUi, getBounceUi)

  // Command bindings (H2b): registered once; they call the latest closures that App assigns each render (below the early returns).
  const appCommands = useRef<Record<string, AppCommand>>({})
  useEffect(
    () =>
      registerCommands(
        Object.fromEntries(
          APP_COMMAND_IDS.map((id) => [
            id,
            {
              run: () => appCommands.current[id]?.run(),
              label: () => appCommands.current[id]?.label?.() ?? commandById(id)?.label ?? id,
              checked: () => appCommands.current[id]?.checked?.()
            }
          ])
        )
      ),
    []
  )
  // R13-combined-actions: Music Video lifecycle handlers (navigate uses openStudioRef set later each render).
  useEffect(
    () =>
      registerCombinedActions({
        onNavigateMusic: () => {
          openStudioRef.current('music')
          setMusicViewMode('arrange')
        },
        onRefuse: (reason) => setNotice(reason)
      }),
    []
  )
  // REACH-01 / R13-send-to: mount Send-to handlers (Ctrl K + Edit › Send to); selection = timeline soundtrack piece.
  useEffect(
    () =>
      registerSendTo({
        selection: () => {
          const pieceId = getMusicSelection()
          return pieceId ? { pieceId } : {}
        },
        onRefuse: (reason) => setNotice(reason),
        onBadge: (badge) => setNotice(badge)
      }),
    []
  )

  useEffect(() => {
    const rep = startReplication((m) => window.api.replica.publish(m))
    const feed = startMonitorFeed()
    const offRecordMonitor = startRecordMonitor() // recording state survives a workspace switch (header indicator, link guard)
    const offViews = window.api.replica.onViews((n) => rep.setViews(n))
    const offResync = window.api.replica.onResync((viewId) => {
      const m = rep.snapshot()
      if (m) window.api.replica.snapshotTo(viewId, m)
      feed.resend() // a monitor that just opened also needs the clock and media urls
    })
    // A view's edit/undo/redo intent runs through the store; the answer goes back to that view only.
    const offIntent = window.api.replica.onIntent(({ from, panel, intent }) => {
      window.api.replica.resultTo(from, applyIntent(intent, rep.rev, panel ?? null))
    })
    return () => {
      offViews()
      offResync()
      offIntent()
      feed.stop()
      offRecordMonitor()
      rep.stop()
    }
  }, [])

  useEffect(() => {
    window.api.security.get().then(setSecurity)
    return window.api.security.onChanged((s) => {
      // Locking or changing protection: nothing keeps playing on hover.
      stopHoverPreviews()
      setSecurity(s)
    })
  }, [])

  const unlocked = isSessionUnlocked(security)
  // Post failed-unlock alert to the notification centre once per alert (never in a decoy session).
  const postedUnlockAlert = useRef<string | null>(null)
  useEffect(() => {
    if (!unlocked || !security || security.decoy || !security.alert) {
      if (!security?.alert) postedUnlockAlert.current = null
      return
    }
    const key = `${security.alert.count}:${security.alert.lastAt}`
    if (postedUnlockAlert.current === key) return
    postedUnlockAlert.current = key
    const text = formatFailedUnlockAlert(security.alert)
    pushNotification({
      id: `failed-unlock:${key}`,
      kind: 'warning',
      tone: 'warn',
      title: 'Failed unlock attempts',
      body: text,
      createdAt: Date.now(),
      read: false,
      actions: [{ id: 'view', label: 'View security log' }]
    })
  }, [unlocked, security])
  const openHelpShortcuts = useCallback(() => {
    setHelpTab('shortcuts')
    setHelpTopic(null)
    setShowTutorial(true)
  }, [])
  const { card: whatsThisCard } = useWhatsThis({ unlocked, onOpenShortcuts: openHelpShortcuts })
  useEffect(() => {
    if (!unlocked) {
      setShowSearch(false) // Command Search must not reappear after the next unlock
      setShowEverythingSearch(false)
      setHistoryOpen(false) // History panel chrome must not reopen empty after the next unlock
      setVideoScopesOpen(false)
    } else markUnlockedOnce() // a later lock is an in-session lock: its lock screen carries the one profile chooser
  }, [unlocked])
  // Decoy sessions stay "unlocked"; close History so the decoy never inherits the real session's open chrome.
  useEffect(() => {
    if (security?.decoy) {
      setHistoryOpen(false)
      setVideoScopesOpen(false)
    }
  }, [security?.decoy])
  unlockedRef.current = unlocked

  // Home Round 4: accumulate real edit time while unlocked with a project open (never invent offline).
  useEffect(() => {
    if (!unlocked || !doc.filePath) return
    const profileName = profile?.displayName ?? null
    const tick = window.setInterval(() => recordEditMs(profileName, 15_000), 15_000)
    return () => window.clearInterval(tick)
  }, [unlocked, doc.filePath, profile?.displayName])
  // Snapshot resume position when arriving on Home; apply pending seek after Continue-at.
  useEffect(() => {
    if (view === 'home' && doc.filePath && unlocked) {
      snapshotResumePosition(
        profile?.displayName ?? null,
        doc.filePath,
        parseWorkspaceMode(settings?.ui.workspaceMode),
        project.music,
        project.render?.fps ?? 30
      )
    }
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps -- snapshot once on navigation to home
  useEffect(() => {
    if (view !== 'montage' || !doc.filePath || !unlocked) return
    if (!takePendingResume(doc.filePath)) return
    const kind = parseWorkspaceMode(settings?.ui.workspaceMode)
    const profileName = profile?.displayName ?? null
    const file = doc.filePath
    let tries = 0
    const id = window.setInterval(() => {
      tries++
      void applyResumePosition(profileName, file, kind).then((ok) => {
        if (ok || tries >= 20) window.clearInterval(id)
      })
    }, 250)
    return () => window.clearInterval(id)
  }, [view, doc.filePath, unlocked, settings?.ui.workspaceMode, profile?.displayName])

  const libraryOpen = sectionIsOpen(security?.sections.library)
  const jobsOpen = sectionIsOpen(security?.sections.jobs)
  useEffect(() => {
    if (unlocked) void refreshLibrary()
    else forgetLibrary()
  }, [unlocked, libraryOpen])

  // The assistant button and panel state follow the lock: asked again whenever the app (un)locks.
  useEffect(() => {
    if (unlocked) refreshAssistant()
    else setAssistantStatus(null)
  }, [unlocked, refreshAssistant])

  // Protected folders are locking: playback stops and nothing decrypted from them stays loaded.
  useEffect(
    () =>
      window.api.library.onLocked(() => {
        // Answers may quote protected titles: the conversation ends with the lock, as main's does.
        clearChat()
        refreshAssistant()
        stopHoverPreviews()
        activePreview()?.forgetProtected()
        unloadProtectedMedia()
        forgetProtectedThumbs()
        forgetCapture()
        forgetProtectedSceneShots()
        closeThumbnailDialog()
        void refreshLibrary()
      }),
    [refreshAssistant]
  )

  /** Home / Open-recent stills. Locked password projects stay without a still (plain black card). */
  const [recentCovers, setRecentCovers] = useState<Record<string, string>>({})
  const [recentPlayUrls, setRecentPlayUrls] = useState<Record<string, string>>({})
  const [lockedHomeFiles, setLockedHomeFiles] = useState<string[]>([])
  const [homeQuiet, setHomeQuiet] = useState(false)
  /** Bumped after Home card protect/lock/rename so locked cards refresh immediately. */
  const [homeCoversEpoch, setHomeCoversEpoch] = useState(0)
  const recentKey = settings?.ui.recent.join('|') ?? ''
  const recentMetaKey = JSON.stringify(settings?.ui.recentMeta ?? {})
  const [coversLoading, setCoversLoading] = useState(true)
  useEffect(() => {
    let live = true
    setCoversLoading(true)
    const files = recentKey ? recentKey.split('|') : []
    const meta = settings?.ui.recentMeta
    void Promise.all(
      files.map((f) => {
        const kind = meta?.[f]?.kind
        return window.api.projectPreview(f, kind).catch(() => null)
      })
    ).then((rows) => {
      if (!live) return
      const next: Record<string, string> = {}
      const plays: Record<string, string> = {}
      const locked: string[] = []
      files.forEach((f, i) => {
        const row = rows[i]
        if (!row) return
        if (row.locked) {
          locked.push(f)
          return
        }
        const u = row.stillUrl
        if (u) {
          if (u.startsWith('data:')) {
            if (f === doc.filePath && !projectLock) next[f] = u
          } else next[f] = mediaUrl(u)
        }
        if (row.playUrl) plays[f] = row.playUrl
      })
      setRecentCovers(next)
      setRecentPlayUrls(plays)
      setLockedHomeFiles(locked)
      setCoversLoading(false)
    })
    return () => {
      live = false
    }
  }, [recentKey, recentMetaKey, doc.filePath, projectLock, settings?.ui.recentMeta, homeCoversEpoch])
  useEffect(() => {
    void window.api.homePreviewQuiet().then((q) => setHomeQuiet(!!q)).catch(() => setHomeQuiet(false))
  }, [view])

  // Items moved to differently protected Library folders keep their id; the project follows them.
  useEffect(() => {
    if (!lib?.exists || projectLock) return
    const moved = movedAssets([...project.media, ...project.audio, ...(project.layerMedia ?? [])], lib.assets)
    if (!moved.size) return
    store.edit(
      'Follow moved Library items',
      (d) => {
        for (const m of [...d.media, ...d.audio, ...(d.layerMedia ?? [])]) {
          const to = m.assetId ? moved.get(m.assetId) : undefined
          if (to) Object.assign(m, to)
        }
      },
      { record: false }
    )
  }, [lib, project, projectLock])

  /** Flags library items whose files are gone (checked in batches in the main process). */
  const checkMissing = useCallback(async (m: MediaItem[], a: AudioTrack[]) => {
    const missing = new Set(await window.api.findMissing([...m.map((x) => x.path), ...a.map((x) => x.path)]))
    const mark = <T extends { path: string; missing?: boolean }>(list: T[]): T[] => {
      let changed = false
      const next = list.map((x) => {
        const gone = missing.has(x.path)
        if (!!x.missing === gone) return x
        changed = true
        return { ...x, missing: gone || undefined }
      })
      return changed ? next : list
    }
    // Items saved as animated GIFs before single-frame GIFs became stills: turned into pictures now.
    const gifs = m.filter((x) => x.kind === 'gif' && !missing.has(x.path)).map((x) => x.path)
    const stills = new Set(gifs.length ? await window.api.findStillGifs(gifs).catch(() => []) : [])
    store.edit(
      'Check for missing files',
      (d) => {
        d.media = castDraft(mark(store.getState().project.media).map((x) => (x.kind === 'gif' && stills.has(x.path) ? asStillImageItem(x) : x)))
        d.audio = castDraft(mark(store.getState().project.audio))
      },
      { record: false, silent: true }
    )
    if (missing.size) setNotice(`${missing.size.toLocaleString()} files are missing. Use “Relink missing…” to find them.`)
  }, [])

  // Settings and the saved library can only be read once the app is unlocked (they may be encrypted).
  useEffect(() => {
    if (!unlocked) return
    if (!settings) {
      void window.api
        .getSettings()
        .then((s) => s && setSettings(s.ui.startMode === 'last' ? s : { ...s, ui: { ...s.ui, mode: s.ui.startMode } }))
      return
    }
    if (!sessionLoaded) {
      setSessionLoaded(true)
      void window.api.getSession().then((s) => {
        if (projectLoaded.current) return
        // SH-1: the profile's launch preference decides between Home and the restored session / chosen workspace.
        const launch = resolveLaunch(settings.ui.launch, !!s, FLAGS)
        if (s && 'lockedProject' in s) lockWorkspace(s.lockedProject.recovery)
        else if (s) restoreSession(s)
        else store.load(store.emptyProject(settings.render), null)
        // "Music Studio" as the preferred workspace opens the Montage area as the Music studio (a view of the project; remembered per profile).
        const remember = nav.launch(launch.hub, launch.view)
        if (remember) setUi((ui) => switchStudioLayouts(ui, parseWorkspaceMode(ui.workspaceMode), remember))
      })
    }
  }, [unlocked, settings, sessionLoaded, checkMissing])

  useEffect(() => {
    if (!unlocked) return
    void window.api.jobs.list().then(setJobs)
    return window.api.jobs.onChanged(setJobs)
  }, [unlocked, jobsOpen])

  // UQ-8: finished/failed jobs land in the notification centre (toasts still come from finish actions).
  useEffect(() => {
    if (!unlocked) return
    syncJobNotifications(jobs)
  }, [unlocked, jobs])

  useEffect(() => {
    if (!unlocked) return
    const apply = (v: { status?: { state?: string; version?: string } } | null): void => {
      const s = v?.status
      if (!s || (s.state !== 'downloaded' && s.state !== 'available') || typeof s.version !== 'string') return
      syncUpdateNotification({ version: s.version, state: s.state })
    }
    void window.api.updates.get().then(apply)
    return window.api.updates.onChanged(apply)
  }, [unlocked])

  // Harness: seed NotifyHelpV1 sample cards when empty (custom event from checks).
  useEffect(() => {
    const onSeed = (): void => seedDemoNotifications()
    window.addEventListener('mm-seed-notifications', onSeed)
    return () => window.removeEventListener('mm-seed-notifications', onSeed)
  }, [])

  // The app locks (or quits) inside the autosave delay: write an unprotected project's pending edits now instead of
  // dropping them. A protected project keeps its own flush (project.onFlush → sealed in main), so it is only cancelled.
  // Declared before the scheduling effect on purpose: React runs cleanups in order, and this one must see the pending save.
  useEffect(() => {
    if (!unlocked) return
    return () => {
      if (store.getState().protection) sessionSave.current!.cancel()
      else sessionSave.current!.flush()
    }
  }, [unlocked])

  // Dropped only when the workspace stops being ready/unlocked; a new revision must not cancel the pending write
  // (that restarted the maxWait window on every edit, so continuous editing was never written).
  useEffect(() => {
    if (!doc.ready || !unlocked) return
    return () => sessionSave.current!.cancel()
  }, [doc.ready, unlocked])
  useEffect(() => {
    if (!doc.ready || !unlocked) return
    sessionSave.current!.schedule()
  }, [doc.revision, doc.ready, unlocked])

  // Before a project key is dropped (Lock project, the app's lock), main asks for the latest autosave.
  useEffect(
    () =>
      window.api.project.onFlush(() => {
        sessionSave.current!.cancel()
        const s = store.getState()
        void window.api.project.flushed(s.ready && s.protection && !projectLockRef.current ? sessionOf(s) : null)
      }),
    []
  )

  // The project's key was dropped: nothing of it stays loaded; the workspace offers to unlock it.
  useEffect(
    () =>
      window.api.project.onLocked((ids) => {
        const p = store.getState().protection
        if (p && ids.includes(p.id)) lockWorkspace(!!p.recovery)
      }),
    []
  )

  // UQ-3: load profile-local shortcut overlay before the global key listener.
  useEffect(() => {
    initKeymapFromStorage()
  }, [])

  // The one global key listener (H2c): undo/redo, lock, tutorial, new/open/save/save as, via the command registry.
  useShortcuts(isUnlocked, getStudio)

  useEffect(() => {
    let last = 0
    const ping = (): void => {
      const now = Date.now()
      if (now - last < 5000) return
      last = now
      void window.api.security.activity()
    }
    const events = ['mousemove', 'mousedown', 'keydown', 'wheel'] as const
    events.forEach((e) => window.addEventListener(e, ping, { passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, ping))
  }, [])

  /** Open Settings at a section (remounts so jumps apply even if Settings was already open). */
  const openPrefsAt = useCallback((sectionId: string, opts?: { pref?: string; securityTab?: SecurityTab }) => {
    queuePrefsJump(sectionId, opts?.pref)
    setSecurityTab(opts?.securityTab)
    setShowPrefs(true)
    setPrefsEpoch((n) => n + 1)
  }, [])

  const lockNow = useCallback(() => {
    if (security?.mode === 'off') {
      openPrefsAt('privacy-security')
      return
    }
    // Preferences → Security: lock open protected projects before the app lock (default ON).
    void (async () => {
      if (lockProjectsOnAppLockPref(settingsRef.current?.lockOpenProjectsWhenAppLocks)) {
        const s = store.getState()
        if (s.protection && !projectLockRef.current) {
          try {
            await window.api.project.lock(s.protection.id)
            setHomeCoversEpoch((n) => n + 1)
          } catch (err) {
            setNotice(`Couldn't lock the project: ${(err as Error).message}`)
            return
          }
        }
      }
      void window.api.security.lock()
    })()
  }, [security?.mode, openPrefsAt])
  // "Security settings…" in the Browser's settings box opens Settings > Privacy & security on its Browser tab.
  useEffect(() => {
    const on = (e: Event): void => {
      if ((e as CustomEvent<unknown>).detail !== 'browser') return
      openPrefsAt('privacy-security', { securityTab: 'browser' })
    }
    window.addEventListener('mm-open-security', on)
    return () => window.removeEventListener('mm-open-security', on)
  }, [openPrefsAt])
  // POLISH-B4b E8b R3: dialog "?" → Open Help lands on a Guides topic (Controller mapping from MidiLearnDialog).
  useEffect(() => {
    const on = (e: Event): void => {
      const topic = (e as CustomEvent<{ topic?: HelpTopicId }>).detail?.topic
      if (!topic) return
      setHelpOfflinePage(null)
      setHelpTopic(topic)
      setHelpTab('guides')
      setShowTutorial(true)
    }
    window.addEventListener('mm-open-help', on)
    return () => window.removeEventListener('mm-open-help', on)
  }, [])

  useEffect(() => {
    if (!notice) return
    pushToastNotification(notice)
    const t = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(t)
  }, [notice])

  const notifUi = useNotificationState()
  const toastQuiet = shouldSuppressToast({
    now: Date.now(),
    dndUntil: notifUi.dndUntil,
    playing: musicPlaying() || isAnythingPlaying(),
    recording: getRecStrips().status?.recording === true
  })

  const layout = maxPanelsShown(project.render)
  layoutRef.current = project.render.autoLayout?.enabled ? 1 : project.render.layout
  useEffect(() => {
    setSelectedPanel((i) => Math.min(i, layout - 1))
  }, [layout])
  const [selectedScenes, setSelectedScenes] = useState<string[]>([])

  /** Merges into the latest settings (several changes can land before a re-render) and saves shortly after. */
  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    const cur = settingsRef.current
    if (!cur) return
    const next = { ...cur, ...patch }
    settingsRef.current = next
    setSettings(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => window.api.setSettings(settingsRef.current!).catch(() => {}), 400)
  }, [])
  const updateSettings = patchSettings

  // A new install opens the setup once; an existing one gets a short introduction instead.
  const prompted = useRef(false)
  const hasLock = !!security && security.mode !== 'off'
  const setupWillAsk = willAskSetup(settings, guest, prompted.current)
  // "What should we call you?" comes before anything else (the setup asks it on its first page instead).
  const needName =
    !!profile && !!settings && atHome !== true && needsNamePrompt({ hasName: !!profile.displayName, unlocked, setupOpen: showSetup, setupWillOpen: setupWillAsk })
  // What covers the app: the home page, the unlock screen or the name prompt (null: the app itself).
  const gate = resolveAppGate(unlocked, atHome, needName)
  unlockedRef.current = unlocked && gate === null

  // Where the app starts, decided once the profile (and, without a lock, the settings) are known.
  useEffect(() => {
    if (atHome !== null || !security || !profile) return
    if (!hasLock && !settings) return
    const route = startRoute({ hasLock, hasName: !!profile.displayName, autoOpen: profile.autoOpen, setupWillAsk })
    if (route !== 'name') setAtHome(route === 'home')
  }, [atHome, security, profile, settings, hasLock, setupWillAsk])

  const saveProfile = useCallback(async (patch: Partial<Profile>): Promise<string | null> => {
    try {
      setProfile(await window.api.profile.set(patch))
      return null
    } catch (err) {
      return err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : 'Could not save.'
    }
  }, [])

  useEffect(() => {
    if (!settings || !unlocked || prompted.current || gate !== null || guest === null) return
    prompted.current = true
    // A guest session starts straight away: no setup, no introduction.
    if (guest) return
    const p = startupPrompt(settings.setup)
    if (p === 'setup') setShowSetup(true)
    else if (p === 'intro') setShowIntro(true)
  }, [settings, unlocked, gate, guest])

  // "Add account" asked for on the Home page, or sent by the picker's administrator route: opens once the app is open (after any unlock).
  const settingsReady = !!settings
  useEffect(() => {
    if (!settingsReady || !unlocked || gate !== null) return
    if (wantAdd.current) {
      wantAdd.current = false
      setShowAddAccount(true)
      return
    }
    void window.api.profile.takeIntent().then((i) => {
      if (i === 'add-account') setShowAddAccount(true)
    })
  }, [settingsReady, unlocked, gate])

  const zoom = settings?.ui.zoom ?? 1
  useEffect(() => window.api.setZoom(zoom), [zoom])
  // Theme and accent: the open profile's choice; before unlock (or with no settings) the neutral default, never the profile's own.
  useAppearance(settings?.ui.appearance, unlocked && !!settings)
  const motion = settings?.ui.motion
  const a11yReduce = settings?.ui.appearance?.reduceMotion
  useEffect(() => {
    const root = document.documentElement
    // Accessibility Always/Never owns data-motion when set; otherwise App ui.motion (or OS via CSS).
    if (a11yReduce === true) {
      root.dataset.motion = 'reduce'
      root.dataset.reduceMotion = 'true'
      return
    }
    if (a11yReduce === false) {
      root.dataset.motion = 'full'
      root.dataset.reduceMotion = 'false'
      return
    }
    if (motion === 'reduce' || motion === 'full') root.dataset.motion = motion
    else delete root.dataset.motion
  }, [motion, a11yReduce])
  const hoverPref = settings?.ui.hoverPreview
  useEffect(() => {
    const apply = (): void => setHoverAutoplay(hoverPref !== 'off' && !reducedMotion())
    apply()
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    mq?.addEventListener('change', apply)
    return () => mq?.removeEventListener('change', apply)
  }, [hoverPref, motion])
  const snippetPref = settings?.ui.hoverSnippet
  useEffect(() => setHoverSnippetSetting(snippetPref), [snippetPref])
  useEffect(() => stopHoverPreviews(), [view])
  const tips = settings?.ui.tips
  useEffect(() => installTooltips(), [])
  useEffect(() => setTooltipPrefs(tips ?? DEFAULT_TOOLTIPS), [tips])
  const collision = settings?.exportCollision ?? 'number'
  useEffect(() => setExportDefaults(collision), [collision])
  const advancedMode = settings?.ui.mode !== 'quick'
  useEffect(() => setAdvancedMode(advancedMode), [advancedMode])

  const setUi = useCallback(
    (fn: (ui: AppSettings['ui']) => AppSettings['ui']) => {
      const ui = settingsRef.current?.ui
      if (ui) patchSettings({ ui: fn(ui) })
    },
    [patchSettings]
  )
  const setMode = useCallback((mode: EditorMode) => setUi((ui) => ({ ...ui, mode })), [setUi])

  // The listening volume lives in the UI preferences, never in the project.
  const savedMonitor = settings?.ui.monitor
  useEffect(() => {
    if (savedMonitor) setMonitor(savedMonitor)
  }, [savedMonitor])
  useEffect(
    () =>
      onMonitor((m) => {
        const cur = settingsRef.current?.ui.monitor
        if (cur?.db !== m.db || cur?.mute !== m.mute) setUi((ui) => ({ ...ui, monitor: m }))
      }),
    [setUi]
  )
  const mixerOpen = useMixerOpen()
  const historyOpen = useHistoryOpen()
  const editIndexOpen = useEditIndexOpen()
  const videoScopesOpen = useVideoScopesOpen()
  useEffect(() => {
    setHistoryLocationProvider(captureHistoryLocation)
    setHistoryStudioHooks({
      getStudio: () => (studioRef.current === 'music' || studioRef.current === 'combined' ? studioRef.current : 'video'),
      switchStudio: (s) => openStudioRef.current(s)
    })
    return () => {
      setHistoryLocationProvider(null)
      setHistoryStudioHooks(null)
    }
  }, [])
  const setModeLayout = useCallback(
    (patch: Partial<ModeLayout>) => setUi((ui) => ({ ...ui, [ui.mode]: { ...ui[ui.mode], ...patch } })),
    [setUi]
  )
  const assistantAllowed = assistantStatus !== null && assistantStatus.state !== 'unavailable'
  const settingsLoaded = !!settings
  useEffect(() => {
    if (settingsLoaded) void window.api.workspace.presets().then(setPresets).catch(() => setPresets([]))
  }, [settingsLoaded])
  /** One call applies a preset: main moves the windows and returns the layout part, which goes through the same settings store as the splitters. */
  const applyPresetById = useCallback(
    async (id: string): Promise<void> => {
      const r = await window.api.workspace.presetApply(id, assistantAllowed)
      if (!r.ok) {
        setNotice(r.error)
        return
      }
      setUi((ui) => ({ ...ui, mode: r.mode, [r.mode]: applyLayout(ui[r.mode], r.layout) }))
      setMixerOpen(r.mixer)
      setShowAssistant(r.assistant) // like the mixer: a layout without the assistant closes it
      if (r.notes.length) setNotice(r.notes.join(' '))
    },
    [assistantAllowed, setUi]
  )

  // The project's render settings become the defaults for the next new project.
  useEffect(() => {
    const s = settingsRef.current
    if (!doc.ready || !s || s.render === project.render) return
    patchSettings({ render: renderDefaults(project.render) })
  }, [project.render, doc.ready, patchSettings])

  const updateRender = editRender

  const rememberNextStep = useCallback(
    (p: Project, filePath: string | null | undefined) => {
      if (!filePath) return
      // Job summaries are global (no projectFile on JobSummary); unfinished export steps come from
      // interrupted/running jobs only when this is the sole open project — never invented for others.
      const unfinishedExports = jobs
        .filter((j) => j.status === 'queued' || j.status === 'running' || j.status === 'paused' || j.interrupted)
        .map((j) => ({ id: j.id, title: j.title, status: j.interrupted ? 'interrupted' : j.status }))
      const step = projectNextStep(nextStepInputFromProject(p, { name: projectNameOf(filePath), unfinishedExports }))
      rememberTodayStep(profile?.displayName ?? null, {
        file: filePath,
        name: projectNameOf(filePath),
        label: step.label,
        kind: step.kind,
        focus: step.focus
      })
    },
    [profile?.displayName, jobs]
  )

  const loadProject = useCallback(
    ({ project: p, filePath, protection, readOnly: newer }: OpenedProject) => {
      projectLoaded.current = true
      setReadOnly(newer ? { file: filePath, reason: newer } : null)
      projectLockRef.current = null
      setProjectLock(null)
      setRecovered(null)
      store.load(p, filePath, false, protection ?? null)
      void checkMissing(p.media, p.audio)
      rememberNextStep(p, filePath)
    },
    [checkMissing, rememberNextStep]
  )

  function restoreSession(s: SessionData): void {
    projectLockRef.current = null
    setProjectLock(null)
    store.load(s.project, s.filePath, s.dirty, s.protection ?? null)
    if (s.dirty) setRecovered({ filePath: s.filePath, savedAt: s.savedAt ?? null })
    void checkMissing(s.project.media, s.project.audio)
  }

  /** Drops the project from the workspace (its key is gone); the sealed autosave is kept for unlocking. */
  function lockWorkspace(recovery: boolean): void {
    // First: an open in-place text editor closes without saving, and caches of its words empty.
    forgetProtectedText()
    projectLockRef.current = { recovery }
    setProjectLock(projectLockRef.current)
    setRecovered(null)
    setAdded(null)
    setAssign(null)
    setProjectDialog(null)
    setRendering(false)
    store.load(store.emptyProject(settingsRef.current?.render ?? store.getState().project.render), null)
  }

  /** The autosave's result after its password or recovery key; an error to show, or null. */
  const sessionUnlocked = (r: SessionData | LockedSession | { error: string } | null): string | null => {
    if (r && 'error' in r) return r.error
    if (r && 'lockedProject' in r) return 'That password isn’t right.'
    setUnlockAsk(null)
    if (r) restoreSession(r)
    else {
      projectLockRef.current = null
      setProjectLock(null)
    }
    return null
  }

  /** Opened, or asks for the file's own password first. */
  const openedOrLocked = useCallback(
    (r: OpenedProject | LockedProjectFile): boolean => {
      if ('locked' in r) {
        setUnlockAsk({ kind: 'file', filePath: r.locked.filePath, recovery: r.locked.recovery })
        return false
      }
      loadProject(r)
      enterEditor()
      return true
    },
    [loadProject, enterEditor]
  )

  useEffect(() => window.api.onProjectLoaded((r) => void openedOrLocked(r)), [openedOrLocked])

  // Moving on from a protected project lets main drop its key (unless its exports still need it).
  const shownProtection = useRef<string | null>(null)
  useEffect(() => {
    const id = doc.protection?.id ?? null
    const prev = shownProtection.current
    shownProtection.current = id
    if (prev && prev !== id) void window.api.project.forget(prev).catch(() => setNotice('The previous project key was kept because recording could not stop safely. Retain the recording for recovery.'))
  }, [doc.protection])

  const updatePanel = editPanel

  const setMedia = editMedia
  const setAudio = editAudio

  // Scan results arrive in pages; each page is appended in one state update.
  useEffect(() => {
    const offPage = window.api.onScanPage((p) => {
      if (p.scanId !== scanRef.current.id) return
      if (p.media.length) scanRef.current.newIds.push(...p.media.map((m) => m.id))
      if (p.audio.length) (scanRef.current.newAudio ??= []).push(...p.audio.map((t) => t.id))
      const target = scanRef.current.target
      if (target && p.media.length) {
        // Files read for one panel: the whole add (its project items, the files, the rebuild) is one undo step.
        addFilesToPanel({ panel: target.panel, ids: [], added: p.media, mode: target.mode, rebuild: false }, target.key)
        if (p.audio.length) store.edit('Add files', (d) => void (d.audio = castDraft(store.getState().project.audio.concat(p.audio))), { coalesce: target.key, sticky: true })
      } else if (p.media.length || p.audio.length) {
        // All pages of one scan are one undo step.
        store.edit(
          'Add files',
          (d) => {
            if (p.media.length) d.media = castDraft(store.getState().project.media.concat(p.media))
            if (p.audio.length) d.audio = castDraft(store.getState().project.audio.concat(p.audio))
          },
          { coalesce: `scan:${p.scanId}`, sticky: true }
        )
      }
    })
    const offProgress = window.api.onScanProgress((p) => p.scanId === scanRef.current.id && setScan(p))
    const offDone = window.api.onScanDone((s) => {
      if (s.scanId !== scanRef.current.id) return
      const ids = scanRef.current.newIds
      const newAudio = scanRef.current.newAudio ?? []
      const target = scanRef.current.target
      scanRef.current = { id: 0, newIds: [] }
      if (target?.rebuild) rebuildPanelNow(target.panel, target.key)
      setScan(null)
      setAdded(ids.length || newAudio.length ? { media: ids, audio: newAudio, open: false } : null)
      const parts = [`${s.cancelled ? 'Stopped. ' : ''}Added ${s.added.toLocaleString()} media and ${s.audio.toLocaleString()} audio files`]
      if (s.skippedCount) parts.push(`skipped ${s.skippedCount.toLocaleString()} unsupported or unreadable`)
      const unsupported = unsupportedImageNote(s.skipped)
      setNotice(parts.join(', ') + (target && ids.length ? `, to panel ${target.panel + 1}` : '') + (unsupported ? `. ${unsupported}.` : ''))
      if (!target && layoutRef.current > 1 && ids.length > 0) {
        setAssign({ ids, title: `Add ${ids.length.toLocaleString()} new items to panels` })
      }
    })
    return () => {
      offPage()
      offProgress()
      offDone()
    }
  }, [])

  const importPaths = useCallback(async (paths: string[], recursive = true, target?: ScanTarget) => {
    if (paths.length === 0) return
    if (scanRef.current.id) await window.api.cancelScan(scanRef.current.id)
    scanRef.current = { id: -1, newIds: [], target }
    const id = await window.api.startScan(paths, recursive)
    scanRef.current = { id, newIds: [], target }
    setScan({ scanId: id, found: 0, probed: 0, cached: 0, added: 0, skipped: 0, failed: 0, done: false, elapsed: 0 })
  }, [])

  const startRelink = useCallback(async (ids: string[]) => {
    const wanted = new Set(ids)
    const items = [...media, ...audio].filter((m) => wanted.has(m.id) || (m.missing && !ids.length))
    const matches = await window.api.relink(items.map((m) => ({ id: m.id, path: m.path, size: m.size })))
    if (matches) setRelinkMatches(matches)
  }, [media, audio])

  const applyRelink = (matches: RelinkMatch[]): void => {
    const to = new Map(matches.filter((m) => m.to).map((m) => [m.id, m.to!]))
    const fix = <T extends { id: string; path: string; name: string; missing?: boolean }>(list: T[]): T[] =>
      list.map((x) => {
        const p = to.get(x.id)
        return p ? { ...x, path: p, name: p.split(/[\\/]/).pop()!, missing: undefined } : x
      })
    const cur = store.getState().project
    store.edit('Relink files', (d) => {
      d.media = castDraft(fix(cur.media))
      d.audio = castDraft(fix(cur.audio))
    })
    setRelinkMatches(null)
    setNotice(`Relinked ${to.size.toLocaleString()} files.`)
  }

  /** Points library items at their converted copies; ids, panels, order and timing stay the same. */
  const useJobOutputs = useCallback(async (id: string) => {
    const outs = await window.api.jobs.outputs(id)
    const to = new Map<string, string>(outs.filter((o) => classifyPath(o.out)).map((o) => [o.src, o.out]))
    const count = media.filter((m) => to.has(m.path)).length
    if (!count) return setNotice('None of these converted files replace photos, GIFs or videos in the library.')
    setMedia('Use converted files', (list) =>
      list.map((m) => {
        const out = to.get(m.path)
        const kind = out ? classifyPath(out) : null
        if (!out || !kind) return m
        return {
          ...m,
          path: out,
          name: isProtectedPath(out) ? protectedDisplayName(out) : out.split(/[\\/]/).pop()!,
          assetId: protectedId(out) ?? undefined,
          kind,
          naturalDuration: kind === 'image' ? null : m.naturalDuration,
          size: undefined,
          mtime: undefined,
          orientation: undefined,
          missing: undefined
        }
      })
    )
    setNotice(`${count.toLocaleString()} library items now use the converted files. The originals are untouched.`)
  }, [media, setMedia])

  /** Adds Library items to the project: pictures and videos to the media, sound files to the music. */
  const addAssets = useCallback(
    (assets: AssetView[], as: 'media' | 'music' | 'auto' = 'auto') => {
      if (projectLockRef.current) return setNotice('The project is locked. Unlock it (Montage tab) before adding Library items to it.')
      const items = as === 'music' ? [] : assets.flatMap((a) => (a.kind === 'audio' ? [] : [assetToMedia(a)].filter((m): m is MediaItem => !!m)))
      const tracks = assets.flatMap((a) => (as === 'music' || a.kind === 'audio' ? [assetToTrack(a)].filter((t): t is AudioTrack => !!t) : []))
      if (!items.length && !tracks.length) return setNotice('Nothing there can be added (locked, or not a picture, video or sound).')
      store.edit('Add from Library', (d) => {
        if (items.length) d.media = castDraft(store.getState().project.media.concat(items))
        if (tracks.length) d.audio = castDraft(store.getState().project.audio.concat(tracks))
      })
      void window.api.library.op({ op: 'touch', ids: assets.map((a) => a.id) })
      void window.api.library.prioritize(assets.flatMap((a) => (a.prep === 'queued' ? [a.id] : [])))
      const counted = (n: number, one: string, many: string): string => (n ? `${n.toLocaleString()} ${n === 1 ? one : many}` : '')
      setNotice(
        `Added ${counted(items.length, 'item', 'items')}${items.length && tracks.length ? ' and ' : ''}${counted(tracks.length, 'music track', 'music tracks')} from the Library.`
      )
      if (layoutRef.current > 1 && items.length) setAssign({ ids: items.map((m) => m.id), title: `Add ${items.length.toLocaleString()} new items to panels` })
    },
    []
  )

  const addJobOutputs = useCallback(
    async (id: string) => {
      const outs = await window.api.jobs.outputs(id)
      if (!outs.length) return
      const known = new Set(media.map((m) => m.path.toLowerCase()))
      const fresh = outs.map((o) => o.out).filter((p) => !known.has(p.toLowerCase()))
      if (!fresh.length) return setNotice('Those files are already in the library.')
      // Encrypted Library copies are added as Library items; files on disk are imported as usual.
      const ids = new Set(fresh.map((p) => protectedId(p)).filter((x): x is string => !!x))
      if (ids.size) addAssets((lib?.assets ?? []).filter((a) => ids.has(a.id)))
      const files = fresh.filter((p) => !isProtectedPath(p))
      if (files.length) await importPaths(files, false)
    },
    [media, importPaths, addAssets, lib]
  )

  // REACH-10: Browser Captures / Downloads / page Send to project call into App without new IPC.
  useEffect(() => {
    setBrowserSendToProjectHost({
      addAssets: (assets) => addAssets(assets),
      addJobOutputs: (id) => addJobOutputs(id),
      projectLocked: () => !!projectLockRef.current,
      notice: setNotice
    })
    return () => setBrowserSendToProjectHost(null)
  }, [addAssets, addJobOutputs])

  const projectFiles = useCallback(() => {
    const p = store.getState().project
    return [...new Set([...p.media, ...p.audio].map((m) => m.path))]
  }, [])

  // Identical files: every use points at the chosen one. Titles stay as shown; it's one undoable edit.
  const useOneFile = useCallback((to: Record<string, string>) => {
    store.edit('Use one file for identical files', (d) => {
      for (const m of [...d.media, ...d.audio]) {
        const next = to[m.path.toLowerCase()]
        if (!next) continue
        if (!m.title) m.title = displayTitle({ name: '', assetId: m.assetId }) || m.name
        m.path = next
        m.name = next.split(/[\\/]/).pop() || next
        delete m.assetId
      }
    })
  }, [])

  /** Opens "Add files to panel N…", or says why that panel can't take files of its own. */
  const openPanelAdd = useCallback((panel: number, start: Omit<PanelAddRequest, 'panel'> = {}) => {
    if (projectLockRef.current) return setNotice('The project is locked. Unlock it (Montage tab) before adding files to a panel.')
    const why = panelAddRefusal(store.getState().project, panel)
    if (why) return setNotice(why)
    setPanelAdd({ panel, ...start })
  }, [])

  const applyPanelAdd = (req: PanelAddRequest, c: PanelAddChoice): void => {
    setPanelAdd(null)
    const key = `${panelAddKey(req.panel)}:${Date.now()}`
    // Locked Library items have no source and are refused; protected ones use their mmlib: source.
    const added = c.assets.map(assetToMedia).filter((m): m is MediaItem => !!m)
    const fromDisk = c.paths.length > 0
    if (c.ids.length || added.length) {
      addFilesToPanel({ panel: req.panel, ids: c.ids, added, mode: c.mode, rebuild: c.rebuild && !fromDisk }, key)
      if (added.length) {
        void window.api.library.op({ op: 'touch', ids: c.assets.map((a) => a.id) })
        void window.api.library.prioritize(c.assets.flatMap((a) => (a.prep === 'queued' ? [a.id] : [])))
      }
    }
    if (fromDisk) void importPaths(c.paths, false, { panel: req.panel, mode: c.mode, rebuild: c.rebuild, key })
    const n = c.ids.length + added.length
    if (n)
      setNotice(
        `Gave ${n.toLocaleString()} item${n === 1 ? '' : 's'} to panel ${req.panel + 1}${fromDisk ? '; reading the files from disk' : ''}. ${c.rebuild ? 'The panel is rebuilt with them.' : 'Clips already placed stay; the files join the panel for clips made from now on.'}`
      )
  }

  const applyAssign = (targets: number[], mode: AssignMode): void => {
    if (!assign) return
    setMedia('Assign to panels', (m) => assignItems(m, new Set(assign.ids), targets, mode))
    setAssign(null)
  }

  // Player editing actions (MP-2): what the editor offers the media player. Each runs an operation the app already has.
  const [scopeMenu, setScopeMenu] = useState<{ items: MenuItem[] } | null>(null)
  const playerHost = useMemo<PlayerHost>(
    () => ({
      notice: setNotice,
      setView: (v) => openPage(v),
      projectLocked: () => !!projectLockRef.current,
      addAssets: (assets) => addAssets(assets),
      addFile: (path) => importPaths([path], false),
      chooseScope: (choices, pick) =>
        setScopeMenu({
          items: choices.map((c) => ({
            label: c.label,
            title: c.title,
            disabled: c.disabled,
            onSelect: () => {
              setScopeMenu(null)
              pick(c.scope)
            }
          }))
        })
    }),
    [addAssets, importPaths, openPage]
  )

  const autoCrossfade = project.render.audioMix?.autoCrossfade ?? 0
  const timeline = useMemo(() => montageTimeline(project.arrangement, media, autoCrossfade), [project.arrangement, media, autoCrossfade])

  const addRecent = useCallback(
    (file: string) => {
      const ui = settingsRef.current?.ui
      if (!ui) return
      const recent = [file, ...ui.recent.filter((f) => f !== file)].slice(0, 10)
      patchSettings({ ui: { ...ui, recent, recentMeta: touchRecentMeta(ui.recentMeta, recent, file, parseWorkspaceMode(ui.workspaceMode), Date.now()) } })
      // Opening/saving a project restores it onto Home if it was removed (owner: Add / From computer).
      addProjectToHome(profile?.displayName ?? null, file)
    },
    [patchSettings, profile?.displayName]
  )

  /** Save: to the open file, or asks where (Save as / first save). Resolves true when written. */
  const saveProject = useCallback(
    async (how: 'save' | 'saveAs' | 'plain'): Promise<boolean> => {
      saveErrorRef.current = null
      if (projectLockRef.current) {
        saveErrorRef.current = 'This project is locked. Unlock it first.'
        return false
      }
      setSaving(true)
      // DAW-E4a2: the running plugins' current settings go into their slots first (no undo step; failures keep the old ones)
      await refreshPluginStatesForSave()
      const s = store.getState()
      try {
        // A read-only file is never saved over: Save asks for a new name.
        const overwrite = how === 'save' && !(s.filePath && readOnlyRef.current?.file === s.filePath)
        const saved = await window.api.saveProject(s.canonical, { plain: how === 'plain', filePath: overwrite ? s.filePath : null, protection: s.protection, name: s.name })
        if (!saved) return false
        if (how !== 'plain') {
          store.markSaved(saved, s.canonical)
          addRecent(saved)
          rememberNextStep(s.project, saved)
          const mode = parseWorkspaceMode(settings?.ui.workspaceMode)
          if (mode === 'music') void window.api.captureMusicHomePreview(saved).catch(() => {})
          void window.api.refreshProjectPreview(saved, mode).catch(() => {})
        }
        setNotice(how === 'plain' ? `Saved unencrypted copy to ${saved}` : `Saved ${saved}`)
        return true
      } catch (err) {
        saveErrorRef.current = (err as Error).message
        setNotice(`Couldn't save: ${(err as Error).message}`)
        return false
      } finally {
        setSaving(false)
      }
    },
    [addRecent, settings?.ui.workspaceMode, rememberNextStep]
  )

  /** The "Save Project & Update" save: the same saveProject, with the reason for a failure (none = cancelled). */
  const saveForUpdate = useCallback(
    async (how: 'save' | 'saveAs'): Promise<SaveOutcome> => {
      const ok = await saveProject(how)
      const s = store.getState()
      if (ok && s.filePath) return { ok: true, file: s.filePath }
      return { ok: false, ...(saveErrorRef.current ? { message: saveErrorRef.current } : {}) }
    },
    [saveProject]
  )
  const projectInfo = useCallback((): ProjectInfo => {
    const s = store.getState()
    return {
      unsaved: s.dirty || (!s.filePath && (s.project.media.length > 0 || s.project.audio.length > 0)),
      filePath: s.filePath,
      readOnly: !!s.filePath && readOnlyRef.current?.file === s.filePath,
      media: s.project.media.length,
      audio: s.project.audio.length
    }
  }, [])
  // Other profiles' updates wait for this window's unsaved work: tell the main process whenever the flag changes.
  useEffect(() => {
    let last: boolean | null = null
    const report = (): void => {
      const u = projectInfo().unsaved
      if (u === last) return
      last = u
      void window.api.updates.reportUnsaved(u).catch(() => {})
    }
    report()
    return store.subscribe(report)
  }, [projectInfo])
  /**
   * Renames the project. A saved project is saved to its file, which is then renamed in its folder
   * (recent list, autosave and export settings follow); an unsaved one just gets the name to suggest
   * when it is first saved. Resolves to an error (with a free name to offer) or null when done.
   */
  const renameProject = useCallback(
    async (name: string): Promise<{ error: string; suggestion?: string } | null> => {
      const s = store.getState()
      const problem = projectNameProblem(name)
      if (problem) return { error: problem }
      const base = projectBaseName(name)
      if (projectLockRef.current) return { error: 'This project is locked. Unlock it first.' }
      if (!s.filePath) {
        store.setName(base)
        return null
      }
      if (base === projectNameOf(s.filePath)) return null
      setSaving(true)
      try {
        const from = s.filePath
        const res = await window.api.project.rename(from, base, s.canonical, s.protection)
        if ('error' in res) return res
        store.markSaved(res.filePath, s.canonical)
        const ui = settingsRef.current?.ui
        if (ui) patchSettings({ ui: { ...ui, recent: renamedRecent([from, ...ui.recent.filter((f) => f !== from)], from, res.filePath).slice(0, 10) } })
        sessionSave.current!.cancel()
        await window.api.setSession(sessionOf(store.getState())).catch(() => {})
        setNotice(`Renamed to ${res.filePath}`)
        return null
      } catch (err) {
        return { error: (err as Error).message }
      } finally {
        setSaving(false)
      }
    },
    [patchSettings]
  )

  /** Runs `run` now, or after asking about unsaved changes (including a library never saved to a file). */
  const guard = useCallback((action: string, run: () => void) => {
    const s = store.getState()
    const unsaved = s.dirty || (!s.filePath && (s.project.media.length > 0 || s.project.audio.length > 0))
    if (unsaved) setPending({ action, run })
    else run()
  }, [])

  const newProject = useCallback(
    () =>
      guard('with a new project', () => {
        projectLoaded.current = true
        projectLockRef.current = null
        setProjectLock(null)
        store.load(store.emptyProject(settingsRef.current!.render), null)
        setSelectedPanel(0)
        enterEditor()
        if (settingsRef.current?.protectNewProjects) setProjectDialog('protect')
      }),
    [guard, enterEditor]
  )
  /** The auto-close rule came due while the app was locked: save if there is a file to save to, then return to the home screen. Nothing is deleted. */
  const closeSecurityRef = useRef(false)
  useEffect(() => {
    if (!security?.closeProject || !unlocked || closeSecurityRef.current) return
    closeSecurityRef.current = true
    void (async () => {
      try {
        const s = store.getState()
        const hasWork = s.dirty || s.project.media.length > 0 || s.project.audio.length > 0
        if (!projectLockRef.current && hasWork) {
          if (s.dirty && !s.filePath) {
            setNotice('The project has unsaved work and no file yet, so it was left open. Save it, then lock again.')
            return
          }
          if (s.dirty && !(await saveProject('save'))) {
            setNotice('The project could not be saved, so it was left open.')
            return
          }
        }
        projectLoaded.current = true
        projectLockRef.current = null
        setProjectLock(null)
        store.load(store.emptyProject(settingsRef.current!.render), null)
        setSelectedPanel(0)
        await window.api.setSession(sessionOf(store.getState())).catch(() => {})
        // Straight to the unlock screen (its tiles are the one picker), not the home page first.
        setAtHome(false)
        setNotice('The project was closed because the app was locked.')
      } finally {
        await window.api.security.ackClose()
        closeSecurityRef.current = false
      }
    })()
  }, [security?.closeProject, unlocked, saveProject])

  /** D11: close the project an export came from, after it succeeded. Saves current work first; stays open (and says so) when that fails. */
  const closeAfterExport = useCallback(async (): Promise<void> => {
    const s = store.getState()
    const hasWork = s.dirty || s.project.media.length > 0 || s.project.audio.length > 0
    if (!projectLockRef.current && hasWork) {
      if (s.dirty && !s.filePath) {
        setNotice('The export finished. The project has unsaved work and no file yet, so it was left open.')
        return
      }
      if (s.dirty && !(await saveProject('save'))) {
        setNotice('The export finished, but the project could not be saved, so it was left open.')
        return
      }
    }
    projectLoaded.current = true
    projectLockRef.current = null
    setProjectLock(null)
    store.load(store.emptyProject(settingsRef.current!.render), null)
    setSelectedPanel(0)
    await window.api.setSession(sessionOf(store.getState())).catch(() => {})
    setAtHome(true)
    setNotice('The project was saved and closed because its export finished.')
  }, [saveProject])
  const [afterAsk, setAfterAsk] = useState<string | null>(null)
  const lockedWithExports = useRef(false)
  useEffect(() => {
    if (!unlocked) {
      if (pendingAfter().length) lockedWithExports.current = true
      return
    }
    for (const id of pendingAfter()) {
      const j = jobs.find((x) => x.id === id)
      if (!j) continue
      if (j.status === 'failed' || j.status === 'cancelled') {
        forgetAfter(id)
        continue
      }
      if (j.status !== 'done') continue
      const e = entryOf(id)
      forgetAfter(id)
      const st = store.getState()
      // Only the project the export came from; a different one opened since is left alone.
      if (!e || projectKey(st.filePath, st.protection?.id ?? null) !== e.project) continue
      // Finished while locked: always ask after unlocking, never close by itself.
      if (e.choice === 'ask' || lockedWithExports.current) setAfterAsk(e.project)
      else void closeAfterExport()
    }
    if (!pendingAfter().length) lockedWithExports.current = false
  }, [jobs, unlocked, closeAfterExport])
  useEffect(() => {
    const a = window.api.background.onShowJobs(() => openPage('jobs'))
    const b = window.api.background.onShowLibrary(() => openPage('library'))
    return () => {
      a()
      b()
    }
  }, [openPage])
  const openProject = useCallback(
    () =>
      guard('opening another project', async () => {
        const opened = await window.api.openProject().catch((err: Error) => {
          setNotice(err.message)
          return null
        })
        if (!opened) return
        if (openedOrLocked(opened)) addRecent((opened as OpenedProject).filePath)
      }),
    [guard, openedOrLocked, addRecent]
  )
  const openRecent = useCallback(
    (file: string) =>
      guard('opening another project', async () => {
        const res = await window.api.openRecent(file)
        if ('error' in res) {
          setNotice(res.error)
          const ui = settingsRef.current?.ui
          if (ui && res.gone) patchSettings({ ui: { ...ui, recent: ui.recent.filter((f) => f !== file) } })
          return
        }
        if (openedOrLocked(res)) addRecent(file)
      }),
    [guard, openedOrLocked, addRecent, patchSettings]
  )

  /** Puts the protected project in the workspace; its autosave is sealed right away. */
  const protectedNow = useCallback(async (record: DomainRecord | null, expectedSerial: number): Promise<boolean> => {
    if (!store.setProtection(record, expectedSerial)) {
      setNotice('The earlier project protection changed. The current project was left untouched; open the original project to check it.')
      return false
    }
    sessionSave.current!.cancel()
    try { await window.api.setSession(sessionOf(store.getState())); return true }
    catch { setNotice('Project protection changed, but its autosave could not be confirmed. Keep the original project and save again before continuing.'); return false }
  }, [])
  const protectedAudioMappings = useCallback((originals: { source: string; ref: string; hash: string }[]) => {
    const current = store.getState()
    const sources = sourcesOf(current.project.music)
    const mapping = new Map(originals.filter((x) => isProtectedAudioRef(x.ref)).map((x) => [x.source, x]))
    if (!sources.some((source) => mapping.has(source.ref))) return
    store.edit('Protect recorded audio', (draft) => {
      if (!draft.music) return
      draft.music.sources = sources.map((source) => {
        const copy = mapping.get(source.ref)
        return copy ? { ...source, ref: copy.ref, contentHash: copy.hash, name: 'Protected audio' } : source
      })
    })
  }, [])

  const collected = useCallback((r: CollectResult) => {
    if (!Object.keys(r.refs).length) return
    const p = store.getState().project
    const media = pointAtCollected(p.media, r.refs)
    const audio = pointAtCollected(p.audio, r.refs)
    const layerMedia = p.layerMedia ? pointAtCollected(p.layerMedia, r.refs) : undefined
    store.edit('Collect external sources', (d) => {
      d.media = castDraft(media)
      d.audio = castDraft(audio)
      if (layerMedia) d.layerMedia = castDraft(layerMedia)
    })
  }, [])

  const lockProject = useCallback(async () => {
    const p = store.getState().protection
    if (!p) return
    try {
      await window.api.project.lock(p.id)
      setHomeCoversEpoch((n) => n + 1)
    } catch (err) {
      setNotice(`Couldn't lock the project: ${(err as Error).message}`)
    }
  }, [])

  /**
   * Tiny project-lock / project.lock: lock this protected project, clear the workspace, return Home.
   * The app and other projects stay unlocked (existing project:lock IPC only).
   */
  const lockProjectAndGoHome = useCallback(async () => {
    const p = store.getState().protection
    if (!p || projectLockRef.current) return
    try {
      await window.api.project.lock(p.id)
      projectLoaded.current = true
      projectLockRef.current = null
      setProjectLock(null)
      store.load(store.emptyProject(settingsRef.current!.render), null)
      setSelectedPanel(0)
      await window.api.setSession(sessionOf(store.getState())).catch(() => {})
      setHomeCoversEpoch((n) => n + 1)
      setAtHome(true)
    } catch (err) {
      setNotice(`Couldn't lock the project: ${(err as Error).message}`)
    }
  }, [])

  /**
   * Home card ⋯ actions: load THAT project into the store without enterEditor (stay on Home),
   * then open the existing ProjectProtection dialog / rename / lock path. documentLifetime
   * requires the open document to match the file being protected.
   */
  const loadHomeTarget = useCallback(
    async (file: string): Promise<'ok' | 'locked' | 'error'> => {
      const cur = store.getState().filePath
      if (cur && samePath(cur, file) && !projectLockRef.current) return 'ok'
      if (cur && samePath(cur, file) && projectLockRef.current) {
        setUnlockAsk({ kind: 'session', recovery: projectLockRef.current.recovery })
        return 'locked'
      }
      const res = await window.api.openRecent(file)
      if ('error' in res) {
        setNotice(res.error)
        const ui = settingsRef.current?.ui
        if (ui && res.gone) patchSettings({ ui: { ...ui, recent: ui.recent.filter((f) => f !== file) } })
        return 'error'
      }
      if ('locked' in res) {
        setUnlockAsk({ kind: 'file', filePath: res.locked.filePath, recovery: res.locked.recovery })
        return 'locked'
      }
      loadProject(res)
      addRecent(file)
      return 'ok'
    },
    [loadProject, addRecent, patchSettings]
  )

  const homePasswordDialog = useCallback(
    (file: string, mode: 'protect' | 'change' | 'remove') => {
      const run = (): void => {
        void (async () => {
          const r = await loadHomeTarget(file)
          if (r !== 'ok') return
          const prot = store.getState().protection
          if (mode === 'protect') {
            if (prot) {
              setNotice('That project already has a password.')
              return
            }
            setProjectDialog('protect')
            return
          }
          if (!prot) {
            setNotice('That project does not have a password.')
            return
          }
          setProjectDialog(mode)
        })()
      }
      const cur = store.getState().filePath
      if (cur && samePath(cur, file) && !projectLockRef.current) run()
      else guard('opening another project', run)
    },
    [loadHomeTarget, guard]
  )

  const homeRenameRecent = useCallback(
    async (file: string, name: string): Promise<{ error: string; suggestion?: string } | null> => {
      const problem = projectNameProblem(name)
      if (problem) return { error: problem }
      const base = projectBaseName(name)
      const cur = store.getState().filePath
      if (cur && samePath(cur, file)) {
        if (projectLockRef.current) return { error: 'This project is locked. Unlock it first.' }
        return renameProject(base)
      }
      const s = store.getState()
      const unsaved = s.dirty || (!s.filePath && (s.project.media.length > 0 || s.project.audio.length > 0))
      if (unsaved) return { error: 'Save or close the open project first, then rename this one.' }
      const r = await loadHomeTarget(file)
      if (r === 'locked') return { error: 'This project is locked. Unlock it first.' }
      if (r !== 'ok') return { error: 'Could not open that project to rename it.' }
      const out = await renameProject(base)
      setHomeCoversEpoch((n) => n + 1)
      return out
    },
    [loadHomeTarget, renameProject]
  )

  const homeLockNow = useCallback(
    (file: string) => {
      const s = store.getState()
      if (!s.filePath || !samePath(s.filePath, file) || !s.protection || projectLockRef.current) {
        setNotice('Open that protected project first, then use Lock now.')
        return
      }
      void lockProject()
    },
    [lockProject]
  )

  /**
   * The demo project: a new, unsaved project with generated sample media. Unsaved work is asked about
   * first (as for New project) and no project file is ever overwritten.
   */
  const openDemo = useCallback(
    () =>
      guard('with the demo project', async () => {
        setDemoBusy(true)
        setNotice('Preparing the demo project…')
        try {
          const demo = await window.api.demo.prepare()
          projectLoaded.current = true
          projectLockRef.current = null
          setProjectLock(null)
          store.load(store.emptyProject(settingsRef.current!.render), null)
          setSelectedPanel(0)
          openPage('montage')
          await importPaths([demo.dir], false)
          setNotice('Demo project opened. It is a new, unsaved project: try anything, and save it somewhere only if you want to keep it.')
        } catch (err) {
          setNotice(`Couldn't prepare the demo project: ${(err as Error).message}`)
        } finally {
          setDemoBusy(false)
        }
      }),
    [guard, importPaths, openPage]
  )

  /** Starts a page tour, switching to its workspace and mode first (neither changes the project). */
  const startTour = useCallback(
    (id: TourId) => {
      const t = tourFor(id)
      setShowTutorial(false)
      openPage(t.view)
      if (t.mode) setMode(t.mode)
      setTour({ id, run: Date.now() })
    },
    [setMode, openPage]
  )

  // Pop-out windows share the editor's UI state (D3.6): a view's commands run the editor's own handlers (dialogs, import,
  // export, saved looks); selection, scenes, the preview clock, saved looks, import progress and jobs are published to it.
  const detachedUiDeps = useRef<DetachedUiDeps | null>(null)
  detachedUiDeps.current = {
    importPaths,
    setAssign,
    openPanelAdd,
    startRelink,
    setPicker,
    addAssets,
    scanRef,
    setRendering,
    patchSettings,
    applyPerformance: (perf) => {
      if (settingsRef.current) patchSettings({ ...settingsRef.current, performance: perf })
    },
    useJobOutputs,
    addJobOutputs,
    setShowPerf,
    openPage,
    setUi
  }
  const uiRun = useRef<(name: string, args: unknown) => void>(() => {})
  uiRun.current = (name, args) => {
    const d = detachedUiDeps.current
    if (d) runDetachedUiCommand(name, args, d)
  }
  const uiSync = useRef<UiSync | null>(null)
  // Declared before the early returns below (hooks must not be conditional). Used by toggleFocusMode (SE-7).
  const focusSaved = useRef<Partial<Record<string, FocusSnapshot>>>({})
  useEffect(() => {
    const ui = startUiSync({ run: (n, a) => uiRun.current(n, a), setScenes: setSelectedScenes, setPanel: setSelectedPanel })
    uiSync.current = ui
    const offViews = window.api.replica.onViews((n) => ui.setViews(n))
    const offResync = window.api.replica.onResync((id) => ui.snapshotTo(id))
    return () => {
      offViews()
      offResync()
      ui.stop()
      uiSync.current = null
    }
  }, [])
  const presetLists = useMemo(
    () => ({ layout: settings?.layoutPresets ?? NO_PRESETS, layer: settings?.layerPresets ?? NO_PRESETS, text: settings?.textPresets ?? NO_PRESETS, filter: settings?.filterPresets ?? NO_PRESETS }),
    [settings?.layoutPresets, settings?.layerPresets, settings?.textPresets, settings?.filterPresets]
  ) as UiPresets
  useEffect(() => uiSync.current?.set({ scenes: selectedScenes }), [selectedScenes])
  useEffect(() => uiSync.current?.set({ panel: selectedPanel }), [selectedPanel])
  const inspectorKind = useDeriveInspectorKind(selectedScenes.length)
  useEffect(() => uiSync.current?.set({ kind: inspectorKind }), [inspectorKind])
  useEffect(() => uiSync.current?.set({ presets: presetLists }), [presetLists])
  useEffect(() => uiSync.current?.set({ scan }), [scan])
  useEffect(() => uiSync.current?.set({ inspector: normalizeInspector(settings?.ui.inspector) }), [settings?.ui.inspector])
  useEffect(() => uiSync.current?.set({ jobs }), [jobs])
  useEffect(() => uiSync.current?.set({ performance: settings?.performance ?? null }), [settings?.performance])

  if (!security) return <div className="loading">Loading…</div>
  const displayName = profile?.displayName ?? FALLBACK_NAME
  const gateView = (
    <AppStartupGate
      gate={gate}
      displayName={displayName}
      security={security}
      hasLock={hasLock}
      autoOpen={!!profile?.autoOpen}
      onOpenHome={() => setAtHome(false)}
      onAutoOpen={(on) => void saveProfile({ autoOpen: on })}
      addMode={addMode}
      guestOn={guestOn}
      onHome={() => setAtHome(true)}
      onSaveName={(name) => saveProfile({ displayName: name })}
      wantAdd={wantAdd}
      onLeaveHome={() => setAtHome(false)}
    />
  )
  if (!settings || !doc.ready) return gateView ?? <div className="loading">Loading…</div>
  // Nested shell helpers close over these aliases so TS keeps the post-gate non-null types.
  const readySettings = settings
  const readySecurity = security
  const r = project.render

  const activeJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued' || j.status === 'paused').length
  const mode = settings.ui.mode
  const modeLayout = settings.ui[mode]
  const inspectorPrefs = settings.ui.inspector ?? DEFAULT_INSPECTOR
  // Workspace (SH-2): a view of the one project. A switch changes this value and the window layout only, never the project.
  const savedStudio = parseWorkspaceMode(settings.ui.workspaceMode)
  const studio = shownStudio(nav.state, savedStudio)
  studioRef.current = studio
  const switchStudio = (want: WorkspaceMode): void => {
    // A studio tab leaves whatever page is open (Library, Browser, Player, Split, Convert, Jobs, Home) for the studio's editor.
    // Only a studio that exists is remembered and gets a layout of its own; Music/Combined without the DAW are a notice for this session.
    if (nav.openStudio(want).remember) {
      const from = parseWorkspaceMode(settings.ui.workspaceMode)
      setUi((ui) => switchStudioLayouts(ui, parseWorkspaceMode(ui.workspaceMode), want, detached))
      // Each workspace keeps its own detached windows (UI-13): the project stays open; only windows are docked or reopened.
      if (from !== want) {
        const plan = studioWindowPlan(switchStudioLayouts(settings.ui, from, want, detached), want, detached)
        for (const k of plan.dock) void window.api.workspace.dock(k)
        for (const k of plan.open) void window.api.workspace.popOut(k)
      }
    }
  }
  openStudioRef.current = switchStudio
  const studioView = workspaceView(studio, project, FLAGS, isCommandId)
  /** Music Studio shows its own area (status line, empty state); the video editor is not drawn under it. */
  const musicShown = isMusicShown(studio, FLAGS)
  const helpScreen = helpScreenOf({
    view,
    studio: musicShown ? 'music' : studio === 'combined' ? 'combined' : 'video',
    musicView: musicShown ? getMusicViewMode() : undefined,
    mode
  })
  const firstUseWhere = appFirstUseWhere(helpScreen)
  /** New Music Project: the same empty project as New, plus a starter music section; it opens in Music Studio. No media import, no second file. */
  const startMusicProject = (o: StarterOptions): void => {
    projectLoaded.current = true
    projectLockRef.current = null
    setProjectLock(null)
    store.load({ ...store.emptyProject(settingsRef.current!.render), music: starterMusicSection(o) }, null)
    setSelectedPanel(0)
    switchStudio('music')
    if (settingsRef.current?.protectNewProjects) setProjectDialog('protect')
  }
  /** What's new (PQ-7): the 1.6.9 demo, a copy of generated Keys and Bass tracks with MIDI clips. Opened unsaved; no file is written. */
  const openMusicDemo = (): void =>
    guard('with the demo project', () => {
      projectLoaded.current = true
      projectLockRef.current = null
      setProjectLock(null)
      store.load({ ...store.emptyProject(settingsRef.current!.render), music: demoMusicSection() }, null)
      setSelectedPanel(0)
      setShowWhatsNew(false)
      switchStudio('music')
      setNotice('Demo project opened. It is a new, unsaved project: try anything, and save it somewhere only if you want to keep it.')
    })
  const newMusicProject = (): void =>
    guard('with a new project', () => {
      setNewMusicAsk({})
      // The saved device sample rate pre-fills the sheet. Reads one file; the engine is not started.
      void window.api.audio
        .savedPrefs()
        .then((r) => {
          const saved = normalizeDevicePrefs((r as { saved?: unknown } | null)?.saved)
          if (saved) setNewMusicAsk((a) => (a ? { sampleRate: saved.sampleRate } : a))
        })
        .catch(() => {})
    })
  const projectName = doc.filePath ? projectNameOf(doc.filePath) : (doc.name ?? 'Untitled')
  const montageExport = montageExportProps(media.length, rendering)

  const recentItems = recentProjectMenuItems(settings.ui.recent, recentCovers, openRecent)
  const setAllSections = (open: boolean): void => setModeLayout({ sections: Object.fromEntries(SECTION_IDS.map((id) => [id, open])) })
  // Focus mode (SE-7): hides the side/lower regions and the mixer; the snapshot is view state per mode, restored exactly on the second press.
  const toggleFocusMode = (): void => {
    const next = toggleFocus({ hidden: modeLayout.hidden, mixerOpen, saved: focusSaved.current[mode] ?? null })
    focusSaved.current[mode] = next.saved ?? undefined
    setModeLayout({ hidden: next.hidden })
    if (next.mixerOpen !== mixerOpen) setMixerOpen(next.mixerOpen)
  }
  const noticeIfRefused = (reason: string | null): void => {
    if (reason) setNotice(reason)
  }
  /** R12b3a: Ctrl K / Edit › Music clip offline rows click the Inspector button (opens the group when folded). */
  const clickOfflineProcess = (testId: 'insp-clip-offline-add' | 'insp-clip-offline-apply', disabledMsg: string): string | null => {
    const el = document.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)
    if (!el) return 'Select one audio clip first. Offline processes are in its Clip Inspector.'
    const group = el.closest('details')
    if (group) group.open = true
    el.scrollIntoView({ block: 'nearest' })
    if (el.disabled) return disabledMsg
    el.click()
    return null
  }
  // Back / Forward / Reload act on the active Browser tab (same calls as the Browser toolbar buttons).
  const browserTabAction = (action: 'back' | 'forward' | 'reload'): void => {
    openPage('browser')
    void window.api.browser.get().then((s) => {
      if (!s.data) return setNotice('Unlock the Browser first.')
      const id = s.state.active
      if (!id) return
      void window.api.browser.do(action, { id }).then((r) => !r.ok && r.error && setNotice(r.error))
    })
  }
  // Handlers moved out of the old item lists (H2b); labels that depend on state stay dynamic.
  appCommands.current = {
    'file.home': { run: () => openPage('home') },
    'file.new': { run: newProject },
    'file.newMusic': { run: newMusicProject },
    'music.pluginBrowser': { run: () => setShowPlugins(true) },
    'fx.openPresetBrowser': { run: () => setShowFxPresetBrowser(true) },
    'music.performance': { run: () => setShowPerformance(true) },
    'music.exportWav': { run: () => setShowRenderMix(true) },
    'music.addAudio': { run: () => void pickAndImportAudio().then((m) => m && setNotice(m)) },
    // REACH-16: App-bound so Edit › Playback lists play/record on the first Music Studio paint (Lazy workspace binds too late).
    'music.playStop': { run: () => void playStopMusic() },
    'music.record': { run: () => { window.dispatchEvent(new Event(MUSIC_RECORD_EVENT)) } },
    'music.importMidi': { run: () => void importMidiFile().then((o) => o && setMidiFile({ title: 'Import MIDI', outcome: o })) },
    'music.exportMidi': { run: () => void exportMidiFile().then((o) => o && setMidiFile({ title: 'Export MIDI', outcome: o })) },
    'music.exchangeSave': { run: () => setShowExchangeSave(true) },
    'music.exchangeOpen': { run: () => void openExchangePackageIntoSong().then((o) => o && setMidiFile({ title: 'Open exchange package', outcome: o })) },
    'music.audioCd': { run: () => setShowAudioCd(true) },
    'file.burnDataDisc': { run: () => setShowDataDisc(true) },
    'file.ingestOffload': { run: () => { if (!security?.decoy) setShowIngestOffload(true) } },
    'media.ingestSync': { run: () => { if (!security?.decoy) setShowIngestSync(true) } },
    'file.importTimeline': { run: () => void importTimelineFile().then((o) => o && setMidiFile({ title: 'Import timeline', outcome: o })) },
    'file.exportTimeline': { run: () => void exportTimelineFile().then((o) => o && setMidiFile({ title: 'Export timeline', outcome: o })) },
    'file.sendTimeline': { run: () => setSendTimeline(true) },
    // Keys for these live in the Arrangement (local); App bindings are the menu + Command Search path to the same edit.
    'music.splitClip': { run: () => noticeIfRefused(runClipEdit('split')) },
    'music.deleteClips': { run: () => noticeIfRefused(runDeleteSelectedClips()) },
    'music.duplicateClip': { run: () => noticeIfRefused(runDuplicateClipWithFollow()) },
    'music.clipSlip': { run: () => noticeIfRefused(focusClipField('insp-clip-slip')) },
    'music.clipAnchor': { run: () => noticeIfRefused(focusClipField('insp-clip-anchor')) },
    'music.clipGain': { run: () => noticeIfRefused(focusClipField('insp-clip-gain')) },
    'music.clipStretch': { run: () => noticeIfRefused(focusClipStretch()) },
    'music.clipTune': { run: () => noticeIfRefused(focusClipTune()) },
    'music.clipOfflineAdd': { run: () => noticeIfRefused(clickOfflineProcess('insp-clip-offline-add', 'Add process is unavailable (select an audio clip, or remove stretch first).')) },
    'music.clipOfflineApply': { run: () => noticeIfRefused(clickOfflineProcess('insp-clip-offline-apply', 'Apply processes is unavailable (change a process first, or select an audio clip without stretch).')) },
    'music.clipEnvelopeClear': { run: () => noticeIfRefused(runClipEdit('clearEnvelope')) },
    'music.panLaw': { run: () => noticeIfRefused(focusPanLaw()) },
    'music.clipFades': { run: () => noticeIfRefused(focusClipField('insp-clip-fade-in')) },
    'labs.samplePencil': { run: () => noticeIfRefused(focusSamplePencil()) },
    'labs.recordSafe': { run: () => noticeIfRefused(focusRecordSafe()) },
    'labs.noteRepeat': { run: () => noticeIfRefused(focusNoteRepeat()) },
    'labs.automationFollow': { run: () => noticeIfRefused(focusAutomationFollow()) },
    'labs.automationWriteSelection': { run: () => noticeIfRefused(focusAutomationWriteSelection()) },
    'music.showKeyboard': { run: () => { window.dispatchEvent(new CustomEvent('mm-open-lower', { detail: 'keys' })) } },
    'music.toggleComputerKeys': { run: () => { window.dispatchEvent(new CustomEvent('mm-toggle-computer-keys')) } },
    // Bound here (not in InstrumentFreeze) so Cancel still works if the piano roll closes while the bounce records.
    'music.cancelBounce': { run: () => void cancelInstrumentBounce() },
    'file.open': { run: openProject },
    'browser.newPrivateWindow': { run: () => void window.api.browser.do('newPrivateWindow').then((r) => !r.ok && r.error && setNotice(r.error)) },
    'browser.privateToggle': { run: () => void window.api.browser.do('togglePrivate').then((r) => !r.ok && r.error && setNotice(r.error)) },
    'browser.history': {
      run: () => {
        openPage('browser')
        requestBrowserPanel('history')
      }
    },
    'browser.bookmarks': {
      run: () => {
        openPage('browser')
        requestBrowserPanel('bookmarks')
      }
    },
    'browser.settings': {
      run: () => {
        openPage('browser')
        requestBrowserPanel('settings')
      }
    },
    'browser.bookmarksBar': {
      run: () =>
        void window.api.browser.get().then((s) => {
          if (!s.data) return setNotice('Unlock the Browser first.')
          void window.api.browser.do('prefs', { prefs: { showBar: !s.data.prefs.showBar } }).then((r) => !r.ok && r.error && setNotice(r.error))
        })
    },
    'browser.media': {
      run: () => {
        openPage('browser')
        requestBrowserPanel('media')
      }
    },
    'browser.saveToLibrary': {
      run: () => {
        openPage('browser')
        requestBrowserSaveToLibrary()
      }
    },
    'browser.sendToProject': {
      run: () => {
        openPage('browser')
        requestBrowserSendToProject()
      }
    },
    'browser.downloads': {
      run: () => {
        openPage('browser')
        requestBrowserPanel('downloads')
      }
    },
    'browser.captures': {
      run: () => {
        openPage('browser')
        requestBrowserPanel('captures')
      }
    },
    'browser.home': {
      run: () => {
        openPage('browser')
        void window.api.browser.get().then((s) => {
          if (!s.data) return setNotice('Unlock the Browser first.')
          const id = s.state.active
          void window.api.browser.do(id ? 'home' : 'open', id ? { id } : {}).then((r) => !r.ok && r.error && setNotice(r.error))
        })
      }
    },
    'browser.back': { run: () => browserTabAction('back') },
    'browser.forward': { run: () => browserTabAction('forward') },
    'browser.reload': { run: () => browserTabAction('reload') },
    'browser.newTab': {
      run: () => {
        openPage('browser')
        void window.api.browser.do('open', {}).then((r) => !r.ok && r.error && setNotice(r.error))
      }
    },
    'browser.lock': { run: () => void window.api.browser.do('lock').then((r) => !r.ok && r.error && setNotice(r.error)) },
    'file.newBrowserWindow': { run: () => void window.api.browser.do('newWindow').then((r) => !r.ok && r.error && setNotice(r.error)) },
    'file.save': { run: () => void saveProject('save') },
    'file.saveAs': { run: () => void saveProject('saveAs') },
    'file.rename': { run: () => setRenameAsk((n) => n + 1) },
    'file.cover': { run: () => openThumbnailDialog({ target: { kind: 'project' } }) },
    'file.restoreBackup': {
      run: () => {
        const f = store.getState().filePath
        if (f) setBackupAsk(f)
        else setNotice('Save the project first. Backups are made from saved projects.')
      }
    },
    'file.versionHistory': {
      run: () => {
        const f = store.getState().filePath
        if (!f) setNotice('Save the project first. Versions are kept for saved projects.')
        else if (store.getState().dirty) setNotice('Save the project first, so the current work is kept as a version.')
        else setSnapshotsAsk(f)
      }
    },
    'file.saveUnencrypted': { run: () => void saveProject('plain') },
    'file.export': { run: () => setRendering({ details: false }) },
    'project.unlock': { run: () => {
        if (projectLock) setUnlockAsk({ kind: 'session', recovery: projectLock.recovery })
      }
    },
    'project.lock': { run: () => void lockProjectAndGoHome() },
    'project.changePassword': { run: () => setProjectDialog('change') },
    'project.recovery': { run: () => setProjectDialog('recovery'), label: () => (doc.protection?.recovery ? 'Replace recovery key…' : 'Create recovery key…') },
    'project.removePassword': { run: () => setProjectDialog('remove') },
    'project.protect': { run: () => setProjectDialog('protect') },
    'project.collect': { run: () => setProjectDialog('collect') },
    'security.lockNow': { run: lockNow },
    'security.open': { run: () => openPrefsAt('privacy-security') },
    'profile.open': { run: () => openPrefsAt('profiles') },
    'security.signOut': { run: () => guard('to sign out', () => setShowSignOut(true)) },
    'media.importFiles': { run: async () => void (await importPaths(await window.api.pickFiles('media'))) },
    'media.importFolder': { run: async () => void (await importPaths(await window.api.pickFolder(), true)) },
    'media.addThreeDModel': { run: async () => void (await addModelFromPicker()) },
    'media.openSourceMonitor': {
      run: () => {
        const id = getLibrarySelection()[0]
        if (id && store.getState().project.media.some((m) => m.id === id && !m.missing)) openSourceMonitor(id)
      }
    },
    'media.fromLibrary': { run: () => uiRun.current('fromLibrary', 'media') },
    'media.insertColourBars': {
      run: () => {
        const p = GENERATOR_PRESETS.find((x) => x.id === 'bars')!
        insertGeneratorAtPlayhead(p.generator, p.seconds)
      }
    },
    'media.insertSolidMatte': {
      run: () => {
        const p = GENERATOR_PRESETS.find((x) => x.id === 'solid')!
        insertGeneratorAtPlayhead(p.generator, p.seconds)
      }
    },
    'media.insertGradientMatte': {
      run: () => {
        const p = GENERATOR_PRESETS.find((x) => x.id === 'gradient')!
        insertGeneratorAtPlayhead(p.generator, p.seconds)
      }
    },
    'media.insertCountdown': {
      run: () => {
        const p = GENERATOR_PRESETS.find((x) => x.id === 'countdown')!
        insertGeneratorAtPlayhead(p.generator, p.seconds)
      }
    },
    'media.insertCredits': {
      run: () => {
        const p = GENERATOR_PRESETS.find((x) => x.id === 'credits')!
        insertGeneratorAtPlayhead(p.generator, p.seconds)
      }
    },
    'player.open': { run: () => openPage('player') },
    'player.openFile': { run: () => pickAndPlay() },
    'help.shortcuts': { run: () => setShowShortcuts(true) },
    'search.open': {
      run: () => {
        const a = document.activeElement
        if (a instanceof HTMLElement && a !== document.body && document.body.contains(a)) {
          searchReturnFocus.current = a
        } else {
          // Programmatic clicks often leave body focused; keep a stable opener for Dialog restore.
          const fallback =
            document.querySelector<HTMLElement>('[data-testid="topbar-search"]') ??
            document.querySelector<HTMLElement>('.studio-switch button.active, .header .studio-switch [aria-pressed="true"]')
          if (fallback) searchReturnFocus.current = fallback
        }
        setShowEverythingSearch(false)
        setShowSearch(true)
      }
    },
    'search.everything': {
      run: () => {
        const a = document.activeElement
        if (a instanceof HTMLElement && a !== document.body && document.body.contains(a)) {
          searchReturnFocus.current = a
        } else {
          const fallback =
            document.querySelector<HTMLElement>('[data-testid="topbar-search"]') ??
            document.querySelector<HTMLElement>('.studio-switch button.active, .header .studio-switch [aria-pressed="true"]')
          if (fallback) searchReturnFocus.current = fallback
        }
        setShowSearch(false)
        setShowEverythingSearch(true)
      }
    },
    'music.deviceSetup': {
      run: () => {
        const el = searchReturnFocus.current
        if (el && document.contains(el)) {
          try {
            el.focus()
          } catch {
            /* detached */
          }
        }
        setShowAudioSetup(true)
      }
    },
    'edit.undo': { run: store.undo, label: () => (doc.undoLabel ? `Undo ${doc.undoLabel}` : 'Undo') },
    'edit.redo': { run: store.redo, label: () => (doc.redoLabel ? `Redo ${doc.redoLabel}` : 'Redo') },
    'edit.history': {
      run: () => {
        if (detached.includes('history')) void window.api.workspace.popOut('history')
        else setHistoryOpen(true)
      }
    },
    'timeline.editIndex': {
      run: () => {
        if (detached.includes('editIndex')) void window.api.workspace.popOut('editIndex')
        else setEditIndexOpen(true)
      },
      checked: () => editIndexOpen || detached.includes('editIndex')
    },
    'prefs.open': {
      run: () => {
        setSecurityTab(undefined)
        setShowPrefs(true)
      }
    },
    'prefs.maintenance': { run: () => openPrefsAt('maintenance') },
    'prefs.aiProviders': { run: () => openPrefsAt('advanced', { pref: 'assistant-panel' }) },
    'prefs.aiRouting': { run: () => openPrefsAt('advanced', { pref: 'ai-routing-panel' }) },
    'prefs.localModels': { run: () => openPrefsAt('advanced', { pref: 'local-models-panel' }) },
    'capture.profiles': { run: () => openPrefsAt('cameras', { pref: 'capture-profiles' }) },
    'capture.applyTutorial': {
      run: () => {
        requestApplyCaptureProfile('builtin-tutorial')
        openPrefsAt('cameras', { pref: 'capture-profiles' })
      }
    },
    'capture.applyGameplay': {
      run: () => {
        requestApplyCaptureProfile('builtin-gameplay')
        openPrefsAt('cameras', { pref: 'capture-profiles' })
      }
    },
    'capture.applyStreamArchive': {
      run: () => {
        requestApplyCaptureProfile('builtin-stream-archive')
        openPrefsAt('cameras', { pref: 'capture-profiles' })
      }
    },
    'capture.applyMeeting': {
      run: () => {
        requestApplyCaptureProfile('builtin-meeting')
        openPrefsAt('cameras', { pref: 'capture-profiles' })
      }
    },
    'capture.schedule': { run: () => openPrefsAt('cameras', { pref: 'capture-schedule' }) },
    // capture.record / stop / pause: held registry; bound by CaptureRecordIndicator (Home + studio headers).
    'timecodeSync.openSettings': { run: () => openPrefsAt('audio-midi', { pref: 'timecode-sync' }) }, // ST6c
    'timecodeSync.toggleLeader': { run: () => void toggleTimecodeLeader() },
    'timecodeSync.toggleClockLeader': { run: () => void toggleClockLeader() },
    'account.saveAndExit': {
      run: () =>
        guard('before exiting', () => {
          window.close()
        })
    },
    'studio.video': { run: () => switchStudio('video'), checked: () => studio === 'video' },
    'studio.music': { run: () => switchStudio('music'), checked: () => studio === 'music' },
    'studio.combined': { run: () => switchStudio('combined'), checked: () => studio === 'combined' },
    'workspace.montage': { run: () => openPage('montage') },
    'workspace.library': { run: () => openPage('library') },
    'workspace.convert': { run: () => openPage('convert') },
    'workspace.split': { run: () => openPage('split') },
    'workspace.jobs': { run: () => openPage('jobs') },
    'workspace.documents': { run: () => openPage('documents') },
    'workspace.live': { run: () => openPage('live') },
    'workspace.image': { run: () => openPage('image') },
    'image.editIn': { run: () => openPage('image') },
    'image.rotateLeft': { run: () => { openPage('image'); requestImageCommand('rotateLeft') } },
    'image.rotateRight': { run: () => { openPage('image'); requestImageCommand('rotateRight') } },
    'image.resetEdits': { run: () => { openPage('image'); requestImageCommand('resetEdits') } },
    'image.merges': { run: () => { openPage('image'); requestImageCommand('openMerges') } },
    'image.thumbnail': { run: () => { openPage('image'); requestImageCommand('openThumbnail') } },
    'image.socialTemplates': { run: () => { openPage('image'); requestImageCommand('openSocialTemplates') } },
    'documents.newTxt': {
      run: () => {
        openPage('documents')
        newTextDocument('txt')
      }
    },
    'documents.newMarkdown': {
      run: () => {
        openPage('documents')
        newTextDocument('markdown')
      }
    },
    'documents.newScript': {
      run: () => {
        openPage('documents')
        newTextDocument('script')
      }
    },
    'documents.newMindMap': {
      run: () => {
        openPage('documents')
        newMindMapDocument()
      }
    },
    'documents.newStoryboard': {
      run: () => {
        openPage('documents')
        newStoryboardDocument()
      }
    },
    'documents.newMath': {
      run: () => {
        openPage('documents')
        newMathDocument()
      }
    },
    'documents.newPdf': {
      run: () => {
        openPage('documents')
        void newPdfDocument()
      }
    },
    'documents.toggleOutline': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: 'toggleOutline' }))
      }
    },
    'documents.toggleLyricsCues': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: 'toggleLyrics' }))
      }
    },
    'documents.jumpTimecode': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: 'jumpTimecode' }))
      }
    },
    'documents.insertTimecode': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: 'insertTimecode' }))
      }
    },
    'documents.toggleBacklinks': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: 'toggleBacklinks' }))
      }
    },
    'documents.toggleTasks': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: 'toggleTasks' }))
      }
    },
    'documents.toggleVersions': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: 'toggleVersions' }))
      }
    },
    'documents.saveVersion': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: 'saveVersion' }))
      }
    },
    'documents.insertTask': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: 'insertTask' }))
      }
    },
    'documents.toggleChordTrack': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-chord', { detail: 'toggleChordTrack' }))
      }
    },
    'documents.insertSectionLink': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-chord', { detail: 'insertSection' }))
      }
    },
    'documents.insertChordLink': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-chord', { detail: 'insertChord' }))
      }
    },
    'documents.syncChordMarkers': {
      run: () => {
        openPage('documents')
        window.dispatchEvent(new CustomEvent('mm-documents-chord', { detail: 'syncMarkers' }))
      }
    },
    'workspace.browser': { run: () => openPage('browser') },
    'view.focusPreview': { run: () => setFocusPreview(!focusPreview), label: () => (focusPreview ? 'Leave focus' : 'Focus preview') },
    'view.modeQuick': { run: () => setUi((ui) => ({ ...ui, mode: 'quick' })), checked: () => mode === 'quick' },
    'view.modeAdvanced': { run: () => setUi((ui) => ({ ...ui, mode: 'advanced' })), checked: () => mode === 'advanced' },
    'view.focusMode': { run: toggleFocusMode, checked: () => !!focusSaved.current[mode] },
    'view.fullscreen': { run: () => void window.api.window.toggleFullscreen() },
    'view.expandSections': { run: () => setAllSections(true) },
    'view.collapseSections': { run: () => setAllSections(false) },
    'text.addTitle': { run: () => addTitle() },
    'clip.addTransition': { run: () => void addTransitionToSelection() },
    'clip.normalizeLoudness': { run: () => void normalizeSelectedLoudness() },
    'clip.toggleGate': { run: () => void toggleSelectedClipGate() },
    'clip.resetColourGrade': { run: () => void resetSelectedColourGrade() },
    'clip.toggleColourBeforeAfter': { run: () => void toggleGradeBeforeAfter() },
    'render.fitToMusic': { run: () => editRender({ lengthMode: 'audio' }) },
    'section.text': { run: () => setModeLayout({ sections: { ...modeLayout.sections, text: true } }) },
    'section.effects': { run: () => setModeLayout({ sections: { ...modeLayout.sections, effects: true } }) },
    'section.notes': { run: () => setModeLayout({ sections: { ...modeLayout.sections, notes: true } }) },
    'view.restoreWorkspace': { run: () => setUi((ui) => ({ ...ui, [ui.mode]: ui.mode === 'advanced' ? DEFAULT_ADVANCED_LAYOUT : DEFAULT_MODE_LAYOUT })) },
    'view.mixer': { run: () => (detached.includes('mixer') ? void window.api.workspace.popOut('mixer') : setMixerOpen(!mixerOpen)), checked: () => mixerOpen || detached.includes('mixer') },
    'window.dockAll': { run: () => void window.api.workspace.dockAll() },
    'window.monitorsAtOnce': {
      run: () => setUi((ui) => ({ ...ui, maxMonitors: nextMaxMonitors(clampMaxMonitors(ui.maxMonitors)) })),
      label: () => `Monitor windows at once: ${clampMaxMonitors(settings.ui.maxMonitors)}`
    },
    'window.arrange': { run: () => void window.api.workspace.arrange() },
    'window.resetPositions': { run: () => void window.api.workspace.resetPositions() },
    'window.reset': { run: () => void window.api.workspace.reset() },
    'window.savePreset': { run: () => setPresetDialog('save') },
    'window.managePresets': { run: () => setPresetDialog('manage') },
    'window.restoreDefault': {
      run: async () => {
        await window.api.workspace.reset()
        setUi((ui) => ({ ...ui, mode: 'advanced', advanced: DEFAULT_ADVANCED_LAYOUT }))
        setMixerOpen(false)
      }
    },
    'window.popOutMusicMixer': { run: () => void window.api.workspace.popOut('musicMixer'), checked: () => detached.includes('musicMixer') },
    'window.popOutPianoRoll': { run: () => void window.api.workspace.popOut('pianoRoll'), checked: () => detached.includes('pianoRoll') },
    'window.popOutArrangement': { run: () => void window.api.workspace.popOut('arrangement'), checked: () => detached.includes('arrangement') },
    'output.pictureOpen': { run: () => setShowPictureOutput(true) },
    'output.pictureStop': { run: () => void window.api.pictureOutput.stop() },
    'output.pictureCalibrate': {
      run: () => {
        void window.api.pictureOutput.calibrate().then((r) => {
          if (!r.ok) setNotice(r.reason === 'not-open' ? 'Open picture output first, then calibrate.' : 'Could not start calibration.')
          else setNotice('Calibration flash scheduled (white frame + beep).')
        })
      }
    },
    'window.rememberPopouts': {
      run: () => setUi((ui) => ({ ...ui, rememberPopouts: ui.rememberPopouts === false })),
      label: () => (settings.ui.rememberPopouts === false ? 'Remember pop-outs: off' : 'Remember pop-outs: on')
    },
    'perf.open': { run: () => setShowPerf(true) },
    'storage.open': { run: () => setShowStorage(true) },
    'home.pinTools': {
      run: () => {
        openPage('home')
        window.setTimeout(() => document.querySelector<HTMLElement>('[data-hub="tool-pin"]')?.focus(), 120)
      }
    },
    'ai.openAssistant': { run: () => setShowAssistant((v) => !v) },
    // NOTES-panel: the panel state is its own small store; the document is created through the project's Documents edits.
    'notes.togglePanel': { run: () => toggleNotesPanel(), checked: () => getNotesPanel().open },
    'notes.newNotes': { run: () => void createNotesDocument('Notes') },
    'notes.newLyrics': { run: () => void createNotesDocument('Lyrics') },
    'notes.insertCurrentTime': { run: () => void insertCurrentTimeInNotes(musicShown) },
    // NOTES-track-v2: same popover as the header / mixer / inspector badges (store/trackNotes.ts).
    'notes.trackNotes': { run: () => void openTrackNotesForSelection(musicShown, musicSelection().track) },
    'notes.toggleBadges': { run: () => toggleTrackNoteBadges(), checked: () => getTrackNotesView().badges },
    // NOTES-timeline: the NOTES lane of the Music arrangement (store/timelineNotes.ts). No arguments: never note text.
    'notes.toggleLane': { run: () => toggleNotesLane(timelineNoteCount()), checked: () => notesLaneShown(getTimelineNotesView().lane, timelineNoteCount()) },
    'notes.addTimelineNote': { run: () => { if (musicShown) requestAddTimelineNote() } },
    'notes.nextTimelineNote': { run: () => void jumpToNextTimelineNote() },
    // NOTES-all-view: the All notes tab of the Notes panel (filters, done ticks and Jump live in the panel).
    'notes.allNotes': { run: () => showAllNotes() },
    'notifications.open': {
      run: () => {
        toggleNotificationsOpen()
      }
    },
    'help.tutorial': {
      run: () => {
        if (showTutorial) {
          setShowTutorial(false)
          setHelpTopic(null)
        } else {
          setHelpTab('screen')
          setHelpTopic(null)
          setShowTutorial(true)
        }
      }
    },
    'help.setup': { run: () => setShowSetup(true) },
    'help.replayIntro': { run: () => setShowIntro(true) },
    'help.checkUpdates': { run: () => { void window.api.updates.check(); setShowUpdates(true) } },
    'help.whatsNew': { run: () => setShowWhatsNew(true) },
    'help.reportProblem': { run: () => setShowReportProblem(true) },
    'help.sendFeedback': { run: () => setShowSendFeedback(true) },
    'help.about': { run: () => setShowUpdates(true) }
  }
  const cmdCtx: CommandContext = {
    locked: false, // this tree is not rendered over the lock screen
    projectLocked: !!projectLock,
    projectProtected: !!doc.protection,
    projectEncrypted: !!security.encrypted,
    windowsOpen: detached.length > 0 || monitors.length > 0,
    workspace: view,
    studio,
    clipSelected,
    instrumentBounce,
    musicStudio: FLAGS.musicStudio,
    liveStudio,
    imageStudio,
    inputPresets: labsFlagEnabled(INPUT_PRESETS_LABS_ID),
    pictureModulation: labsFlagEnabled(PICTURE_MOD_LABS_ID),
    capabilities: { assistant: true, aiModels: true }
  }
  // A menu with no applicable rows (Trim, Timeline, Clip, Playback outside Montage) is left out of the bar.
  const presetItems: MenuItem[] = [
    ...builtinPresets(assistantAllowed, FLAGS).map((p) => ({ label: p.name, onSelect: () => void applyPresetById(p.id) })),
    ...(presets.length ? [{ separator: true, label: '' } as MenuItem] : []),
    ...presets.map((p) => ({ label: p.name, onSelect: () => void applyPresetById(p.id) }))
  ]
  const hist = store.getHistory()
  const undoStepItems: MenuItem[] = [...hist.undo]
    .reverse()
    .slice(0, HISTORY_MENU_LIMIT)
    .map((s) => ({ label: s.label, onSelect: () => jumpHistory(s.id) }))
  const redoStepItems: MenuItem[] = [...hist.redo]
    .reverse()
    .slice(0, HISTORY_MENU_LIMIT)
    .map((s) => ({ label: s.label, onSelect: () => jumpHistory(s.id) }))
  // Resolved inside MenuBarBindings so a late-registered handler (REACH-22) re-renders only the menu row.
  const resolveHeaderMenus = (): BarMenu[] =>
    MENU_MODEL.map((m) => ({
      id: m.id,
      label: m.label,
      items: resolveMenu(m.items, {
        ctx: cmdCtx,
        dynamic: { recent: recentItems, presets: presetItems, undoSteps: undoStepItems, redoSteps: redoStepItems }
      })
    })).filter((m) => m.items.length > 0)

  const ctx: MontageCtx = {
    project,
    timeline,
    library: (
      <MediaLibrary
        media={media}
        settings={r}
        arrangement={project.arrangement}
        orderPrefs={settings.ui.media}
        onOrderPrefs={(media) => setUi((ui) => ({ ...ui, media }))}
        scan={scan}
        onCancelScan={() => scanRef.current.id > 0 && void window.api.cancelScan(scanRef.current.id)}
        onChange={(fn) => setMedia('Edit library', fn)}
        onImport={importPaths}
        onShuffle={() => setMedia('Shuffle library', (m) => shuffle(m))}
        onAssign={(ids) => setAssign({ ids, title: `Assign ${ids.length.toLocaleString()} items to panels` })}
        onAddToPanel={(ids, panel) => openPanelAdd(panel, { ids })}
        onRelink={(ids) => void startRelink(ids)}
        onFromLibrary={() =>
          setPicker({
            title: 'Add to project',
            multiple: true,
            accept: (a) => a.kind !== 'audio' && !!a.src,
            onPick: (assets) => {
              setPicker(null)
              addAssets(assets, 'media')
            },
            onCancel: () => setPicker(null)
          })
        }
      />
    ),
    music: (
      <AudioPanel
        audio={audio}
        onChange={(next) => setAudio('Edit music', next)}
        onImport={importPaths}
        onFromLibrary={() =>
          setPicker({
            title: 'Add to music',
            multiple: true,
            accept: (a) => !!a.src && (a.kind === 'audio' || (a.kind === 'video' && !!a.hasAudio)),
            onPick: (assets) => {
              setPicker(null)
              addAssets(assets, 'music')
            },
            onCancel: () => setPicker(null)
          })
        }
      />
    ),
    preview: (
      <PreviewPlayer
        project={project}
        projectKey={doc.filePath}
        focus={focusPreview}
        onFocus={setFocusPreview}
        onPanelSettings={(i) => {
          setSelectedPanel(i)
          focusPanel()
        }}
        onAddToPanel={(panel) => openPanelAdd(panel)}
        mediaProblem={mediaProblem}
      />
    ),
    panelMedia: (panel) => <PanelMediaList project={project} panel={panel} onAdd={() => openPanelAdd(panel)} />,
    selectedPanel,
    onSelectPanel: setSelectedPanel,
    onRender: updateRender,
    onPanel: updatePanel,
    onReroll: () => {
      if (project.arrangement.edited && !window.confirm('The timeline has hand edits. Reshuffling replaces them (Undo brings them back). Reshuffle anyway?')) return
      store.regenerate('Reshuffle panels', true)
    },
    onExport: () => setRendering({ details: false }),
    presets: settings.layoutPresets ?? [],
    onPresets: (layoutPresets) => patchSettings({ layoutPresets }),
    layerPresets: settings.layerPresets ?? [],
    onLayerPresets: (layerPresets) => patchSettings({ layerPresets }),
    textPresets: settings.textPresets ?? [],
    onTextPresets: (textPresets) => patchSettings({ textPresets }),
    filterPresets: settings.filterPresets ?? [],
    onFilterPresets: (filterPresets) => patchSettings({ filterPresets }),
    lookPresets: settings.lookPresets ?? [],
    onLookPresets: (lookPresets) => patchSettings({ lookPresets }),
    onPreferences: () => setShowPrefs(true)
  }
  const [outW, outH] = parseResolution(r.resolution)
  let sceneNo = 0
  const sceneStrip = project.arrangement.scenes.map((s) => ({
    id: s.id,
    label: s.card ? insertedLabel(s) : `Scene ${++sceneNo}`,
    start: s.start,
    duration: s.duration,
    layout: s.card && !s.panels.length ? (s.card.inherit ? 'no panels' : `background ${s.card.color}`) : layoutLabel(s.layout, outW, outH)
  }))
  const autoScenes = !!r.autoLayout?.enabled && project.arrangement.scenes.length > 1

  const saveStatus: StripSave = appStripSaveStatus(saving, doc.dirty, doc.filePath, media.length, audio.length)
  function homeTodayLive(): TodayStepEntry | null {
    if (!doc.filePath) return null
    const step = projectNextStep(
      nextStepInputFromProject(project, {
        name: projectName,
        unfinishedExports: jobs
          .filter((j) => j.status === 'queued' || j.status === 'running' || j.status === 'paused' || j.interrupted)
          .map((j) => ({ id: j.id, title: j.title, status: j.interrupted ? 'interrupted' : j.status }))
      })
    )
    return { file: doc.filePath, name: projectName, label: step.label, kind: step.kind, focus: step.focus, at: Date.now() }
  }
  function homeContinue(atStored?: boolean): void {
    if (doc.filePath) {
      snapshotResumePosition(
        profile?.displayName ?? null,
        doc.filePath,
        parseWorkspaceMode(readySettings?.ui.workspaceMode),
        project.music,
        project.render?.fps ?? 30
      )
      requestResumeAfterOpen(doc.filePath, !!atStored)
    }
    openPage('montage')
  }
  function homeOpenToday(row: TodayStepEntry): void {
    requestResumeAfterOpen(row.file, true)
    if (doc.filePath && row.file === doc.filePath) {
      if (row.focus?.kind === 'comp') switchStudio('music')
      else openPage('montage')
      return
    }
    openRecent(row.file)
  }
  function homeView(): React.JSX.Element {
    return (
          <HubView
            onCommand={(id) => void runCommand(id)}
            recent={readySettings.ui.recent}
            recentMeta={readySettings.ui.recentMeta}
            covers={recentCovers}
            playUrls={recentPlayUrls}
            lockedFiles={lockedHomeFiles}
            openProtected={!!doc.protection}
            openLocked={!!projectLock}
            coversLoading={coversLoading}
            homeHoverPreview={readySettings.ui.homeHoverPreview}
            allowPreviewsWhileLocked={readySettings.ui.showBrowserPreviewsWhileLocked === true}
            quiet={homeQuiet}
            onOpenRecent={openRecent}
            onRevealRecent={(f) => void window.api.showItem(f)}
            onAddFromComputer={() => void runCommand('file.open')}
            onRenameRecent={homeRenameRecent}
            onAddPassword={(f) => homePasswordDialog(f, 'protect')}
            onChangePassword={(f) => homePasswordDialog(f, 'change')}
            onRemovePassword={(f) => homePasswordDialog(f, 'remove')}
            onLockNow={homeLockNow}
            continueName={hubContinueName(doc.filePath, doc.dirty, media.length, audio.length, projectName)}
            continueFile={doc.filePath}
            continueCover={doc.filePath ? recentCovers[doc.filePath] ?? null : null}
            onContinue={homeContinue}
            userName={profile?.displayName ?? null}
            jobs={jobs.map((j) => ({ status: j.status, title: j.title, percent: jobPercent(j), finishedAt: j.finishedAt, type: j.type }))}
            todayLive={homeTodayLive()}
            onOpenToday={homeOpenToday}
          />
    )
  }
  function pickSplitSource(title: string): void {
    setPicker({
      title,
      multiple: false,
      accept: (a) => !!a.src && (a.kind === 'video' || a.kind === 'audio'),
      onPick: ([a]) => {
        setPicker(null)
        if (a?.src) void openSplitFile(a.src)
      },
      onCancel: () => setPicker(null)
    })
  }
  function appShellPages(): React.JSX.Element {
    return (
      <>
        {view === 'home' && homeView()}
        {mediaToolPages()}
        {view === 'library' && !libraryOpen && <SectionLock name="library" />}
        {appShellPagesRest()}
      </>
    )
  }
  function mediaToolPages(): React.JSX.Element {
    return (
      <>
        {(view === 'convert' || view === 'split') && FLAGS.mediaTools && (
          <MediaToolsView
            entry={view === 'convert' ? 'convert' : 'split'}
            media={media}
            audio={audio}
            settings={readySettings}
            scan={scan}
            jobs={jobs}
            onSettings={updateSettings}
            onImport={importPaths}
            onCancelScan={() => scanRef.current.id > 0 && void window.api.cancelScan(scanRef.current.id)}
            onQueued={(msg) => setNotice(msg)}
            onOpenJobs={() => openPage('jobs')}
            defaultSplitDir={readySettings.folders?.split ?? null}
            onBatchConvert={(items, convert) => window.api.jobs.addConvert(items, convert, null, null)}
            onFromLibrary={() => pickSplitSource('Open in Media tools')}
          />
        )}
        {view === 'convert' && !FLAGS.mediaTools && (
          <ConvertView
            media={media}
            audio={audio}
            settings={readySettings}
            scan={scan}
            onSettings={updateSettings}
            onImport={importPaths}
            onCancelScan={() => scanRef.current.id > 0 && void window.api.cancelScan(scanRef.current.id)}
            onQueued={(msg) => {
              setNotice(msg)
              openPage('jobs')
            }}
          />
        )}
        {view === 'split' && !FLAGS.mediaTools && (
          <SplitView
            defaultDir={readySettings.folders?.split ?? null}
            onQueued={(msg) => {
              setNotice(msg)
              openPage('jobs')
            }}
            onFromLibrary={() => pickSplitSource('Open in Split / Trim')}
          />
        )}
      </>
    )
  }
  function appShellPagesRest(): React.JSX.Element {
    return (
      <>
        {view === 'library' && libraryOpen && (
          <LibraryView
            prefs={readySettings.ui.library ?? DEFAULT_LIBRARY_PREFS}
            onPrefs={(library) => setUi((ui) => ({ ...ui, library }))}
            onAddToProject={(assets) => addAssets(assets)}
            panelCount={r.autoLayout?.enabled ? 0 : r.layout}
            onAddToPanel={(assets, panel) => openPanelAdd(panel, { assets })}
            onNotice={setNotice}
            projectFiles={projectFiles}
            onUseOneFile={useOneFile}
            favorites={readySettings.folders?.favorites}
          />
        )}
        {picker && (
          <LibraryPickerDialog
            picker={picker}
            prefs={readySettings.ui.library ?? DEFAULT_LIBRARY_PREFS}
            onPrefs={(library) => setUi((ui) => ({ ...ui, library }))}
            onNotice={setNotice}
          />
        )}
        {view === 'browser' &&
          (detached.includes('browser') ? (
            <DetachedRail id="browser" title="Browser" direction="horizontal" banner />
          ) : (
            <BrowserView allowPreviewsWhileLocked={readySettings.ui.showBrowserPreviewsWhileLocked === true} />
          ))}
        {view === 'jobs' && detached.includes('jobs') && <DetachedRail id="jobs" title="Jobs" direction="horizontal" banner />}
        {view === 'jobs' && !jobsOpen && <SectionLock name="jobs" />}
        {view === 'jobs' && jobsOpen && !detached.includes('jobs') && (
          <JobsPanel
            jobs={jobs}
            performance={readySettings.performance}
            onPerformance={(p) => updateSettings({ ...readySettings, performance: p })}
            onOpenPerformance={() => setShowPerf(true)}
            onAddOutputs={(id) => void addJobOutputs(id)}
            onUseOutputs={(id) => void useJobOutputs(id)}
            onOpenSplit={(file) => {
              openPage('split')
              void openSplitFile(file)
            }}
          />
        )}
        {view === 'player' && unlocked && (
          <PlayerPage
            exportBusy={jobs.some((j) => j.status === 'running')}
            onFromLibrary={() =>
              setPicker({
                title: 'Open in the player',
                multiple: true,
                accept: (a) => !!a.src,
                onPick: (assets) => {
                  setPicker(null)
                  openPlayer(queueFrom(assets.map((a) => ({ path: a.src, title: a.title })), assets[0]?.src ?? ''))
                },
                onCancel: () => setPicker(null)
              })
            }
          />
        )}
        {view === 'live' && unlocked && liveStudio && <LiveWorkspace />}
        {view === 'image' && unlocked && imageStudio && <ImageWorkspace />}
        {view === 'documents' && unlocked && (
          <DocumentsWorkspace readOnly={!!(readOnly && doc.filePath === readOnly.file)} />
        )}
      </>
    )
  }

  function appShellMontage(): React.JSX.Element {
    return (
      <>
        {view === 'montage' && !projectLock && musicShown && <MusicWorkspace music={project.music} view={studioView} />}
        {view === 'montage' && !projectLock && !musicShown && studioView.state !== 'ready' && studio !== 'video' && <StudioNotice view={studioView} />}
        {view === 'montage' && projectLock && (
          <LockedProjectPanel
            onUnlock={() => setUnlockAsk({ kind: 'session', recovery: projectLock.recovery })}
            onNew={newProject}
            onOpen={openProject}
          />
        )}
        {view === 'montage' &&
          !projectLock &&
          !musicShown &&
          (studio === 'video' || studioView.state === 'ready') &&
          (mode === 'quick' ? (
            <QuickView
              ctx={ctx}
              layout={modeLayout}
              onLayout={setModeLayout}
              footer={
                <div className="quick-timeline">
                  <TimelineView project={project} timeline={timeline} editable={false} scenes={sceneStrip} />
                </div>
              }
            />
          ) : (
            <AdvancedView
              detached={detached}
              ctx={ctx}
              projectName={projectName}
              layout={modeLayout}
              onLayout={setModeLayout}
              inspector={inspectorPrefs}
              onInspector={(inspector) => setUi((u) => ({ ...u, inspector }))}
              combined={studio === 'combined' && FLAGS.musicStudio}
              timeline={(() => {
                const videoTimeline = (
                  <TimelineView
                    project={project}
                    timeline={timeline}
                    editable
                    hideTransport={!detached.includes('preview')}
                    linkAxis={studio === 'combined' && FLAGS.musicStudio}
                    songLanes={studio === 'combined' && FLAGS.musicStudio && (() => { const r = readMusic(project.music); return r.status === 'ok' && r.section.tracks.length > 0 })()}
                    scenes={sceneStrip}
                    selectedScenes={selectedScenes.filter((id) => sceneStrip.some((s) => s.id === id))}
                    onSelectScenes={setSelectedScenes}
                    mediaProblem={mediaProblem}
                    onRegenerateScenes={autoScenes ? (ids) => store.regenerateSceneLayouts(ids) : undefined}
                    onAddMusic={() => uiRun.current('fromLibrary', 'music')}
                    onWantHeight={(px) => {
                      if (modeLayout.bottom < px) setModeLayout({ bottom: px })
                    }}
                  />
                )
                // Combined Studio: video tracks on top, the song's music tracks (waveforms) in a band below.
                return studio === 'combined' && FLAGS.musicStudio ? (
                  <div className="combined-timeline" data-testid="combined-timeline">
                    <div className="combined-video">{videoTimeline}</div>
                    <CombinedPlayhead />
                    <MusicVideoAssists />
                    <AutoMontageHost />
                    <CombinedMusicLanes
                      music={project.music}
                      onWantHeight={(px) => {
                        if (modeLayout.bottom < px) setModeLayout({ bottom: px })
                      }}
                    />
                  </div>
                ) : (
                  <>
                    {videoTimeline}
                    {studio === 'video' ? <CutToBeatVideoHost /> : null}
                  </>
                )
              })()}
            />
          ))}

        {view === 'montage' && !projectLock && mixerOpen && !detached.includes('mixer') && <MixerPanel combined={studio === 'combined' && FLAGS.musicStudio} />}
        <PodcastHost />
        {!projectLock && historyOpen && !detached.includes('history') && <HistoryPanel />}
        {view === 'montage' && !projectLock && editIndexOpen && !detached.includes('editIndex') && <EditIndexPanel />}
        {view === 'montage' && !projectLock && videoScopesOpen && <VideoScopesPanel />}
      </>
    )
  }

  function appShellTransient(): React.JSX.Element {
    return (
      <>
        {added && !added.open && (
          <div className="recovery-bar added-bar" role="status">
            <span>
              Added {(added.media.length + added.audio.length).toLocaleString()} file{added.media.length + added.audio.length === 1 ? '' : 's'}. Titles can be shown instead of file names.
            </span>
            <button onClick={() => setAdded({ ...added, open: true })}>Give them titles…</button>
            <button className="icon" aria-label="Dismiss" onClick={() => setAdded(null)}>
              ✕
            </button>
          </div>
        )}
        {added?.open && (
          <TitlesDialog
            media={((ids) => media.filter((m) => ids.has(m.id)))(new Set(added.media))}
            audio={((ids) => audio.filter((t) => ids.has(t.id)))(new Set(added.audio))}
            onApply={renameAdded}
            onClose={() => setAdded(null)}
          />
        )}
        {recovered && (
          <div className="recovery-bar" role="status">
            <span>
              We recovered {recovered.filePath ? `“${recovered.filePath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '')}”` : 'your unsaved project'}: unsaved changes from your last session
              {recovered.savedAt ? ` (autosaved ${new Date(recovered.savedAt).toLocaleString()})` : ''}. The saved file is untouched until you save.
            </span>
            {recovered.filePath && (
              <UiButton
                title="Keep the recovered changes as a new file; the original stays as last saved"
                onClick={() => { void saveProject('saveAs'); setRecovered(null) }}
              >
                Save as a copy…
              </UiButton>
            )}
            {recovered.filePath && (
              <UiButton
                title="Throw away the recovered changes and reopen the project as last saved"
                onClick={async () => {
                  const file = recovered.filePath!
                  const res = await window.api.openRecent(file)
                  if ('error' in res) setNotice(res.error)
                  else openedOrLocked(res)
                }}
              >
                Discard and open saved file
              </UiButton>
            )}
            <UiButton kind="primary" onClick={() => setRecovered(null)}>
              Keep changes
            </UiButton>
          </div>
        )}
        {readOnly && doc.filePath === readOnly.file && (
          <div className="recovery-bar read-only-bar" role="status">
            <span>Opened read-only: {readOnly.reason} Changes can be saved under another name; the file itself stays as it is.</span>
            <button className="primary" title="Save this project as a new file" onClick={() => void saveProject('saveAs')}>
              Save as…
            </button>
          </div>
        )}
        {unlocked && readySecurity && !readySecurity.decoy && readySecurity.alert && (
          <FailedUnlockNotice
            alert={readySecurity.alert}
            onViewLog={() => {
              openPrefsAt('privacy-security', { securityTab: 'activity' })
              void window.api.security.dismissAlert()
            }}
            onDismiss={() => void window.api.security.dismissAlert()}
          />
        )}
        {notice && !toastQuiet && (
          <div
            className="toast"
            data-testid="app-toast"
            title="Open in notification centre"
            onClick={() => {
              setNotificationsOpen(true)
              setNotice(null)
            }}
          >
            {notice}
          </div>
        )}
      </>
    )
  }

  function appShellWorkDialogs(): React.JSX.Element {
    return (
      <>
        {assign && (
          <AssignDialog
            count={assign.ids.length}
            layout={layout}
            panels={panels}
            title={assign.title}
            onApply={applyAssign}
            onClose={() => setAssign(null)}
          />
        )}
        {panelAdd && (
          <PanelAddDialog
            panel={panelAdd.panel}
            cfg={normalizePanels(panels, panelAdd.panel + 1)[panelAdd.panel]}
            media={media}
            ids={panelAdd.ids}
            assets={panelAdd.assets}
            mediaProblem={mediaProblem}
            onApply={(c) => applyPanelAdd(panelAdd, c)}
            onClose={() => setPanelAdd(null)}
          />
        )}
        <ThumbnailDialog />
        {relinkMatches && (
          <RelinkDialog matches={relinkMatches} onApply={applyRelink} onClose={() => setRelinkMatches(null)} />
        )}
        {rendering && (
          <RenderDialog
            project={project}
            jobs={jobs}
            outputDir={readySettings.outputDir}
            selectedScenes={selectedScenes}
            presets={readySettings.exportPresets ?? []}
            onRender={updateRender}
            onPresets={(exportPresets) => patchSettings({ exportPresets })}
            studio={studio === 'combined' && FLAGS.musicStudio ? 'combined' : 'video'}
            exportView={readySettings.exportView}
            onExportView={(exportView) => patchSettings({ exportView })}
            audioRender={studio === 'combined' && FLAGS.musicStudio && (() => { const r = readMusic(project.music); return r.status === 'ok' && r.section.tracks.length > 0 })()}
            onAudioGoal={() => {
              setRendering(false)
              setShowRenderMix(true)
            }}
            onChooseOutputDir={async () => {
              const dir = await window.api.chooseOutputDir()
              if (dir) patchSettings({ outputDir: dir })
            }}
            onRelink={(paths) => {
              const wanted = new Set(paths)
              void startRelink([...media, ...audio].filter((m) => wanted.has(m.path)).map((m) => m.id))
            }}
            onClose={() => setRendering(false)}
            onOpenSplit={(file) => {
              setRendering(false)
              openPage('split')
              void openSplitFile(file)
            }}
            quick={mode === 'quick'}
            openDetails={rendering.details}
          />
        )}
        {showPerf && (
          <PerformanceDialog
            settings={readySettings.performance}
            activeJobs={activeJobs}
            quality={r.quality}
            onChange={(p) => updateSettings({ ...readySettings, performance: p })}
            onClose={() => setShowPerf(false)}
          />
        )}
        {showStorage && <StorageDialog onClose={() => setShowStorage(false)} />}
        {!showUpdates && !installing && <UpdateNotice onInstall={() => setInstalling(true)} unlocked={unlocked} />}
        {showUpdates && !installing && <UpdatesDialog onClose={() => setShowUpdates(false)} onInstall={() => setInstalling(true)} />}
        {installing && (
          <InstallUpdateFlow
            info={projectInfo}
            save={saveForUpdate}
            onClose={() => {
              setInstalling(false)
              setShowUpdates(false)
            }}
          />
        )}
        {afterAsk !== null && (
          <UiDialog
            title="An export has finished"
            size="S"
            onClose={() => setAfterAsk(null)}
            actions={
              <>
                <button onClick={() => setAfterAsk(null)}>Keep it open</button>
                <button
                  className="primary"
                  onClick={() => {
                    const st = store.getState()
                    const same = projectKey(st.filePath, st.protection?.id ?? null) === afterAsk
                    setAfterAsk(null)
                    if (same) void closeAfterExport()
                    else setNotice('A different project is open now, so nothing was closed.')
                  }}>
                  Save and close project
                </button>
              </>
            }>
            <p className="muted">Save and close the project it came from? Closing a project does not quit the app or delete any file.</p>
          </UiDialog>
        )}
        {newMusicAsk !== null && (
          <NewMusicDialog
            sampleRate={newMusicAsk.sampleRate}
            onCancel={() => setNewMusicAsk(null)}
            onCreate={(o) => {
              setNewMusicAsk(null)
              startMusicProject(o)
            }}
          />
        )}
        {showRenderMix && (
          <RenderMixDialog
            onClose={() => setShowRenderMix(false)}
            onNotice={setNotice}
            exportView={readySettings.exportView}
            onExportView={(exportView) => patchSettings({ exportView })}
            quick={readySettings.ui.mode === 'quick'}
          />
        )}
        {showPictureOutput && (
          <PictureOutputDialog
            onClose={() => setShowPictureOutput(false)}
            loadDisplays={() => window.api.pictureOutput.displays()}
            openOutput={(opts) => window.api.pictureOutput.open(opts)}
            loadPrefs={() => window.api.pictureOutput.prefs()}
            savePrefs={(p) => window.api.pictureOutput.setPrefs(p)}
            applyLastMeasurement={(id) => window.api.pictureOutput.applyLastMeasurement(id)}
            projectContext={() => {
              const r = readMusic(project.music)
              if (r.status !== 'ok') return { markers: [], tempo: null, sampleRate: 48000 }
              const s = r.section
              return {
                markers: (s.markers ?? []).map((m) => ({ id: m.id, sample: m.sample, name: m.name })),
                tempo: { sampleRate: s.sampleRate, tempo: s.tempoMap, sig: s.timeSigMap },
                sampleRate: s.sampleRate
              }
            }}
          />
        )}
        {midiFile && <MidiFileDialog title={midiFile.title} outcome={midiFile.outcome} onClose={() => setMidiFile(null)} />}
        {showExchangeSave && <ExchangeSaveDialog onClose={() => setShowExchangeSave(false)} onDone={(o) => { setShowExchangeSave(false); setMidiFile({ title: 'Save exchange package', outcome: o }) }} />}
        {showAudioCd && <BurnAudioCdDialog onClose={() => setShowAudioCd(false)} />}
        {showDataDisc && <BurnDataDiscDialog onClose={() => setShowDataDisc(false)} />}
        {showIngestOffload && !readySecurity?.decoy && <IngestOffloadDialog onClose={() => setShowIngestOffload(false)} />}
        {showIngestSync && !readySecurity?.decoy && <IngestSyncPanel onClose={() => setShowIngestSync(false)} />}
        {sendTimeline && (
          <SendTimelineDialog
            onClose={() => setSendTimeline(false)}
            onPick={(a) => {
              setSendTimeline(false)
              void sendTimelineTo(a.id).then((o) => o && setMidiFile({ title: `Send timeline to ${a.name}`, outcome: o }))
            }}
          />
        )}
        {showAudioSetup && (
          <UiDialog
            title="Audio device setup"
            size="L"
            onClose={() => setShowAudioSetup(false)}
            actions={<button onClick={() => setShowAudioSetup(false)}>Close</button>}>
            <div data-testid="audio-setup-dialog">
              <AudioDeviceSetup />
            </div>
          </UiDialog>
        )}
        {showPlugins && (
          <UiDialog title="Plugins" size="L" onClose={() => setShowPlugins(false)} actions={<button onClick={() => setShowPlugins(false)}>Close</button>}>
            <PluginBrowser />
          </UiDialog>
        )}
        {showFxPresetBrowser ? <FxPresetBrowser onClose={() => setShowFxPresetBrowser(false)} /> : null}
        {showPerformance && (
          <UiDialog title="Performance" size="L" onClose={() => setShowPerformance(false)} actions={<button onClick={() => setShowPerformance(false)}>Close</button>}>
            <PerformancePanel />
          </UiDialog>
        )}
      </>
    )
  }

  const onNotificationAction: NotificationHandlers['onAction'] = (n, action) => {
    if (action === 'open-centre') {
      setNotificationsOpen(true)
      return
    }
    if (action === 'retry' && n.jobId) {
      void window.api.jobs.retry(n.jobId)
      return
    }
    if (action === 'open-folder' && n.jobId) {
      const job = jobs.find((j) => j.id === n.jobId)
      if (job?.destRoot) void window.api.openPath(job.destRoot)
      else void runCommand('workspace.jobs')
      return
    }
    if (action === 'play' && n.jobId) {
      const job = jobs.find((j) => j.id === n.jobId)
      const out = job?.outputs?.[0]
      if (out) void window.api.openPath(out)
      return
    }
    // 'change-folder' / 'details' are ids of cards stored before they were relabelled.
    if (action === 'open-jobs' || action === 'change-folder' || action === 'details') {
      void runCommand('workspace.jobs')
      return
    }
    if (action === 'restart-update') {
      setInstalling(true)
      return
    }
    if (action === 'tonight-update') {
      void window.api.updates.installWhenClosed(true)
      return
    }
    if (action === 'view' && n.kind === 'update') {
      setShowUpdates(true)
      return
    }
    if (action === 'view' && n.kind === 'warning') {
      openPrefsAt('privacy-security', { securityTab: 'activity' })
      void window.api.security.dismissAlert()
      return
    }
    if (action === 'view' && n.kind === 'backup') {
      setSnapshotsAsk(doc.filePath)
    }
  }

  const onEverythingOpen = (open: Cx1Open): void => {
    if (open.action === 'reveal-library') {
      openPage('library')
      requestReveal('library', open.assetId)
      return
    }
    if (open.action === 'video-markers') {
      openPage('montage')
      window.setTimeout(() => void runCommand('timeline.markers'), 80)
      return
    }
    if (open.action === 'music-memory-locations') {
      switchStudio('music')
      window.setTimeout(() => void runCommand('music.memoryLocations'), 80)
      return
    }
    if (open.action === 'manage-presets') {
      setPresetDialog('manage')
    }
  }

  function appShellShellDialogs(): React.JSX.Element {
    return (
      <>
        {showPrefs && readySettings && (
          <PreferencesDialog
            key={prefsEpoch}
            ui={readySettings.ui}
            onChange={(ui) => patchSettings({ ui })}
            background={normalizeBackground(readySettings.background, !!readySecurity?.encrypted)}
            onBackground={(background) => patchSettings({ background })}
            encrypted={!!readySecurity?.encrypted}
            backupKeep={backupPolicyFor(readySettings.backupKeep).keepLast}
            onBackupKeep={(backupKeep) => patchSettings({ backupKeep })}
            autosaveSeconds={autosaveSecondsFor(readySettings.autosaveSeconds)}
            onAutosaveSeconds={(autosaveSeconds) => patchSettings({ autosaveSeconds })}
            lockOpenProjectsWhenAppLocks={lockProjectsOnAppLockPref(readySettings.lockOpenProjectsWhenAppLocks)}
            onLockOpenProjectsWhenAppLocks={(on) => patchSettings({ lockOpenProjectsWhenAppLocks: on })}
            onCloudEnabled={(enabled) => patchSettings({ ai: { ...settingsRef.current?.ai, cloud: { enabled } } })}
            aiRouting={readySettings.ai?.routing}
            onAiRouting={(routing) => patchSettings({ ai: { ...settingsRef.current?.ai, routing } })}
            onRestoreWorkspace={() => setUi((ui) => ({ ...ui, quick: DEFAULT_MODE_LAYOUT, advanced: DEFAULT_ADVANCED_LAYOUT }))}
            onOpenPerformance={() => setShowPerf(true)}
            onOpenShortcuts={() => setShowShortcuts(true)}
            security={readySecurity}
            securityInitialTab={securityTab}
            profile={profile}
            hasLock={hasLock}
            onSaveProfile={saveProfile}
            onSignOut={() => {
              setShowPrefs(false)
              guard('to sign out', () => setShowSignOut(true))
            }}
            onClose={() => {
              setShowPrefs(false)
              setSecurityTab(undefined)
            }}
            maintenanceApi={{
              health: () => window.api.maint.health(),
              repair: (id, confirmed) => window.api.maint.repair(id, confirmed),
              openReport: async (filePath) => {
                await window.api.maint.openReport(filePath)
              }
            }}
          />
        )}
        {showSignOut && <SignOutDialog onClose={() => setShowSignOut(false)} />}
        {backupAsk && unlocked && (
          <RestoreBackupDialog
            file={backupAsk}
            onClose={() => setBackupAsk(null)}
            onRestored={(restored) => {
              setBackupAsk(null)
              addRecent(restored)
              setNotice(`Restored as a new copy: ${restored}. Open it from the recent list.`)
            }}
          />
        )}
        {snapshotsAsk && unlocked && (
          <SnapshotsDialog
            file={snapshotsAsk}
            onClose={() => setSnapshotsAsk(null)}
            onRestored={(restored) => {
              setSnapshotsAsk(null)
              openRecent(restored)
              setNotice('Version restored. The earlier state was kept as a version.')
            }}
          />
        )}
        {presetDialog && unlocked && (
          <WorkspacePresetDialog
            kind={presetDialog}
            presets={presets}
            assistantAllowed={assistantAllowed}
            onClose={() => setPresetDialog(null)}
            onApply={(id) => void applyPresetById(id)}
            onSave={async (name) => {
              const r = await window.api.workspace.presetSave({ name, mode: mode, layout: layoutOf(modeLayout), mixer: mixerOpen, assistant: showAssistant })
              if (!r.ok) return r.error
              setPresets(r.presets)
              return null
            }}
            onRename={async (id, name) => {
              const r = await window.api.workspace.presetRename(id, name)
              if (!r.ok) return r.error
              setPresets(r.presets)
              return null
            }}
            onDelete={async (id) => {
              const r = await window.api.workspace.presetDelete(id)
              if (r.ok) setPresets(r.presets)
            }}
          />
        )}
        {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}
        {unlocked && <VariationsHost />}
        {unlocked && <BranchesHost />}
        {showSearch && unlocked && (
          <CommandSearch
            ctx={cmdCtx}
            returnFocus={searchReturnFocus.current}
            onClose={() => setShowSearch(false)}
            onOpenHelpTopic={(id) => {
              setHelpOfflinePage(null)
              setHelpTopic(id)
              setHelpTab('guides')
              setShowTutorial(true)
            }}
            onOpenHelpPage={(id) => {
              setHelpTopic(null)
              setHelpOfflinePage(id)
              setHelpTab('guides')
              setShowTutorial(true)
            }}
          />
        )}
        {showEverythingSearch && unlocked && (
          <EverythingSearch
            assets={lib?.assets ?? []}
            videoMarkers={(doc.project.arrangement?.markers ?? []).map((m) => ({
              id: m.id,
              name: m.name,
              ...(m.note ? { note: m.note } : {})
            }))}
            musicMarkers={(((doc.project as { music?: { markers?: { id: string; name: string }[] } }).music)?.markers ?? []).map((m) => ({
              id: m.id,
              name: m.name
            }))}
            presets={(settings?.layoutPresets ?? []).map((p) => ({ id: p.id, name: p.name }))}
            fetchSimilar={(words) =>
              window.api.library.similar(words).then((ids) => (Array.isArray(ids) ? ids : [])).catch(() => [] as string[])
            }
            returnFocus={searchReturnFocus.current}
            onClose={() => setShowEverythingSearch(false)}
            onOpen={onEverythingOpen}
          />
        )}
        {/* REACH-04: Lyrics timing — registered while musicStudio is on; command needs Music Video studio. */}
        {unlocked && FLAGS.musicStudio ? <LyricsHost /> : null}
        <PlayerDock unlocked={unlocked} view={view} host={playerHost} exportBusy={jobs.some((j) => j.status === 'running')} />
        {scopeMenu && unlocked && (
          <ContextMenu x={Math.round(window.innerWidth / 2) - 100} y={Math.round(window.innerHeight / 3)} items={scopeMenu.items} onClose={() => setScopeMenu(null)} />
        )}
        {showAddAccount && <AddAccountDialog onClose={() => setShowAddAccount(false)} />}
        {appShellSetupDialogs()}
      </>
    )
  }

  function appShellSetupDialogs(): React.JSX.Element {
    return (
      <>
        {showSetup && readySecurity && (
          <SetupWizard
            settings={readySettings}
            security={readySecurity}
            onPatch={patchSettings}
            onClose={() => setShowSetup(false)}
            onNotice={setNotice}
            onOpenTutorial={() => setShowTutorial(true)}
            profileName={profile?.displayName ?? null}
            onSaveName={(name) => saveProfile({ displayName: name })}
          />
        )}
        {showTutorial && (
          <TutorialPanel
            view={view === 'home' || view === 'player' || view === 'documents' || view === 'live' || view === 'image' ? 'montage' : view}
            mode={mode}
            screen={helpScreen}
            initialTopic={helpTopic}
            initialOfflinePage={helpOfflinePage}
            initialTab={helpTab}
            onTour={startTour}
            onDemo={() => void openDemo()}
            demoBlocked={demoBusy ? 'The demo project is being prepared…' : null}
            onClose={() => {
              setShowTutorial(false)
              setHelpTopic(null)
              setHelpOfflinePage(null)
            }}
          />
        )}
        {notifUi.open && (
          <NotificationCentre
            onClose={() => setNotificationsOpen(false)}
            onAction={onNotificationAction}
          />
        )}
        {unlocked &&
          !showTutorial &&
          !tour &&
          !showSetup &&
          !showIntro &&
          (readySettings.setup?.status === 'done' || readySettings.setup?.status === 'skipped') && (
          <FirstUseTipCard
            where={firstUseWhere}
            prefs={readySettings?.ui.firstUse}
            onDismiss={(id) => setUi((ui) => ({ ...ui, firstUse: dismissTip(ui.firstUse, id) }))}
          />
        )}
        {whatsThisCard}
        {notesPanel.open && unlocked && view === 'montage' && !projectLock && <NotesPanel besideAssistant={showAssistant && !!assistantStatus} music={musicShown} />}
        {showAssistant && assistantStatus && <AssistantPanel
            status={assistantStatus}
            autoApply={readySettings?.ai?.autoApply === true}
            onAutoApply={(autoApply) => {
              patchSettings({ ai: { ...settingsRef.current?.ai, autoApply } })
              window.clearTimeout(saveTimer.current)
              if (settingsRef.current) void window.api.setSettings(settingsRef.current).catch(() => {})
            }}
            onStatus={refreshAssistant} onClose={() => setShowAssistant(false)} />}
        {tour && <TourOverlay key={tour.run} tour={tourFor(tour.id)} onClose={() => setTour(null)} />}
        {showIntro && (
          <SetupIntro
            onSetup={() => {
              setShowIntro(false)
              // A replayed intro (setup already done or skipped) leaves the recorded status alone.
              if (!readySettings.setup || readySettings.setup.status === 'pending') patchSettings({ setup: { ...(readySettings.setup ?? initialSetup('existing')), status: 'started' } })
              setShowSetup(true)
            }}
            onDismiss={() => {
              setShowIntro(false)
              if (!readySettings.setup || readySettings.setup.status === 'pending') patchSettings({ setup: { ...(readySettings.setup ?? initialSetup('existing')), status: 'skipped' } })
            }}
          />
        )}
        {pending && (
          <UnsavedDialog
            name={projectName}
            action={pending.action}
            onSave={async () => {
              const run = pending.run
              setPending(null)
              if (await saveProject('save')) run()
            }}
            onDiscard={() => {
              const run = pending.run
              setPending(null)
              run()
            }}
            onCancel={() => setPending(null)}
          />
        )}
      </>
    )
  }


  function appShellProjectDialogs(): React.JSX.Element {
    return (
      <>
        {unlockAsk && (
          <ProjectUnlockDialog
            name={unlockAsk.kind === 'file' ? `“${unlockAsk.filePath.split(/[\\/]/).pop()!.replace(/(\.montage)?\.json$/i, '')}”` : 'the project'}
            recovery={unlockAsk.recovery}
            unlock={async (pw) => {
              if (unlockAsk.kind === 'session') return sessionUnlocked(await window.api.unlockSession(pw))
              const r = await window.api.project.unlockFile(unlockAsk.filePath, pw)
              if ('error' in r) return r.error
              setUnlockAsk(null)
              loadProject(r)
              addRecent(r.filePath)
              return null
            }}
            recover={async (rk, next) => {
              if (unlockAsk.kind === 'session') return sessionUnlocked(await window.api.recoverSession(rk, next))
              const r = await window.api.project.recoverFile(unlockAsk.filePath, rk, next)
              if ('error' in r) return r.error
              setUnlockAsk(null)
              loadProject(r)
              addRecent(r.filePath)
              return null
            }}
            onCancel={() => setUnlockAsk(null)}
          />
        )}
        {projectDialog === 'protect' && (
          <ProtectProjectDialog
            filePath={doc.filePath}
            external={new Set(externalSources(project).map((m) => m.path.toLowerCase())).size}
            onProtected={async (record) => {
              if (!await protectedNow(record, documentSerial)) throw new Error('Project protection could not be confirmed for this document. Keep the original project and check it before continuing.')
              setHomeCoversEpoch((n) => n + 1)
            }}
            onClose={() => setProjectDialog(null)}
          />
        )}
        {unlocked && !readySecurity?.decoy && <CrashNotice />}
        {showWhatsNew && !readySecurity?.decoy && <WhatsNewDialog onClose={() => setShowWhatsNew(false)} onDemo={openMusicDemo} />}
        {showReportProblem && !readySecurity?.decoy && <DiagnosticsReportDialog title="Report a problem" onClose={() => setShowReportProblem(false)}
          intro={<p>Build a diagnostics report from this computer's recent logs and settings. Review exactly what it contains, then save it as a .zip. Nothing is uploaded automatically.</p>} />}
        {showSendFeedback && !readySecurity?.decoy && <DiagnosticsReportDialog title={t('feedback.title')}onClose={() => setShowSendFeedback(false)}
          feedback={{ workspace: studio, screenshotAllowed: !readySecurity?.encrypted && !doc.protection }}
          intro={<p>Write a note and save a feedback file on this computer. It holds your note, the workspace you are in, versions and recent redacted logs. A screenshot is added only if you tick it. Nothing is uploaded; you decide whether to share the file.</p>} />}
        {unlocked && !readySecurity?.decoy && !projectLock && !projectDialog && (doc.protection || readySecurity?.encrypted) && <AudioOriginalsNotice key={doc.protection?.id ?? 'profile'} domain={doc.protection?.id ?? null} onMappings={protectedAudioMappings} />}
        {projectDialog === 'change' && doc.protection && (
          <ProjectPasswordDialog
            record={doc.protection}
            filePath={doc.filePath}
            onChanged={async (record) => {
              if (!await protectedNow(record, documentSerial)) return
              setProjectDialog(null)
              setHomeCoversEpoch((n) => n + 1)
              setNotice('Project password changed.')
            }}
            onCancel={() => setProjectDialog(null)}
          />
        )}
        {projectDialog === 'recovery' && doc.protection && (
          <ProjectRecoveryKeyDialog record={doc.protection} filePath={doc.filePath} onChanged={(record) => void protectedNow(record, documentSerial)} onClose={() => setProjectDialog(null)} />
        )}
        {projectDialog === 'remove' && doc.protection && (
          <RemoveProjectPasswordDialog
            record={doc.protection}
            filePath={doc.filePath}
            appEncrypted={readySecurity.encrypted}
            onRemoved={async () => {
              if (!await protectedNow(null, documentSerial)) return
              setProjectDialog(null)
              setHomeCoversEpoch((n) => n + 1)
              setNotice('The project no longer has its own password.')
            }}
            onCancel={() => setProjectDialog(null)}
          />
        )}
        {projectDialog === 'collect' && <CollectSourcesDialog project={project} lib={lib} onCollected={collected} onClose={() => setProjectDialog(null)} />}
      </>
    )
  }

  const content = (
    <div
      className="app"
      inert={gate !== null}
      aria-hidden={gate !== null}
      data-notifications-open={notifUi.open ? '1' : undefined}
      // FIX-NOTES-panel-review #5: the docked Notes panel gets its own grid column (same condition as where it is drawn).
      data-notes-docked={notesDockAttr(notesPanel, unlocked && view === 'montage' && !projectLock, showAssistant && !!assistantStatus)}
    >
      <MenuBarBindings resolve={resolveHeaderMenus}>
      {(headerMenus) => (
      <Header
        view={view}
        onView={openPage}
        mode={mode}
        onMode={setMode}
        assistantShown={assistantStatus !== null && assistantStatus.state !== 'unavailable'}
        assistantOpen={showAssistant}
        onAssistant={() => setShowAssistant((v) => !v)}
        jobs={jobs}
        projectName={projectName}
        filePath={doc.filePath}
        renameTitle={projectLock ? 'Unlock the project to rename it' : RENAME_TIP}
        canRename={!projectLock}
        renameAsk={renameAsk}
        onRename={renameProject}
        status={saveStatus}
        undoLabel={doc.undoLabel}
        redoLabel={doc.redoLabel}
        menus={headerMenus}
        commandCtx={cmdCtx}
        studio={studio}
        flags={FLAGS}
        toolbar={settings.ui.toolbar}
        onExport={() => setRendering({ details: false })}
        onEstimate={() => !rendering && setRendering({ details: true })}
        project={project}
        exportDisabled={montageExport.exportDisabled}
        exportTitle={montageExport.exportTitle}
        lockTitle={appLockTitle(security.mode)}
        onLock={lockNow}
        showProjectLock={!!doc.protection && !projectLock}
        onLockProject={() => void lockProjectAndGoHome()}
        userName={profile?.displayName ?? null}
        guest={guest === true}
        unlocked={unlocked}
      />
      )}
      </MenuBarBindings>

      {appShellPages()}
      {appShellMontage()}
      {appShellTransient()}
      {appShellWorkDialogs()}
      {appShellShellDialogs()}
      {appShellProjectDialogs()}
      <StatusStrip
        status={saveStatus}
        studioLine={appStudioStripLine({
          view,
          studio,
          projectName,
          mediaTools: !!FLAGS.mediaTools,
          playerTitle: playerNow ? playerItemTitle(playerNow.title, playerNow.kind) : null,
          queueLen: playerQ?.items.length ?? 0
        })}
        notice={
          <>
            {view !== 'player' && studio === 'combined' && FLAGS.musicStudio ? <CombinedAudioStatus /> : null}
            <span className="strip-hint" data-testid="notification-strip-hint">
              {NOTIFICATION_STRIP_HINT}
            </span>
          </>
        }
      />
    </div>
  )

  return (
    <>
      <CommandContextMirror ctx={cmdCtx} />
      {content}
      {gateView}
    </>
  )
}
