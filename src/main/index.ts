import './helperMode' // must stay first: headless helper starts (--mm-helper=...) never run the rest of main
import {
  arm,
  backgroundState,
  confirmLock,
  handleClose,
  hideApp,
  initBackground,
  initPower,
  interruptCountdown,
  isHidden,
  jobsChanged,
  markQuitting,
  neutralNames,
  refreshTray,
  restoreApp,
  setPrivacyMode
} from './background'
import { crashDumpsAllowed, createProtectedDumpGuard, diagLog, logProcessGone, plantTestKey, scrubAfterProtectedRun, startDiagnostics } from './crashSetup'
import { beginRun, endRunCleanly } from './crashNotice'
import { installAppPermissionPolicy } from './sessionPermissions'
import { dataPathsOk, readPrivacy, writePrivacy } from './profilePrivacy'
import { changePrivacy, listedNow, securityRefusal, type PrivacyKey } from '../shared/privacy'
import { resolveLocale, SOURCE_LOCALE } from '../shared/i18n'
import { secretArg, secretArgOrNull, wipingSecrets } from '../shared/secretBytes'
import { defaultBackground, normalizeBackground, type BackgroundSettings } from '../shared/background'
import {
  app,
  BrowserWindow,
  dialog,
  crashReporter,
  desktopCapturer,
  Menu,
  powerMonitor,
  protocol,
  safeStorage,
  screen,
  session,
  shell,
  systemPreferences,
  type IpcMainInvokeEvent
} from 'electron'
import type { JobSummary } from '../shared/jobs'
import { applyAppearance, initAppearance, overlayColors } from './appearance'
import { getAppearance, windowBackground } from './appearanceState'
import { splashHtml } from './splashHtml'
import { DECOY_REPLIES } from './decoy'
import { electronSealer, setClock, setDataDir, setSealer } from './platform'
import { registerReplicaRelay } from './replicaRelay'
import { installAppMenu } from './appMenu'
import { startAutomation } from './automation'
import { closeMonitor, closeMonitors, initMonitorWindows, openMonitor, openMonitors } from './monitorWindows'
import { cancelLoudness, playerLoudness, enqueueInPlayerWindow,initPlayerWindow, openPlayerWindow, resetPlayerWindow, syncPlayerQueue, playerActionDone, playerAudioTrack, playerSubtitle, playerTracks, probeForPlayer, requestPlayerAction, takePlayerQueue } from './playerWindow'
import { initPictureOutputWindow, stopPictureOutput } from './pictureOutputWindow'
import { unbindStore } from './passwords'
import { auditList, configureAudit, forgetAudit, recordAudit } from './opsAudit'
import { createApprovals, type ApprovalBinding } from './opsApproval'
import { initExtract } from './extract'
import { cleanBrowserDownload, extractOptionsFromDownloadPrefs, resolvedBrowserDownload } from '../shared/extract'
import { closeBrowserViews, flushBrowser, forgetBrowser, freezeBrowserWindows, initBrowser, rehostBrowser, shutBrowser, wakeBrowser } from './browser'
import { arrangeWindows, resetPositions, editorStartup, trackEditor, detachedPanels, dock, focusWindow, panelWindow, dockAll, initWorkspaceWindows, popOut, projectLoaded, resetWorkspace, saveLayout, ensurePresets, listPresets, savePreset, renamePresetById, deletePresetById, applyPreset, type PresetSaveInput } from './workspaceWindows'
import { chromeOptions, parseChromeMode, type WindowInfo, type WindowState } from '../shared/chrome'
import { broadcast, closeOtherWindows, closeSplashWindow, closeViews, createAppWindow, createSplashWindow, guardedHandle, integratedChrome, registry, setDecoyGate, onSessionEnd, onViewsClosed, onWindowGone } from './ipcGuard'
import { appendFileSync, existsSync, readdirSync } from 'node:fs'
import { testWindowPlacement } from './windows'
import { stubDialogsForTests, type DialogLike } from './testDialogs'
import { buildBundleEntries, bundlePreview, zipEntries, type BundleEntry, type FeedbackInput } from './diagnosticsBundle'
import { mkdir, readFile, rename, rm, stat, statfs, writeFile } from 'node:fs/promises'
import type { SystemStats } from '../shared/statusStrip'
import os from 'node:os'
import path from 'node:path'
import { BRAND_NAME } from '../shared/brand'
import { APP_TITLE, DISPLAY_TITLE, CHANNEL, DATA_FOLDER, WORK_FOLDER } from './channel'
import { initUpdates, invokeInstallPrevious, startAutoChecks } from './updates'
import { RELEASES_URL, testSaveAsPath } from '../shared/updates'
import { exportStill, openStill } from './imageStudio'
import { enqueueImageSync, initImageSyncEdits } from './imageSyncEdits'
import { enqueueImageMerge, initImageMerges } from './imageMerges'
import { exportThumbnail, thumbnailDefaultFileName } from './imageThumbnail'
import { exportSocialTemplate, materializeSocialTemplateDraft } from './imageSocialTemplates'
import { cleanSocialTemplateEditDoc, socialTemplateDefaultFileName } from '../shared/imageSocialTemplates'
import { cleanImageThumbnailSpec } from '../shared/imageThumbnail'
import { IMAGE_STUDIO_OPEN_EXTS, cleanImageExportOptions, imageExportExt } from '../shared/imageStudio'
import { registerLiveSoundboardMidi } from './liveSoundboardMidi'
import { devCaptureFlag, devImageStudioFlag, devLiveStudioFlag, devMusicStudioFlag, pickTestDesktop, testBundleSavePath, testCrashTarget, testDesktopPlacement, testDeviceScale, testHooksOn, testLane, testOpenPath, testPickAudio, testPickFolder, testPickMedia, testPickPatch, testPickSample, testPlantKey, testSubtitleSavePath, testTranscriptOn, testWindowMode, testWindowSize } from '../shared/testHooks'
import { registerTranscriber } from '../shared/mediaIndex'
import { desktopState, moveToDesktop } from './testDesktop'
import { FLAGS } from '../shared/startup'
import { galleryRequested } from '../shared/musicUi'
import { flushMeta, forgetMeta, getMetaHash, setMetaHash } from './metaCache'
import { scanMediaDuplicates } from './mediaDuplicates'
import { hashFile } from './library/copy'
import type { DupItem } from '../shared/mediaDuplicates'
import { findMissing, findStillGifs, relink, scanPaths } from './scan'
import { thumbnail } from './thumbs'
import { frameOfFile, resetCustomThumbnail, setCustomThumbnail } from './customThumb'
import { frameStrip } from './frameStrip'
import { embedCover, projectCover, resetProjectCover, setProjectCover } from './covers'
import { deleteProjectPreview, resolveProjectPreview, schedulePreviewRefresh, setHomePreviewBlocked, storeMusicWorkspaceStill } from './projectPreviews'
import { clearAllHomeBackgrounds, deleteHomeBackground, readHomeBackgroundDataUrl, storeHomeBackgroundFromFile } from './homeBackground'
import { decryptedHeaders, isInsideAny, serveFile, serveReader } from './mediaProtocol'
import { cleanStaleStaging, clearStaging, configureAccess, openEncrypted, resolveProtected } from './library/access'
import {
  changeAreaPassword,
  createProtectedFolder,
  createSeparateFolder,
  dismissAllInterrupted,
  importInterruptedAgain,
  lockAllAreas,
  lockAreas,
  lockForSleep,
  newRecoveryKey as newAreaRecoveryKey,
  recoverArea,
  setAutoLock,
  setLockHooks,
  setStrict,
  setupShared,
  startAutoLock,
  unlockArea
} from './library/protect'
import {
  encryptLibrary,
  finishMoves,
  leaveEncryptedMode,
  planEncryptLibrary,
  planTransfer,
  runTransfer,
  saveUnencryptedCopies
} from './library/transfer'
import {
  cancelProxies,
  clearProxies,
  onProxyReady,
  pruneProxies,
  peekProxy,
  proxyQueueSize,
  requestProxies,
  dropWanted,
  setWanted,
  waveform,
  type ProxyPriority,
  type ProxyRequest
} from './proxies'
import { scheduler } from './scheduler'
import { cleanStaleWork, freeBytes, makeWorkDir, workRoot } from './work'
import { migrate, pendingMigrationSync, recoverMigration } from './migration'
import { runDataMigrations } from './dataMigration'
import { guestFolder, spawnGuestWipe, sweepGuests } from './guest'
import { addAccountMode } from '../shared/accounts'
import { readAccountSettings } from './accountSettings'
import { getRole, guardPipeName, isGuestRole, lockEnabled, modelsDefaultRoot, pickerUserData, profilesRootFor, profilesTestAllowed, resolveRole, setRole, sweepDeadProfileWork, userDataFor } from './profileContext'
import { decodeOpenLine, findProjectArg, parseFromName, parseHandoffName, pickerAumid, profileAumid, readPickerPrefs, receiveHandoff, tellShown, writePickerPrefs } from './launcher'
import { HANDOFF_PLACEMENT_WAIT_MS, firstScreenDrawnScript, profileWindowStart, type WindowPlacement } from './windowHandoff'
import { runPicker, startGuestSession, startPickerInPlace, startPickerProcess } from './pickerRole'
import { signOutAction, type RunningWork } from '../shared/signOut'
import { ProfileRegistry } from './profileRegistry'
import { ProfileManager, folderDeletable } from './profileManager'
import { chooserTiles } from '../shared/loginChooser'
import { tryAcquire, isAlive } from './ipcLock'
import { acquireHeavyToken, acquireUpdaterOwner, createRunRegistry, othersRunningJobs, othersUnsaved, runChannel } from './runRegistry'
import { backupLibrary, copyLibraryTo, libraryFiles, restoreBackup, verifyBackup } from './library/backup'
import { scanCloudSyncLocations } from './library/cloudSyncCheck'
import { clearProtectedClipboard, setProtectedClipboardPrefs, writeProtectedClipboard } from './protectedClipboard'
import type { BackupCheck, CopyProgress } from '../shared/library'
import { measureClipLoudness, measureMix } from './mix'
import { readsProtectedContent } from './privateRender'
import { mmencWriteUsable } from './mmencOutput'
import { FFMPEG as FFMPEG_BIN } from './ffmpeg'
import { effectiveArrangement } from '../shared/montage/effects'
import type { Loudness } from '../shared/montage/audio'
import { checkInputs, clearRenderCache, removeRenderParts } from './render'
import { estimateSnapshot, forgetPerfHistory, sampleSnapshot } from './estimate'
import { probeOverlayFiles } from './overlays'
import { stopAudioService } from './audioService'
import { flushMidiBeforeRevocation, hasMidiFlusher } from './midiLockFlush'
import { bumpProjectGeneration } from './projectGeneration'
import { registerMidiCaptureIpc } from './midiCaptureIpc'
import { MidiCaptureHost } from './midiCaptureHost'
import { RetrospectiveMidiHost } from './retrospectiveMidiHost'
import { registerRetroMidiIpc } from './retrospectiveMidiIpc'
import { registerMidiControlIpc } from './midiControlIpc'
import { planMidiTake, sectionHasMidiTrack } from './midiCapturePlan'
import { createHash, randomUUID } from 'node:crypto'
import { projectGeneration } from './projectGeneration'
import { currentRecordingProtection, selectedMidiInputs } from './audioIpc'
import { cancelPluginScan, registerPluginScanIpc } from './pluginScanIpc'
import { registerAudioIpc, setRecordingIdleListener, setRecordingProjectDomain, stopRecordingSafely, withIdleRecording, withStoppedRecording } from './audioIpc'
import { ProjectLifetime } from './projectLifetime'
import { audioMigrationFailure, audioOriginals, domainOwnsAudio, pendingAudioProjects, queueMusicAudio, removeAudioOriginals, serializeAudioProtection, setAudioMigrationGate } from './audioProtectionMigration'
import { createLiveLoopFinder } from './library/loopFindLive'
import { createLiveMusicAnalyser } from './library/musicAnalysisLive'
import { registerMidiFileIpc } from './midiFileIpc'
import { registerExchangeIpc } from './exchangeIpc'
import { registerBurnAudioCdIpc } from './burnAudioCdIpc'
import { registerBurnDataDiscIpc } from './burnDataDiscIpc'
import { registerTrackTransferIpc } from './trackTransfer'
import { registerCaptureProfileIpc } from './captureProfileStore'
import { registerFxPresetIpc } from './fxPresets'
import { registerTrackPresetIpc } from './trackPresetStore'
import { registerMixTemplateIpc } from './mixerSnapshotTemplateStore'
import { registerInterchangeIpc } from './interchange/ipc'
import { registerIngestIpc } from './ingest/ipc'
import { checkShellPath } from './shellOpen'
import { registerMaintIpc } from './maintHealth'
import { cancelRenders, midiCaptureSources, pluginEditorRelay, registerAudioPlaybackIpc, resetPlayback, setPluginEditorHooks, transportSnapshot } from './audioPlaybackIpc'
import { registerTimecodeSyncIpc } from './timecodeSyncIpc'
import { TempoMap } from '../shared/music/timebase'
import type { ChaseTransportView } from '../shared/pictureOutputChase'
import { closeTextWorker,FONT_EXTS, forgetTextWorker, readFontFile } from './textRender'
import { benchProgress, cancelBenchmark, initBenchmark, lastBenchmark, loadBenchmarkHint, runBenchmark } from './benchmark'
import { detectHardware, flushHardwareCache, getHardware } from './hardware'
import { currentBudget, onPerfChange, perfStatus, previewBudget } from './performance'
import {
  abortAllJobs,
  activeEncoders,
  addConvertJob,
  addRenderJob,
  cancelJob,
  changeJobOutputDir,
  closeProjectJobs,
  continueOnCpu,
  isLegacyExport,
  setOutputDelivery,
  openProjectJobs,
  protectProjectJobs,
  projectJobsActive,
  unprotectProjectJobs,
  exportTargets,
  holdQueue,
  initJobs,
  protectedJobsActive,
  setLockedQueue,
  jobOutputs,
  onJobDone,
  renderOutputs,
  jobProblems,
  listJobs,
  lockPausedCount,
  pauseJob,
  pauseJobsReading,
  queueAhead,
  removeJob,
  renderActive,
  renderSnapshot,
  resumeJob,
  resumeQueue,
  retryJob,
  saveJobsNow,
  addSplitJob,
  splitEstimate,
  jobsRunning,
  setJobGate,
  removeJobs,
  archiveJobs,
  archiveAllFinished,
  clearArchive,
  registerExternalJobs,
  notifyJobs
} from './jobs'
import { deleteJobOutputs, outputDeletionPlan } from './jobCleanup'
import { probeSplitSource, sourceProblem } from './split'
import { cleanSplitSettings, type SplitSettings } from '../shared/split'
import { APP_DOMAIN, keyring } from './keyring'
import { startVaultIfEnabled, vaultExePath } from './vault/startVault'
import { bindSuspendWipe } from './suspendWipe'
import { diskEncryptionStatus, DISK_ENCRYPTION_SETTINGS_URI } from './diskEncryptionStatus'
import { createRecentsCleaner } from './winTraces'
import { captureForcedOff, setCaptureHidden, shouldHideFromCapture } from './captureProtection'
import { CAPTURE_CHANNELS, createCaptureHandlers } from './captureIpc'
import { LIVE_CHANNELS, createLiveHandlers, type LiveScheduledStarter } from './liveIpc'
import { createGuestService } from './live/guestService'
import { createLiveBrowserBroker } from './liveBrowser'
import { createLiveCredentialStore } from './liveCredentials'
import { createLiveChatBroker } from './liveChat'
import { LiveNetworkSink } from './liveNetworkSink'
import { createLiveNotificationSuppressAdapter, restoreLiveNotificationsAfterCrash } from './liveNotifications'
import { LiveScheduleHost } from './liveScheduleHost'
import { loadLiveSchedule, saveLiveSchedule } from './liveScheduleStore'
import { defaultBroadcastProfile } from '../shared/live/broadcastProfile'
import { startLiveProgram } from './liveRecord'
import type { LiveSceneSet } from '../shared/live/scene'
import { CaptureController } from './captureController'
import { CaptureStore } from './captureStore'
import { ProjectLockedError } from './projectFile'
import {
  changeProjectPassword,
  newProjectRecoveryKey,
  openProjectIds,
  protectProject,
  queueProfileAudioProtection,
  readProject,
  readSession,
  recoverProjectFile,
  recoverSession,
  unlockProjectFile,
  unlockSession,
  unprotectProject,
  writeProtectedProject,
  writeSession,
  type ReadProject,
  type SessionRead
} from './projects'
import {
  addOutputs,
  cancelImport,
  checkLibraryMissing,
  collectSources,
  configureLibrary,
  createLibrary,
  currentLibrary,
  emptyRemoved,
  libraryDir,
  libraryDirChanged,
  onLibraryChange,
  recordProjectUse,
  relinkAssets,
  conformApply,
  conformPreview,
  conformUndo,
  renameProjectUse,
  runOp,
  saveSmart,
  deleteSmart,
  snapshot as librarySnapshot,
  startImport,
  findDuplicates,
  findPathDuplicates,
  libraryHashes,
  libraryLoudness,
  libraryTranscriptSrt,
  libraryTranscriptSegments,
  libraryAnalysisSources,
  forgetPathHashes,
  libraryBusy,
  setMaintenance,
  type ImportHow
} from './library/service'
import { deliverOutputs, libraryOutput, prepareOutputs, sealedTarget } from './library/outputs'
import {
  configurePreparation,
  forgetSteps,
  kickPreparation,
  prepareNow,
  prioritize,
  releasePlayback,
  setPlaybackActive,
  setPrepPolicy,
  setIndexing,
  setIndexProtected,
  setSmart,
  indexStatus,
  resetAnalysis,
  setEmbedder,
  setSorter,
  stopPreparation
} from './library/prepare'
import { Embedder } from './library/embedder'
import { Suggester } from './library/suggestions'
import { modelKey } from './index/semantic'
import { starterSet } from '../shared/smart'
import { assetSrc } from './library/service'
import { importLutFile, listLuts, loadLutCube, removeLut } from './library/lutStore'
import { createPackIndexer } from './library/samplePacks'
import { PRODUCTION_SOUND_PACK_PINS, SoundPackService } from './library/soundPackService'
import { configureCombine, defaultRemoveAdded, startCombineJob, removeCombineAdded, combineJobReport } from './library/combine'
import { grantImageDest, withImageDest } from './imageDestGrant'
import { DEFAULT_AUTO_LOCK, PREP_POLICIES, isProtectedPath, type DomainRecord, type LibraryOp, type PrepPolicy, type TransferProgress } from '../shared/library'
import {
  ackCloseProject,
  clearSecurityLog,
  closeSection,
  dismissAlert,
  getDataKeyLive,
  getDataKeyHandle,
  getSecurityLog,
  getSecurityState,
  inDecoy,
  initSecurity,
  logSecurityEvent,
  markExit,
  openSection,
  sectionLocked,
  setAccess,
  setDecoy,
  unlockSettings,
  isEncrypted,
  isLocked,
  lastActivityAt,
  lock,
  lockAfterFlush,
  lockConfigured,
  lockOnMinimizeEnabled,
  newRecoveryKey,
  noteActivity,
  removeRecoveryKey,
  setEncrypted,
  setMaster,
  setOptions,
  setPolicy,
  setPrimary,
  setQuestions,
  lockEpoch,
  unlock,
  verifyAuth
} from './security'
import type { AccessSettings } from './security'
import { defaultSettings, loadSettings, saveSettings } from './settings'
import { parseKeymapState } from '../shared/keymap'
import { backupPolicyFor } from '../shared/backupPolicy'
import { getProfile, setProfile } from './profile'
import { ModelManager } from './models/manager'
import { modelsRoot } from './models/download'
import { CLIP_MODEL_ID, MODELS } from '../shared/models'
import { LlamaServer, createPrepare, defaultWatchdog, pickVariant } from './ai/llamaServer'
import { WhisperHost, createWhisperPrepare } from './ai/whisperTranscriber'
import { createEmbedService } from './index/embedMain'
import { createTrackService } from './index/trackMain'
import { capabilitiesFor } from '../shared/entitlements'
import { indexingEnabled, type AssistantStatus, type ModelsProgress } from '../shared/ai'
import { Assistant } from './ai/assistant'
import { ChatStore, fileIo } from './ai/chatStore'
import { contextFor, visibleMessages } from '../shared/assistant/chats'
import { CloudClient, listCloudKeyProviders, removeCloudKey, saveCloudKey } from './ai/cloud'
import {
  builtinLlamaSnapshot,
  discoverLocalRuntimes,
  testLocalRuntimeConnection
} from './ai/localRuntimeDiscovery'
import type { LocalRuntimeKind } from '../shared/models'
import { CLOUD_ADAPTERS, CLOUD_DIALOG_MAX, NEUTRAL_CLOUD_STATUS, type CloudProviderId } from '../shared/assistant/cloud'
import { MAX_DIGEST_CHARS } from '../shared/assistant/digest'
import { checkFolder } from './setupCheck'
import { demoDir, prepareDemo } from './demo'
import { draftFrom, initialSetup, normalizeSetup } from '../shared/setup'
import {
  backupAppFile,
  backupProjectFile,
  rollingBackupProject,
  snapshotOnSave,
  listProjectSnapshots,
  createManualSnapshot,
  restoreProjectSnapshot,
  backupsDir,
  clearBackups,
  clearThumbnails,
  decryptAll,
  dirUsage,
  encryptAll,
  isThumbnailPath,
  listRollingBackups,
  restoreRollingBackupCopy,
  proxiesDir,
  readProjectFile,
  readWipeIndex,
  readThumbnail,
  renderCacheDir,
  thumbsDir,
  updateWipeIndex,
  writeProjectFile,
  readAppJson,
  writeAppJson
} from './storage'
import { createEditorController, type EditorController } from './pluginEditors'
import { wipe } from './wipe'
import { isLegacyProject, newerFileReason, normalizeProject, normalizeSession, withRequires } from '../shared/montage/migrate'
import { withDerivedKinds } from '../shared/projectKind'
import { INSTRUMENT_HOST_TRACK_TYPES, musicNeedsMigration } from '../shared/music/model'
import { chainFormatGrowsOnSave } from '../shared/audioInserts'
import type { ConvertSettings } from '../shared/convert'
import { cleanVersions, type ExportRequest } from '../shared/exportFormats'
import { cleanJ2k } from '../shared/jpeg2000'
import { BURN_IN_IMAGE_EXTS, burnInActive, cleanBurnIn, isBurnInImagePath } from '../shared/montage/burnIn'
import { MAX_PARTS } from '../shared/parts'
import { isProjectFileName, planRename, projectNameOf, projectNameProblem, samePath } from '../shared/projectName'
import {
  libraryDisplayName,
  nextLibraryAfterClose,
  normalizeKnownLibraries,
  removeKnownLibrary,
  upsertKnownLibrary,
  type KnownLibraryView
} from '../shared/knownLibraries'
import { renameRetrying } from './atomic'
import type { ConvertRequestItem, EstimateReply, LibraryOutputChoice, RenderCheck, SampleReply } from '../shared/jobs'
import type { OutputQuality, PerformanceSettings } from '../shared/perf'
import {
  AUDIO_EXTS,
  GIF_EXTS,
  IMAGE_EXTS,
  MODEL3D_EXTS,
  VIDEO_EXTS,
  type AppSettings,
  type AudioTrack,
  type MediaItem,
  type LockedProjectFile,
  type LockedSession,
  type LockMode,
  type OpenedProject,
  type Project,
  type RetryPolicy,
  type SectionName,
  type SecurityOptions,
  type SessionData,
  type StorageInfo,
  type StorageKind,
  type UnlockMethod
} from '../shared/types'

// Each build channel has its own data folder; tests can point at a throwaway one instead.
app.setName(APP_TITLE)
// The role (legacy / picker / profile) comes from the command line and must be known before userData is set.
// A registry on disk (profiles were set up) makes a plain start the picker; without one nothing changes.
const profilesRoot = profilesRootFor(app.getPath('appData'), DATA_FOLDER)
// An isolated run without MM_PROFILES_ROOT never looks at the real registry folder.
const testProfiles = profilesTestAllowed(process.env, os.tmpdir())
const mayProbeRegistry = !process.env['MONTAGE_USER_DATA'] || testProfiles
// Test-only (temp folders + MM_PROFILES_TEST): every process of the family opens DevTools on its own random local port
// (written to DevToolsActivePort in its data folder) so the in-app harness can drive the picker and profile processes.
if (testProfiles) {
  app.commandLine.appendSwitch('remote-debugging-port', '0')
  app.commandLine.appendSwitch('remote-debugging-address', '127.0.0.1')
}
// Unpackaged runs on an isolated data folder (planning/app harness, qa:ui): keep painting while the Windows session is
// locked, switched away or the window is covered, so screenshots and timers behave the same unattended. Never in a packaged build.
if (!app.isPackaged && process.env['MONTAGE_USER_DATA']) {
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
  app.commandLine.appendSwitch('disable-background-timer-throttling')
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
}
{
  const dpr = testDeviceScale(process.env, app.isPackaged)
  if (dpr) app.commandLine.appendSwitch('force-device-scale-factor', String(dpr))
}
// An unfinished set-up (migration.json not done) is not trusted: this start is a plain legacy start, and recovery runs after ready.
const migrationPending = mayProbeRegistry && !!pendingMigrationSync(profilesRoot)
setRole(resolveRole(process.argv, mayProbeRegistry && !migrationPending && existsSync(path.join(profilesRoot, 'profiles.bin'))))
app.setPath('userData', profileUserDataPath())
function profileUserDataPath(): string {
  const r = getRole()
  // Profile and picker processes of an isolated family use MM_PROFILES_ROOT, never the family's single MONTAGE_USER_DATA.
  if (r.kind === 'legacy') return process.env['MONTAGE_USER_DATA'] || userDataFor(r, app.getPath('appData'), DATA_FOLDER)
  if (!testProfiles && process.env['MONTAGE_USER_DATA']) return process.env['MONTAGE_USER_DATA']
  if (r.kind === 'profile') {
    // The registry says where the profile's folder is (profile 1 keeps its original folder); an unknown id gets the default place.
    const e = new ProfileRegistry(profilesRoot).peekVisibleSync().find((v) => v.id === r.folderId)
    if (e) return e.location
  }
  return userDataFor(r, app.getPath('appData'), DATA_FOLDER, profilesRoot)
}
setDataDir(app.getPath('userData'))
// PQ-1: local-only crash capture and structured log (no network; native dumps only for an unprotected data folder).
startDiagnostics({ dataDir: app.getPath('userData'), roleKind: getRole().kind, crash: crashReporter })
// SEC-hardening-c cp3: a run that ended with a protected area unlocked must leave no dump from that period.
{
  const scrubbed = scrubAfterProtectedRun(app.getPath('userData'), app.getPath('crashDumps'))
  if (scrubbed > 0) diagLog()?.log('info', 'main', 'crash-dumps-scrubbed', undefined, { count: scrubbed })
}
// PQ-1 cp3: the previous run's unclean end (null if it quit normally); the renderer notice reads this.
const previousRun = beginRun(app.getPath('userData'))
if (previousRun.previousCrashAt) diagLog()?.log('warn', 'main', 'previous-run-unclean', undefined, { startedAt: previousRun.previousCrashAt })
app.on('child-process-gone', (_e, d) => logProcessGone(d.type === 'GPU' ? 'gpu' : 'utility', d))
setAudioMigrationGate(withIdleRecording)
setRecordingIdleListener(() => {
  // Take finished and no recording ops left: Home preview generation may resume.
  setHomePreviewBlocked(false)
  void readSession().catch(() => {})
  if (isEncrypted()) void queueProfileAudioProtection().catch(() => {})
})
configureAudit(app.getPath('userData'))
setSealer(electronSealer(safeStorage))
// Isolated runs (MONTAGE_USER_DATA) may move the clock to check time-based security rules.
if (process.env['MONTAGE_USER_DATA'] && process.env['MM_CLOCK_OFFSET_MS']) {
  const off = Number(process.env['MM_CLOCK_OFFSET_MS']) || 0
  setClock(() => Date.now() + off)
}
if (process.platform === 'win32') {
  const aumid = CHANNEL === 'stable' ? 'com.montagemaker.app' : 'com.montagemaker.app.dev'
  const r = getRole()
  // Profile mode: own identity per profile (notifications, taskbar grouping) and no jump lists / recent-document entries.
  app.setAppUserModelId(r.kind === 'profile' ? profileAumid(aumid, r.folderId) : r.kind === 'picker' ? pickerAumid(aumid) : aumid)
  if (r.kind !== 'legacy') app.setJumpList(null)
}
// A second window of the same channel would write the same jobs and settings; it hands its project to the first instead.
// MM_ENABLE_LOCK=1 turns the lock on for isolated runs too (tests of the lock itself).
const firstInstance = lockEnabled() ? app.requestSingleInstanceLock() : true
if (!firstInstance) app.exit(0)
app.on('second-instance', (_e, argv) => {
  const file = argv.slice(1).find((a) => a.toLowerCase().endsWith('.json'))
  if (file) {
    pendingProjectArg = file
    void sendPendingProject()
  }
  if (isHidden()) restoreApp()
  else if (win) {
    if (win.isMinimized()) win.restore()
    win.focus()
  }
})

protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { secure: true, standard: true, supportFetchAPI: true, stream: true, bypassCSP: true, corsEnabled: true } }
])

let win: BrowserWindow | null = null
// Cross-process coordination (plan P3): a run registry of live processes, one updater owner, one heavy job at a time.
// With a single process nothing here changes what the user sees.
const scope = runChannel(CHANNEL, process.env['MONTAGE_USER_DATA'])
/** The editor window reports whether its project has unsaved changes (a flag only); other profiles' updates wait for it. */
let editorUnsaved = false
const runRegistry = createRunRegistry({
  dir: process.env['MONTAGE_USER_DATA']
    ? path.join(process.env['MONTAGE_USER_DATA'], 'run')
    : path.join(process.env['LOCALAPPDATA'] || app.getPath('appData'), DATA_FOLDER, 'run'),
  channel: scope,
  state: () => ({ role: getRole().kind, jobsRunning: jobsRunning(), unsaved: editorUnsaved }),
  onClose: () => app.quit()
})
// Signed out with work still going: no window, the process ends when the queue is done (plan 4.1).
let lingering = false
let lifetimeEnding = false
let lifetimeSecuritySignature: string | undefined
const documentLifetime = new ProjectLifetime({
  editorCurrent: owner => registry.editorId() === owner && !!win && !win.isDestroyed(),
  profileAvailable: () => !lifetimeEnding && !lingering && !isLocked() && !inDecoy() && getRole().kind !== 'picker',
  profileEncrypted: isEncrypted,
  appKeyAvailable: () => getDataKeyHandle() !== null,
  projectKeyAvailable: id => openProjectIds().includes(id) && keyring.isUnlocked(id, 'project'),
  drain: () => withStoppedRecording(async () => {})
})
keyring.onLock(ids => documentLifetime.invalidateDomains(ids))
let lingerTimer: NodeJS.Timeout | null = null
const liveJobs = (): boolean => listJobs().some((j) => j.status === 'running' || j.status === 'queued')
const runningWork = (): RunningWork => (!liveJobs() ? 'none' : protectedJobsActive() ? 'protected' : 'unprotected')
async function beginLinger(): Promise<void> {
  lingering = true
  void saveLayout(); void pluginEditors?.broker.save().catch(() => false) // read the open windows before they go (DAW-E5a: plugin editors too)
  closeViews()
  await shutBrowser().catch(() => {})
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.destroy()
  lingerTimer = setInterval(() => {
    if (liveJobs()) return
    endLinger()
    app.quit()
  }, 3000)
}
function endLinger(): void {
  lingering = false
  if (lingerTimer) clearInterval(lingerTimer)
  lingerTimer = null
}
/** Pipe that says "this data folder is in use", keyed by folder id and scope rather than by path spelling. */
const guardName = (id: string | null): string => `${guardPipeName(id ? { kind: 'profile', folderId: id } : getRole())}-${scope}`
const syncQuitInstall = async (): Promise<void> => updates.syncQuitInstall((await runRegistry.others()).length > 0)
/**
 * Before the app closes: install-on-close rechecks every blocker itself (jobs, Library, unsaved work, other profiles).
 * If anything is active the install is disarmed and the user is told at the next start.
 */
const closeGuard = (): Promise<void> =>
  syncQuitInstall()
    .catch(() => {})
    .then(() => updates.guardQuit(editorUnsaved))
    .then(() => undefined, () => undefined)
// Background-work settings are kept here too so they apply while the app is locked (the full settings are not loaded then).
let bgSettings: BackgroundSettings = defaultBackground()
const updates = initUpdates({
  onChange: (view) => {
    if (!isLocked()) broadcast('updates:changed', view)
  },
  work: () => ({ jobsRunning: jobsRunning(), libraryBusy: libraryBusy() }),
  beforeInstall: () => flushWindow(),
  shutDown: () => shutDown(),
  others: async () => {
    const o = await runRegistry.others()
    return { count: o.length, jobsRunning: othersRunningJobs(o), unsaved: othersUnsaved(o) }
  },
  closeOthers: () => runRegistry.closeOthers(),
  acquireOwner: () => acquireUpdaterOwner(scope)
})
let settings: AppSettings | null = null
let nextScanId = 1
const scans = new Map<number, AbortController>()
const estimating = new Map<number, AbortController>()
const measuring = new Map<number, AbortController>()
let sampling: AbortController | null = null
/** Set when the picker's "+ Add account" sent an administrator here; the renderer takes it once after unlocking. */
let pendingIntent: 'add-account' | null = null
let pendingProjectArg = process.argv.slice(1).find((a) => a.toLowerCase().endsWith('.json')) ?? null

const strip = (exts: string[]): string[] => exts.map((e) => e.slice(1))

/** Speed measurements (benchmark, estimator, sampling) take the machine like a job does: background analysis waits. */
const measuringSpeed = (): boolean => benchProgress().running || estimating.size > 0 || measuring.size > 0 || sampling !== null

const prepPause = (): 'locked' | 'job' | 'bench' | null => (isLocked() || inDecoy() ? 'locked' : jobsRunning() ? 'job' : measuringSpeed() ? 'bench' : null)

async function ensureSettings(): Promise<AppSettings | null> {
  if (!settings) {
    settings = await loadSettings()
    if (settings) {
      bgSettings = normalizeBackground(settings.background, isEncrypted())
      configurePreparation({ policy: settings.preparation ?? 'balanced', pauseReason: prepPause, indexing: indexingEnabled(settings.indexing), indexProtected: settings.indexProtected, smart: settings.indexing === 'smart' })
      if (!isLocked()) kickPreparation()
    }
  }
  return settings
}

/** Whether the assistant may use protected items now: the profile's setting, never locked, never in a decoy. */
let allowProtectedNow = false
async function aiAllowsProtected(): Promise<boolean> {
  allowProtectedNow = !isLocked() && !inDecoy() && (await ensureSettings())?.ai?.allowProtected === true
  return allowProtectedNow
}
const opsApprovals = createApprovals({
  policyAllowsProtected: () => allowProtectedNow,
  onRedeem: (source) => logSecurityEvent(source === 'assistant' ? 'ops-assistant' : 'ops-index')
})

async function sendPendingProject(): Promise<void> {
  if (!pendingProjectArg || isLocked() || !win) return
  const file = pendingProjectArg
  pendingProjectArg = null
  try {
    broadcast('project:loaded', await openProjectFile(file))
  } catch {
    // Not a readable project file; start empty.
  }
}

/** Main-owned identity of the open project for MIDI takes: a path hash for an opened file, a fresh random id after the window
 * reports a new/closed project (never shown to or chosen by the window). */
let midiProjectToken: string | null = null
/** Set when a project file was just opened successfully: the window's following `projectChanged` must keep the path-hash token
 * (a random one would make takes from an earlier session unrecoverable). Consumed by that call; a new/closed project gets a random id. */
let midiTokenFromOpen: string | null = null
/** Wired in registerIpc: openProjectFile must dispose any live MIDI take even when the renderer never fires projectChanged
 * (locked-file open, hung window). Idempotent with the IPC path. */
let resetMidiHostForProjectChange: (() => Promise<void>) | null = null
/** Capture MIDI history (RAM only). Created in registerIpc; disposed synchronously on every lock, project change and quit. */
let retroMidiHost: RetrospectiveMidiHost | null = null
const disposeRetroMidiNow = (): void => { void retroMidiHost?.disposeNow() }

/** Protected project files that asked for their password; only these can be unlocked by path. */
const lockedFiles = new Set<string>()

// DAW-E5a: plugin editor placement identity. Project files main itself opened or saved this session, with the protection main
// saw for them (never taken from the window); the placement id is a hash of the path (no name or path in plugineditors.json).
let pluginEditors: EditorController | null = null
/** Set in registerIpc after timecode sync; picture output consumes chase (3587c) without a second policy. */
let pictureChaseView: (() => ChaseTransportView | null) | null = null
const editorProjectFiles = new Map<string, boolean>()
let editorProject: { id: string; protectedProject: boolean | null } | null = null
function noteEditorProject(file: string, protectedProject: boolean): void {
  if (editorProjectFiles.size > 256) editorProjectFiles.clear()
  editorProjectFiles.set(path.resolve(file).toLowerCase(), protectedProject)
}
function editorProjectOf(file: string): { id: string; protectedProject: boolean | null } {
  const k = path.resolve(file).toLowerCase()
  const p = editorProjectFiles.get(k)
  return p === undefined ? { id: 'unsaved', protectedProject: null } : { id: createHash('sha256').update(k).digest('hex').slice(0, 32), protectedProject: p }
}

async function openProjectFile(file: string): Promise<OpenedProject | LockedProjectFile> {
  bumpProjectGeneration() // a take started on the previous project must fail closed (DAW-D3)
  midiProjectToken = createHash('sha256').update(path.resolve(file).toLowerCase()).digest('hex').slice(0, 32)
  midiTokenFromOpen = null
  // Dispose before the open continues: generation bump alone leaves the flusher registered until the window's projectChanged.
  try { await resetMidiHostForProjectChange?.() } catch { /* take already revoked by the generation bump; journal kept */ }
  try {
    const opened = await openedProject(file, await readProject(file))
    midiTokenFromOpen = midiProjectToken
    return opened
  } catch (err) {
    if (!(err instanceof ProjectLockedError)) throw err
    lockedFiles.add(file)
    return { locked: { filePath: file, recovery: !!err.record.recovery } }
  }
}

async function openedProject(file: string, read: ReadProject): Promise<OpenedProject> {
  const project = normalizeProject(read.value as Partial<Project>)
  await updateWipeIndex({ addProjects: [file], media: project.media.map((m) => m.path) })
  void noteLibraryUse(file, project, !!read.protection)
  if (read.protection) openProjectJobs(read.protection.id)
  setRecordingProjectDomain(read.protection?.id ?? null)
  if (isEncrypted()) void queueProfileAudioProtection().catch(() => {})
  lockedFiles.delete(file)
  noteEditorProject(file, !!read.protection) // DAW-E5a
  const readOnly = newerFileReason(read.value)
  return { project, filePath: file, protection: read.protection, ...(readOnly ? { readOnly } : {}) }
}

/**
 * Remembers which Library assets a saved or opened project uses (for "used in" and safe removal).
 * A project with its own password is recorded only in protected folders' (encrypted) indexes.
 */
async function noteLibraryUse(file: string, project: Project, protectedProject = false): Promise<void> {
  const ids = [...project.media, ...project.audio, ...(project.layerMedia ?? [])].flatMap((m) => (m.assetId ? [m.assetId] : []))
  const name = projectNameOf(file)
  await recordProjectUse(file, name, [...new Set(ids)], isEncrypted() || protectedProject).catch(() => {})
}

/** Writes a project file (protected, app-encrypted or plain); a file from a newer version is never saved over. */
async function writeProjectTo(file: string, saved: Project, protection: DomainRecord | null, plain: boolean): Promise<void> {
  // the content description and the list of features the file needs are recomputed on every save (never trusted from the window)
  const project: Project = { ...withRequires(withDerivedKinds(saved)), writerVersion: app.getVersion() }
  if (existsSync(file)) {
    const old = await readProjectFile(file).catch(() => null)
    const newer = newerFileReason(old)
    if (newer) throw new Error(`This file can't be saved over: ${newer} Save the project under another name.`)
    // an older music section format is backed up before the first save in the new one (DAW-B5 migration rule)
    // ...and so is a file before the first save that writes a built-in effect older builds cannot read (G4 format note (f))
    const oldMusic = old === null ? undefined : (old as { music?: unknown }).music
    if (old === null || isLegacyProject(old) || musicNeedsMigration(oldMusic) || chainFormatGrowsOnSave(oldMusic, project.music)) await backupProjectFile(file)
    await rollingBackupProject(file, Date.now(), backupPolicyFor(settings?.backupKeep))
    // named-version history beside the rolling backups; best effort, never blocks or fails the save
    await snapshotOnSave(file, backupPolicyFor(settings?.backupKeep).keepLast)
  }
  if (protection) await writeProtectedProject(file, project, protection)
  else if (!plain && isEncrypted()) await queueMusicAudio(project, APP_DOMAIN, (next) => writeProjectFile(file, next, false), true, `file:${file}`)
  else await serializeAudioProtection(() => writeProjectFile(file, project, plain))
  await updateWipeIndex({ addProjects: [file], media: project.media.map((m) => m.path) })
  if (!plain) noteEditorProject(file, !!protection) // DAW-E5a
}

/** The window writes its latest autosave now (before a project key is dropped). */
let flushed: (() => void) | null = null
function flushWindow(): Promise<void> {
  if (!win || win.isDestroyed()) return Promise.resolve()
  return new Promise<void>((resolve) => {
    const done = (): void => {
      clearTimeout(timer)
      flushed = null
      resolve()
    }
    const timer = setTimeout(done, 3000)
    flushed = done
    broadcast('project:flush')
  })
}

/** Locks protected projects: autosave first, their exports pause and seal, then the keys go. */
async function lockProjects(ids: string[]): Promise<void> {
  if (!ids.length) return
  documentLifetime.invalidateDomains(ids)
  // The current project may already differ from an open writer's frozen protection domain.
  // Conservatively drain before any project-key removal; a view/domain match is not authority.
  await withStoppedRecording(async () => {
    disposeRetroMidiNow()
    resetPlayback()
    cancelRenders()
    await stopAudioService()
    await finishProjectLocks(ids)
  })
}
async function finishProjectLocks(ids: string[]): Promise<void> {
  await flushWindow()
  for (const id of ids) await closeProjectJobs(id)
  forgetTextWorker()
  closeViews()
  keyring.lock(ids)
  broadcast('project:locked', ids)
}

function windowState(): WindowState {
  const w = win && !win.isDestroyed() ? win : null
  return { fullscreen: w?.isFullScreen() ?? false, maximized: w?.isMaximized() ?? false, focused: w?.isFocused() ?? false }
}
/** Booleans only, editor only (`DELIVERY`). */
function tellWindowState(): void {
  broadcast('window:state', windowState())
}

/** macOS only (no-op elsewhere): rebuilt on every lock change so the locked menu is minimal. */
function refreshAppMenu(): void {
  installAppMenu({ appName: BRAND_NAME, editor: () => win ?? null, locked: () => isLocked() })
}

/** Append one focus-steal line when MM_TEST_FOCUS_LOG is set (qa:ui before/after counts). */
function logTestFocus(kind: string): void {
  const file = process.env['MM_TEST_FOCUS_LOG']
  if (!file || !testHooksOn(process.env, app.isPackaged)) return
  try {
    appendFileSync(file, `${Date.now()}\t${kind}\n`)
  } catch {
    /* best-effort logger only */
  }
}

/**
 * PROC-ui-tests-background-windows: under test hooks, keep harness windows visible but out of the owner's way.
 * Packaged / normal dev: no-op (byte-for-byte same reveal behaviour).
 */
function installTestWindowBehaviour(): void {
  const mode = testWindowMode(process.env, app.isPackaged)
  if (!mode) return
  // Native dialogs (message/error boxes, pickers) are never shown to the owner during test runs: auto-answered and logged.
  stubDialogsForTests(dialog as unknown as DialogLike, logTestFocus)
  const quiet = mode === 'background' || mode === 'hidden'
  const proto = BrowserWindow.prototype
  const origShow = proto.show
  const origShowInactive = proto.showInactive
  const origFocus = proto.focus
  const origMoveTop = proto.moveTop
  const origFlashFrame = proto.flashFrame
  const origSetAlwaysOnTop = proto.setAlwaysOnTop
  const origMaximize = proto.maximize
  // TEST-windows-background-and-desktop2: background windows also go to another virtual desktop (lane A=2, B=3, other=4).
  const toDesktop = mode === 'background' && testDesktopPlacement(process.env, app.isPackaged)
  const moved = new WeakSet<BrowserWindow>()
  let hinted = false
  const moveAway = (w: BrowserWindow): void => {
    if (!toDesktop || moved.has(w) || w.isDestroyed()) return
    const state = desktopState()
    const target = state ? pickTestDesktop({ count: state.ids.length, current: state.current, lane: testLane(process.env, app.getAppPath()), override: process.env['MM_TEST_DESKTOP'] }) : null
    if (target === null || !state) {
      logTestFocus('desktop:fallback-background')
      if (!hinted) console.log('[test-window] one virtual desktop only (or unavailable): background mode; create a second desktop with Win+Ctrl+D')
      hinted = true
      return
    }
    const hr = moveToDesktop(w.getNativeWindowHandle(), state.ids[target]!)
    if (hr === 0) moved.add(w)
    logTestFocus(hr === 0 ? `desktop:moved:${target + 1}` : `desktop:move-failed:${hr >>> 0}`)
  }
  // A window only joins a virtual desktop once shown: reveal it transparent, move it, then make it opaque (no flash on the owner's desktop).
  const revealInactive = (w: BrowserWindow): void => {
    if (!toDesktop || moved.has(w)) {
      origShowInactive.call(w)
      return
    }
    const opacity = w.getOpacity()
    w.setOpacity(0)
    origShowInactive.call(w)
    moveAway(w)
    w.setOpacity(opacity)
  }

  proto.show = function (this: BrowserWindow, ...args: Parameters<BrowserWindow['show']>) {
    logTestFocus(quiet ? 'suppress:show' : 'steal:show')
    if (mode === 'hidden') return
    if (mode === 'background') {
      revealInactive(this)
      return
    }
    return origShow.apply(this, args)
  }
  proto.showInactive = function (this: BrowserWindow, ...args: Parameters<BrowserWindow['showInactive']>) {
    if (mode === 'hidden') return
    if (quiet) logTestFocus('reveal:showInactive')
    if (mode === 'background') return revealInactive(this)
    return origShowInactive.apply(this, args)
  }
  // maximize() shows AND activates the window: in quiet modes fill the work area of its display and reveal inactive instead.
  proto.maximize = function (this: BrowserWindow, ...args: Parameters<BrowserWindow['maximize']>) {
    if (!quiet) return origMaximize.apply(this, args)
    logTestFocus('suppress:maximize')
    this.setBounds(screen.getDisplayMatching(this.getBounds()).workArea, false)
    if (mode === 'background' && !this.isVisible()) this.showInactive()
  }
  proto.focus = function (this: BrowserWindow, ...args: Parameters<BrowserWindow['focus']>) {
    logTestFocus(quiet ? 'suppress:focus' : 'steal:focus')
    if (quiet) return
    return origFocus.apply(this, args)
  }
  proto.moveTop = function (this: BrowserWindow, ...args: Parameters<BrowserWindow['moveTop']>) {
    logTestFocus(quiet ? 'suppress:moveTop' : 'steal:moveTop')
    if (quiet) return
    return origMoveTop.apply(this, args)
  }
  proto.flashFrame = function (this: BrowserWindow, flag: boolean) {
    logTestFocus(quiet ? 'suppress:flashFrame' : 'steal:flashFrame')
    if (quiet) return
    return origFlashFrame.call(this, flag)
  }
  proto.setAlwaysOnTop = function (this: BrowserWindow, flag: boolean, ...rest: unknown[]) {
    if (quiet && flag) {
      logTestFocus('suppress:setAlwaysOnTop')
      return
    }
    return (origSetAlwaysOnTop as (flag: boolean, ...rest: unknown[]) => void).call(this, flag, ...rest)
  }

  app.on('browser-window-created', (_e, created) => {
    logTestFocus(quiet ? 'create:quiet' : 'create:foreground')
    try {
      created.webContents.setBackgroundThrottling(false)
    } catch {
      /* older Electron: ignore */
    }
    if (!quiet || created.isDestroyed()) return
    // Manager 2026-11-12 20:44: NO setFocusable(false) here. On Windows it implies skipTaskbar (WS_EX_TOOLWINDOW), and tool windows
    // show on EVERY virtual desktop (owner saw test windows on all desktops). Focus is already blocked by the patched show/focus/moveTop.
    created.setSkipTaskbar(false)
    const place = (): void => {
      if (created.isDestroyed()) return
      const [cw, ch] = created.getContentSize()
      const displays = screen.getAllDisplays().map((d) => ({
        bounds: d.bounds,
        workArea: d.workArea,
        primary: d.id === screen.getPrimaryDisplay().id
      }))
      const pos = testWindowPlacement({ width: cw, height: ch }, displays)
      created.setPosition(pos.x, pos.y, false)
    }
    created.once('ready-to-show', place)
    place()
    // Constructed with show: true (pop-outs, monitors): already on screen, so move it now; hidden ones move at their reveal.
    if (created.isVisible()) moveAway(created)
    // A picker hand-off window reveals itself once its first screen is drawn (createWindow); never earlier, also under test hooks.
    if (mode === 'background' && !created.isVisible() && !handoffRevealPending) {
      created.once('ready-to-show', () => {
        if (!created.isDestroyed()) created.showInactive()
      })
    }
  })
}

/** Set when the picker handed over its window placement (consumed by the first createWindow only). */
let handoffWindow: { placement: WindowPlacement; shownPipe: string | null } | null = null
/** True while the hand-off editor window is being created (read by the test-window hook at browser-window-created). */
let handoffRevealPending = false

/** The picker window's place and state replace the startup plan (not under a fixed test size, which never maximizes or goes fullscreen). */
function applyStartOverrides(plan: ReturnType<typeof editorStartup>, fromPicker: ReturnType<typeof profileWindowStart> | null, testSize: ReturnType<typeof testWindowSize>): void {
  if (fromPicker && !testSize) {
    plan.bounds = { x: fromPicker.x, y: fromPicker.y, width: fromPicker.width, height: fromPicker.height }
    plan.maximize = fromPicker.maximize
    plan.fullscreen = fromPicker.fullscreen
  }
  if (testSize) {
    plan.fullscreen = false
    plan.maximize = false
  }
}

/** Where a test-mode window of `size` is placed, from the current displays. */
function quietWindowPlacement(size: { width: number; height: number }): ReturnType<typeof testWindowPlacement> {
  return testWindowPlacement(
    size,
    screen.getAllDisplays().map((d) => ({
      bounds: d.bounds,
      workArea: d.workArea,
      primary: d.id === screen.getPrimaryDisplay().id
    }))
  )
}

/** What the startup splash shows: version, channel, the default status text and the reduced-motion preference. */
function startupSplashOptions(): { version: string; channelLabel: string; status: string; reducedMotion: boolean } {
  const anim = systemPreferences.getAnimationSettings()
  return {
    version: app.getVersion(),
    channelLabel: CHANNEL === 'dev' ? 'Development build' : '',
    // Default until a truthful allowlisted phase is known — never imply the audio engine on video-only starts.
    status: 'Starting…',
    reducedMotion: anim.prefersReducedMotion || !anim.shouldRenderRichAnimation
  }
}

function createWindow(): void {
  // Startup plan (first run fullscreen, restore of the last state, Always options): bounds, maximize, fullscreen.
  const plan = editorStartup(settings?.ui.window?.startup, settings ? settings.ui.window?.restoreFullscreen === true : undefined)
  const testSize = testWindowSize(process.env, app.isPackaged)
  const winMode = testWindowMode(process.env, app.isPackaged)
  // Picker hand-off: the window takes the picker window's exact place and state, so the keypad appears where the tiles were.
  const handoff = handoffWindow
  handoffWindow = null
  const fromPicker = handoff ? profileWindowStart(handoff.placement, screen.getAllDisplays().map((d) => d.workArea)) : null
  applyStartOverrides(plan, fromPicker, testSize)
  // Splash (UX first run): only for real starts, never under test hooks or the fixed test size. The editor stays hidden
  // until its first paint (or 10 s), then the splash fades out (~150 ms) and is destroyed; editor show never waits on the fade.
  const bg = windowBackground()
  const splashOpts = startupSplashOptions()
  // No splash after the picker: the picker window itself stays up until this window is painted over it.
  const splash =
    handoff || testSize || testHooksOn(process.env, app.isPackaged)
      ? null
      : createSplashWindow(splashHtml(BRAND_NAME, bg, splashOpts), bg)
  const quietStart = winMode === 'background' || winMode === 'hidden'
  // Quiet test modes never start fullscreen (first-run fullscreen would cover the owner's screen and activate).
  if (quietStart) plan.fullscreen = false
  // Under any test window mode, start hidden then reveal through show()/showInactive so the focus log counts activations.
  const deferredShow = !!winMode
  const place = quietStart || testSize ? quietWindowPlacement(testSize ?? { width: plan.bounds.width, height: plan.bounds.height }) : { x: 0, y: 0 }
  handoffRevealPending = handoff !== null
  win = createAppWindow('editor', {
    ...(splash || deferredShow || handoff ? { show: false } : {}),
    ...plan.bounds,
    ...(testSize ? { ...testSize, ...place, useContentSize: true } : quietStart ? place : {}),
    minWidth: 1100,
    minHeight: 700,
    ...(plan.fullscreen ? { fullscreen: true } : {}),
    backgroundColor: windowBackground(),
    title: DISPLAY_TITLE,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      // Always off under test hooks (timers/rAF/audio must keep running while unfocused).
      ...(winMode ? { backgroundThrottling: false } : {}),
      // The preview's muted video elements and music start from app controls, not page gestures.
      autoplayPolicy: 'no-user-gesture-required'
    }
  })

  win.on('page-title-updated', (e) => e.preventDefault())
  handoffRevealPending = false
  if (handoff) {
    // Shown only once the first screen (the keypad when locked) is drawn; then the picker hides its window in the same moment.
    const editor = win
    const maximize = plan.maximize && !plan.fullscreen
    const locked = isLocked()
    let revealed = false
    const reveal = (): void => {
      if (revealed || editor.isDestroyed()) return
      revealed = true
      clearTimeout(fallback)
      if (winMode === 'hidden') return
      // maximize() also shows the window: one step, no restored-size frame first.
      if (maximize) editor.maximize()
      else if (winMode === 'background') editor.showInactive()
      else editor.show()
      if (handoff.shownPipe) void tellShown(handoff.shownPipe)
    }
    const fallback = setTimeout(reveal, 8000)
    editor.once('ready-to-show', () => {
      void editor.webContents
        .executeJavaScript(firstScreenDrawnScript(locked), true)
        .catch(() => {})
        .finally(reveal)
    })
    editor.once('closed', () => clearTimeout(fallback))
  }
  if (deferredShow && !splash && !handoff) {
    const editor = win
    editor.once('ready-to-show', () => {
      if (editor.isDestroyed() || winMode === 'hidden') return
      if (winMode === 'background') editor.showInactive()
      else editor.show()
    })
  }
  if (splash) {
    const editor = win
    let revealed = false
    const reveal = (): void => {
      if (revealed) return
      revealed = true
      clearTimeout(fallback)
      // Show the editor first; splash fade must never delay first paint.
      if (!editor.isDestroyed()) editor.show()
      closeSplashWindow(splash)
    }
    const fallback = setTimeout(reveal, 10000)
    editor.once('ready-to-show', reveal)
    editor.once('closed', reveal)
  }
  // After a picker hand-off the maximize happens at reveal (maximize() shows the window, so never before it is painted).
  if (plan.maximize && !plan.fullscreen && !handoff) win.maximize()
  trackEditor(win)
  // Fullscreen/maximize/focus changes reach the header (Exit fullscreen button, Restore look) without polling.
  win.on('enter-full-screen', tellWindowState)
  win.on('leave-full-screen', tellWindowState)
  win.on('maximize', tellWindowState)
  win.on('unmaximize', tellWindowState)
  win.on('focus', tellWindowState)
  win.on('blur', tellWindowState)
  win.on('minimize', () => {
    if (lockOnMinimizeEnabled()) lock()
  })
  // Every other window (the hidden text renderer, later pop-outs and monitors) goes with the editor, so none keeps
  // keys or the process alive after it.
  win.on('close', (e) => handleClose(e))
  win.on('close', () => void saveLayout())
  win.on('closed', closeOtherWindows)
  // The editor owns the project: if its page dies the app ends (last autosave on disk) and a waiting flush resolves.
  win.webContents.on('render-process-gone', (_e, d) => {
    logProcessGone('renderer', d)
    documentLifetime.resetEditor()
    flushed?.()
    if (d.reason === 'clean-exit') return
    closeOtherWindows()
    void shutDown().finally(() => app.quit())
  })
  win.webContents.once('did-finish-load', () => void sendPendingProject())
  // PQ-1 forced-crash check (unpackaged + MM_TEST_HOOKS only): proves a local report/log record per process.
  const forcedCrash = testCrashTarget(process.env, app.isPackaged)
  if (forcedCrash) {
    const wc = win.webContents
    wc.once('did-finish-load', () => {
      if (testPlantKey(process.env, app.isPackaged)) plantTestKey(app.getPath('userData'))
      diagLog()?.log('warn', 'main', 'forced-crash', undefined, { target: forcedCrash })
      setTimeout(() => (forcedCrash === 'renderer' ? wc.forcefullyCrashRenderer() : process.crash()), 1500)
    })
  }
  win.webContents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (mainFrame && !inPlace) documentLifetime.resetEditor()
  })

  // Internal Music Studio primitives gallery (SH-3): never in a packaged build or without the test hooks.
  // MM_TEST_GALLERY=audio opens Audio Device Setup (DAW-B2) the same way: the Music Studio has no entry point yet.
  const galleryView = testHooksOn(process.env, app.isPackaged) ? (galleryRequested(process.env) ? 'music-gallery' : process.env['MM_TEST_GALLERY'] === 'audio' ? 'audio-setup' : process.env['MM_TEST_GALLERY'] === 'ui' ? 'ui-gallery' : process.env['MM_TEST_GALLERY'] === 'live' && devLiveStudioFlag(process.env, app.isPackaged) ? 'live-studio' : '') : ''
  // Pseudo-locale for layout checks (PQ-3b): MM_LOCALE=en-XA, isolated unpackaged runs only.
  const uiLocale = resolveLocale(process.env, app.isPackaged)
  const search = [galleryView ? `view=${galleryView}` : '', uiLocale !== SOURCE_LOCALE ? `locale=${uiLocale}` : ''].filter(Boolean).join('&')
  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'] + (search ? `?${search}` : ''))
  else win.loadFile(path.join(__dirname, '../renderer/index.html'), search ? { search } : {})
}

/** Admin flag of this profile, read from the registry (cheap, sync). Legacy single-user mode is the owner. */
function modelCapabilities(): ReturnType<typeof capabilitiesFor> {
  const r = getRole()
  if (r.kind !== 'profile') return capabilitiesFor({ inProfile: false, picker: r.kind === 'picker', isAdmin: true })
  let isAdmin = false
  try {
    // A hidden profile is not in the visible list, so it is never an administrator here.
    isAdmin = new ProfileRegistry(profilesRoot).peekVisibleSync().some((v) => v.id === r.folderId && v.isAdmin)
  } catch {
    /* unreadable registry: no capability */
  }
  return capabilitiesFor({ inProfile: true, isAdmin })
}
const modelsRootPath = (): string => modelsRoot(modelsDefaultRoot(app.getPath('appData'), DATA_FOLDER))
const whisper = new WhisperHost({ prepare: createWhisperPrepare(modelsRootPath()) })
const syncWhisperFromStatus = async (): Promise<void> => {
  if (inDecoy() || isLocked()) {
    whisper.clear()
    return
  }
  const st = await models.status()
  await whisper.sync((id) => st.models.some((m) => m.id === id && m.state === 'installed'))
}
const models = new ModelManager({
  root: modelsRootPath(),
  entries: MODELS,
  caps: modelCapabilities,
  blocked: () => inDecoy() || isLocked(),
  onEvent: (kind) => {
    logSecurityEvent(kind)
    if (kind === 'model-verified' || kind === 'model-removed') void syncWhisperFromStatus()
  },
  beforeRemove: async () => {
    whisper.clear()
    await llama.stop().catch(() => {})
    await embedService.stop().catch(() => {})
    await trackService.stop().catch(() => {})
  },
  onProgress: (p: ModelsProgress) => {
    if (!inDecoy() && !isLocked()) broadcast('models:progress', p)
  }
})

/** Optional sound packs (SOUND-PACKS / REACH-03): local install + Loop browser feed; remote disabled. */
const soundPacks = new SoundPackService({
  defaultRoot: path.join(app.getPath('userData'), 'SoundLibrary'),
  rootConfigPath: path.join(app.getPath('userData'), 'sound-library-root.json'),
  pins: PRODUCTION_SOUND_PACK_PINS,
  blocked: () => (inDecoy() ? 'decoy' : isLocked() ? 'locked' : null),
  canManage: () => !isGuestRole() && getRole().kind !== 'picker',
  onProgress: (p) => {
    if (!inDecoy() && !isLocked()) broadcast('soundPacks:progress', p)
  },
  pickRoot: async () => {
    if (!win) return null
    const res = await dialog.showOpenDialog(win, {
      title: 'Choose sound library folder',
      properties: ['openDirectory', 'createDirectory']
    })
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]!
  },
  pickZip: async () => {
    if (!win) return null
    const res = await dialog.showOpenDialog(win, {
      title: 'Import sound pack zip',
      properties: ['openFile'],
      filters: [{ name: 'Sound pack', extensions: ['zip'] }]
    })
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]!
  }
})
void soundPacks.init().catch(() => {})

/** Assistant language-model server (plan L1a): started on demand by main only (L2), killed on lock, decoy, quit and after 120 s idle. */
const llama = new LlamaServer({
  prepare: createPrepare(modelsRootPath(), MODELS, async () => {
    const st = await models.status()
    return pickVariant((id) => st.models.some((m) => m.id === id && m.state === 'installed'))
  }),
  watchdog: (pid) => defaultWatchdog(pid),
  blocked: () => inDecoy() || isLocked() || !modelCapabilities().aiModels,
  onEvent: (kind) => logSecurityEvent(kind)
})

/** Assistant (one assistant, many chats): the model thread lives in memory; ended by lock, decoy, "New chat" and quit. Chats are stored by `chats` below. */
const assistant = new Assistant({
  endpoint: async () => {
    if (inDecoy() || isLocked() || !modelCapabilities().assistant) throw new Error('The assistant is not available.')
    return llama.start().catch(() => {
      throw new Error('The assistant could not start. Check that its model is installed.')
    })
  }
})

/**
 * Assistant chats: encrypted file in this profile's data folder (see chatStore.ts). Guests and decoy sessions keep them
 * in memory only; locked means unreadable (reads and writes throw, the handlers answer with a neutral failure).
 */
const chatFile = (): string => path.join(app.getPath('userData'), 'assistant-chats.bin')
const chats = new ChatStore({
  io: () => (isGuestRole() || inDecoy() ? null : fileIo({ file: chatFile(), key: getDataKeyHandle, encrypted: isEncrypted }))
})

/** Optional online assistant (plan L7): off by default, own key, exact text shown and confirmed for every request, never protected text. */
const cloud = new CloudClient({
  usable: async () => !inDecoy() && !isLocked() && modelCapabilities().assistant && (await ensureSettings())?.ai?.assistant !== false,
  enabled: async () => (await ensureSettings())?.ai?.cloud?.enabled === true,
  allowsProtected: async () => (await ensureSettings())?.ai?.allowProtected === true,
  routeTable: async () => (await ensureSettings())?.ai?.routing,
  consent: async (text, host) => {
    // The text is shown in full in a main-process dialog the page cannot script; Cancel is the default.
    // Never truncated: text longer than the dialog shows is not sent at all.
    if (text.length > CLOUD_DIALOG_MAX) return false
    const shown = text
    const r = await dialog.showMessageBox(win!, {
      type: 'question',
      title: 'Send to the online assistant?',
      message: `This exact text will be sent to ${host}. No videos, pictures or protected items are included.`,
      detail: shown,
      buttons: ['Cancel', 'Send'],
      defaultId: 0,
      cancelId: 0,
      noLink: true
    })
    return r.response === 1
  },
  log: (kind) => logSecurityEvent(kind)
})

async function assistantStatus(): Promise<AssistantStatus> {
  const caps = modelCapabilities()
  if (inDecoy() || isLocked() || !caps.assistant) return { state: 'unavailable', allowProtected: false, canManage: false }
  const settings = await ensureSettings()
  if (settings?.ai?.assistant === false) return { state: 'unavailable', allowProtected: false, canManage: false }
  const st = await models.status()
  const has = (id: string): boolean => st.models.some((m) => m.id === id && m.state === 'installed')
  const llmOk = st.models.some((m) => m.role === 'llm' && m.state === 'installed') && pickVariant(has) !== null
  return { state: llmOk ? 'ready' : 'not-installed', allowProtected: await aiAllowsProtected(), canManage: caps.aiModels }
}

/** Lock, decoy and quit: ends downloads, the conversation, the model server and the index worker. Safe to call repeatedly. */
function stopAiForLock(): void {
  models.cancelAll()
  soundPacks.cancelActive()
  whisper.clear()
  assistant.clear()
  chats.reset()
  cloud.cancel()
  void llama.stop()
  void embedService.stop()
  void trackService.stop()
  embedder.dropQueries()
  suggester.clear()
}

/** Index worker (plan E1): the embedding API for E2b/S1. Stopped on lock, decoy and quit; no channel reaches it yet. */
const embedService = createEmbedService({
  root: modelsRoot(modelsDefaultRoot(app.getPath('appData'), DATA_FOLDER)),
  blocked: () => inDecoy() || isLocked(),
  onEvent: (kind) => logSecurityEvent(kind)
})

/** Live auto-framing tracker: its own worker (never the CLIP one); stopped on lock, decoy, quit and model removal. */
const trackService = createTrackService({
  root: modelsRoot(modelsDefaultRoot(app.getPath('appData'), DATA_FOLDER)),
  blocked: () => inDecoy() || isLocked(),
  onDiag: (error) => diagLog()?.log('warn', 'main', 'live-track-error', undefined, { error })
})

/** Model-based indexing phase (plan E2b-1): only at the Smart level, only for a profile that may use the model. */
const embedder = new Embedder({
  api: embedService,
  src: assetSrc,
  isUnlocked: (d) => keyring.isUnlocked(d, 'area'),
  keyFor: (d) => keyring.handleFor(d, 'area'),
  model: () => MODELS.find((m) => m.id === CLIP_MODEL_ID) ?? null,
  enabled: () => settings?.indexing === 'smart' && modelCapabilities().aiModels && !inDecoy() && !isLocked()
})
setEmbedder(embedder)

/** Folder and title suggestions, automatic sorting and smart collections (plan S2). Works on open areas only. */
const suggester = new Suggester({
  key: () => {
    const m = MODELS.find((x) => x.id === CLIP_MODEL_ID)
    return m ? modelKey(m) : null
  },
  enabled: () => embedder.active && !inDecoy() && !isLocked(),
  isUnlocked: (d) => keyring.isUnlocked(d, 'area'),
  runOp: (op) => runOp(op),
  audit: (entry) => recordAudit(entry),
  sortSince: () => (inDecoy() || isLocked() ? null : (settings?.sortNewSince ?? null)),
  rank: (s, text) => embedder.search(s, text)
})
setSorter({
  note: (id) => suggester.noteNew(id),
  flush: async (s) => {
    const n = await suggester.autoSort(s)
    if (n) broadcast('library:sorted', n)
    return n
  }
})

let securitySurfaceOpen = false
/** Screen-capture protection (SEC-hardening-c cp2): recomputed on lock changes, option changes and protected unlocks. */
function refreshCaptureProtection(): void {
  const st = getSecurityState()
  setCaptureHidden(
    shouldHideFromCapture({
      forcedOff: captureForcedOff(process.env, app.isPackaged),
      hideFromCapture: st.hideFromCapture !== false,
      hideProtectedFromCapture: !!st.hideProtectedFromCapture,
      locked: st.locked,
      securitySurfaceOpen,
      protectedUnlocked: keyring.unlockedIds().length > 0
    }),
    BrowserWindow.getAllWindows()
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler =(e: IpcMainInvokeEvent, ...args: any[]) => unknown

function handle(channel: string, fn: Handler, allowWhenLocked = false): void {
  guardedHandle(channel, (e, ...args) => {
    if (inDecoy()) {
      if (channel === 'settings:get') return { ...defaultSettings(), setup: { ...initialSetup('existing'), status: 'done' as const } }
      const reply = DECOY_REPLIES[channel]
      if (reply) return reply(args)
    }
    if (!allowWhenLocked && isLocked()) throw new Error('Montage Maker is locked.')
    // A locked section (Security settings) hides its contents until it is opened with the PIN or password.
    if (channel.startsWith('library:') && sectionLocked('library')) {
      if (channel === 'library:snapshot') return null
      throw new Error('The Library is locked. Enter your PIN or password to open it.')
    }
    if (JOBS_HIDDEN.has(channel) && sectionLocked('jobs')) throw new Error('Jobs are locked. Enter your PIN or password to open them.')
    // The Library folder lives in the settings: they must be loaded before the first library call, or it resolves to the default folder
    // (the window can ask for the snapshot before settings:get has loaded them, so the chosen folder looked forgotten at every start).
    if (channel.startsWith('library:')) return ensureSettings().then(() => fn(e, ...args))
    return fn(e, ...args)
  })
}

const str = (v: unknown): string => String(v ?? '')

/** Job details that stay out of reach while the Jobs section is locked. */
const JOBS_HIDDEN = new Set(['jobs:outputs', 'jobs:problems', 'jobs:deletePlan', 'jobs:deleteOutputs', 'jobs:archive', 'jobs:archiveAllFinished', 'jobs:clearArchive', 'jobs:changeOutputDir'])
/** A job with no names, paths or messages: progress and controls only. */
const neutralJob = (j: JobSummary): JobSummary => ({
  id: j.id,
  type: j.type,
  title: 'Locked job',
  status: j.status,
  createdAt: j.createdAt,
  startedAt: j.startedAt,
  finishedAt: j.finishedAt,
  error: j.error ? 'Failed' : undefined,
  interrupted: j.interrupted,
  total: j.total,
  done: j.done,
  failed: j.failed,
  skipped: j.skipped,
  running: j.running,
  eta: j.eta,
  outputs: [],
  lockPaused: j.lockPaused
})

/** A Library destination as sent by the window (null: not added to the Library). */
function outputChoice(v: unknown): LibraryOutputChoice | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  return { folderId: typeof o['folderId'] === 'string' ? o['folderId'] : null, keepFile: o['keepFile'] !== false }
}

/** Split / Trim pieces go to the folder chosen in setup when the window didn't choose one. */
const splitDefaults = (s: SplitSettings, current: AppSettings): SplitSettings => (s.dir || !current.folders?.split ? s : { ...s, dir: current.folders.split })

/** A project's password record as sent back by the window. */
function projectRecord(v: unknown): DomainRecord {
  const r = v as DomainRecord | null
  if (!r || r.kind !== 'project' || !/^[0-9a-f]{32}$/.test(String(r.id)) || r.id === APP_DOMAIN || !r.wrap) throw new Error('This project has no password.')
  return r
}

/** The Export dialog's request, checked field by field (it comes from the renderer). */
function exportRequest(v: unknown): ExportRequest {
  const r = (v ?? {}) as Partial<ExportRequest>
  const scope = r.scope === 'range' || r.scope === 'panels' ? r.scope : 'full'
  const num = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, n) : 0)
  const sounds = ['both', 'music', 'panel', 'none'] as const
  return {
    scope,
    range: scope === 'range' && r.range ? { start: num(r.range.start), end: num(r.range.end) } : undefined,
    panels:
      scope === 'panels' && Array.isArray(r.panels)
        ? r.panels.slice(0, 64).map((p) => ({
            panel: Math.max(0, Math.floor(num(p?.panel))),
            sound: sounds.find((s) => s === p?.sound) ?? 'both',
            overlays: p?.overlays !== false
          }))
        : undefined,
    name: str(r.name).slice(0, 200),
    collision: r.collision === 'replace' ? 'replace' : 'number',
    split:
      scope === 'range' && r.split?.mode === 'equal'
        ? { mode: 'equal', count: Math.max(1, Math.min(MAX_PARTS, Math.floor(num(r.split.count)))), over: r.split.over === 'all' ? 'all' : 'range' }
        : undefined,
    versions: scope === 'full' ? cleanVersions(r.versions) : undefined,
    ...(r.j2k !== undefined ? { j2k: cleanJ2k(r.j2k) } : {}),
    ...(() => {
      const burnIn = r.burnIn !== undefined ? cleanBurnIn(r.burnIn) : null
      // M7: the watermark image is an ordinary picture file the user picked; protected / encrypted / other files are
      // never handed to FFmpeg (the picker refuses them too; this covers an old or crafted draft).
      const img = burnIn?.watermark.imagePath.trim() ?? ''
      if (burnIn && img && (!path.isAbsolute(img) || !isBurnInImagePath(img) || isProtectedPath(img))) burnIn.watermark.imagePath = ''
      return burnIn && burnInActive(burnIn) ? { burnIn } : {}
    })()
  }
}

function registerIpc(): void {
  handle('project:adopt', (event, request: unknown) => documentLifetime.adopt(event.sender.id, request))
  handle('settings:get', () => (isLocked() ? null : ensureSettings()), true)
  handle('settings:set', async (_e, incoming: AppSettings) => {
    // The Library folder / known list are only changed through library:* (the renderer's copy may be older).
    // The indexing level and "index protected items" are likewise only changed through their own channels.
    const next = {
      ...incoming,
      libraryDir: settings?.libraryDir,
      knownLibraries: settings?.knownLibraries ?? incoming.knownLibraries,
      preparation: settings?.preparation ?? incoming.preparation,
      indexing: settings?.indexing ?? incoming.indexing,
      indexProtected: settings?.indexProtected ?? incoming.indexProtected,
      sortNewSince: settings?.sortNewSince
    }
    // UQ-3 keymap: refuse corrupt maps; keep the stored map when the renderer omitted the field (App debounce race).
    // browserDownload: same race — preserve the last saved sticky download options when the patch omitted them.
    {
      const ui = { ...(incoming.ui ?? next.ui) }
      if (Object.prototype.hasOwnProperty.call(ui, 'keymap')) {
        const parsed = parseKeymapState(ui.keymap)
        if (parsed) ui.keymap = parsed
        else delete ui.keymap
      } else if (settings?.ui?.keymap) {
        ui.keymap = settings.ui.keymap
      }
      if (!Object.prototype.hasOwnProperty.call(ui, 'browserDownload') && settings?.ui?.browserDownload) {
        ui.browserDownload = settings.ui.browserDownload
      } else if (Object.prototype.hasOwnProperty.call(ui, 'browserDownload')) {
        const cleaned = cleanBrowserDownload(ui.browserDownload)
        if (cleaned) ui.browserDownload = cleaned
        else delete ui.browserDownload
      }
      next.ui = ui
    }
    // Only the known setup choices are kept (never anything typed into a password field).
    next.setup = normalizeSetup(incoming.setup, draftFrom(next, DEFAULT_AUTO_LOCK))
    next.background = normalizeBackground(incoming.background, isEncrypted())
    bgSettings = next.background
    settings = next
    await saveSettings(next)
    await updateWipeIndex({ outputDir: next.outputDir })
  })
  // Workspace pop-outs (D3.4). Editor-only: views can't invoke these (windows.ts), closing a window docks it.
  // PQ-1 cp3b: the calm "last time ended unexpectedly" notice. Read once per launch, then cleared; holds only a time.
  handle('diagnostics:previousRun', () => {
    const at = previousRun.previousCrashAt
    previousRun.previousCrashAt = null
    return at ? { endedUncleanly: true, startedAt: at } : null
  })
  // PQ-1 cp4: "Report a problem". The preview is built from the exact entries that the save then writes; nothing is sent.
  let bundleDraft: BundleEntry[] | null = null
  handle('diagnostics:bundlePreview', async (_e, raw: unknown) => {
    const dataDir = app.getPath('userData')
    // PQ-6 "Send feedback": optional note + workspace + explicit screenshot tick. Screenshots are taken only where crash dumps
    // are allowed (ordinary, unencrypted, non-profile data folder), so a protected profile can never put pixels in a bundle.
    let feedback: FeedbackInput | undefined
    if (raw && typeof raw === 'object' && typeof (raw as { note?: unknown }).note === 'string') {
      const o = raw as { note: string; workspace?: unknown; screenshot?: unknown }
      let screenshotPng: Buffer | null = null
      if (o.screenshot === true && crashDumpsAllowed(dataDir, getRole().kind) && win && !win.isDestroyed()) {
        try { screenshotPng = (await win.webContents.capturePage()).toPNG() } catch { screenshotPng = null }
      }
      feedback = { note: o.note, workspace: typeof o.workspace === 'string' ? o.workspace : '', screenshotPng }
    }
    const logs = diagLog()?.files() ?? []
    // The audio service's content-free native crash records (code + module+offset only) travel as text like logs, in any profile.
    try {
      const ld = path.join(dataDir, 'logs')
      for (const f of readdirSync(ld)) if (/^native-crash-\d+-\d+\.txt$/.test(f)) logs.push(path.join(ld, f))
    } catch { /* none */ }
    let dumps: string[] = []
    if (crashDumpsAllowed(dataDir, getRole().kind)) {
      try {
        dumps = readdirSync(app.getPath('crashDumps')).filter((f) => f.endsWith('.dmp')).map((f) => path.join(app.getPath('crashDumps'), f))
      } catch { /* no dumps */ }
    }
    bundleDraft = buildBundleEntries({
      versions: { app: app.getVersion(), channel: CHANNEL, electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node, platform: process.platform, arch: process.arch, os: os.release() },
      hardware: getHardware(),
      logFiles: logs,
      dumpFiles: dumps,
      feedback
    })
    return bundlePreview(bundleDraft)
  })
  handle('diagnostics:bundleSave', async () => {
    if (!bundleDraft) throw new Error('Review the report first.')
    const hooked = testBundleSavePath(process.env, app.isPackaged)
    if (hooked) { await writeFile(hooked, zipEntries(bundleDraft)); return hooked }
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save the diagnostics report',
      defaultPath: path.join(app.getPath('documents'), 'Montage Maker diagnostics.zip'),
      filters: [{ name: 'Zip file', extensions: ['zip'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, zipEntries(bundleDraft))
    return res.filePath
  })
  handle('workspace:popOut',(_e, panel: unknown) => popOut(panel))
  handle('workspace:dock', (_e, panel: unknown) => dock(panel))
  // Status strip (SU-2): summed CPU ticks and free bytes of the drive holding the app data. Numbers only; refused while locked.
  handle('system:stats', async (): Promise<SystemStats> => {
    let idle = 0
    let total = 0
    for (const c of os.cpus()) {
      const t = c.times
      idle += t.idle
      total += t.user + t.nice + t.sys + t.idle + t.irq
    }
    let diskFreeBytes: number | null = null
    try {
      const s = await statfs(app.getPath('userData'))
      diskFreeBytes = Number(s.bavail) * Number(s.bsize)
    } catch {
      diskFreeBytes = null
    }
    return { cpu: { idle, total }, diskFreeBytes }
  })
  handle('window:info', (): WindowInfo => ({ ...windowState(), channel: CHANNEL, platform: process.platform, integrated: integratedChrome('editor') }), true)
  handle(
    'window:fullscreen',
    (e) => {
      // The editor window only; a pop-out's request is refused by the role table, and this checks the sender again.
      if (!win || win.isDestroyed() || e.sender !== win.webContents) return false
      win.setFullScreen(!win.isFullScreen())
      return true
    },
    true
  )
  // The header scales with the interface zoom; the native caption buttons do not, so their height follows it.
  handle(
    'window:zoom',
    (e, factor: unknown) => {
      if (!win || win.isDestroyed() || e.sender !== win.webContents || typeof factor !== 'number' || !integratedChrome('editor')) return false
      const c = chromeOptions('editor', process.platform, parseChromeMode(process.env['MM_CHROME']), factor).titleBarOverlay
      if (!c) return false
      win.setTitleBarOverlay({ height: c.height, ...overlayColors() })
      return true
    },
    true
  )
  // Appearance (UI-1): the editor sends its profile's choice; locked or decoy sessions get the neutral default. Views read it.
  handle('appearance:apply', (_e, raw: unknown) => applyAppearance(raw, !isLocked() && !inDecoy()), true)
  handle('appearance:get', () => getAppearance(), true)
  handle('workspace:focus', (_e, panel: unknown) => focusWindow(panel))
  handle('workspace:dockAll', () => {
    closeMonitors()
    dockAll()
  })
  handle('workspace:reset', () => {
    closeMonitors()
    return resetWorkspace()
  })
  handle('workspace:arrange', () => arrangeWindows())
  handle('workspace:resetPositions', () => resetPositions())
  handle('workspace:state', () => detachedPanels())
  // Workspace presets (W3): the editor renderer only; each call is refused while locked, a decoy session has its own in-memory list.
  handle('workspace:presets', async () => (await ensurePresets(), listPresets()))
  handle('workspace:presetSave', async (_e, input: unknown) => (await ensurePresets(), savePreset((input ?? {}) as PresetSaveInput)))
  handle('workspace:presetRename', async (_e, id: unknown, name: unknown) => (await ensurePresets(), renamePresetById(id, name)))
  handle('workspace:presetDelete', async (_e, id: unknown) => (await ensurePresets(), deletePresetById(id)))
  handle('workspace:presetApply', async (_e, id: unknown, assistantAllowed: unknown) => (await ensurePresets(), applyPreset(id, assistantAllowed === true)))
  handle('workspace:projectLoaded', (_e, open: unknown) => {
    closeMonitors() // the panels of the previous project are gone
    wakeBrowser() // extra Browser windows from the last run (only the first load of a run does anything)
    return projectLoaded(open === true)
  })
  // Panel monitors (D3.5): editor-only; a monitor can't open or close windows.
  handle('monitor:open', (_e, ref: unknown, closeId?: unknown) => openMonitor(ref, closeId))
  handle('monitor:close', (_e, id: unknown) => closeMonitor(id))
  handle('monitor:state', () => openMonitors())
  // Detached media player (MP-1): the editor hands it a queue; the window reads it back, probes plain files, and is destroyed on lock.
  handle('player:detach', (_e, q: unknown) => openPlayerWindow(q))
  handle('player:take', () => takePlayerQueue())
  handle('player:probe', (_e, file: unknown) => probeForPlayer(file))
  // Audio / subtitle tracks (MP-3): plain files only; the detached window may ask only about its own queue.
  handle('player:tracks', (e, file: unknown) => playerTracks(file, e.sender.id === registry.editorId()))
  handle('player:audioTrack', (e, file: unknown, index: unknown) => playerAudioTrack(file, index, e.sender.id === registry.editorId()))
  handle('player:loudness', (e, file: unknown) => playerLoudness(file, e.sender.id === registry.editorId()))
  handle('player:loudnessCancel', () => cancelLoudness())
  handle('player:resetWindow', () => resetPlayerWindow())
  handle('player:subtitle',(e, file: unknown, id: unknown) => playerSubtitle(file, id, e.sender.id === registry.editorId()))
  handle('player:enqueue', (_e, items: unknown, where: unknown) => enqueueInPlayerWindow(items, where))
  handle('player:sync', (_e, q: unknown) => syncPlayerQueue(q))
  // Editing actions (MP-2): the detached player asks, the editor window runs them and answers.
  handle('player:act', (e, req: unknown) => requestPlayerAction(req, e.sender.id))
  handle('player:actDone', (_e, id: unknown, result: unknown) => playerActionDone(id, result))
  handle('setup:checkFolder', (_e, dir: string) => checkFolder(str(dir)))
  handle('demo:prepare', () => prepareDemo())
  handle('setup:pickFolder', async (_e, title: string, current: string | null) => {
    const res = await dialog.showOpenDialog(win!, {
      title: str(title).slice(0, 200),
      ...(current ? { defaultPath: str(current) } : {}),
      properties: ['openDirectory', 'createDirectory']
    })
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
  })
  handle('setup:info', () => ({ workDir: workRoot(), documents: app.getPath('documents'), libraryDir: libraryDir() }))
  handle('settings:chooseOutputDir', async () => {
    const current = (await ensureSettings()) ?? defaultSettings()
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose output folder',
      defaultPath: current.outputDir,
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    settings = { ...current, outputDir: res.filePaths[0] }
    await saveSettings(settings)
    await updateWipeIndex({ outputDir: settings.outputDir })
    return settings.outputDir
  })

  const sessionFrom = async (read: SessionRead | null): Promise<SessionData | LockedSession | null> => {
    if (!read) return null
    if ('locked' in read) return { lockedProject: { recovery: !!read.locked.recovery } }
    const current = (await ensureSettings()) ?? defaultSettings()
    const session = normalizeSession(read.raw, current.render)
    // The next autosave rewrites it in the new format; keep the old one first.
    if (!read.protection && (read.raw as { version?: number }).version !== session?.version) await backupAppFile('session')
    if (session && read.protection) openProjectJobs(read.protection.id)
    if (session) setRecordingProjectDomain(read.protection?.id ?? null)
    return session && { ...session, protection: read.protection }
  }
  handle('session:get', async () => sessionFrom(await readSession()))
  handle('session:unlock', (_e, password: unknown) => wipingSecrets([password], async () => {
    const read = await unlockSession(secretArg(password))
    return read && !('locked' in read) ? sessionFrom(read) : { error: 'That password isn’t right.' }
  }))
  handle('session:recover', (_e, recoveryKey: string, next: unknown) => wipingSecrets([next], async () => {
    const read = await recoverSession(str(recoveryKey), secretArg(next))
    return read ? sessionFrom(read) : { error: 'That recovery key isn’t right.' }
  }))
  handle('session:set', async (_e, data: SessionData) => {
    await writeSession(data)
    setRecordingProjectDomain(data.protection?.id ?? null)
    const p = data.project
    await updateWipeIndex({ media: [...p.media.map((m) => m.path), ...p.audio.map((a) => a.path)] })
  })

  // The display name is shown on the home page before unlock; changing it needs the app unlocked.
  handle('profile:get', () => getProfile(), true)
  // Models (AI plan 2.3/2.4): the folder is machine-wide; downloading and removing need the owner/administrator capability.
  handle('models:status', () => models.status())
  handle('models:download', (_e, id: unknown) => models.download(id))
  handle('models:cancel', (_e, id: unknown) => models.cancel(id))
  handle('models:remove', (_e, id: unknown) => models.remove(id))
  // LA-1 opt-in local runtime probes (loopback only via classifyLocalEndpoint). Never auto-scan.
  handle('localRuntime:discover', (_e, opts: unknown) => {
    if (inDecoy() || isLocked()) {
      const msg = 'Local runtime discovery is not available.'
      return {
        ollama: { ok: false as const, kind: 'ollama' as const, code: 'blocked' as const, message: msg },
        lmstudio: { ok: false as const, kind: 'lmstudio' as const, code: 'blocked' as const, message: msg }
      }
    }
    const o = opts && typeof opts === 'object' ? (opts as Record<string, unknown>) : {}
    return discoverLocalRuntimes({ optIn: o['optIn'] === true })
  })
  handle('localRuntime:test', (_e, opts: unknown) => {
    if (inDecoy() || isLocked()) {
      return { ok: false as const, kind: 'ollama' as const, code: 'blocked' as const, message: 'Local runtime test is not available.' }
    }
    const o = opts && typeof opts === 'object' ? (opts as Record<string, unknown>) : {}
    const kind = o['kind'] === 'lmstudio' || o['kind'] === 'ollama' ? (o['kind'] as LocalRuntimeKind) : null
    if (!kind) {
      return { ok: false as const, kind: 'ollama' as const, code: 'blocked' as const, message: 'Choose Ollama or LM Studio.' }
    }
    const baseUrl = typeof o['baseUrl'] === 'string' ? o['baseUrl'] : undefined
    return testLocalRuntimeConnection(kind, { optIn: o['optIn'] === true, ...(baseUrl ? { baseUrl } : {}) })
  })
  handle('localRuntime:builtinSnapshot', () => {
    if (inDecoy() || isLocked()) return builtinLlamaSnapshot({ running: false, endpoint: null })
    return builtinLlamaSnapshot(llama)
  })
  // Sound packs (REACH-03): list/listLoops feed the Loop browser; install is local-zip only (empty pins → unknown-pack).
  handle('soundPacks:list', () => soundPacks.list())
  handle('soundPacks:listLoops', () => soundPacks.listLoops())
  handle('soundPacks:setRoot', () => soundPacks.setRoot())
  handle('soundPacks:install', (_e, packId: unknown) => soundPacks.install(packId))
  handle('soundPacks:cancel', () => soundPacks.cancel())
  handle('soundPacks:verify', (_e, packId: unknown) => soundPacks.verify(packId))
  handle('soundPacks:remove', (_e, packId: unknown, confirmed: unknown) => soundPacks.remove(packId, confirmed))
  handle('profile:set', (_e, patch: unknown) => {
    if (isGuestRole()) throw new Error('A guest session cannot change profile settings.')
    return setProfile(patch)
  })
  // Stub entry for the lazy adoption (plan section 7): only the legacy role can set profiles up; takes effect at the next start.
  handle('profile:setup', async () => {
    if (getRole().kind !== 'legacy') return { ok: false, error: 'Profiles are already set up.' }
    if (!mayProbeRegistry) return { ok: false, error: 'Profiles cannot be set up in a test run.' }
    return migrate({ dataDir: app.getPath('userData'), root: profilesRoot, inUse: async () => (await runRegistry.others()).length > 0 })
  })
  // Sign-out (plan 4.1): only a profile process has anything to sign out of.
  handle('profile:signOutInfo', () => ({ available: getRole().kind === 'profile', work: runningWork(), guest: isGuestRole() }))
  handle('profile:signOut', async (_e, choice: unknown, acknowledged: unknown) => {
    if (getRole().kind !== 'profile') return { ok: false, error: 'Sign-out is available once profiles are set up.' }
    lifetimeEnding = true; await invalidateAfterMidiFlush()
    // A guest never keeps anything running: its jobs end with the session and its folder is wiped (shutDown schedules that).
    const act = signOutAction(runningWork(), isGuestRole() ? 'pause' : choice === 'keep' ? 'keep' : 'pause', acknowledged === true)
    opsApprovals.clear()
    if (act.pauseAndLock) {
      // The ordinary shutdown: keys dropped, jobs saved and stopped, staging removed. The picker starts once that is done.
      await shutDown('logout').catch(() => {})
      await startPickerInPlace(win ?? null)
      app.quit()
      return { ok: true, lingering: false }
    }
    await stopRecordingSafely('logout')
    setHomePreviewBlocked(false)
    await beginLinger()
    startPickerProcess()
    return { ok: true, lingering: true }
  })
  // Profile Manager (plan P8): profile role only; admin operations are confirmed with the actor's own credential first.
  const manager = (): { m: ProfileManager; me: string } | null => {
    const r = getRole()
    // A guest sees and manages no profiles at all.
    if (r.kind !== 'profile' || r.guest) return null
    return { me: r.folderId, m: new ProfileManager({ registry: new ProfileRegistry(profilesRoot), defaultParent: path.join(profilesRoot, 'profiles'), isLive: (id) => isAlive(guardName(id)) }) }
  }
  const confirmed = async (auth: unknown, needLock: boolean): Promise<string | null> => {
    return wipingSecrets([auth], async () => {
      if (getSecurityState().mode === 'off') return needLock ? 'Set a PIN or password first (Security): there is nothing to confirm with.' : null
      return (await verifyAuth(secretArg(auth))) ? null : 'That PIN or password isn’t right.'
    })
  }
  const noManager = { ok: false as const, error: 'Profiles are not set up.' }
  handle('profiles:list', async () => {
    const x = manager()
    // A hidden profile's manager shows nothing about other profiles.
    if (x && (await readPrivacy(app.getPath('userData'))).hidden) return { available: true, rows: [], hasLock: getSecurityState().mode !== 'off', hidden: true, accounts: null }
    if (!x) return { available: false, rows: [], hasLock: false, accounts: null }
    const rows = await x.m.list(x.me)
    // The account settings are for administrators only; other profiles never see them.
    return { available: true, rows, hasLock: getSecurityState().mode !== 'off', accounts: rows.some((r) => r.isSelf && r.isAdmin) ? await x.m.accountSettings() : null }
  })
  // Accounts: what the Home page's "Add account" does for this process, and the admin settings behind it.
  handle('profiles:accountInfo', async () => {
    const r = getRole()
    const x = manager()
    const settings = await readAccountSettings(profilesRoot)
    const isAdmin = !!x && new ProfileRegistry(profilesRoot).peekVisibleSync().some((v) => v.id === x.me && v.isAdmin)
    const hidden = !!x && (await readPrivacy(app.getPath('userData'))).hidden
    const mode = hidden ? 'none' : addAccountMode({ role: r.kind === 'picker' ? 'picker' : r.kind, guest: isGuestRole(), isAdmin, selfSignup: settings.selfSignup })
    return { mode, isAdmin: mode !== 'none' && isAdmin, guestEnabled: settings.guest && !hidden && !isGuestRole() && r.kind === 'profile' }
  }, true)
  // Login / lock screen tiles: read-only, no arguments, only {id, displayName, avatar, protected} of LISTED profiles.
  // A hidden profile (and a guest) gets an empty list, so it learns nothing about the others; hidden entries are not in the visible list at all.
  handle('profiles:chooser', async () => {
    const x = manager()
    if (!x || (await readPrivacy(app.getPath('userData'))).hidden) return { self: null, tiles: [] }
    const tiles = chooserTiles(await new ProfileRegistry(profilesRoot).peekVisible(), x.me, getSecurityState().mode !== 'off', Date.now())
    return { self: x.me, tiles }
  }, true)
  // Another tile chosen on the lock screen: ends this session the ordinary way and opens the picker. Refused while work is running
  // (the signed-in "Sign out" asks what to do with it); nothing is unlocked or revealed by this.
  handle('profiles:switchFromLock', async () => {
    if (getRole().kind !== 'profile' || isGuestRole()) return { ok: false, error: 'Switching is available once profiles are set up.' }
    if (runningWork() !== 'none') return { ok: false, error: 'Work is still running in this profile. Unlock it and use Sign out to choose what happens to it.' }
    lifetimeEnding = true; await invalidateAfterMidiFlush()
    opsApprovals.clear()
    await shutDown('logout').catch(() => {})
    // The picker opens where this window is; this window goes once the picker's is up (no visible window swap).
    await startPickerInPlace(win ?? null)
    app.quit()
    return { ok: true }
  }, true)
  // The Guest tile on the lock screen / Home: same shape as switchFromLock (no arguments, refused while work runs, nothing revealed),
  // but the next process is a fresh guest session started by the existing picker launch path. Hidden profiles and guests are refused.
  handle('profiles:guestFromLock', async () => {
    if (getRole().kind !== 'profile' || isGuestRole()) return { ok: false, error: 'Guest sessions are available once profiles are set up.' }
    if ((await readPrivacy(app.getPath('userData'))).hidden || !(await readAccountSettings(profilesRoot)).guest) return { ok: false, error: 'Guest sessions are not available.' }
    if (runningWork() !== 'none') return { ok: false, error: 'Work is still running in this profile. Unlock it and use Sign out to choose what happens to it.' }
    lifetimeEnding = true; await invalidateAfterMidiFlush()
    opsApprovals.clear()
    await shutDown('logout').catch(() => {})
    const started = await startGuestSession({ root: profilesRoot, prefsDir: app.getPath('userData'), guard: guardName, liveProfiles: () => runRegistry.liveProfiles(), projectPath: null }).catch(() => false)
    if (!started) startPickerProcess()
    app.quit()
    return { ok: true }
  }, true)
  handle('profiles:setAccountSettings', async (_e, patch: unknown, auth: unknown) => {
    const x = manager()
    if (!x) return noManager
    const bad = await confirmed(auth, false)
    if (bad) return { ok: false, error: bad }
    return x.m.setAccountSettings(x.me, patch)
  })
  handle('profiles:selfSignup', async (_e, name: unknown) => {
    const x = manager()
    if (!x) return noManager
    if ((await readPrivacy(app.getPath('userData'))).hidden) return { ok: false as const, error: 'Only an administrator can add accounts.' }
    return x.m.selfSignup({ displayName: name })
  })
  // The picker's "+ Add account" (administrator approval) hands the administrator over with an intent; the renderer takes it once, after unlocking.
  handle('profile:takeIntent', () => {
    const i = pendingIntent
    pendingIntent = null
    return i
  })
  handle('profiles:create', async (_e, input: unknown, auth: unknown) => {
    const x = manager()
    if (!x) return noManager
    const bad = await confirmed(auth, true)
    if (bad) return { ok: false, error: bad }
    const i = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    return x.m.create(x.me, { displayName: i['displayName'], username: i['username'], avatar: i['avatar'], parent: i['parent'] }, getSecurityState().mode !== 'off')
  })
  handle('profiles:rename', async (_e, id: unknown, name: unknown) => {
    const x = manager()
    return x ? x.m.rename(x.me, str(id), name) : noManager
  })
  handle('profiles:setAvatar', async (_e, id: unknown, avatar: unknown) => {
    const x = manager()
    return x ? x.m.setAvatar(x.me, str(id), typeof avatar === 'string' ? avatar : null) : noManager
  })
  handle('profiles:setUsername', async (_e, username: unknown) => {
    const x = manager()
    return x ? x.m.setUsername(x.me, typeof username === 'string' ? username : null) : noManager
  })
  handle('profiles:setAdmin', async (_e, id: unknown, on: unknown, auth: unknown) => {
    const x = manager()
    if (!x) return noManager
    const bad = await confirmed(auth, true)
    if (bad) return { ok: false, error: bad }
    return x.m.setAdmin(x.me, str(id), on === true)
  })
  handle('profiles:remove', async (_e, id: unknown, typed: unknown, auth: unknown) => {
    const x = manager()
    if (!x) return noManager
    const bad = await confirmed(auth, true)
    if (bad) return { ok: false, error: bad }
    return x.m.removeOther(x.me, str(id), typed)
  })
  // Visibility and privacy (plan P10).
  const myFolder = (): string => app.getPath('userData')
  const applyPrivacy = async (): Promise<void> => {
    const p = await readPrivacy(myFolder())
    setPrivacyMode({ quiet: p.hidden, neutral: p.noNamesInNotifications })
  }
  const markHiddenPossible = async (): Promise<void> => {
    const dir = pickerUserData(profilesRoot)
    await writePickerPrefs(dir, { ...(await readPickerPrefs(dir)), hiddenPossible: true, openAutomatically: false }).catch(() => {})
  }
  handle('profiles:privacyGet', async () => {
    if (getRole().kind !== 'profile' || isGuestRole()) return { available: false }
    const s = getSecurityState()
    const all = new ProfileRegistry(profilesRoot).peekVisibleSync()
    const me = all.find((p) => p.id === (getRole() as { folderId: string }).folderId)
    return { available: true, options: await readPrivacy(myFolder()), lockMode: s.mode, encrypted: s.encrypted, visibility: me?.visibility ?? null, visibleDays: me?.visibleDays ?? 7, hasUsername: !!me?.usernameHash, isAdopted: me ? !folderDeletable(me) : false, listedNow: me ? listedNow(me, Date.now()) : true }
  })
  handle('profiles:privacySet', async (_e, key: unknown, on: unknown) => {
    if (getRole().kind !== 'profile') return noManager
    const s = getSecurityState()
    const cur = await readPrivacy(myFolder())
    const r = changePrivacy(cur, str(key) as PrivacyKey, on === true, { lockMode: s.mode, encrypted: s.encrypted })
    if (!r.ok) return r
    await writePrivacy(myFolder(), r.next)
    await applyPrivacy()
    return { ok: true as const }
  })
  handle('profiles:setVisibility', async (_e, visibility: unknown, days: unknown) => {
    const x = manager()
    return x ? x.m.setVisibility(x.me, visibility, days) : noManager
  })
  handle('profiles:createHidden', (_e, input: unknown, auth: unknown) => {
    const i = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    return wipingSecrets([i['password'], auth], async () => {
      const x = manager()
      if (!x) return noManager
      const bad = await confirmed(auth, true)
      if (bad) return { ok: false, error: bad }
      const r = await x.m.createHidden(x.me, { displayName: i['displayName'], username: i['username'], password: i['password'] }, getSecurityState().mode !== 'off')
      // The picker must from now on keep its window available to type a username.
      if (r.ok) await markHiddenPossible()
      return r
    })
  })
  handle('profiles:makeHidden', (_e, username: unknown, password: unknown, auth: unknown) => wipingSecrets([password, auth], async () => {
    const x = manager()
    if (!x) return noManager
    const bad = await confirmed(auth, true)
    if (bad) return { ok: false, error: bad }
    const s = getSecurityState()
    const me = (await new ProfileRegistry(profilesRoot).peekVisible()).find((p) => p.id === x.me)
    const st = await ensureSettings()
    const inside = !me || dataPathsOk(myFolder(), me.displayName, [st?.libraryDir, st?.outputDir])
    const r = await x.m.makeHidden(x.me, username, password, { lockMode: s.mode, encrypted: s.encrypted, dataInside: inside })
    if (r.ok) {
      await markHiddenPossible()
      await applyPrivacy()
    }
    return r
  }))
  handle('profiles:makeVisible', (_e, username: unknown, password: unknown) => wipingSecrets([password], async () => {
    const x = manager()
    if (!x) return noManager
    const r = await x.m.makeVisible(x.me, username, password)
    if (r.ok) await applyPrivacy()
    return r
  }))
  handle('profiles:deleteHiddenSelf', (_e, username: unknown, password: unknown) => wipingSecrets([password], async () => {
    const x = manager()
    if (!x) return noManager
    const r = await x.m.deleteHiddenSelf(x.me, username, password)
    if (r.ok) {
      await shutDown().catch(() => {})
      startPickerProcess()
      app.quit()
    }
    return r
  }))
  if (getRole().kind === 'profile') void applyPrivacy()
  handle('profiles:deleteSelf', async (_e, auth: unknown) => {
    const x = manager()
    if (!x) return noManager
    const bad = await confirmed(auth, false)
    if (bad) return { ok: false, error: bad }
    const r = await x.m.deleteSelf(x.me)
    if (r.ok) {
      // This profile is gone from the list: shut down as for a sign-out, then the folder is removed by the next start.
      await shutDown().catch(() => {})
      startPickerProcess()
      app.quit()
    }
    return r
  })
  handle('security:get', () => getSecurityState(), true)
  handle('security:diskEncryption', () => diskEncryptionStatus(), true)
  // Opens the fixed Windows settings page only (never a renderer-supplied URL); the app changes nothing itself.
  handle('security:openDiskEncryptionSettings', () => shell.openExternal(DISK_ENCRYPTION_SETTINGS_URI).then(() => true, () => false), true)
  // A PIN/password arrives as bytes (raw UTF-8); unlock() wipes that copy when the attempt ends. Text is still accepted for answers and the recovery key.
  handle('security:unlock', (_e, method: UnlockMethod, secret: string | string[] | Uint8Array) => unlock(method, secret), true)
  handle(
    'security:lock',
    async () => {
      if (await confirmLock()) await lockAfterFlush()
    },
    true
  )
  // D11 background work: state, hide to the tray (optionally locking), and the one-time "when everything finishes" choice.
  handle('bg:state', () => ({ ...backgroundState(), tray: true }))
  handle('bg:hide', async (_e, alsoLock: unknown) => {
    if (alsoLock === true && lockConfigured() && !(await confirmLock())) return { ok: false, reason: 'Locking was cancelled.' }
    const r = hideApp()
    if (r.ok && alsoLock === true) await lockAfterFlush()
    return r
  })
  handle('bg:arm', (_e, action: unknown) => arm(action === 'quit' || action === 'sleep' ? action : 'nothing'))
  handle('security:activity', () => noteActivity(), true)
  handle('security:loadRecoveryKeyFile', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Load recovery key file',
      properties: ['openFile'],
      filters: [{ name: 'Recovery key', extensions: ['txt'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const text = await readFile(res.filePaths[0], 'utf8').catch(() => '')
    return /([0-9A-Z]{4}-){6}[0-9A-Z]{4}/i.exec(text)?.[0] ?? null
  }, true)
  // setPrimary is allowed during the forced reset after a recovery unlock.
  // Privacy options of the profile (plan P10) can forbid a PIN, no lock, or plain app files.
  const privacyRefusal = async (change: Parameters<typeof securityRefusal>[1]): Promise<{ ok: false; error: string } | null> => {
    // A guest session has no app lock and no encryption: nothing in it outlives the session, and nobody else can open it.
    if (isGuestRole()) return { ok: false, error: 'A guest session has no app lock or encryption. Nothing in it is kept.' }
    if (getRole().kind !== 'profile') return null
    const bad = securityRefusal(await readPrivacy(app.getPath('userData')), change)
    return bad ? { ok: false, error: bad } : null
  }
  // Every `auth`/new secret below arrives as bytes (or text from older callers) and is zeroed on every path.
  handle('security:setPrimary', (_e, auth: unknown, mode: LockMode, secret: unknown) => wipingSecrets([auth, secret], async () => {
    const refusal = await privacyRefusal({ kind: 'lock', mode })
    if (refusal) return refusal
    const change = async () => {
      if (mode === 'off' && getDataKeyHandle() &&await domainOwnsAudio(APP_DOMAIN)) return { ok: false as const, error: 'The app lock still protects encrypted recordings or mixes. Keep the lock so their key is not lost. Removing audio protection needs a verified copy workflow that is not available yet.' }
      return setPrimary(secretArg(auth), mode, secretArg(secret))
    }
    if (mode !== 'off') return change()
    const transition = documentLifetime.beginProtectionChange()
    try { return await serializeAudioProtection(() => withIdleRecording(change)) }
    finally { documentLifetime.finishProtectionChange(transition, { ok: false }) }
  }), true)
  handle('security:setMaster', (_e, auth: unknown, value: unknown) => wipingSecrets([auth, value], async () =>
    (isGuestRole() ? { ok: false as const, error: 'A guest session has no app lock.' } : null) ?? setMaster(secretArg(auth), secretArgOrNull(value))))
  handle('security:newRecoveryKey', (_e, auth: unknown) => wipingSecrets([auth], () => newRecoveryKey(secretArg(auth))))
  handle('security:removeRecoveryKey', (_e, auth: unknown) => wipingSecrets([auth], () => removeRecoveryKey(secretArg(auth))))
  handle('security:saveRecoveryKey', async (_e, key: string) => {
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save recovery key',
      defaultPath: path.join(app.getPath('documents'), 'Montage Maker Recovery Key.txt'),
      filters: [{ name: 'Text file', extensions: ['txt'] }]
    })
    if (res.canceled || !res.filePath) return null
    const body = [
      'Montage Maker recovery key',
      '',
      str(key),
      '',
      'Use this on the lock screen (Sign in a different way > Recovery key) if you lose your PIN or password.',
      'Keep it somewhere safe and private: anyone with this key can unlock Montage Maker on this computer.',
      `Created ${new Date().toLocaleString()}`
    ].join('\r\n')
    await writeFile(res.filePath, body, 'utf8')
    return res.filePath
  })
  handle('security:setQuestions', (_e, auth: unknown, prompts: string[] | null, answers: string[]) =>
    wipingSecrets([auth], () => setQuestions(secretArg(auth), prompts, (answers ?? []).map(str)))
  )
  // The editor reports whether the Security settings are showing (they are hidden from screen capture while open).
  handle('security:captureSurface', (_e, open: unknown) => {
    securitySurfaceOpen = open === true && !isLocked()
    refreshCaptureProtection()
  }, true)
  handle('security:setOptions', async (_e, opts: SecurityOptions) => {
    await setOptions(opts)
    refreshCaptureProtection()
    setProtectedClipboardPrefs({
      clearAfterMs: Math.round((opts.protectedClipboardClearSeconds ?? 60) * 1000),
      blockCopy: !!opts.blockProtectedCopy
    })
  })
  handle('security:setPolicy', (_e, auth: unknown, policy: RetryPolicy, confirm: string) =>
    wipingSecrets([auth], () => setPolicy(secretArg(auth), policy, str(confirm)))
  )
  handle('security:unlockSettings', (_e, auth: unknown) => wipingSecrets([auth], () => unlockSettings(secretArg(auth))))
  handle('security:setAccess', (_e, auth: unknown, next: AccessSettings) => wipingSecrets([auth], () => setAccess(secretArg(auth), next)))
  handle('security:setDecoy', (_e, auth: unknown, which: 'primary' | 'password', secret: unknown) =>
    wipingSecrets([auth, secret], () => setDecoy(secretArg(auth), which === 'password' ? 'password' : 'primary', secretArgOrNull(secret)))
  )
  handle('security:openSection', (_e, name: SectionName, auth: unknown) => wipingSecrets([auth], () => openSection(name === 'jobs' ? 'jobs' : 'library', secretArg(auth))))
  handle('security:closeSection', (_e, name: SectionName) => closeSection(name === 'jobs' ? 'jobs' : 'library'))
  handle('security:log', (_e, auth: unknown) => wipingSecrets([auth], () => getSecurityLog(secretArg(auth))))
  handle('security:clearLog', (_e, auth: unknown) => wipingSecrets([auth], () => clearSecurityLog(secretArg(auth))))
  handle('security:dismissAlert', () => dismissAlert())
  handle('security:ackClose', () => ackCloseProject())
  handle('security:setEncrypted', (_e, auth: unknown, on: boolean) => wipingSecrets([auth], async () => {
    const refusal = await privacyRefusal({ kind: 'encrypt', on: !!on })
    if (refusal) return refusal
    const transition = documentLifetime.beginProtectionChange()
    try {
      const result = await serializeAudioProtection(() => withIdleRecording(() => setEncrypted(secretArg(auth), !!on)))
      if (result.ok && on) void readWipeIndex().then((index) => queueProfileAudioProtection(index.projects)).catch(() => {})
      return result
    } finally { documentLifetime.finishProtectionChange(transition, { ok: false }) } // Effective app scope is rederived, never implicitly restored.
  }))

  handle('fonts:pick', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Import font files',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Fonts', extensions: strip(FONT_EXTS) }]
    })
    return res.canceled ? [] : res.filePaths
  })
  handle('fonts:read', (_e, file: string) => readFontFile(str(file)).catch(() => null))
  handle('text:openScript', async (_e, kind: 'txt' | 'srt') => {
    const srt = kind === 'srt'
    const res = await dialog.showOpenDialog(win!, {
      title: srt ? 'Import subtitles' : 'Import a script',
      properties: ['openFile'],
      filters: [srt ? { name: 'Subtitles (SRT, VTT)', extensions: ['srt', 'vtt'] } : { name: 'Text', extensions: ['txt', 'md'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const file = res.filePaths[0]
    const buf = await readFile(file).catch(() => null)
    if (!buf) return { error: "The file couldn't be read." }
    if (buf.length > 5 * 1024 * 1024) return { error: 'The file is larger than 5 MB.' }
    const utf16 = buf[0] === 0xff && buf[1] === 0xfe
    const text = utf16 ? buf.subarray(2).toString('utf16le') : buf.toString('utf8').replace(/^\uFEFF/, '')
    return { name: path.basename(file), text }
  })
  // K9: the speech transcript of a Library item as SRT (read in main, where the analysis lives).
  handle('text:captionSources', (_e, ids: unknown) =>
    Array.isArray(ids) && ids.length <= 500 && ids.every((i) => typeof i === 'string' && i.length < 200) ? libraryAnalysisSources(ids as string[]) : {}
  )
  handle('text:captionsFromAsset', (_e, id: unknown) => (typeof id === 'string' && id.length < 200 ? libraryTranscriptSrt(id) : { error: 'Pick one Library item.' }))
  handle('text:transcriptSegments', (_e, id: unknown) => (typeof id === 'string' && id.length < 200 ? libraryTranscriptSegments(id) : { error: 'Pick one Library item.' }))
  // K9: write a caption text as .srt / .vtt to a file the user picks.
  handle('text:saveSubtitles', async (_e, suggested: unknown, kind: unknown, text: unknown) => {
    if (typeof text !== 'string' || !text || text.length > 5 * 1024 * 1024) throw new Error('There are no captions to save.')
    const vtt = kind === 'vtt'
    const hooked = testSubtitleSavePath(process.env, app.isPackaged)
    if (hooked) { await writeFile(hooked, text, 'utf8'); return { ok: true as const, name: path.basename(hooked) } }
    const res = await dialog.showSaveDialog(win!, {
      title: vtt ? 'Export subtitles (WebVTT)' : 'Export subtitles (SRT)',
      defaultPath: path.join(app.getPath('documents'), (str(suggested) || 'Subtitles').replace(/[\\/:*?"<>|]/g, '_') + (vtt ? '.vtt' : '.srt')),
      filters: [vtt ? { name: 'WebVTT (.vtt)', extensions: ['vtt'] } : { name: 'Subtitles (.srt)', extensions: ['srt'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, text, 'utf8')
    return { ok: true as const, name: path.basename(res.filePath) }
  })
  // DAW-D10b cp4b: sampler patch files (JSON patch or SFZ). The renderer parses the text; the sample files are then resolved
  // relative to the patch file's folder and imported through the normal media path (encrypted for protected profiles).
  handle('sampler:openPatch', async () => {
    const answered = testPickPatch(process.env, app.isPackaged)
    const res = answered ? { canceled: false, filePaths: [answered] } : await dialog.showOpenDialog(win!, {
      title: 'Import a sampler patch',
      properties: ['openFile'],
      filters: [{ name: 'Sampler patch (JSON or SFZ)', extensions: ['json', 'sfz'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const file = res.filePaths[0]
    const buf = await readFile(file).catch(() => null)
    if (!buf) return { error: "The file couldn't be read." }
    if (buf.length > 5 * 1024 * 1024) return { error: 'The file is larger than 5 MB.' }
    return { name: path.basename(file), dir: path.dirname(file), sfz: path.extname(file).toLowerCase() === '.sfz', text: buf.toString('utf8').replace(/^﻿/, '') }
  })
  handle('sampler:resolveSample', async (_e, dir: string, sample: string) => {
    const d = str(dir), s = str(sample)
    if (!d || !s || path.isAbsolute(s) || /^[a-z]:/i.test(s)) return null
    const file = path.resolve(d, s.replace(/\\/g, '/'))
    if (!(AUDIO_EXTS as readonly string[]).includes(path.extname(file).toLowerCase())) return null
    return (await stat(file).then((st) => st.isFile()).catch(() => false)) ? file : null
  })
  handle('sampler:savePatch', async (_e, suggested: string, text: string) => {
    const res = await dialog.showSaveDialog(win!, {
      title: 'Export sampler patch',
      defaultPath: str(suggested) || 'sampler-patch.json',
      filters: [{ name: 'Sampler patch', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, str(text), 'utf8')
    return { ok: true as const, name: path.basename(res.filePath) }
  })
  // COLOUR-SF12: write a renderer-baked grade .cube (dialog / MM_TEST_SAVE_LUT only; no J2K path).
  handle('colour:exportLut', async (_e, suggested: unknown, text: unknown) => {
    if (typeof text !== 'string' || text.length === 0 || text.length > 20 * 1024 * 1024) {
      throw new Error('That LUT file is too large or empty.')
    }
    if (!/\bLUT_3D_SIZE\b/i.test(text)) throw new Error('Not a 3D .cube LUT.')
    // REVIEW-1.6.19 L1: the env override only exists under the test hooks (never in a packaged build).
    const testPath =
      testHooksOn(process.env, app.isPackaged) && typeof process.env['MM_TEST_SAVE_LUT'] === 'string' && process.env['MM_TEST_SAVE_LUT']
        ? process.env['MM_TEST_SAVE_LUT']
        : null
    let file = testPath
    if (!file) {
      const res = await dialog.showSaveDialog(win!, {
        title: 'Export grade as LUT',
        defaultPath: path.join(app.getPath('documents'), str(suggested) || 'Montage Mirage grade.cube'),
        filters: [
          { name: 'LUT (.cube)', extensions: ['cube'] },
          { name: 'All files', extensions: ['*'] }
        ]
      })
      if (res.canceled || !res.filePath) return null
      file = res.filePath
    }
    await writeFile(file, text, 'utf8')
    return { ok: true as const, name: path.basename(file) }
  })
  /** .cube paths the LUT pick dialog returned; `library:lutImport` accepts only these (REVIEW-1.6.19 L2). */
  const pickedLutPaths = new Set<string>()
  handle('media:pickFiles', async (_e, kind: 'media' | 'audio' | 'sampleRelink' | 'watermark' | 'lut') => {
    if (kind === 'watermark') {
      // Burn-in watermark image (FIX-REVIEW-1.6.16 M7): one picture file, never a protected / encrypted one.
      const test = testPickMedia(process.env, app.isPackaged)?.find(isBurnInImagePath)
      const res = test ? { canceled: false, filePaths: [test] } : await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Images', extensions: [...BURN_IN_IMAGE_EXTS] }] })
      const f = res.canceled ? undefined : res.filePaths[0]
      return f && isBurnInImagePath(f) && !isProtectedPath(f) ? [f] : []
    }
    if (kind === 'lut') {
      // COLOUR-K6: Iridas/Adobe .cube LUTs (validated after pick in lutStore).
      const test =
        testHooksOn(process.env, app.isPackaged) && typeof process.env['MM_TEST_PICK_LUT'] === 'string' && process.env['MM_TEST_PICK_LUT']
          ? [process.env['MM_TEST_PICK_LUT']]
          : null
      if (test) {
        for (const f of test) pickedLutPaths.add(f)
        return test
      }
      const res = await dialog.showOpenDialog(win!, {
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: 'LUT (.cube)', extensions: ['cube'] },
          { name: 'All files', extensions: ['*'] }
        ]
      })
      if (res.canceled) return []
      for (const f of res.filePaths) pickedLutPaths.add(f)
      return res.filePaths
    }
    const answered = kind === 'audio' ? testPickAudio(process.env, app.isPackaged) : kind === 'sampleRelink' ? testPickSample(process.env, app.isPackaged) : kind === 'media' ? testPickMedia(process.env, app.isPackaged) : null
    if (answered) return answered
    const filters =
      kind === 'audio' || kind === 'sampleRelink'
        ? [{ name: 'Audio', extensions: strip(AUDIO_EXTS) }]
        : [
            { name: 'Photos, GIFs and videos', extensions: strip([...IMAGE_EXTS, ...GIF_EXTS, ...VIDEO_EXTS]) },
            { name: 'Audio (added to the music)', extensions: strip(AUDIO_EXTS) },
            { name: '3D models (select textures with them)', extensions: strip([...MODEL3D_EXTS]) },
            { name: 'All files', extensions: ['*'] }
          ]
    const res = await dialog.showOpenDialog(win!, { properties: ['openFile', 'multiSelections'], filters })
    return res.canceled ? [] : res.filePaths
  })
  handle('media:pickFolder', async () => {
    const res = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] })
    return res.canceled ? [] : res.filePaths
  })
  handle('scan:start', async (e, paths: string[], recursive: boolean) => {
    const scanId = nextScanId++
    const abort = new AbortController()
    scans.set(scanId, abort)
    const current = (await ensureSettings()) ?? defaultSettings()
    const inside = (dir: string): boolean =>
      paths.some((p) => path.resolve(p).toLowerCase().startsWith(path.resolve(dir).toLowerCase()))
    // The output folder is skipped unless the user explicitly picked something inside it.
    // The app's own data is never imported, except the demo project's generated media when that is what was asked for.
    const exclude = [...(inside(demoDir()) ? [] : [app.getPath('userData')]), workRoot(), libraryDir(), ...(inside(current.outputDir) ? [] : [current.outputDir])]
    void scanPaths(scanId, paths, recursive, exclude, abort.signal, {
      onProgress: (p) => !e.sender.isDestroyed() && e.sender.send('scan:progress', p),
      onPage: (p) => !e.sender.isDestroyed() && e.sender.send('scan:page', p)
    })
      .then((summary) => !e.sender.isDestroyed() && e.sender.send('scan:done', summary))
      .catch(() => !e.sender.isDestroyed() && e.sender.send('scan:done', { scanId, added: 0, audio: 0, skipped: [], skippedCount: 0, cancelled: true }))
      .finally(() => {
        scans.delete(scanId)
        void flushMeta()
      })
    return scanId
  })
  handle('scan:cancel', (_e, scanId: number) => scans.get(scanId)?.abort(), true)
  handle('media:thumbnail', (_e, file: string) => thumbnail(file))
  // Custom thumbnails (spec 25): a captured frame, a picked file, or back to the automatic one.
  handle('media:frameStrip', (_e, file: string, duration: number) => frameStrip(str(file), Number(duration)))
  handle('media:setThumbnail', async (_e, file: string, image: Uint8Array, sourceProtected: boolean) => {
    await setCustomThumbnail(str(file), Buffer.from(image), !!sourceProtected)
    return thumbnail(str(file))
  })
  handle('media:setThumbnailFromFile', async (_e, file: string) => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose a picture for the thumbnail',
      properties: ['openFile'],
      filters: [{ name: 'Photos, GIFs and videos', extensions: strip([...IMAGE_EXTS, ...GIF_EXTS, ...VIDEO_EXTS]) }]
    })
    if (res.canceled || !res.filePaths[0]) return false
    const f = await frameOfFile(res.filePaths[0])
    await setCustomThumbnail(str(file), f.data, f.sourceProtected)
    return true
  })
  handle('media:resetThumbnail', (_e, file: string) => resetCustomThumbnail(str(file)))
  // Frame picker / covers (spec 25): pick a source file, then project and export covers.
  handle('media:pickPicture', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose a photo, GIF or video',
      properties: ['openFile'],
      filters: [{ name: 'Photos, GIFs and videos', extensions: strip([...IMAGE_EXTS, ...GIF_EXTS, ...VIDEO_EXTS]) }]
    })
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
  })
  handle('cover:project', (_e, project: string) => projectCover(str(project)))
  handle('cover:setProject', async (_e, project: string, image: Uint8Array, sourceProtected: boolean) => {
    await setProjectCover(str(project), Buffer.from(image), !!sourceProtected)
    return projectCover(str(project))
  })
  handle('cover:resetProject', (_e, project: string) => resetProjectCover(str(project)))
  handle('cover:embed', (_e, file: string, image: Uint8Array, sourceProtected: boolean) => embedCover(str(file), Buffer.from(image), !!sourceProtected))
  handle('homePreview:resolve', (_e, project: string, mode: unknown) => {
    const m = mode === 'music' || mode === 'combined' || mode === 'video' ? mode : undefined
    return resolveProjectPreview(str(project), m)
  })
  handle('homePreview:refresh', (_e, project: string, mode: unknown) => {
    const m = mode === 'music' || mode === 'combined' || mode === 'video' ? mode : undefined
    schedulePreviewRefresh(str(project), m)
  })
  handle('homePreview:captureMusic', async (_e, project: string) => {
    const p = str(project)
    if (!p || !win) return
    try {
      const img = await win.webContents.capturePage()
      await storeMusicWorkspaceStill(p, img.toJPEG(82))
    } catch {
      /* best-effort; keep prior still */
    }
  })
  handle('homePreview:delete', (_e, project: string) => deleteProjectPreview(str(project)))
  handle('homePreview:quiet', () => {
    try {
      return existsSync(path.join(process.cwd(), 'planning', 'QUIET'))
    } catch {
      return false
    }
  })
  // Home custom background (sealed thumbs cache; never on login/lock).
  handle('homeBg:pick', async (_e, source: unknown) => {
    const fromLibrary = source === 'library'
    const lib = fromLibrary ? libraryDir() : undefined
    const res = await dialog.showOpenDialog(win!, {
      title: fromLibrary ? 'Choose a Home background from the library folder' : 'Choose a Home background',
      defaultPath: lib,
      properties: ['openFile'],
      filters: [
        { name: 'Pictures and video frames', extensions: ['png', 'jpg', 'jpeg', 'webp', 'heic', 'heif', 'mp4', 'mov', 'webm', 'mkv', 'm4v'] }
      ]
    })
    if (res.canceled || !res.filePaths[0]) return { ok: false as const }
    const stored = await storeHomeBackgroundFromFile(res.filePaths[0])
    if ('error' in stored) return { ok: false as const, error: stored.error }
    return { ok: true as const, cacheKey: stored.cacheKey, source: fromLibrary ? ('library' as const) : ('computer' as const) }
  })
  handle('homeBg:read', (_e, cacheKey: unknown) => (typeof cacheKey === 'string' ? readHomeBackgroundDataUrl(cacheKey) : null))
  handle('homeBg:delete', (_e, cacheKey: unknown) => (typeof cacheKey === 'string' ? deleteHomeBackground(cacheKey) : undefined))
  handle('homeBg:clearAll', () => clearAllHomeBackgrounds())
  handle('media:saveCapture', async (_e, image: Uint8Array) => {
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save the preview frame as a picture',
      defaultPath: path.join(app.getPath('pictures'), 'Montage frame.png'),
      filters: [{ name: 'PNG picture', extensions: ['png'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, Buffer.from(image))
    return res.filePath
  })
  handle('markers:saveList', async (_e, kind: unknown, text: unknown) => {
    const csv = kind === 'csv'
    if (typeof text !== 'string' || text.length > 2_000_000) throw new Error('That list is too large.')
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save the marker list',
      defaultPath: path.join(app.getPath('documents'), csv ? 'Markers.csv' : 'Markers.txt'),
      filters: csv ? [{ name: 'CSV list', extensions: ['csv'] }] : [{ name: 'Text list', extensions: ['txt'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, csv ? `﻿${text}` : text, 'utf8')
    return res.filePath
  })
  handle('notes:saveText', async (_e, text: unknown) => {
    if (typeof text !== 'string' || text.length > 200_000) throw new Error('The notes are too large.')
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save the project notes',
      defaultPath: path.join(app.getPath('documents'), 'Notes.txt'),
      filters: [{ name: 'Text file', extensions: ['txt'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, text, 'utf8')
    return res.filePath
  })
  handle('media:findMissing',(_e, paths: string[]) => findMissing(paths))
  handle('media:findStillGifs', (_e, paths: string[]) => findStillGifs(Array.isArray(paths) ? paths.filter((p) => typeof p === 'string') : []))
  handle('media:relink', async (_e, items: { id: string; path: string; size?: number }[]) => {
    const res = await dialog.showOpenDialog(win!, { title: 'Find missing files in…', properties: ['openDirectory'] })
    if (res.canceled || !res.filePaths[0]) return null
    return relink(items, res.filePaths[0], new AbortController().signal)
  })

  handle('library:snapshot', () => librarySnapshot())
  // COLOUR-K6: Library LUT catalog (built-ins + imported .cube under protected rules).
  handle('library:lutList', () => listLuts())
  handle('library:lutImport', async (_e, paths: unknown) => {
    // REVIEW-1.6.19 L2: only paths the LUT pick dialog just returned (each usable once), never a protected file.
    const list = (Array.isArray(paths) ? paths : []).filter((p): p is string => typeof p === 'string' && p.length > 0)
    const out: Awaited<ReturnType<typeof importLutFile>>[] = []
    for (const p of list) {
      if (!pickedLutPaths.delete(p) || isProtectedPath(p)) {
        out.push({ ok: false, error: 'Choose the LUT file with the Import button.', code: 'not_picked' })
        continue
      }
      out.push(await importLutFile(p))
    }
    return out
  })
  handle('library:lutRemove', (_e, id: unknown) => (typeof id === 'string' ? removeLut(id) : { ok: false as const, error: 'Missing id' }))
  handle('library:lutCube', async (_e, id: unknown) => {
    if (typeof id !== 'string' || !id) return null
    const cube = await loadLutCube(id)
    if (!cube) return null
    return {
      title: cube.title,
      kind: cube.kind,
      size: cube.size,
      domainMin: cube.domainMin,
      domainMax: cube.domainMax,
      data: Array.from(cube.data)
    }
  })
  handle('library:create', async () => {
    await createLibrary()
    const snap = await librarySnapshot()
    const current = await ensureSettings()
    if (current && snap.exists) {
      settings = {
        ...current,
        libraryDir: snap.root,
        knownLibraries: upsertKnownLibrary(normalizeKnownLibraries(current.knownLibraries, snap.root), {
          path: snap.root,
          itemCount: snap.assets.length
        })
      }
      await saveSettings(settings)
    }
    return snap
  })
  handle('library:chooseDir', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Library folder (an existing Library there is opened; nothing is moved)',
      defaultPath: libraryDir(),
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    await switchLibrary(res.filePaths[0])
    return res.filePaths[0]
  })
  // SEC item 7: warn when Library / projects / app data sit inside cloud sync folders (never auto-move).
  handle('library:cloudSyncCheck', async () => {
    const snap = await librarySnapshot().catch(() => null)
    const projectPaths = (snap?.references ?? [])
      .map((r: { path?: string }) => r.path)
      .filter((p: string | undefined): p is string => typeof p === 'string' && !!p)
      .slice(0, 40)
    const projectDir = typeof settings?.folders?.projects === 'string' ? settings.folders.projects : undefined
    return scanCloudSyncLocations({
      library: libraryDir(),
      // Protected Library folders live under the Library root; a hit on the Library covers them.
      protectedFolders: [],
      projects: projectDir ? [projectDir, ...projectPaths] : projectPaths,
      appData: app.getPath('userData')
    })
  })
  handle('ops:audit', (_e, entry: unknown) => recordAudit(entry))
  handle('ops:auditList', () => auditList())
  handle('clipboard:writeProtected', (_e, text: unknown) => writeProtectedClipboard(typeof text === 'string' ? text : ''))
  // Feature flags for the renderer. The dev override (unpackaged + MM_TEST_HOOKS=1 + isolated data + MM_FLAG_MUSIC_STUDIO=1) is the only way to turn Music Studio on.
  if (devMusicStudioFlag(process.env, app.isPackaged)) FLAGS.musicStudio = true
  // testHooks: read-only, lets the renderer install harness-only globals (no extra IPC power; main still gates every hook itself).
  handle('flags:get', () => ({ musicStudio: FLAGS.musicStudio === true, liveStudio: devLiveStudioFlag(process.env, app.isPackaged), imageStudio: devImageStudioFlag(process.env, app.isPackaged), testHooks: testHooksOn(process.env, app.isPackaged) }))
  // IMG-core: Image Studio shell, dark behind the dev flag. Every channel refuses while it is off; decoy sessions are default-deny (decoy.ts lists none).
  handle('image:studio-pick', async () => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return null
    const hooked = testPickMedia(process.env, app.isPackaged)?.[0]
    if (hooked) return hooked
    const res = await dialog.showOpenDialog(win!, { title: 'Open a picture', properties: ['openFile'], filters: [{ name: 'Pictures', extensions: IMAGE_STUDIO_OPEN_EXTS.map((x) => x.slice(1)) }] })
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
  })
  handle('image:studio-pick-many', async () => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return [] as string[]
    const hooked = testPickMedia(process.env, app.isPackaged)
    if (hooked?.length) return hooked
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose pictures to sync edits onto',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Pictures', extensions: IMAGE_STUDIO_OPEN_EXTS.map((x) => x.slice(1)) }]
    })
    return res.canceled ? [] : res.filePaths
  })
  handle('image:studio-open', (_e, file: unknown, edits?: unknown) => (devImageStudioFlag(process.env, app.isPackaged) ? openStill(file, undefined, edits) : { ok: false as const, reason: 'Image Studio is not available.' }))
  handle('image:studio-export', async (_e, src: unknown, options: unknown, edits?: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return { ok: false as const, reason: 'Image Studio is not available.' }
    const o = cleanImageExportOptions(options)
    const base = typeof src === 'string' ? path.parse(src).name : 'picture'
    const res = await dialog.showSaveDialog(win!, {
      title: 'Export picture as a new file',
      defaultPath: `${base}-edit${imageExportExt(o.format)}`,
      filters: [{ name: o.format.toUpperCase(), extensions: [imageExportExt(o.format).slice(1)] }]
    })
    if (res.canceled || !res.filePath) return { ok: false as const, reason: 'Export cancelled.' }
    return exportStill(src, res.filePath, o, undefined, edits)
  })
  // IMG-sync-edits: copy/sync quick-edit checklist via the existing external job queue (progress/cancel in Jobs).
  handle('image:studio-sync', (_e, source: unknown, groups: unknown, targets: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return { ok: false as const, reason: 'Image Studio is not available.' }
    const list = Array.isArray(targets) ? (targets as { path?: unknown; stack?: unknown }[]) : []
    return enqueueImageSync({
      source,
      groups,
      targets: list.map((t) => ({ path: typeof t?.path === 'string' ? t.path : '', stack: t?.stack }))
    })
  })
  // REVIEW-1.7.3 fix: Image Studio dests must come from a main-side save dialog and stay out of app-data folders.
  const imageDestBlockedRoots = (): string[] => [app.getPath('userData'), app.getPath('sessionData'), app.getPath('logs'), app.getPath('crashDumps')]
  // IMG-merges: panorama / HDR / focus stack via the same Jobs list; always a NEW file; decoy default-deny.
  handle('image:studio-merge', (_e, req: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return { ok: false as const, reason: 'Image Studio is not available.' }
    const dest = req && typeof req === 'object' ? (req as { dest?: unknown }).dest : undefined
    return withImageDest(dest, imageDestBlockedRoots(), () => enqueueImageMerge(req))
  })
  handle('image:studio-merge-pick', async () => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return [] as string[]
    const hooked = testPickMedia(process.env, app.isPackaged)
    if (hooked?.length) return hooked
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose pictures to merge',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Pictures', extensions: IMAGE_STUDIO_OPEN_EXTS.map((x) => x.slice(1)) }]
    })
    return res.canceled ? [] : res.filePaths
  })
  handle('image:studio-merge-save', async (_e, mode: unknown, format: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return null
    const o = cleanImageExportOptions({ format })
    const label = typeof mode === 'string' ? mode : 'merge'
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save merged picture as a new file',
      defaultPath: `${label}${imageExportExt(o.format)}`,
      filters: [{ name: o.format.toUpperCase(), extensions: [imageExportExt(o.format).slice(1)] }]
    })
    if (res.canceled || !res.filePath) return null
    grantImageDest(res.filePath)
    return res.filePath
  })
  // IMG-thumbnail: template thumbnail export (new file only; decoy default-deny; no network / no logos).
  handle('image:studio-thumbnail-save', async (_e, specRaw: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return null
    const cleaned = cleanImageThumbnailSpec(specRaw)
    if (!cleaned.ok) return null
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save thumbnail as a new file',
      defaultPath: thumbnailDefaultFileName(cleaned.value),
      filters: [{ name: cleaned.value.format.toUpperCase(), extensions: [imageExportExt(cleaned.value.format).slice(1)] }]
    })
    if (res.canceled || !res.filePath) return null
    grantImageDest(res.filePath)
    return res.filePath
  })
  handle('image:studio-thumbnail', async (_e, src: unknown, dest: unknown, specRaw: unknown, edits?: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return { ok: false as const, reason: 'Image Studio is not available.' }
    return withImageDest(dest, imageDestBlockedRoots(), () => exportThumbnail(src, dest, specRaw, undefined, edits))
  })
  // IMG-social-templates: gallery open/export (new draft/file only; decoy default-deny; no network / no logos).
  handle('image:studio-social-save', async (_e, docRaw: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return null
    const cleaned = cleanSocialTemplateEditDoc(docRaw)
    if (!cleaned.ok) return null
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save social template as a new file',
      defaultPath: socialTemplateDefaultFileName(cleaned.value),
      filters: [{ name: cleaned.value.format.toUpperCase(), extensions: [imageExportExt(cleaned.value.format).slice(1)] }]
    })
    if (res.canceled || !res.filePath) return null
    grantImageDest(res.filePath)
    return res.filePath
  })
  handle('image:studio-social-open', async (_e, docRaw: unknown, dest: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return { ok: false as const, reason: 'Image Studio is not available.' }
    return withImageDest(dest, imageDestBlockedRoots(), () => materializeSocialTemplateDraft(docRaw, dest))
  })
  handle('image:studio-social-export', async (_e, docRaw: unknown, dest: unknown, edits?: unknown) => {
    if (!devImageStudioFlag(process.env, app.isPackaged)) return { ok: false as const, reason: 'Image Studio is not available.' }
    return withImageDest(dest, imageDestBlockedRoots(), () => exportSocialTemplate(docRaw, dest, undefined, edits))
  })
  // CAP-record-ui cp1/cp1b: capture IPC, dark behind the dev flag. The broker only grants a screen the person chose in a dialog.
  {
    const captureStore = new CaptureStore(path.join(app.getPath('userData'), 'captures'), currentRecordingProtection)
    // CAP-markers-ui: leftover save-last rings after a crash are disposable; never touch recordings or markers.
    void captureStore.purgeRings()
    // One-shot grant: getDisplayMedia in the renderer succeeds only for the screen the person just chose; any other request is refused.
    let grantedScreenId: string | null = null
    session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => {
      const id = grantedScreenId
      grantedScreenId = null
      if (!id || !devCaptureFlag(process.env, app.isPackaged)) return cb({})
      void desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).then((all) => {
        const s = all.find((x) => x.id === id)
        if (s) cb({ video: s })
        else cb({})
      }, () => cb({}))
    })
    // One controller for screen capture and Live program record: Live is a second entry point, never a second pipeline.
    const captureController = new CaptureController(captureStore)
    const captureHandlers = createCaptureHandlers({
      controller: captureController,
      enabled: () => devCaptureFlag(process.env, app.isPackaged),
      // User-initiated grant: the person picks a screen in an explicit dialog; nothing is captured without that choice.
      brokerSource: async () => {
        const screens = (await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })).slice(0, 4)
        if (screens.length === 0) return null
        const r = await dialog.showMessageBox(win!, {
          type: 'question',
          title: 'Record screen',
          message: 'Which screen do you want to record?',
          detail: 'Recording starts right after you choose. A recording indicator with Stop stays visible.',
          buttons: [...screens.map((s) => s.name), 'Cancel'],
          cancelId: screens.length,
          defaultId: screens.length
        })
        const picked = screens[r.response]
        if (picked) grantedScreenId = picked.id
        return picked ? { id: picked.id, kind: 'monitor' as const, label: picked.name, grant: 'granted' as const } : null
      },
      scan: () => captureStore.scan(),
      discard: (id) => captureStore.discardCapture(id),
      loadAudioManifest: (id) => captureStore.loadAudioManifest(id),
      // CAP-schedule: tell the renderer a timer fired so it can attach MediaRecorder after the main-process start.
      notifyScheduleFire: (payload) => { broadcast('capture:schedule-fire', payload) },
      // Scheduled fires start only while the editor window is alive and has acknowledged its listener (Player-only = no capture).
      editorSenderId: () => (win && !win.isDestroyed() && !win.webContents.isDestroyed() ? win.webContents.id : null)
    })
    for (const ch of CAPTURE_CHANNELS) handle(ch, captureHandlers[ch])
    // LIVE-scenes-sources-ui cp1 + LIVE-browser + LIVE-privacy: Live Studio IPC, dark behind MM_FLAG_LIVE_STUDIO.
    // Scene set is stored in the profile folder. Browser sources use per-source in-memory partitions (no persist:).
    const liveFile = path.join(app.getPath('userData'), 'live', 'scenes.json')
    const liveNotifyDir = path.join(app.getPath('userData'), 'live')
    const liveNotifications = createLiveNotificationSuppressAdapter({ journalDir: () => liveNotifyDir })
    void restoreLiveNotificationsAfterCrash(liveNotifications, liveNotifyDir)
    const liveBrowser = createLiveBrowserBroker({
      protectedProfile: () => isEncrypted(),
      profileKey: () => path.basename(app.getPath('userData')),
      sessionFactory: (partition) => session.fromPartition(partition) as unknown as import('./liveBrowser').LiveBrowserSession
    })
    // BC-chat-alerts: broker with no adapters (every provider needs an app secret / paid tier; deferred). Never auto-connects.
    const liveCredentialStore = createLiveCredentialStore(() => liveNotifyDir)
    const liveChat = createLiveChatBroker({
      adapters: [],
      credentials: liveCredentialStore,
      enabled: () => devLiveStudioFlag(process.env, app.isPackaged)
    })
    liveChat.onEvent((ev) => { broadcast('live:chat-event', ev) })
    const liveScheduleCrypto = { encrypted: isEncrypted, key: getDataKeyHandle }
    const liveScheduleDir = () => app.getPath('userData')
    // Shared sink so scheduled fires and manual Go Live use the same publisher (no second pipeline).
    const liveBroadcastSink = new LiveNetworkSink({ bin: FFMPEG_BIN })
    // Bound by createLiveHandlers below: gate (flag + acknowledged editor) and the shared go-live start path.
    let liveStarter: LiveScheduledStarter | null = null
    const liveScheduleHost = new LiveScheduleHost({
      isLocked: () => isLocked() || inDecoy(),
      hasCredential: (id) => liveCredentialStore.has(id),
      // Never go on air / record without the flag and an acknowledged editor showing LIVE + Stop; entry stays due.
      canFire: () => (liveStarter ? liveStarter.canFire() : 'Scheduled live skipped: Live Studio is not ready.'),
      onDeferred: (entry, notice) => { broadcast('live:schedule-fire', { ok: false, kind: entry.kind === 'stream' ? 'stream' : 'record', notice, profile: null }) },
      onFire: async (entry, decision) => {
        // Consent was recorded at schedule time; still refuse when locked or key missing (decideScheduleFire).
        if (decision.kind === 'stream') {
          if (!liveStarter) return 'Live Studio is not ready.'
          const profile = {
            ...defaultBroadcastProfile(entry.profileId, entry.name || 'Scheduled'),
            serverUrl: entry.serverUrl
          }
          return liveStarter.start(profile)
        }
        // Record: start the shared program path only with userInitiated from the schedule consent.
        let set: LiveSceneSet = { sources: [], scenes: [] }
        try {
          const stored = JSON.parse(await readFile(liveFile, 'utf8')) as unknown
          if (stored && typeof stored === 'object') set = stored as LiveSceneSet
        } catch { /* empty set */ }
        const r = await startLiveProgram(captureController, set, true, { enabled: () => devLiveStudioFlag(process.env, app.isPackaged) })
        return r.error
      },
      onUpdate: async (doc) => {
        await saveLiveSchedule(liveScheduleDir(), liveScheduleCrypto, doc, doc.revision - 1).catch(() => undefined)
        notifyJobs()
      }
    })
    void loadLiveSchedule(liveScheduleDir(), liveScheduleCrypto).then(async (loaded) => {
      if (loaded.state === 'ok' || loaded.state === 'new') {
        liveScheduleHost.load(loaded.doc)
        await liveScheduleHost.tickNow()
      }
    }).catch(() => undefined)
    registerExternalJobs({
      list: () =>
        liveScheduleHost.snapshot().entries
          .filter((e) => e.status === 'scheduled' || e.status === 'armed')
          .map((e) => ({
            id: `live-schedule:${e.id}`,
            type: 'live-schedule' as const,
            title: e.name || (e.kind === 'stream' ? 'Scheduled stream' : 'Scheduled recording'),
            status: 'queued' as const,
            createdAt: e.atMs,
            total: 1,
            done: 0,
            failed: 0,
            skipped: 0,
            running: 0,
            eta: Math.max(0, Math.round((e.atMs - Date.now()) / 1000)),
            outputs: []
          })),
      pause: () => false,
      resume: () => false,
      cancel: (id) => {
        const sid = id.startsWith('live-schedule:') ? id.slice('live-schedule:'.length) : ''
        if (!sid) return false
        liveScheduleHost.cancel(sid)
        notifyJobs()
        return true
      },
      retry: () => false,
      remove: () => 0,
      archive: () => 0,
      finishedIds: () => [],
      lockDomains: () => {},
      lockPaused: () => 0
    })
    const liveHandlers = createLiveHandlers({
      controller: captureController,
      chat: liveChat,
      guests: createGuestService({
        enabled: () => devLiveStudioFlag(process.env, app.isPackaged),
        isLocked: () => isLocked() || inDecoy(),
        isHidden: async () => (await readPrivacy(app.getPath('userData'))).hidden === true,
        // No scene source carries protected media into Live yet (live sources are screen/window/browser); refuse-by-default hook.
        isProtectedSource: () => false
      }),
      enabled: () => devLiveStudioFlag(process.env, app.isPackaged),
      load: async () => {
        try { return JSON.parse(await readFile(liveFile, 'utf8')) as unknown } catch { return null }
      },
      save: async (set) => {
        await mkdir(path.dirname(liveFile), { recursive: true })
        const tmp = `${liveFile}.tmp`
        await writeFile(tmp, JSON.stringify(set), 'utf8')
        await rename(tmp, liveFile)
      },
      browser: liveBrowser,
      notifications: liveNotifications,
      // Go Live: no connection exists until the person presses Go Live (live:go-live); the key is sealed with the OS.
      broadcast: { sink: liveBroadcastSink, credentials: liveCredentialStore },
      // Setup wizard capacity: reuse hardware.ts encoder/CPU seam (never invents GPU numbers).
      setupHardware: () => getHardware(),
      hasPlatformMarkToken: async () => false,
      schedule: {
        isLocked: () => isLocked() || inDecoy(),
        host: liveScheduleHost,
        editorSenderId: () => (win && !win.isDestroyed() && !win.webContents.isDestroyed() ? win.webContents.id : null),
        notifyFire: (p) => { broadcast('live:schedule-fire', p) },
        bind: (h) => { liveStarter = h },
        load: () => loadLiveSchedule(liveScheduleDir(), liveScheduleCrypto),
        save: (doc, base) => saveLiveSchedule(liveScheduleDir(), liveScheduleCrypto, doc, base)
      }
    })
    for (const ch of LIVE_CHANNELS) handle(ch, liveHandlers[ch])
    // Auto-framing tracker: a downscaled frame in, a subject box (or null) out. Refuses (null) when the flag is off, protected, invalid.
    handle('live:track', (e, frame: unknown) =>
      devLiveStudioFlag(process.env, app.isPackaged) ? trackService.track(e.sender.id, frame as Parameters<typeof trackService.track>[1]) : null
    )
    handle('live:track-stop', async () => { await trackService.stop() })
  }
  // UX-home-previews-complete-a: pause Home preview generation while a recording take is open.
  // audio:rec:status is broadcast to the renderer; main mirrors take open/close here without starting the audio service from projectPreviews.
  registerAudioIpc((channel, fn) => {
    if (channel === 'audio:rec:start') {
      handle(channel, async (e, ...args) => {
        setHomePreviewBlocked(true)
        try {
          const res = await Promise.resolve(fn(e, ...args))
          if (res && typeof res === 'object' && (res as { ok?: boolean }).ok === false) setHomePreviewBlocked(false)
          return res
        } catch (err) {
          setHomePreviewBlocked(false)
          throw err
        }
      })
      return
    }
    if (channel === 'audio:rec:stop') {
      handle(channel, async (e, ...args) => {
        try {
          return await Promise.resolve(fn(e, ...args))
        } finally {
          // Stop reply returns before finalization finishes; idle listener also clears when hasOpenTake drops.
          setHomePreviewBlocked(false)
        }
      })
      return
    }
    handle(channel, fn as Handler)
  })
  registerPluginScanIpc(handle)
  registerAudioPlaybackIpc(handle)
  // DAW-E5a: plugin editor windows (design section 15). Editor window only (default `mayInvoke`), refused while locked or in a
  // decoy session by `handle`; Music Studio gate and key validation in the controller. The native window belongs to the plugin
  // host; nothing here gives the window a handle, pid or path.
  pluginEditors = createEditorController({
    relay: pluginEditorRelay,
    px: {
      toPhysical: (r) => (process.platform === 'win32' ? screen.dipToScreenRect(null, r) : r),
      toDip: (r) => (process.platform === 'win32' ? screen.screenToDipRect(null, r) : r),
      displayOf: (r) => screen.getDisplayMatching(r)?.id ?? null
    },
    session: () => ({ decoy: inDecoy(), locked: isLocked(), projectId: editorProject?.id ?? null, protectedProject: editorProject ? editorProject.protectedProject : null }),
    areas: () => screen.getAllDisplays().map((d) => ({ id: d.id, workArea: d.workArea })),
    anchor: () => (win && !win.isDestroyed() && !win.isMinimized() ? win.getContentBounds() : null),
    readFile: async () => { try { const v = await readAppJson<unknown>('plugineditors'); return v === null ? null : JSON.stringify(v) } catch { return null } },
    writeFile: (text) => writeAppJson('plugineditors', JSON.parse(text)),
    musicStudio: () => FLAGS.musicStudio === true || testHooksOn(process.env, app.isPackaged),
    changed: (list, notice) => broadcast('plugins:editors', { list, notice })
  })
  setPluginEditorHooks(pluginEditors.hooks)
  onViewsClosed(() => pluginEditors?.closeAll()) // every lock / logout / shutdown path goes through closeViews()
  handle('plugin:editor:open', (_e, key) => pluginEditors!.open(key))
  handle('plugin:editor:park', (_e, key) => pluginEditors!.park(key))
  handle('plugin:editor:close', (_e, key) => pluginEditors!.close(key))
  handle('plugin:editor:list', () => pluginEditors!.list())
  // The window names which project file is open (null = none / unsaved). Only files main itself opened or saved this session
  // count, with the protection main recorded for them; anything else gets a session-only id (no writes, generic titles).
  handle('plugin:editor:project', async (_e, fileRaw) => {
    const file = typeof fileRaw === 'string' && fileRaw.length <= 4096 ? fileRaw : null
    const next = file === null ? null : editorProjectOf(file)
    if (next?.id === editorProject?.id && next?.protectedProject === editorProject?.protectedProject) return { ok: true }
    await pluginEditors!.leaveProject()
    editorProject = next
    if (next) pluginEditors!.enterProject()
    return { ok: true }
  })
  registerMidiFileIpc(handle)
  registerExchangeIpc(handle)
  registerBurnAudioCdIpc(handle)
  registerBurnDataDiscIpc(handle)
  registerTrackTransferIpc(handle)
  const mainProtected = (): boolean => keyring.unlockedIds().length > 0 || editorProject?.protectedProject !== false
  registerTrackPresetIpc(handle, { enabled: () => FLAGS.musicStudio === true || testHooksOn(process.env, app.isPackaged), decoy: inDecoy, dir: () => app.getPath('userData'), crypto: { encrypted: isEncrypted, key: getDataKeyHandle }, mainProtected })
  registerMixTemplateIpc(handle, { enabled: () => FLAGS.musicStudio === true || testHooksOn(process.env, app.isPackaged), decoy: inDecoy, dir: () => app.getPath('userData'), crypto: { encrypted: isEncrypted, key: getDataKeyHandle }, mainProtected })
  registerCaptureProfileIpc(handle, { decoy: inDecoy, dir: () => app.getPath('userData'), crypto: { encrypted: isEncrypted, key: getDataKeyHandle } })
  // FX-W1: effect stacks / transition sets / looks (profile store; same data key as other presets).
  {
    const fxFilters = [{ name: 'Effect preset', extensions: ['json'] }]
    const owner = (e: unknown): BrowserWindow | null => BrowserWindow.fromWebContents((e as IpcMainInvokeEvent).sender)
    registerFxPresetIpc(handle, {
      decoy: inDecoy,
      dir: () => app.getPath('userData'),
      crypto: { encrypted: isEncrypted, key: getDataKeyHandle },
      newId: () => `fx-${randomUUID()}`,
      pickImport: async (e) => {
        const win = owner(e)
        const opts = { title: 'Import an effect preset', filters: fxFilters, properties: ['openFile' as const] }
        const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
        return r.canceled ? null : (r.filePaths[0] ?? null)
      },
      pickExport: async (e, defaultPath) => {
        const win = owner(e)
        const opts = { title: 'Export the effect preset', defaultPath, filters: fxFilters }
        const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
        return r.canceled ? null : (r.filePath ?? null)
      }
    })
  }
  registerInterchangeIpc(handle)
  registerIngestIpc(handle)
  // DAW-D3 cp1c2b: the production MIDI capture host. Everything it needs (routes, tempo, clock position, project identity, lock
  // epoch, protection scope) is resolved here in main; the window only names intents and track ids. Available only behind musicStudio.
  let midiHost: MidiCaptureHost | null = null
  const getMidiHost = (): MidiCaptureHost | null => {
    if (!FLAGS.musicStudio) return null
    midiHost ??= new MidiCaptureHost({
      service: () => midiCaptureSources.service(),
      engine: midiCaptureSources.engine,
      transport: () => midiCaptureSources.transport(),
      projectGeneration,
      projectToken: () => (midiProjectToken ??= randomUUID()),
      unlocked: () => !isLocked(),
      lockEpoch,
      scope: currentRecordingProtection,
      hasMidiTrack: () => sectionHasMidiTrack(midiCaptureSources.section()),
      plan: (armed) => planMidiTake(midiCaptureSources.section(), selectedMidiInputs(), armed, midiCaptureSources.position()),
      journalRoot: path.join(app.getPath('userData'), 'midi-takes'),
      newId: () => randomUUID().replaceAll('-', '') // journal ids are 32 lowercase hex characters
    })
    return midiHost
  }
  // R12b: Capture MIDI (retrospective record). History runs only while a MIDI track is armed/selected in a running service;
  // RAM only, cleared synchronously on lock, project change and quit (disposeRetroMidiNow).
  retroMidiHost = new RetrospectiveMidiHost({
    enabled: () => FLAGS.musicStudio === true,
    service: () => midiCaptureSources.service(),
    passId: () => midiCaptureSources.engine.passId,
    transport: transportSnapshot,
    section: () => midiCaptureSources.section(),
    inputs: () => selectedMidiInputs(),
    armed: () => midiHost?.state.armed ?? [],
    unlocked: () => !isLocked() && !inDecoy(),
    newId: () => randomUUID().replaceAll('-', '')
  })
  registerRetroMidiIpc(handle, { enabled: () => FLAGS.musicStudio === true, host: () => retroMidiHost })
  resetMidiHostForProjectChange = async () => { disposeRetroMidiNow(); await midiHost?.resetForProjectChange() }
  registerMidiCaptureIpc(handle, {
    enabled: () => FLAGS.musicStudio === true,
    host: getMidiHost,
    midiTracks: () => new Set((midiCaptureSources.section()?.tracks ?? []).filter(t => INSTRUMENT_HOST_TRACK_TYPES.includes(t.type)).map(t => t.id)),
    drumTracks: () => new Set((midiCaptureSources.section()?.tracks ?? []).filter(t => t.type === 'drum').map(t => t.id)),
    onProjectChanged: () => {
      disposeRetroMidiNow()
      bumpProjectGeneration()
      midiProjectToken = midiTokenFromOpen !== null && midiTokenFromOpen === midiProjectToken ? midiProjectToken : randomUUID()
      midiTokenFromOpen = null
    }
  })
  // DAW-E8b cp2: MIDI controller mapping (per profile, never in a project). The pump reads the selected inputs through the
  // existing audio-service lease commands; it never starts the service. Actions go to the windows (cp3 consumes them).
  const liveSoundboardMidi = registerLiveSoundboardMidi(handle, {
    enabled: () => devLiveStudioFlag(process.env, app.isPackaged),
    unlocked: () => !isLocked() && !inDecoy(),
    send: (bytes) => { for (const w of BrowserWindow.getAllWindows()) if (!w.webContents.isDestroyed()) w.webContents.send('liveSoundboard:midi', bytes) }
  })
  const stopMidiControl = registerMidiControlIpc(handle, {
    tap: liveSoundboardMidi.tap,
    enabled: () => FLAGS.musicStudio === true,
    unlocked: () => !isLocked() && !inDecoy(),
    storage: { read: () => readAppJson<unknown>('midi-control'), write: v => writeAppJson('midi-control', v) },
    request: async (m) => { const s = midiCaptureSources.service(); return s ? s.request(m as Parameters<typeof s.request>[0]) : { ok: false } },
    inputs: () => selectedMidiInputs(),
    recordingActive: () => (midiHost?.state.capture.phase ?? 'idle') !== 'idle',
    dispatch: (action) => { for (const w of BrowserWindow.getAllWindows()) if (!w.webContents.isDestroyed()) w.webContents.send('midiControl:action', action) },
    learned: bytes => { for (const w of BrowserWindow.getAllWindows()) if (!w.webContents.isDestroyed()) w.webContents.send('midiControl:learned', [...bytes]) }
  })
  app.on('before-quit', stopMidiControl)
  // ST6c cp1: timecode sync (LTC/MTC follow + LTC leader), per profile. Runs only while sync is on and the audio service
  // is already running (never starts it); Off, lock, sign-out and quit turn reader and leader off.
  const timecodeSync = registerTimecodeSyncIpc(handle, {
    enabled: () => FLAGS.musicStudio === true,
    unlocked: () => !isLocked() && !inDecoy(),
    storage: { read: () => readAppJson<unknown>('timecode-sync'), write: v => writeAppJson('timecode-sync', v) },
    service: () => midiCaptureSources.service(),
    transport: transportSnapshot,
    // ST6a: MIDI Clock leader pulses come from main's copy of the synced section's tempo map (never from a window).
    tempoMap: (() => {
      let cached: { sec: object; map: TempoMap | null } | null = null
      return (): TempoMap | null => {
        const sec = midiCaptureSources.section()
        if (!sec) return null
        if (cached?.sec === sec) return cached.map
        let map: TempoMap | null = null
        try { map = new TempoMap({ tempo: sec.tempoMap, sig: sec.timeSigMap }, sec.sampleRate) } catch { map = null }
        cached = { sec, map }
        return map
      }
    })(),
    apply: (step) => broadcast('timecodeSync:step', step) // editor only (windows.ts): the window that owns the transport
  })
  // Picture output (Phase 3) reads the same chase snapshot the transport follow uses — no second policy.
  pictureChaseView = () => timecodeSync.chaseView()
  app.on('before-quit', () => { void timecodeSync.stop() })
  // Local automation API: off unless the test-hook switch is on (src/main/automation).
  void startAutomation({
    editor: () => win ?? null,
    isLocked,
    inDecoy,
    // Fail closed: any lock/encryption on the profile or a protected project means no pixels leave the app (renderer-only surfaces are not visible here).
    protectedVisible: () => isEncrypted() || lockConfigured() || editorProject?.protectedProject === true,
    context: () => ({
      projectLocked: isLocked(),
      projectProtected: editorProject?.protectedProject === true,
      projectEncrypted: isEncrypted(),
      windowsOpen: !!win && !win.isDestroyed()
    })
  }).catch(() => undefined)
  handle('ops:policy', async () => ({ allowProtected: await aiAllowsProtected() }))
  handle('assistant:status', () => assistantStatus())
  // One assistant: the model answers and, where it fits, proposes a batch; the editor dry-runs it and the person approves
  // (or the person's own "apply small, safe changes automatically" setting does, in the window, for safe plans only).
  // Earlier turns come from this chat in main's own store, never from the window.
  handle('assistant:suggest', async (_e, chatId: unknown, question: unknown, digest: unknown) => {
    if ((await assistantStatus()).state !== 'ready') return { ok: false, code: 'unavailable', message: 'The assistant is not available.' }
    const d = typeof digest === 'string' ? digest.slice(0, MAX_DIGEST_CHARS * 2) : undefined
    let history: { role: 'user' | 'assistant'; content: string }[] = []
    try {
      const chat = chatId ? await chats.get(chatId) : null
      if (chat) history = contextFor(chat, await aiAllowsProtected())
    } catch {
      /* chats locked: answer without earlier turns */
    }
    return assistant.suggest(typeof question === 'string' ? question : '', { digest: d, history })
  })
  // Guided creation: the model returns the style JSON only; the window picks the material and builds the batches.
  handle('assistant:guidedStyle', async (_e, request: unknown) => {
    if ((await assistantStatus()).state !== 'ready') return { ok: false, code: 'unavailable', message: 'The assistant is not available.' }
    return assistant.guidedStyle(typeof request === 'string' ? request : '')
  })
  // Pre-export check: loudness numbers of the given Library items (never the analysis itself). Neutral while locked or in a decoy.
  handle('library:loudness', async (_e, ids: unknown) => {
    if (inDecoy() || isLocked() || !Array.isArray(ids)) return {}
    return libraryLoudness(ids.filter((i): i is string => typeof i === 'string').slice(0, 500))
  })
  // Chats (this profile's data folder; encrypted when encryption is on). Neutral failures while locked or in a decoy.
  const chatsOk = (): boolean => !inDecoy() && !isLocked() && modelCapabilities().assistant
  const chatGuard = <T,>(fallback: T, fn: () => Promise<T>) => async (): Promise<T> => {
    if (!chatsOk()) return fallback
    try {
      return await fn()
    } catch {
      return fallback
    }
  }
  handle('chats:list', (_e, query: unknown) => chatGuard([], () => chats.list(typeof query === 'string' ? query : ''))())
  handle('chats:create', (_e, project: unknown) => chatGuard<string | null>(null, () => chats.create(project))())
  handle('chats:open', (_e, id: unknown) =>
    chatGuard<unknown>(null, async () => {
      const c = await chats.get(id)
      return c ? { id: c.id, title: c.title, project: c.project ?? null, messages: visibleMessages(c, await aiAllowsProtected()) } : null
    })()
  )
  handle('chats:rename', (_e, id: unknown, title: unknown) => chatGuard<void>(undefined, () => chats.rename(id, title))())
  handle('chats:remove', (_e, id: unknown) => chatGuard<void>(undefined, () => chats.remove(id))())
  handle('chats:append', (_e, id: unknown, ex: unknown) =>
    chatGuard<unknown>(null, async () => {
      if (!ex || typeof ex !== 'object') return null
      const x = ex as Record<string, unknown>
      return chats.append(id, { user: String(x.user ?? ''), assistant: String(x.assistant ?? ''), change: x.change, project: x.project, prot: await aiAllowsProtected() })
    })()
  )
  handle('chats:setChange', (_e, id: unknown, msgId: unknown, status: unknown) => chatGuard<void>(undefined, () => chats.setChange(id, msgId, status))())
  handle('assistant:repair', async (_e, findings: unknown) => {
    if ((await assistantStatus()).state !== 'ready') return { ok: false, code: 'unavailable', message: 'The assistant is not available.' }
    return assistant.repair(findings)
  })
  // Online assistant (L7). The key never reaches the window; status only says whether one is saved.
  handle('cloud:status', () => (inDecoy() || isLocked() ? NEUTRAL_CLOUD_STATUS : cloud.status()))
  handle('cloud:setEnabled', async (_e, on: unknown) => {
    const s = await ensureSettings()
    if (!s || inDecoy() || isLocked() || typeof on !== 'boolean') return false
    settings = { ...s, ai: { ...s.ai, cloud: { enabled: on } } }
    await saveSettings(settings)
    return true
  })
  handle('cloud:saveKey', async (_e, config: unknown, key: unknown) => {
    if (inDecoy() || isLocked()) return { ok: false, error: 'The assistant is not available.' }
    return saveCloudKey(config, key)
  })
  handle('cloud:removeKey', async (_e, provider?: unknown) => {
    if (inDecoy() || isLocked()) return
    // Undefined/null = remove every key. A bad id must not wipe all keys.
    if (provider === undefined || provider === null) {
      await removeCloudKey()
      return
    }
    if (typeof provider !== 'string' || !(provider in CLOUD_ADAPTERS)) return
    await removeCloudKey(provider as CloudProviderId)
  })
  handle('cloud:listProviders', async () => {
    if (inDecoy() || isLocked()) return [] as CloudProviderId[]
    return listCloudKeyProviders()
  })
  handle('cloud:testOpenAiCompatible', (_e, opts: unknown) => {
    if (inDecoy() || isLocked()) return { ok: false, code: 'unavailable' as const, message: 'The assistant is not available.' }
    const o = opts && typeof opts === 'object' ? (opts as Record<string, unknown>) : {}
    return cloud.testOpenAiCompatible({ optIn: o['optIn'] === true, baseUrl: o['baseUrl'], key: o['key'] })
  })
  handle('cloud:listOpenAiModels', (_e, opts: unknown) => {
    if (inDecoy() || isLocked()) return { ok: false, code: 'unavailable' as const, message: 'The assistant is not available.' }
    const o = opts && typeof opts === 'object' ? (opts as Record<string, unknown>) : {}
    return cloud.listOpenAiModels({
      optIn: o['optIn'] === true,
      refresh: o['refresh'] === true,
      baseUrl: o['baseUrl'],
      key: o['key']
    })
  })
  handle('cloud:ask', (_e, question: unknown, digest: unknown) => cloud.ask(question, digest))
  handle('assistant:finish', () => assistant.finish())
  handle('assistant:cancel', () => assistant.cancel())
  handle('assistant:clear', () => {
    assistant.clear()
  })
  // Approval of assistant/index batches is decided here, not in the window (AI plan O1): single use, bound, expiring.
  handle('ops:approve', async (_e, binding: unknown, confirmed?: unknown) => {
    if (!binding || typeof binding !== 'object') return null
    await aiAllowsProtected()
    // A destructive batch is minted only with the person's explicit confirmation (enforced inside `mint`).
    return opsApprovals.mint(binding as ApprovalBinding, confirmed === true)
  })
  handle('ops:redeem', async (_e, token: unknown, binding: unknown) => {
    await aiAllowsProtected()
    return !!binding && typeof binding === 'object' && opsApprovals.redeem(token, binding as ApprovalBinding)
  })
  handle('library:op', async (_e, op: LibraryOp) => {
    const r = await runOp(op)
    return { error: r.error, created: r.created }
  })
  handle('library:import', (e, paths: string[], how: ImportHow, folderId: string | null, recursive: boolean, dupes: 'skip' | 'keep', removeOriginal?: unknown) => {
    if (how !== 'reference' && how !== 'copy') throw new Error('Choose reference or copy.')
    return startImport(
      paths.map(str),
      how,
      folderId ? str(folderId) : null,
      !!recursive,
      'import',
      (p) => {
        if (!e.sender.isDestroyed()) e.sender.send('library:importProgress', p)
      },
      dupes === 'keep' ? 'keep' : 'skip',
      // R14-beats: a newly imported audio item gets its tempo/beats detected in the background (worker, one at a time).
      (_file, a) => { if (a.kind === 'audio') void musicAnalyser.analyseOnImport(a.id) },
      removeOriginal === 'trash' || removeOriginal === 'delete' ? removeOriginal : 'off'
    )
  })
  handle('library:setPolicy', async (_e, p: PrepPolicy) => {
    if (!PREP_POLICIES.some((x) => x.id === p)) throw new Error('Unknown preparation setting.')
    const current = await ensureSettings()
    if (current) {
      current.preparation = p
      await saveSettings(current)
    }
    await setPrepPolicy(p)
  })
  // Index channels are all named `library:index*`, so the Library section lock (prefix `library:`) covers them and a
  // decoy session refuses them (default deny).
  handle('library:indexSetEnabled', async (_e, on: boolean) => {
    const current = await ensureSettings()
    if (current) {
      // Turning analysis on keeps 'smart' if that was the level; the level itself is chosen where model search is enabled.
      current.indexing = !on ? 'off' : current.indexing === 'smart' ? 'smart' : 'basic'
      await saveSettings(current)
    }
    setIndexing(!!on)
  })
  // Smart indexing (AI plan): the explicit switch for model-based search. Only a profile that may use the models can turn it on
  // (`modelCapabilities`); it implies analysis is on. Off falls back to 'basic'.
  handle('library:indexSetSmart', async (_e, on: boolean) => {
    const current = await ensureSettings()
    const want = !!on && modelCapabilities().aiModels
    if (current) {
      current.indexing = want ? 'smart' : current.indexing === 'off' ? 'off' : 'basic'
      await saveSettings(current)
    }
    if (want) setIndexing(true)
    setSmart(want)
  })
  handle('library:indexSetProtected', async (_e, on: boolean) => {
    const current = await ensureSettings()
    if (current) {
      current.indexProtected = !!on
      await saveSettings(current)
    }
    setIndexProtected(!!on)
  })
  // Sample pack indexing (DAW-D13c2): the folder dialog is opened here, the renderer never sends a path; only pack.json is read.
  const packIndexer = createPackIndexer({
    pick: async (senderId) => {
      const w = BrowserWindow.getAllWindows().find((x) => x.webContents.id === senderId)
      if (!w) return null
      const res = await dialog.showOpenDialog(w, { properties: ['openDirectory'] })
      return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    },
    excluded: () => [app.getPath('userData'), workRoot(), libraryDir()],
    send: (senderId, done) => {
      const w = BrowserWindow.getAllWindows().find((x) => x.webContents.id === senderId)
      if (w && !w.webContents.isDestroyed()) w.webContents.send('library:packIndexDone', done)
    }
  })
  const packSenders = new Set<number>()
  keyring.onLock(() => packIndexer.abortAll())
  app.on('before-quit', () => packIndexer.abortAll())
  handle('library:packIndexStart', (e) => {
    const id = e.sender.id
    if (!packSenders.has(id)) {
      packSenders.add(id)
      e.sender.once('destroyed', () => { packSenders.delete(id); packIndexer.dropSender(id) })
    }
    return packIndexer.start(id)
  })
  handle('library:packIndexCancel', (e, jobId: number) => packIndexer.cancel(e.sender.id, Number(jobId)))
  // Find loop (DAW-D13c3): on request for one item; `library:` prefix, so the section lock and the decoy default deny cover them.
  const loopFinder = createLiveLoopFinder()
  handle('library:loopStored', (_e, id: unknown) => (typeof id === 'string' && id.length <= 200 ? loopFinder.stored(id) : null))
  handle('library:loopFind', (_e, id: unknown) =>
    typeof id === 'string' && id.length <= 200 ? loopFinder.find(id) : { ok: false, error: 'Bad item id.' })
  // Detect tempo / Key & chords (NF-6): on request for one item, detection in a worker; same `library:` lock rules.
  const musicAnalyser = createLiveMusicAnalyser()
  handle('library:musicStored', (_e, id: unknown) => (typeof id === 'string' && id.length <= 200 ? musicAnalyser.stored(id) : null))
  handle('library:musicDetect', (_e, id: unknown) =>
    typeof id === 'string' && id.length <= 200 ? musicAnalyser.detect(id) : { ok: false, error: 'Bad item id.' })
  handle('library:musicCorrect', (_e, id: unknown, correction: unknown) =>
    typeof id === 'string' && id.length <= 200 ? musicAnalyser.correct(id, correction) : { ok: false, error: 'Bad item id.' })
  // R14 Fit to length: plans only (positions), validated request; same lock rules as the analysis it reads.
  handle('library:musicFit', (_e, id: unknown, request: unknown) =>
    typeof id === 'string' && id.length <= 200 ? musicAnalyser.fit(id, request) : { ok: false, error: 'Bad item id.' })
  handle('library:indexStatus', () => indexStatus(sectionLocked('library')))
  handle('library:indexAnalyseNow', (_e, ids: string[]) => resetAnalysis((Array.isArray(ids) ? ids : []).map(str)))
  handle('library:indexClear', () => resetAnalysis())
  handle('library:prepareNow', (_e, ids: string[]) => prepareNow((Array.isArray(ids) ? ids : []).map(str)))
  // Search by meaning (AI plan S1): ranked item ids for the search words; empty when the model or Smart indexing is off.
  handle('library:similar', async (_e, text: string) => {
    const s = await currentLibrary()
    return s ? embedder.search(s, str(text)) : []
  })
  // Suggestions, smart collections and "Sort new items automatically" (AI plan S2). Nothing is applied without accept.
  handle('library:suggestList', async () => {
    const s = await currentLibrary()
    return s ? suggester.list(s) : { folders: [], titles: [] }
  })
  handle('library:suggestAccept', async (_e, req: unknown) => {
    const s = await currentLibrary()
    if (!s) return { moved: 0, titled: 0, error: 'There is no Library yet.' }
    const r = req && typeof req === 'object' ? (req as Record<string, unknown>) : {}
    return suggester.accept(s, { moves: Array.isArray(r.moves) ? (r.moves as never) : [], titles: Array.isArray(r.titles) ? (r.titles as never) : [] })
  })
  handle('library:suggestUndo', async () => {
    const s = await currentLibrary()
    return s ? suggester.undo(s) : { restored: 0, error: 'Nothing to undo.' }
  })
  handle('library:suggestUndoLabel', () => suggester.undoLabel)
  handle('library:sortNewGet', () => !!settings?.sortNewSince)
  handle('library:sortNewSet', async (_e, on: boolean) => {
    const current = await ensureSettings()
    if (current) {
      // Only items that arrive after this moment are ever sorted; switching it off and on again starts afresh.
      current.sortNewSince = on ? new Date().toISOString() : undefined
      await saveSettings(current)
    }
    return !!on
  })
  handle('library:smartSave', (_e, def: unknown) => saveSmart(def))
  handle('library:smartDelete', (_e, id: string) => deleteSmart(str(id)))
  handle('library:smartMembers', async (_e, id: string) => {
    const s = await currentLibrary()
    const def = s ? suggester.smartOf(s).find((c) => c.id === str(id)) : undefined
    return s && def ? suggester.members(s, def) : []
  })
  handle('library:smartStarters', async () => {
    const s = await currentLibrary()
    return s ? starterSet(suggester.autoTagCounts(s), suggester.smartOf(s)) : []
  })
  handle('library:prioritize',(_e, ids: string[]) => prioritize((Array.isArray(ids) ? ids : []).map(str)))
  handle('library:playing', (e, on: boolean) => setPlaybackActive(!!on, e.sender.id))
  let dupSearch: AbortController | null = null
  handle('library:findDuplicates', async (e, scope: string[] | null) => {
    dupSearch?.abort()
    const ac = (dupSearch = new AbortController())
    try {
      return await findDuplicates(Array.isArray(scope) ? scope.map(str) : null, ac.signal, (done, total) => {
        if (!e.sender.isDestroyed()) e.sender.send('library:dupProgress', { done, total })
      })
    } finally {
      if (dupSearch === ac) dupSearch = null
    }
  })
  handle('library:cancelDuplicates', () => dupSearch?.abort(), true)
  handle('library:pathDuplicates', async (_e, paths: string[]) => {
    dupSearch?.abort()
    const ac = (dupSearch = new AbortController())
    try {
      return await findPathDuplicates((Array.isArray(paths) ? paths : []).map(str), ac.signal)
    } finally {
      if (dupSearch === ac) dupSearch = null
    }
  })
  // Duplicate entries in the open project's media (same path / Library item / content).
  let mediaDupScan: AbortController | null = null
  handle('media:findDuplicates', async (e, raw: unknown) => {
    mediaDupScan?.abort()
    const ac = (mediaDupScan = new AbortController())
    const items: DupItem[] = (Array.isArray(raw) ? raw : []).slice(0, 20000).flatMap((r: Record<string, unknown>) =>
      typeof r?.id === 'string' && typeof r.path === 'string'
        ? [{ id: r.id, path: r.path, size: typeof r.size === 'number' ? r.size : undefined, assetId: typeof r.assetId === 'string' ? r.assetId : undefined, protected: isProtectedPath(r.path), missing: r.missing === true }]
        : []
    )
    const lib = await libraryHashes(items.filter((i) => i.protected && i.assetId).map((i) => i.assetId!))
    try {
      return await scanMediaDuplicates(
        items,
        {
          stat: async (p) => {
            const st = await stat(p).catch(() => null)
            return st?.isFile() ? { size: st.size, mtime: Math.round(st.mtimeMs) } : null
          },
          cachedHash: getMetaHash,
          saveHash: setMetaHash,
          hash: (p, signal, onBytes) => hashFile(p, signal, onBytes),
          libraryHash: (id) => lib.get(id)
        },
        ac.signal,
        (done, total) => {
          if (!e.sender.isDestroyed()) e.sender.send('media:dupProgress', { done, total })
        }
      )
    } finally {
      if (mediaDupScan === ac) mediaDupScan = null
    }
  })
  handle('media:cancelDuplicates', () => mediaDupScan?.abort(), true)
  handle('library:cancelImport', (_e, id: number) => cancelImport(Number(id)), true)
  handle('library:checkMissing', () => checkLibraryMissing())
  handle('library:relink', async (_e, ids: string[]) => {
    const res = await dialog.showOpenDialog(win!, { title: 'Find moved Library files in…', properties: ['openDirectory'] })
    if (res.canceled || !res.filePaths[0]) return null
    return relinkAssets(ids.map(str), res.filePaths[0])
  })
  // Conform to originals (CF-conform-b): the folder is always chosen through the native dialog; the renderer never passes a path.
  handle('library:conformPreview', async (_e, ids: string[]) => {
    const hooked = testPickFolder(process.env, app.isPackaged)
    const res = hooked ? { canceled: false, filePaths: [hooked] } : await dialog.showOpenDialog(win!, { title: 'Folder with the original files…', properties: ['openDirectory'] })
    if (res.canceled || !res.filePaths[0]) return null
    return conformPreview(Array.isArray(ids) ? ids.map(str) : [], res.filePaths[0])
  })
  handle('library:conformApply', (_e, token: number) => conformApply(Number(token)))
  handle('library:conformUndo', () => conformUndo())
  handle('library:emptyRemoved', () => emptyRemoved())

  // Backups, restores and moves copy the Library folder byte for byte (nothing is decrypted).
  let copying: AbortController | null = null
  const switchable = new Set<string>()
  const copyProgress = (e: Electron.IpcMainInvokeEvent) => (p: CopyProgress) => {
    if (!e.sender.isDestroyed()) e.sender.send('library:copyProgress', p)
  }
  const pickFolder = async (title: string): Promise<string | null> => {
    const res = await dialog.showOpenDialog(win!, { title, properties: ['openDirectory', 'createDirectory'] })
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
  }
  /** Runs a whole-Library copy with nothing else changing the Library meanwhile. */
  const exclusiveCopy = async <T,>(why: string, needBytes: number, parent: string, fn: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    if (copying) throw new Error('A Library backup, restore or move is already running.')
    if (libraryBusy()) throw new Error('Wait for the Library’s imports and moves to finish first.')
    const free = await freeBytes(parent)
    if (free < needBytes * 1.05 + 50e6) throw new Error(`Not enough free space there (about ${(needBytes / 1e9).toFixed(1)} GB needed, ${(free / 1e9).toFixed(1)} GB free).`)
    copying = new AbortController()
    setMaintenance(why)
    stopPreparation()
    try {
      return await fn(copying.signal)
    } finally {
      copying = null
      setMaintenance(null)
      kickPreparation()
    }
  }
  const librarySize = async (root: string): Promise<number> => (await libraryFiles(root)).reduce((n, f) => n + f.size, 0)
  handle('library:cancelCopy', () => copying?.abort())
  handle('library:backup', async (e) => {
    const s = await currentLibrary()
    if (!s) throw new Error('There is no Library to back up.')
    const parent = await pickFolder('Folder to save the Library backup in')
    if (!parent) return null
    return exclusiveCopy('The Library is being backed up. Try again when that has finished.', await librarySize(s.root), parent, (signal) =>
      backupLibrary(s.root, parent, signal, copyProgress(e))
    )
  })
  handle('library:checkBackup', async (e): Promise<BackupCheck | null> => {
    const dir = await pickFolder('Choose the Library backup folder')
    if (!dir) return null
    const { manifest, problems } = await verifyBackup(dir, undefined, copyProgress(e))
    return { dir, createdAt: manifest.createdAt, mode: manifest.mode, areas: manifest.areas, files: manifest.files.length, bytes: manifest.files.reduce((n, f) => n + f.size, 0), problems }
  })
  handle('library:restore', async (e, dir: string) => {
    const from = str(dir)
    const { manifest } = await verifyBackup(from, undefined, () => {})
    const parent = await pickFolder('Folder to restore the Library into (a new folder is made there)')
    if (!parent) return null
    const bytes = manifest.files.reduce((n, f) => n + f.size, 0)
    const r = await exclusiveCopy('A Library backup is being restored. Try again when that has finished.', bytes, parent, (signal) => restoreBackup(from, parent, signal, copyProgress(e)))
    switchable.add(path.resolve(r.dir).toLowerCase())
    return r
  })
  /**
   * Opens another Library folder: locks areas, remembers it in the known list, stops preparation
   * for the old folder, then starts preparation for the new one. Files in the previous folder stay.
   */
  const switchLibrary = async (dir: string, opts?: { requireKnownOrSwitchable?: boolean }): Promise<void> => {
    const current = await ensureSettings()
    if (!current) throw new Error('Settings are not available.')
    const resolved = path.resolve(dir)
    if (opts?.requireKnownOrSwitchable) {
      const known = normalizeKnownLibraries(current.knownLibraries, current.libraryDir)
      const ok =
        switchable.has(resolved.toLowerCase()) || known.some((k) => samePath(k.path, resolved)) || samePath(resolved, libraryDir())
      if (!ok) throw new Error('Only a known Library, or one just restored or moved here, can be opened this way.')
    }
    // A restored copy shares its areas' ids with the original: start the other folder locked.
    await lockAllAreas()
    const known = upsertKnownLibrary(normalizeKnownLibraries(current.knownLibraries, current.libraryDir), {
      path: resolved,
      name: libraryDisplayName(resolved)
    })
    settings = { ...current, libraryDir: resolved, knownLibraries: known }
    await saveSettings(settings)
    stopPreparation()
    libraryDirChanged()
    kickPreparation()
    // Refresh the remembered item count once the new Library is open (best-effort).
    try {
      const snap = await librarySnapshot()
      if (snap.exists && settings) {
        settings = {
          ...settings,
          knownLibraries: upsertKnownLibrary(settings.knownLibraries ?? known, {
            path: resolved,
            itemCount: snap.assets.length
          })
        }
        await saveSettings(settings)
      }
    } catch {
      /* ignore */
    }
  }
  handle('library:switchTo', async (_e, dir: string) => {
    const d = str(dir)
    await switchLibrary(d, { requireKnownOrSwitchable: true })
    return d
  })
  handle('library:known', async (): Promise<KnownLibraryView[]> => {
    const current = await ensureSettings()
    if (!current) return []
    const active = current.libraryDir || libraryDir()
    const list = normalizeKnownLibraries(current.knownLibraries, active)
    return list.map((k) => ({
      ...k,
      missing: !existsSync(k.path),
      active: samePath(k.path, active)
    }))
  })
  handle('library:close', async (_e, dir: string) => {
    const d = path.resolve(str(dir))
    const current = await ensureSettings()
    if (!current) throw new Error('Settings are not available.')
    const known = normalizeKnownLibraries(current.knownLibraries, current.libraryDir)
    if (!known.some((k) => samePath(k.path, d))) throw new Error('That Library is not on the list.')
    const nextPath = nextLibraryAfterClose(known, d)
    const remaining = removeKnownLibrary(known, d)
    // Files are never deleted: closing only forgets the folder from this profile's list.
    if (current.libraryDir && samePath(current.libraryDir, d)) {
      if (nextPath) {
        await switchLibrary(nextPath)
        const after = await ensureSettings()
        if (after) {
          settings = { ...after, knownLibraries: removeKnownLibrary(normalizeKnownLibraries(after.knownLibraries, after.libraryDir), d) }
          await saveSettings(settings)
        }
      } else {
        await lockAllAreas()
        // Point at a missing placeholder so the default Documents library is not reopened by accident.
        const emptyRoot = path.join(app.getPath('userData'), 'closed-library-placeholder')
        settings = { ...current, libraryDir: emptyRoot, knownLibraries: remaining }
        await saveSettings(settings)
        stopPreparation()
        libraryDirChanged()
      }
    } else {
      settings = { ...current, knownLibraries: remaining }
      await saveSettings(settings)
    }
    return { closed: d, active: settings?.libraryDir ?? null }
  })
  handle('library:removeKnown', async (_e, dir: string) => {
    const d = path.resolve(str(dir))
    const current = await ensureSettings()
    if (!current) throw new Error('Settings are not available.')
    if (current.libraryDir && samePath(current.libraryDir, d)) {
      throw new Error('Close the active Library instead of removing it from the list.')
    }
    const remaining = removeKnownLibrary(normalizeKnownLibraries(current.knownLibraries, current.libraryDir), d)
    settings = { ...current, knownLibraries: remaining }
    await saveSettings(settings)
    return remaining
  })
  handle('library:locate', async (_e, dir: string) => {
    const old = path.resolve(str(dir))
    const current = await ensureSettings()
    if (!current) return null
    const res = await dialog.showOpenDialog(win!, {
      title: 'Locate Library folder',
      defaultPath: old,
      properties: ['openDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    const found = path.resolve(res.filePaths[0])
    let known = removeKnownLibrary(normalizeKnownLibraries(current.knownLibraries, current.libraryDir), old)
    known = upsertKnownLibrary(known, { path: found, name: libraryDisplayName(found) })
    settings = { ...current, knownLibraries: known }
    await saveSettings(settings)
    await switchLibrary(found)
    return found
  })
  handle('library:newLibrary', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'New Library folder',
      defaultPath: libraryDir(),
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    const dir = path.resolve(res.filePaths[0])
    await switchLibrary(dir)
    await createLibrary()
    const snap = await librarySnapshot()
    const current = await ensureSettings()
    if (current) {
      settings = {
        ...current,
        libraryDir: dir,
        knownLibraries: upsertKnownLibrary(normalizeKnownLibraries(current.knownLibraries, dir), {
          path: dir,
          itemCount: snap.assets.length
        })
      }
      await saveSettings(settings)
    }
    return dir
  })
  handle('library:combine', async (_e, sourceRoot: string, how: string, closeSource: boolean) => {
    const h = how === 'reference' ? 'reference' : 'copy'
    const current = await ensureSettings()
    if (!current) return { ok: false as const, error: 'Settings are not available.' }
    const known = normalizeKnownLibraries(current.knownLibraries, current.libraryDir)
    return startCombineJob({
      sourceRoot: str(sourceRoot),
      how: h,
      closeSource: !!closeSource,
      knownRoots: known.map((k) => k.path)
    })
  })
  handle('library:combineReport', (_e, id: string) => combineJobReport(str(id)))
  handle('library:combineRemoveAdded', (_e, id: string) => removeCombineAdded(str(id)))
  handle('library:move', async (e) => {
    const s = await currentLibrary()
    if (!s) throw new Error('There is no Library to move.')
    if (jobsRunning()) throw new Error('Wait for running jobs to finish (or pause them) before moving the Library.')
    const parent = await pickFolder('Folder to move the Library into (a new folder is made there)')
    if (!parent) return null
    const from = s.root
    const r = await exclusiveCopy('The Library is being moved. Try again when that has finished.', await librarySize(from), parent, (signal) =>
      copyLibraryTo(from, parent, signal, copyProgress(e))
    )
    // Only once the copy is complete and checked does the app use it; the old folder stays as it was.
    await switchLibrary(r.dir)
    return { ...r, from }
  })
  // Passwords pass through here to the key derivation only; they are never stored or logged.
  handle('library:protectSetup', (_e, password: unknown, recovery: boolean) => wipingSecrets([password], () => setupShared(secretArg(password), !!recovery)))
  // `domain` null is the shared protected area; otherwise a folder with its own password.
  const area = (d: unknown): string | null => (d ? str(d) : null)
  handle('library:protectUnlock', (_e, password: unknown, domain: string | null) => wipingSecrets([password], () => unlockArea(area(domain), secretArg(password))))
  handle('library:protectRecover', (_e, recoveryKey: string, next: unknown, domain: string | null) =>
    wipingSecrets([next], () => recoverArea(area(domain), str(recoveryKey), secretArg(next)))
  )
  handle('library:protectChangePassword', (_e, current: unknown, next: unknown, domain: string | null) =>
    wipingSecrets([current, next], () => changeAreaPassword(area(domain), secretArg(current), secretArg(next)))
  )
  handle('library:protectNewRecoveryKey', (_e, domain: string | null) => newAreaRecoveryKey(area(domain)))
  handle('library:protectLock', (_e, domains: string[]) => lockAreas(Array.isArray(domains) ? domains.map(str) : []))
  handle('library:protectLockAll', () => lockAllAreas())
  handle('library:setAutoLock', (_e, a: { idleMinutes: number; onSleep: boolean }) =>
    setAutoLock({ idleMinutes: Number(a?.idleMinutes) || 0, onSleep: !!a?.onSleep })
  )
  handle('library:newProtectedFolder', (_e, name: string, parent: string | null) => createProtectedFolder(str(name), parent ? str(parent) : null))
  handle('library:newSeparateFolder', (_e, name: string, parent: string | null, password: unknown, recovery: boolean) =>
    wipingSecrets([password], () => createSeparateFolder(str(name), parent ? str(parent) : null, secretArg(password), !!recovery))
  )
  handle('library:setStrict', async (_e, on: boolean) => {
    await setStrict(!!on)
    // Steps skipped under strict mode are done once it's off.
    if (!on) await forgetSteps([])
  })
  handle('library:importInterrupted', (e) =>
    importInterruptedAgain((p) => {
      if (!e.sender.isDestroyed()) e.sender.send('library:importProgress', p)
    })
  )
  handle('library:dismissInterrupted', () => dismissAllInterrupted())
  handle('library:collect', (e, items: (MediaItem | AudioTrack)[], folderId: string) =>
    collectSources(Array.isArray(items) ? items.filter((i) => i && typeof i.path === 'string') : [], str(folderId), (done, total) => {
      if (!e.sender.isDestroyed()) e.sender.send('library:collectProgress', { done, total })
    })
  )
  const ids = (v: unknown): string[] => (Array.isArray(v) ? v.map(str) : [])
  const kindOf = (v: unknown): 'move' | 'copy' => (v === 'copy' ? 'copy' : 'move')
  const progressTo = (e: Electron.IpcMainInvokeEvent) => (p: TransferProgress) => {
    if (!e.sender.isDestroyed()) e.sender.send('library:transferProgress', p)
  }
  handle('library:planTransfer', (_e, list: string[], folderId: string | null, kind: string) => planTransfer(ids(list), folderId ? str(folderId) : null, kindOf(kind)))
  handle('library:transfer', (e, list: string[], folderId: string | null, kind: string) =>
    runTransfer(ids(list), folderId ? str(folderId) : null, kindOf(kind), progressTo(e))
  )
  handle('library:planEncrypt', () => planEncryptLibrary())
  handle('library:encrypt', (e) => encryptLibrary(progressTo(e)))
  handle('library:leaveEncrypted', () => leaveEncryptedMode())
  handle('library:saveCopies', async (e, list: string[]) => {
    const res = await dialog.showOpenDialog(win!, { title: 'Save unencrypted copies in…', properties: ['openDirectory', 'createDirectory'] })
    if (res.canceled || !res.filePaths[0]) return null
    const dir = res.filePaths[0]
    if (path.resolve(dir).toLowerCase().startsWith(path.resolve(libraryDir()).toLowerCase())) return { error: 'Choose a folder outside the Library.' }
    return saveUnencryptedCopies(ids(list), dir, progressTo(e))
  })

  /** `filePath` saves straight to that file (Save); without it a dialog asks (Save As, plain copy). */
  /** `name` is an unsaved project's own name, suggested in the dialog. */
  handle('project:save', async (_e, project: Project, opts: { plain?: boolean; filePath?: string | null; protection?: DomainRecord | null; name?: string | null } = {}) => {
    const plain = !!opts.plain
    const protection = !plain && opts.protection ? projectRecord(opts.protection) : null
    if (protection && !keyring.isUnlocked(protection.id, 'project')) throw new Error('This project is locked. Unlock it first.')
    let file = !plain && opts.filePath ? str(opts.filePath) : null
    if (!file && !plain) {
      file = testSaveAsPath(process.env, app.isPackaged)
      if (file === ':cancel') return null
    }
    if (!file) {
      const projects = (await ensureSettings())?.folders?.projects
      const named = typeof opts.name === 'string' && !projectNameProblem(opts.name) ? `${opts.name.trim()}.montage.json` : 'My Montage.montage.json'
      const res = await dialog.showSaveDialog(win!, {
        title: plain ? 'Save unencrypted copy' : 'Save project',
        defaultPath: opts.filePath ?? (projects ? path.join(projects, named) : named),
        filters: [{ name: 'Montage project', extensions: ['json'] }]
      })
      if (res.canceled || !res.filePath) return null
      file = res.filePath
    }
    await writeProjectTo(file, project, protection, plain)
    if (!plain) void noteLibraryUse(file, project, !!protection)
    return file
  })
  /**
   * Saves the open project to its file, then renames that file in the same folder. A name already
   * used there is refused with a free "Name (2)" suggestion. A protected file stays encrypted.
   */
  handle('project:rename', async (_e, file: string, name: string, project: Project, protectedBy: DomainRecord | null) => {
    const from = str(file)
    if (!isProjectFileName(from) || !existsSync(from)) return { error: 'The project file is no longer there. Save the project again first.' }
    const protection = protectedBy ? projectRecord(protectedBy) : null
    if (protection && !keyring.isUnlocked(protection.id, 'project')) return { error: 'This project is locked. Unlock it first.' }
    const plan = planRename(from, str(name), existsSync)
    if (plan.kind === 'refused') return { error: plan.error, ...(plan.suggestion ? { suggestion: plan.suggestion } : {}) }
    try {
      await writeProjectTo(from, project, protection, false)
      if (plan.kind === 'same') return { filePath: from }
      // Checked again just before: a rename on Windows would replace a file that appeared meanwhile.
      if (plan.kind === 'move' && existsSync(plan.to)) return { error: `A project called “${str(name).trim()}” is already in that folder.` }
      await renameRetrying(from, plan.to)
    } catch (err) {
      return { error: (err as Error).message }
    }
    await updateWipeIndex({ addProjects: [plan.to] })
    void renameProjectUse(from, plan.to, projectNameOf(plan.to))
      .catch(() => {})
      .then(() => noteLibraryUse(plan.to, project, !!protection))
    return { filePath: plan.to }
  })
  handle('project:open', async (): Promise<OpenedProject | LockedProjectFile | null> => {
    const answered = testOpenPath(process.env, app.isPackaged)
    if (answered) return openProjectFile(answered)
    const projects = (await ensureSettings())?.folders?.projects
    const res = await dialog.showOpenDialog(win!, {
      title: 'Open project',
      ...(projects ? { defaultPath: projects } : {}),
      properties: ['openFile'],
      filters: [{ name: 'Montage project', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    return openProjectFile(res.filePaths[0])
  })

  /** Only files already in the recent list can be opened this way. */
  handle('project:openRecent', async (_e, file: string): Promise<OpenedProject | LockedProjectFile | { error: string; gone?: boolean }> => {
    const current = (await ensureSettings()) ?? defaultSettings()
    const target = str(file)
    if (!current.ui.recent.includes(target)) return { error: 'That project is no longer in the recent list.', gone: true }
    if (!existsSync(target)) return { error: 'That project file no longer exists.', gone: true }
    try {
      return await openProjectFile(target)
    } catch (err) {
      return { error: (err as Error).message }
    }
  })

  /** Rolling backups of a project the user has in the recent list (names are opaque; no project name leaks). */
  handle('project:listBackups', async (_e, file: string): Promise<{ name: string; time: number; bytes: number; sealed: boolean }[] | { error: string }> => {
    const target = str(file)
    if (!(await ensureSettings())?.ui.recent.includes(target)) return { error: 'Open the project first.' }
    return listRollingBackups(target)
  })
  /** Restores a backup as a NEW file beside the project; never overwrites. */
  handle('project:restoreBackup', async (_e, file: string, backupName: string): Promise<{ filePath: string } | { error: string }> => {
    const target = str(file)
    if (!(await ensureSettings())?.ui.recent.includes(target)) return { error: 'Open the project first.' }
    try {
      return { filePath: await restoreRollingBackupCopy(target, str(backupName)) }
    } catch (err) {
      return { error: (err as Error).message }
    }
  })

  // ---------- project snapshots (named versions + automatic history) ----------
  /** Only a project in the recent list that is not currently locked has snapshots reachable; ids are opaque file names of that project's own folder. */
  const snapshotTarget = async (file: string): Promise<string | { error: string }> => {
    const target = str(file)
    if (!(await ensureSettings())?.ui.recent.includes(target)) return { error: 'Open the project first.' }
    if (lockedFiles.has(target)) return { error: 'Unlock the project first.' }
    return target
  }
  handle('project:snapshots:list', async (_e, file: string) => {
    const target = await snapshotTarget(file)
    return typeof target === 'string' ? listProjectSnapshots(target) : target
  })
  handle('project:snapshots:create', async (_e, file: string, label: string) => {
    const target = await snapshotTarget(file)
    if (typeof target !== 'string') return target
    try {
      return await createManualSnapshot(target, str(label))
    } catch (err) {
      return { error: (err as Error).message }
    }
  })
  /** Replaces the project file with a snapshot after taking a 'before-restore' snapshot (undoable). The window reopens the file afterwards. */
  handle('project:snapshots:restore', async (_e, file: string, id: string) => {
    const target = await snapshotTarget(file)
    if (typeof target !== 'string') return target
    try {
      return await restoreProjectSnapshot(target, str(id))
    } catch (err) {
      return { error: (err as Error).message }
    }
  })

  // ---------- projects with their own password ----------
  const wrongPassword = { error: 'That password isn’t right.' }
  // Secrets arrive as bytes (or text from older callers); `wipingSecrets` zeroes them even on an early return or a throw.
  handle('project:unlockFile', (_e, file: string, password: unknown) => wipingSecrets([password], async () => {
    const target = str(file)
    if (!lockedFiles.has(target)) return { error: 'Open the project again.' }
    const read = await unlockProjectFile(target, secretArg(password))
    return read ? openedProject(target, read) : wrongPassword
  }))
  handle('project:recoverFile', (_e, file: string, recoveryKey: string, next: unknown) => wipingSecrets([next], async () => {
    const target = str(file)
    if (!lockedFiles.has(target)) return { error: 'Open the project again.' }
    const read = await recoverProjectFile(target, str(recoveryKey), secretArg(next))
    return read ? openedProject(target, read) : { error: 'That recovery key isn’t right.' }
  }))
  handle('project:protect', (_e, password: unknown, recovery: boolean, filePath: string | null) => wipingSecrets([password], async () => {
    const file = filePath ? str(filePath) : null
    const transition = documentLifetime.beginProtectionChange()
    let changedDomain: string | undefined
    try {
      const made = await serializeAudioProtection(() => withIdleRecording(() => protectProject(secretArg(password), !!recovery, file)))
      changedDomain = made.record.id
      setRecordingProjectDomain(made.record.id)
      await protectProjectJobs(made.record.id, file)
      if (file) await readProject(file)
      return made
    } finally { documentLifetime.finishProtectionChange(transition, { ok: changedDomain !== undefined, protectionId: changedDomain }) }
  }))
  const audioDomain = (raw: unknown): string => {
    if (raw === null) return APP_DOMAIN
    if (typeof raw !== 'string' || !/^[0-9a-f]{32}$/.test(raw) || raw === APP_DOMAIN) throw new Error('Invalid project audio domain.')
    return raw
  }
  handle('audio:protection:originals', (_e, domain: unknown) => audioOriginals(audioDomain(domain)))
  handle('audio:protection:failure', (_e, domain: unknown) => audioMigrationFailure(audioDomain(domain)))
  handle('audio:protection:pending', async (_e, domain: unknown) => audioDomain(domain) === APP_DOMAIN && isEncrypted() ? (await pendingAudioProjects()).length : 0)
  handle('audio:protection:showOriginal', async (_e, domain: unknown, index: unknown) => {
    const originals = (await audioOriginals(audioDomain(domain))).filter((x) => !x.removedAt)
    if (!Number.isInteger(index) || Number(index) < 0 || Number(index) >= originals.length) throw new Error('Invalid original recording.')
    shell.showItemInFolder(originals[Number(index)]!.source)
  })
  handle('audio:protection:removeOriginals', async (_e, domain: unknown) => {
    const id = audioDomain(domain)
    const originals = (await audioOriginals(id)).filter((x) => !x.removedAt)
    if (!originals.length) return { removed: [], retained: [] }
    const result = await dialog.showMessageBox(win!, {
      type: 'warning', title: 'Remove unencrypted originals?',
      message: `Remove ${originals.length} unencrypted original recording${originals.length === 1 ? '' : 's'}?`,
      detail: 'Any other project still using these originals will show missing media; you can relink it. Only originals with a verified encrypted copy will be removed. Deleting files is not a secure wipe, especially on SSDs.',
      buttons: ['Cancel', 'Remove unencrypted originals'], defaultId: 0, cancelId: 0, noLink: true
    })
    return result.response === 1 ? removeAudioOriginals(id, true) : { removed: [], retained: [] }
  })
  handle('project:unprotect', (_e, record: unknown, password: unknown, filePath: string | null) => wipingSecrets([password], async () => {
    const r = projectRecord(record)
    const transition = documentLifetime.beginProtectionChange()
    let changed = false
    try {
      if (!(await serializeAudioProtection(() => withIdleRecording(() => unprotectProject(r, secretArg(password), filePath ? str(filePath) : null))))) return wrongPassword
      changed = true
      unprotectProjectJobs(r.id)
      setRecordingProjectDomain(null)
      return { ok: true }
    } finally { documentLifetime.finishProtectionChange(transition, { ok: changed, protectionId: null }) }
  }))
  /**
   * The window moved on from a protected project (another project, or its password was removed):
   * its key is dropped, unless exports of it are still to finish (they hold it until the app locks).
   */
  handle('project:forget', async (_e, id: string) => {
    const target = str(id)
    if (!openProjectIds().includes(target) || projectJobsActive(target)) return
    documentLifetime.invalidateDomains([target])
    await withStoppedRecording(async () => {
      if (!openProjectIds().includes(target) || projectJobsActive(target)) return
      await closeProjectJobs(target)
      if (!openProjectIds().includes(target) || projectJobsActive(target)) return
      keyring.lock([target])
    })
  })
  handle('project:changePassword', (_e, record: unknown, current: unknown, next: unknown, filePath: string | null) => wipingSecrets([current, next], async () => {
    const updated = await serializeAudioProtection(() => changeProjectPassword(projectRecord(record), secretArg(current), secretArg(next), filePath ? str(filePath) : null))
    return updated ? { record: updated } : wrongPassword
  }))
  handle('project:newRecoveryKey', (_e, record: unknown, filePath: string | null) => serializeAudioProtection(() => newProjectRecoveryKey(projectRecord(record), filePath ? str(filePath) : null)))
  handle('project:lock', (_e, id: string) => lockProjects(openProjectIds().filter((x) => x === str(id))))
  /** The window's answer to `project:flush`; works while the app is locking, for protected autosaves only. */
  handle(
    'project:flushed',
    async (_e, data: SessionData | null) => {
      try {
        if (data?.protection && keyring.isUnlocked(data.protection.id, 'project')) await writeSession(data)
      } finally {
        flushed?.()
      }
    },
    true
  )

  handle('storage:info', async (): Promise<StorageInfo> => {
    const [renderCache, proxies, thumbnails, backups, work] = await Promise.all([
      dirUsage(renderCacheDir()),
      dirUsage(proxiesDir()),
      dirUsage(thumbsDir()),
      dirUsage(backupsDir()),
      dirUsage(workRoot())
    ])
    return { usage: { renderCache, proxies, thumbnails, backups, work }, encrypted: isEncrypted() }
  })
  handle('storage:clear', async (_e, kind: StorageKind): Promise<{ ok: boolean; error?: string }> => {
    if (kind === 'renderCache') {
      if (renderActive()) return { ok: false, error: 'An export that is rendering or paused still uses these clips. Let it finish, or remove it in Jobs, first.' }
      await clearRenderCache()
    } else if (kind === 'proxies') {
      await clearProxies()
      await forgetSteps(['proxy', 'wave'])
    } else if (kind === 'thumbnails') {
      await clearThumbnails()
      await forgetSteps(['thumb'])
    } else if (kind === 'backups') await clearBackups()
    else return { ok: false, error: 'Unknown item.' }
    return { ok: true }
  })

  // Maintenance centre (R14): health + confirm-gated repairs; locked/decoy gated; proxy/thumb busy gated.
  registerMaintIpc(handle, {
    reportsDir: path.join(app.getAppPath(), 'planning', 'reports'),
    tempRoot: os.tmpdir(),
    isLocked,
    inDecoy,
    // Proxies + audio waveforms share the proxy queue; thumbnails use the scheduler thumb lane.
    derivedCacheBusy: () => {
      const q = proxyQueueSize()
      if (q.queued + q.running > 0) return true
      return scheduler.snapshot().running.some((r) => r.label === 'making thumbnails' && r.count > 0)
    },
    storageInfo: async () => {
      const [renderCache, proxies, thumbnails, backups, work] = await Promise.all([
        dirUsage(renderCacheDir()),
        dirUsage(proxiesDir()),
        dirUsage(thumbsDir()),
        dirUsage(backupsDir()),
        dirUsage(workRoot())
      ])
      return { usage: { renderCache, proxies, thumbnails, backups, work }, encrypted: isEncrypted() }
    },
    previousRun: () =>
      previousRun.previousCrashAt
        ? { endedUncleanly: true as const, startedAt: previousRun.previousCrashAt }
        : null,
    clearStorage: async (kind) => {
      if (kind === 'renderCache') {
        if (renderActive()) {
          return {
            ok: false,
            error:
              'An export that is rendering or paused still uses these clips. Let it finish, or remove it in Jobs, first.'
          }
        }
        await clearRenderCache()
      } else if (kind === 'proxies') {
        await clearProxies()
        await forgetSteps(['proxy', 'wave'])
      } else if (kind === 'thumbnails') {
        await clearThumbnails()
        await forgetSteps(['thumb'])
      } else {
        return { ok: false, error: 'That storage kind is not cleared from Maintenance.' }
      }
      return { ok: true }
    },
    openPath: (file) => shell.openPath(file)
  })

  handle('preview:proxies', async (e, reqs: ProxyRequest[], priority: ProxyPriority) => {
    const list = (Array.isArray(reqs) ? reqs : [])
      .filter((r) => r && typeof r.path === 'string' && ['image', 'gif', 'video', 'audio', 'alpha', 'alphaMotion'].includes(r.kind))
      .slice(0, 20000)
    if (priority === 'background') setWanted(e.sender.id, new Set(list.map((r) => r.path)))
    return requestProxies(list, priority === 'interactive' ? 'interactive' : 'background')
  })
  handle('preview:peekProxy', async (_e, r: ProxyRequest) =>
    r && typeof r.path === 'string' && (r.kind === 'video' || r.kind === 'gif') ? peekProxy({ path: r.path, kind: r.kind }) : null
  )
  handle('preview:waveform', async (_e, file: string) => (typeof file === 'string' ? waveform(file) : null))
  handle('audio:measure', async (e, raw: Project): Promise<Loudness | { error: string }> => {
    measuring.get(e.sender.id)?.abort()
    const abort = new AbortController()
    measuring.set(e.sender.id, abort)
    let work: string | null = null
    try {
      const project = normalizeProject(raw)
      const a = effectiveArrangement(project)
      const fps = project.render.fps
      work = await makeWorkDir('loudness')
      // Protected media: the loudness measurement's partial mixes are sealed scratch, not plain WAV in the temp folder.
      const sealed = readsProtectedContent(project) && (await mmencWriteUsable(FFMPEG_BIN))
      return await measureMix(project, a, Math.round(a.duration * fps) / fps, work, abort.signal, sealed)
    } catch (err) {
      return { error: abort.signal.aborted ? 'Cancelled.' : (err as Error).message.split('\n')[0] }
    } finally {
      if (measuring.get(e.sender.id) === abort) measuring.delete(e.sender.id)
      if (work) await rm(work, { recursive: true, force: true }).catch(() => {})
    }
  })
  /** Per-clip LUFS of a trimmed source window (CE-clip-normalize); same ebur128 path as mix measure. */
  handle(
    'audio:measureClip',
    async (
      e,
      raw: { path?: unknown; in?: unknown; duration?: unknown }
    ): Promise<{ lufs: number | null } | { error: string }> => {
      measuring.get(e.sender.id)?.abort()
      const abort = new AbortController()
      measuring.set(e.sender.id, abort)
      try {
        const file = typeof raw?.path === 'string' ? raw.path : ''
        const inSec = typeof raw?.in === 'number' && Number.isFinite(raw.in) ? raw.in : 0
        const duration = typeof raw?.duration === 'number' && Number.isFinite(raw.duration) ? raw.duration : 0
        if (!file || duration <= 0) return { error: 'Need a media path and a positive duration.' }
        const lufs = await measureClipLoudness(file, inSec, duration, abort.signal)
        return { lufs }
      } catch (err) {
        return { error: abort.signal.aborted ? 'Cancelled.' : (err as Error).message.split('\n')[0] }
      } finally {
        if (measuring.get(e.sender.id) === abort) measuring.delete(e.sender.id)
      }
    }
  )
  handle('layers:probe', async (_e, paths: string[]) =>
    probeOverlayFiles((Array.isArray(paths) ? paths : []).filter((p) => typeof p === 'string').slice(0, 200))
  )

  // Disk space is checked by the export estimate (shown before exporting) and again before each video starts.
  handle('render:check', async (_e, project: Project): Promise<RenderCheck> => {
    const { missing, corrupt } = await checkInputs(project, new AbortController().signal)
    return { missing, corrupt, spaceError: null }
  })
  /** One estimate per window at a time: a newer request stops the older one, which reports itself stale. */
  handle('estimate:run', async (e, project: Project, request: unknown, token: number): Promise<EstimateReply> => {
    estimating.get(e.sender.id)?.abort()
    const abort = new AbortController()
    estimating.set(e.sender.id, abort)
    try {
      const current = (await ensureSettings()) ?? defaultSettings()
      const snap = renderSnapshot(project, current.outputDir, request === undefined || request === null ? undefined : exportRequest(request))
      const estimate = await estimateSnapshot(snap, abort.signal, queueAhead())
      // Other profiles share this computer's encoder: a neutral note (never who), from the run registry.
      if (getRole().kind === 'profile' && othersRunningJobs(await runRegistry.others()) > 0)
        estimate.notes = [...estimate.notes, 'Another profile is exporting right now, so this export may start later or run slower.']
      return abort.signal.aborted ? { token, stale: true } : { token, estimate }
    } catch (err) {
      if (abort.signal.aborted) return { token, stale: true }
      return { token, error: (err as Error).message }
    } finally {
      if (estimating.get(e.sender.id) === abort) estimating.delete(e.sender.id)
    }
  })
  /** A short sample of the export at its real settings; queued jobs wait meanwhile. */
  handle('estimate:sample', async (e, project: Project, request: unknown): Promise<SampleReply> => {
    if (sampling) return { error: 'A sample is already running.' }
    if (benchProgress().running) return { error: 'The benchmark is running. Wait for it to finish, then measure a sample.' }
    if (!holdQueue(true)) return { error: 'An export or conversion is running. Wait for it to finish (or pause it), then measure a sample.' }
    const abort = new AbortController()
    sampling = abort
    try {
      const current = (await ensureSettings()) ?? defaultSettings()
      const snap = renderSnapshot(project, current.outputDir, request === undefined || request === null ? undefined : exportRequest(request))
      const sample = await sampleSnapshot(snap, abort.signal, (step, fraction) => {
        if (!e.sender.isDestroyed()) e.sender.send('estimate:sampleProgress', { step, fraction })
      })
      return { sample }
    } catch (err) {
      if (abort.signal.aborted) return { cancelled: true }
      return { error: (err as Error).message.split('\n')[0].slice(0, 300) }
    } finally {
      sampling = null
      holdQueue(false)
    }
  })
  handle('estimate:cancelSample', () => sampling?.abort(), true)
  handle(
    'jobs:addRender',
    async (_e, project: Project, skippedInputs: string[], request?: unknown, protectedBy?: string | null, projectFile?: string | null, library?: unknown) => {
      const current = (await ensureSettings()) ?? defaultSettings()
      const out = await libraryOutput(outputChoice(library), !!protectedBy)
      if (!out.dir) await updateWipeIndex({ outputDir: current.outputDir })
      const req = request === undefined || request === null ? undefined : exportRequest(request)
      return addRenderJob(
        project,
        out.dir ?? current.outputDir,
        (skippedInputs ?? []).map(str),
        req,
        protectedBy ? str(protectedBy) : null,
        projectFile ? str(projectFile) : null,
        out.library
      )
    }
  )
  handle('export:targets', async (_e, project: Project, request: unknown) => {
    const current = (await ensureSettings()) ?? defaultSettings()
    return exportTargets(normalizeProject(project), current.outputDir, exportRequest(request))
  })
  handle('jobs:addConvert', async (_e, items: ConvertRequestItem[], s: ConvertSettings, sample: number | null, library?: unknown) => {
    const current = (await ensureSettings()) ?? defaultSettings()
    try {
      const out = await libraryOutput(outputChoice(library), false)
      const root = out.dir ? path.join(out.dir, 'Converted') : (current.folders?.convert ?? path.join(current.outputDir, 'Converted'))
      return addConvertJob(items, s, root, sample ? Math.max(1, Math.floor(sample)) : null, out.library)
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })
  handle('split:pick', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Open a video or sound file to split or trim',
      properties: ['openFile'],
      filters: [
        { name: 'Videos and sound', extensions: strip([...VIDEO_EXTS, ...AUDIO_EXTS]) },
        { name: 'All files', extensions: ['*'] }
      ]
    })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  handle('split:chooseDir', async () => {
    const res = await dialog.showOpenDialog(win!, { title: 'Save the pieces in…', properties: ['openDirectory', 'createDirectory'] })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  handle('split:probe', async (_e, file: string) => {
    try {
      const src = await probeSplitSource(str(file))
      if (!src.streams.some((s) => s.type === 'video' || s.type === 'audio')) return { error: 'This file has no video or sound.' }
      return { source: src }
    } catch (err) {
      return { error: sourceProblem(err) }
    }
  })
  /** One split estimate per window at a time, like export estimates. */
  handle('split:estimate', async (e, file: string, raw: unknown, token: number) => {
    const key = -e.sender.id
    estimating.get(key)?.abort()
    const abort = new AbortController()
    estimating.set(key, abort)
    try {
      const current = (await ensureSettings()) ?? defaultSettings()
      const reply = await splitEstimate(str(file), splitDefaults(cleanSplitSettings(raw), current), current.outputDir, abort.signal)
      return abort.signal.aborted ? { token, stale: true } : { token, ...reply }
    } catch (err) {
      if (abort.signal.aborted) return { token, stale: true }
      return { token, error: (err as Error).message.split('\n')[0] }
    } finally {
      if (estimating.get(key) === abort) estimating.delete(key)
    }
  })
  handle('jobs:addSplit', async (_e, file: string, raw: unknown, library?: unknown) => {
    const current = (await ensureSettings()) ?? defaultSettings()
    try {
      const out = await libraryOutput(outputChoice(library), false)
      const s = cleanSplitSettings(raw)
      return addSplitJob(str(file), out.dir ? { ...s, dir: null } : splitDefaults(s, current), out.dir ?? current.outputDir, out.library)
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })
  handle('convert:chooseDestination', async () => {
    const res = await dialog.showOpenDialog(win!, { title: 'Save converted files in…', properties: ['openDirectory', 'createDirectory'] })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  handle('jobs:list', () => (sectionLocked('jobs') ? listJobs().map(neutralJob) : listJobs()))
  handle('jobs:problems', (_e, id: string) => jobProblems(str(id)))
  handle('jobs:outputs', (_e, id: string) => jobOutputs(str(id)))
  handle('jobs:pause', (_e, id: string) => pauseJob(str(id)))
  handle('jobs:resume', (_e, id: string) => resumeJob(str(id)))
  handle('jobs:cancel', (_e, id: string) => cancelJob(str(id)), true)
  handle('jobs:retry', (_e, id: string) => retryJob(str(id)))
  handle('jobs:remove', (_e, id: string) => removeJob(str(id)))
  const idList = (v: unknown): string[] => (Array.isArray(v) ? v.slice(0, 5000).map(str) : [])
  handle('jobs:removeMany', (_e, ids: unknown) => removeJobs(idList(ids)))
  handle('jobs:archive', (_e, ids: unknown, on: unknown) => archiveJobs(idList(ids), on !== false))
  handle('jobs:archiveAllFinished', () => archiveAllFinished())
  handle('jobs:clearArchive', () => clearArchive())
  handle('jobs:deletePlan', (_e, ids: unknown) => outputDeletionPlan(idList(ids)))
  handle('jobs:deleteOutputs', (_e, ids: unknown, permanentPaths: unknown) => deleteJobOutputs(idList(ids), idList(permanentPaths)))
  handle('jobs:continueOnCpu', (_e, id: string) => continueOnCpu(str(id)))
  handle('jobs:changeOutputDir', async (_e, id: string) => {
    const res = await dialog.showOpenDialog(win!, { title: 'Save the rest of this export in…', properties: ['openDirectory', 'createDirectory'] })
    if (res.canceled || !res.filePaths[0]) return null
    await changeJobOutputDir(str(id), res.filePaths[0])
    return res.filePaths[0]
  })

  // Hardware details aren't secret, but they're only shown while unlocked like everything else.
  handle('perf:hardware', () => ({ hardware: getHardware(), budget: currentBudget() }))
  handle('perf:retest', () => {
    void detectHardware(true)
  })
  handle('perf:preview', (_e, p: PerformanceSettings) => previewBudget(p))
  handle('perf:status', () => perfStatus(activeEncoders()))
  handle('bench:run', (_e, quality: OutputQuality) => sampling ? Promise.reject(new Error('A sample of an export is being measured. Wait for it to finish, then run the benchmark.')) : runBenchmark(['high', 'standard', 'small'].includes(quality) ? quality : 'standard'))
  handle('bench:cancel', () => cancelBenchmark(), true)
  handle('bench:last', () => lastBenchmark())
  handle('bench:progress', () => benchProgress())

  handle('updates:get', () => updates.load())
  handle('updates:check', () => updates.check())
  handle('updates:setSettings', (_e, patch: unknown) => updates.setSettings((patch && typeof patch === 'object' ? patch : {}) as Record<string, never>))
  handle('updates:snooze', () => updates.snooze())
  handle('updates:whatsNew', () => (isLocked() ? null : updates.whatsNew()))
  handle('updates:download', () => updates.download())
  handle('updates:cancelDownload', () => updates.cancelDownload())
  handle('updates:setInstallOnQuit', (_e, on: unknown) => updates.setInstallOnQuit(on === true))
  handle('updates:installWhenClosed', (_e, on: unknown) => updates.installWhenClosed(on === true))
  handle('updates:reportUnsaved', (_e, unsaved: unknown) => void (editorUnsaved = unsaved === true))
  /** After a save for the update: the file is there and reads back (protected projects through their key) with the same contents count. */
  handle('updates:verifySaved', async (_e, file: unknown, media: unknown, audio: unknown) => {
    try {
      const f = str(file)
      if (!isProjectFileName(f) || !existsSync(f)) return false
      const read = await readProject(f)
      const p = normalizeProject(read.value as Partial<Project>)
      return p.media.length === media && p.audio.length === audio
    } catch {
      return false
    }
  })
  handle('updates:install', (_e, unsaved: unknown, confirmOthers: unknown) =>
    isLocked() ? Promise.reject(new Error('Unlock the app first.')) : updates.install(unsaved !== false, confirmOthers === true)
  )
  handle('updates:installPrevious', (_e, version: unknown, unsaved: unknown, confirmOthers: unknown) =>
    isLocked()
      ? Promise.reject(new Error('Unlock the app first.'))
      : invokeInstallPrevious(updates, version, unsaved, confirmOthers)
  )
  // Only the fixed release page, never a URL from the window or the release feed.
  handle('updates:openReleases', () => shell.openExternal(RELEASES_URL))

  // REVIEW-1.6.9: window-supplied paths (also reachable from pop-out windows) are checked first: drive-absolute local
  // paths only, and never a runnable file type for openPath. shell.openPath resolves with an error string on refusal.
  handle('shell:openPath', async (_e, p: unknown) => {
    const c = checkShellPath(p, true)
    return c.ok ? shell.openPath(c.path) : c.error
  })
  handle('shell:showItem', (_e, p: unknown) => {
    const c = checkShellPath(p, false)
    if (c.ok) shell.showItemInFolder(c.path)
  })
}

app.whenReady().then(async () => {
  installTestWindowBehaviour()
  // 4925b test hook: a stub speech engine with fixed cues (unpackaged, MM_TEST_HOOKS=1 + isolated data only).
  if (testTranscriptOn(process.env, app.isPackaged))
    registerTranscriber({ id: 'test-stub', transcribe: async () => ({ lang: 'en', segments: [{ start: 0, end: 1.5, text: 'Hello from the test' }, { start: 1.5, end: 3, text: 'Second caption line' }] }) })
  installAppPermissionPolicy(process.env['ELECTRON_RENDERER_URL'] || undefined)
  // Second guard on the data folder (a junction, 8.3 name or drive-letter change can defeat Electron's path-keyed lock).
  if (lockEnabled()) {
    // The guard pipe also lets the picker reach a running profile: "open:<project>" (a path only, never a secret).
    const guard = await tryAcquire(guardName(null), (line, reply) => {
      const open = decodeOpenLine(line)
      if (!open) return reply('ok')
      if (open.intent) pendingIntent = open.intent
      if (open.project) {
        pendingProjectArg = open.project
        void sendPendingProject()
      }
      if (lingering) {
        // Coming back to a signed-out process: the lock screen comes first, so the window shows nothing before the secret.
        endLinger()
        if (lockConfigured()) lock()
        createWindow()
      } else if (isHidden()) restoreApp()
      else if (win) {
        if (win.isMinimized()) win.restore()
        win.focus()
      }
      reply('ok')
    })
    if (!guard) app.exit(0)
  }
  // An interrupted "Set up profiles" ends in done or rolled-back; this start already runs as a plain legacy start.
  if (migrationPending) void recoverMigration({ dataDir: app.getPath('userData'), root: profilesRoot }).catch(() => {})
  if (getRole().kind === 'picker') {
    const root = profilesRoot
    await runPicker({
      root,
      prefsDir: app.getPath('userData'),
      guard: guardName,
      liveProfiles: () => runRegistry.liveProfiles(),
      projectPath: findProjectArg(process.argv),
      from: parseFromName(process.argv),
      // The picker window joins the chosen profile's taskbar button before that window appears: one entry throughout.
      taskbarId: (id) => {
        if (process.platform !== 'win32') return null
        const base = CHANNEL === 'stable' ? 'com.montagemaker.app' : 'com.montagemaker.app.dev'
        return id === null ? pickerAumid(base) : profileAumid(base, id)
      }
    })
    return
  }
  // A profile process started by the picker takes its project (and, later, other hand-over data) from the one-shot pipe.
  const handoffName = parseHandoffName(process.argv)
  let handoffArrived: Promise<unknown> | null = null
  if (handoffName) {
    handoffArrived = receiveHandoff(handoffName).then((m) => {
      // Seamless hand-off: the window opens where the picker window is, hidden until painted, then tells the picker it may go.
      if (m?.placement) handoffWindow = { placement: m.placement, shownPipe: m.shownPipe ?? null }
      if (m?.intent) pendingIntent = m.intent
      if (m?.projectPath) {
        pendingProjectArg = m.projectPath
        void sendPendingProject()
      }
    })
  }
  await runRegistry.join()
  // Data-format upgrades after an update: backed up first, verified, restored on failure (requirements 2026-11-03 §7).
  const dataMigration = await runDataMigrations({ dir: app.getPath('userData') })
  if (dataMigration.status === 'newer') {
    dialog.showErrorBox('Montage Maker', dataMigration.message)
    app.exit(0)
    return
  }
  if (dataMigration.status === 'failed') dialog.showErrorBox('Montage Maker could not update its data', dataMigration.message)
  setJobGate(() => acquireHeavyToken(scope))
  setInterval(() => void syncQuitInstall(), 5000).unref()
  // Key vault (dark until MM_KEY_VAULT=1): must run before any key handle exists. Declined fallback = no start.
  try {
    await startVaultIfEnabled({
      env: process.env,
      requireHash: app.isPackaged,
      exePath: vaultExePath({ packaged: app.isPackaged, resourcesPath: process.resourcesPath, appPath: app.getAppPath() }),
      confirmJsFallback: async (reason) => {
        const r = await dialog.showMessageBox({
          type: 'warning',
          buttons: ['Quit', 'Continue without the key vault'],
          defaultId: 0,
          cancelId: 0,
          title: 'Montage Maker',
          message: 'The key vault could not start.',
          detail: `${reason}\n\nContinuing keeps encryption keys inside the app process instead of the isolated vault process.`
        })
        return r.response === 1
      },
      log: (line) => console.warn(line),
      onVaultDied: () => lock() // keys died with the vault: lock, the user re-unlocks and keys are re-derived
    })
  } catch (e) {
    dialog.showErrorBox('Montage Maker', e instanceof Error ? e.message : String(e))
    app.exit(1)
    return
  }
  keyring.setAppKeySource(getDataKeyLive)
  configureLibrary(() => settings?.libraryDir)
  configureCombine({
    removeAdded: defaultRemoveAdded,
    closeSource: async (dir) => {
      const current = await ensureSettings()
      if (!current) return
      // Source is never the active Library during combine; forget it from the list only.
      settings = {
        ...current,
        knownLibraries: removeKnownLibrary(normalizeKnownLibraries(current.knownLibraries, current.libraryDir), dir)
      }
      await saveSettings(settings)
    }
  })
  onLibraryChange(() => {
    if (!isLocked()) broadcast('library:changed')
    if (!isLocked()) kickPreparation()
  })
  configurePreparation({ policy: 'balanced', pauseReason: prepPause })
  setOutputDelivery({ deliver: deliverOutputs, prepare: prepareOutputs, sealedTarget })
  // Exports queued before Library destinations were chosen keep the old behaviour: listed as references.
  onJobDone((id, type) => {
    // Not for projects with their own password: the plain index would tie their exports to the Library.
    if (type === 'render' && isLegacyExport(id)) void currentLibrary().then((lib) => lib && addOutputs(renderOutputs(id), 'export'))
  })
  initSecurity({
    // The key is still held here: every view window goes first, without waiting for any of them.
    // Saved Browser passwords are sealed with the lock's key; resealed with Windows protection only before it is destroyed.
    beforeLockRemoved: unbindStore,
    // The window's own memory (project, recent list, Library) is dropped by reloading it, so neither side of a decoy session can show the other.
    onDecoyChange: () => win?.webContents.reloadIgnoringCache(),
    beforeLock: (recordingFlushKey) => {
      setHomePreviewBlocked(false) // take ends with the lock; Home preview gen may resume after unlock
      void stopRecordingSafely('lock', recordingFlushKey).finally(() => stopAudioService()) // synchronous writer-only key copy; ordinary access is already denied
      freezeBrowserWindows() // the extra Browser windows are destroyed next; remember them first
      closeViews()
      disposeRetroMidiNow() // Capture MIDI history: RAM rings are empty before this synchronous hook returns
      cancelPluginScan() // scanner children stop; the in-memory plugin list is dropped (DAW-E2)
      documentLifetime.invalidate() // The locked-first security gate already denies grants; invalidate in this same synchronous hook.
      resetPlayback()
      cancelRenders()
      clearProtectedClipboard() // SEC: protected copies leave the clipboard on lock
      // Pending Browser changes are written while the key is still held; then every page is destroyed.
      void flushBrowser().finally(forgetBrowser)
      closeBrowserViews()
    },
    onChange: (state) => {
      const signature = JSON.stringify([state.locked, state.needsNewSecret, state.decoy, state.encrypted, state.mode])
      if (signature !== lifetimeSecuritySignature) { lifetimeSecuritySignature = signature; documentLifetime.invalidate() }
      if (state.locked) securitySurfaceOpen = false
      refreshCaptureProtection()
      broadcast('security:changed', state)
      refreshTray()
      refreshAppMenu()
      if (state.locked) interruptCountdown()
      if (state.locked || inDecoy()) {
        applyAppearance(null, false) // a locked profile's look is never shown
        settings = null
        sampling?.abort()
        for (const s of scans.values()) s.abort()
        void forgetMeta()
        forgetPerfHistory()
        closeTextWorker()
        stopPreparation()
        forgetAudit()
        opsApprovals.clear()
        // The lock hook of protected areas does not run when none is unlocked, so a plain app lock must end the AI processes itself.
        stopAiForLock()
        releasePlayback()
        dropWanted()
        forgetPathHashes()
        // Locking the app locks protected Library folders too: jobs reading them pause first, then
        // keys are zeroed and temporary copies removed. Protected projects autosave and lock too.
        void lockAllAreas()
          .finally(() => lockProjects(openProjectIds()))
          .finally(() => {
            keyring.lockAll()
            void clearStaging()
          })
        // Proxies are plain copies of private media, so with encryption on they don't survive a lock.
        if (isEncrypted()) void clearProxies()
        else cancelProxies()
      } else {
        if (isEncrypted()) void queueProfileAudioProtection().catch(() => {})
        void syncWhisperFromStatus()
        void sendPendingProject()
        void flushHardwareCache()
        void ensureSettings().then(async (s) => {
          void loadBenchmarkHint()
          configurePreparation({ policy: s?.preparation ?? 'balanced', pauseReason: prepPause, indexing: indexingEnabled(s?.indexing), indexProtected: s?.indexProtected, smart: s?.indexing === 'smart' })
          // With encryption on, preview copies and sound outlines last one session.
          if (isEncrypted()) await forgetSteps(['proxy', 'wave']).catch(() => {})
          kickPreparation()
          void updates.load().then(() => updates.autoTick())
          return resumeQueue()
        })
      }
    },
    onWipe: async (scope) => {
      cancelBenchmark()
      sampling?.abort()
      abortAllJobs()
      await wipe(scope)
      app.relaunch()
      app.exit(0)
    },
    encryptAll: async (key) => {
      cancelProxies()
      await encryptAll(key)
    },
    decryptAll
  })
  refreshCaptureProtection()
  // Protected areas unlock without a security event; re-check cheaply while that option is on.
  // The same poll keeps the crash-dump scrub marker (crashSetup.ts): present while any protected area is unlocked.
  const dumpGuard = createProtectedDumpGuard(app.getPath('userData'))
  const recentsCleaner = createRecentsCleaner(() => app.clearRecentDocuments()) // cp4: no Recent/jump-list entry outlives the last protected area
  setInterval(() => {
    const anyUnlocked = keyring.unlockedIds().length > 0
    dumpGuard(anyUnlocked)
    recentsCleaner(anyUnlocked)
    if (getSecurityState().hideProtectedFromCapture) refreshCaptureProtection()
  }, 1500).unref()
  {
    const st = getSecurityState()
    setProtectedClipboardPrefs({
      clearAfterMs: Math.round((st.protectedClipboardClearSeconds ?? 60) * 1000),
      blockCopy: !!st.blockProtectedCopy
    })
  }
  await ensureSettings()
  if (isEncrypted() && !isLocked()) void readWipeIndex().then((index) => queueProfileAudioProtection(index.projects)).catch(() => {})
  void cleanStaleWork()
  // Work folders of other profiles are removed only when their owner is gone (never a live process's).
  if (lockEnabled()) void sweepDeadProfileWork(os.tmpdir(), WORK_FOLDER, getRole().kind === 'profile' ? (getRole() as { folderId: string }).folderId : null, (id) => isAlive(guardName(id)))
  // Folders of profiles that removed themselves are deleted once nobody runs them.
  if (lockEnabled() && getRole().kind === 'profile') {
    // Guest folders a crash left behind (this process's own guest folder is alive, so it is never touched).
    void sweepGuests(profilesRoot, (id) => isAlive(guardName(id))).catch(() => {})
  }
  if (lockEnabled() && getRole().kind !== 'legacy') {
    void new ProfileManager({ registry: new ProfileRegistry(profilesRoot), defaultParent: profilesRoot, isLive: (id) => isAlive(guardName(id)) }).sweepPending().catch(() => {})
  }
  // Temporary decrypted copies left by a crash; strict mode is read from the Library each time.
  await cleanStaleStaging()
  configureAccess({ strict: async () => (await currentLibrary())?.manifest.strict ?? false })
  // Cached segments and proxies are plain video, so with encryption on they never outlive a session.
  if (isEncrypted()) {
    await clearRenderCache()
    await clearProxies()
  } else {
    await removeRenderParts()
    void pruneProxies()
  }
  onProxyReady((r) => {
    if (!isLocked()) broadcast('preview:proxy', r)
  })
  initImageSyncEdits({ notifyJobs, registerExternalJobs })
  initImageMerges({ notifyJobs, registerExternalJobs })
  await initJobs(
    (summaries) => {
      jobsChanged(summaries)
      if (!isLocked()) broadcast('jobs:changed', sectionLocked('jobs') ? summaries.map(neutralJob) : summaries)
    },
    () => settings?.taskConcurrency ?? 2
  )
  onPerfChange((budget, hardware) => {
    if (!isLocked()) broadcast('perf:changed', { hardware, budget })
  })
  initBenchmark((p) => {
    broadcast('bench:progress', p)
  })
  // Locking the computer or sleeping always locks the app when a lock is set, and protected folders
  // unless their auto-lock setting says otherwise.
  const sleeping = (): void => {
    lock('sleep-lock')
    void lockForSleep()
  }
  // Suspend wipes every held key synchronously first (hiberfil.sys), then pauses windows and runs the orderly lock.
  bindSuspendWipe(powerMonitor, { zeroKeys: () => { keyring.zeroAll() }, orderlyLock: sleeping, onSuspend: () => broadcast('power:suspend') })
  powerMonitor.on('resume', () => broadcast('power:resume'))
  setLockHooks({
    locking: (domains) => {
      stopAiForLock()
      broadcast('library:locked', domains)
      closeViews()
      disposeRetroMidiNow()
      resetPlayback()
      cancelRenders()
      void stopAudioService() // the service must not outlive the unlocked profile; a music workspace starts it again lazily
    },
    pauseJobs: pauseJobsReading,
    waitingJobs: lockPausedCount
  })
  startAutoLock(lastActivityAt)
  // Moves into the unencrypted index that an interruption left half done.
  void finishMoves().catch(() => {})
  protocol.handle('media', async (req) => {
    if (inDecoy()) return new Response(null, { status: 403 })
    const filePath = decodeURIComponent(new URL(req.url).pathname.slice(1))
    if (isThumbnailPath(filePath) && filePath.endsWith('.enc')) {
      if (isLocked()) return new Response(null, { status: 403 })
      const data = await readThumbnail(filePath).catch(() => null)
      return data ? new Response(new Uint8Array(data), { headers: decryptedHeaders('image/jpeg') }) : new Response(null, { status: 404 })
    }
    // Encrypted Library items and their encrypted thumbnails / preview copies are decrypted as they're read.
    if (isProtectedPath(filePath) || filePath.endsWith('.mmenc')) {
      if (isLocked()) return new Response(null, { status: 403 })
      const r = isProtectedPath(filePath) ? await resolveProtected(filePath) : null
      if (isProtectedPath(filePath) && !r) return new Response(null, { status: 403 })
      // Derived `.mmenc` files are decrypted only where the Library keeps them, not anywhere on disk.
      if (!r) {
        const lib = await currentLibrary()
        if (!lib || !isInsideAny(filePath, [path.join(lib.root, 'cache'), path.join(lib.root, 'objects')])) return new Response(null, { status: 403 })
      }
      const reader = await openEncrypted(r ? r.file : filePath).catch(() => null)
      if (!reader) return new Response(null, { status: 403 })
      return serveReader(req, reader, r ? r.a.originalName : filePath.slice(0, -'.mmenc'.length))
    }
    if (isLocked() && isEncrypted()) return new Response(null, { status: 403 })
    return serveFile(req, filePath)
  })
  setLockedQueue(() => bgSettings.queueWhileLocked === 'continue')
  initPower()
  initBackground({
    editor: () => win,
    settings: () => bgSettings,
    jobs: listJobs,
    isLocked,
    inDecoy,
    sectionLocked: () => sectionLocked('jobs'),
    lockConfigured,
    lock: () => { void lockAfterFlush() }, // tray "Lock now" is intentional: bounded MIDI flush first (Option A)
    protectedActive: protectedJobsActive,
    quit: () => app.quit()
  })
  onSessionEnd(() => {
    markQuitting()
    void shutDown()
  })
  // A closed or crashed window can't leave playback on or keep background work wanted.
  onWindowGone((id) => {
    releasePlayback(id)
    dropWanted(id)
    if (id === registry.editorId()) documentLifetime.resetEditor()
  })
  setDecoyGate(inDecoy)
  // Native parts (dialogs, context menus, scrollbars) follow the appearance; before a profile is open that is "Follow system".
  // No default application menu on Windows/Linux: the in-window menu
  // bar owns Alt/F10, and the default reload/devtools/zoom accelerators must not exist (macOS gets its native menu in H4b).
  initAppearance()
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  else refreshAppMenu()
  registerIpc()
  registerReplicaRelay()
  initBrowser({ editor: () => panelWindow('browser') ?? win ?? null, rememberWindows: () => settings?.ui.rememberPopouts !== false, appLocked: isLocked, lockConfigured, verify: verifyAuth, neutralTitles: () => inDecoy() || neutralNames() })
  initExtract({
    downloadsDir: async () => {
      const cur = (await ensureSettings()) ?? defaultSettings()
      return cur.folders?.extract ?? path.join(cur.outputDir, 'Downloads')
    },
    savedDownloadOptions: () => extractOptionsFromDownloadPrefs(resolvedBrowserDownload(settings?.ui.browserDownload))
  })
  initWorkspaceWindows({ browserMoved: rehostBrowser, closing: freezeBrowserWindows, editor: () => win ?? null, isLocked, isDecoy: inDecoy, remember: () => settings?.ui.rememberPopouts !== false, autoPlace: () => settings?.ui.window?.autoPlace !== false })
  // DAW-E5a: plugin editors follow the same display changes as workspace windows (parked ones are fitted too).
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed'] as const) screen.on(ev as 'display-added', () => pluginEditors?.displaysChanged())
  initMonitorWindows({ editor: () => win ?? null, isLocked, max: () => settings?.ui.maxMonitors })
  initPlayerWindow({ editor: () => win ?? null, isLocked, persist: () => !isGuestRole() && !inDecoy() })
  // Picture output: Music / Music Video only (needs audio-master clock; never starts audio for video-only).
  initPictureOutputWindow({
    editor: () => win ?? null,
    isLocked,
    transportAllowed: () => FLAGS.musicStudio === true,
    chaseView: () => pictureChaseView?.() ?? null
  })
  onViewsClosed(() => {
    stopPictureOutput()
  })
  // Started by the picker: its placement normally arrived long ago (the pipe opens first thing); never wait more than a moment for it.
  if (handoffArrived) await Promise.race([handoffArrived, new Promise((r) => setTimeout(r, HANDOFF_PLACEMENT_WAIT_MS))])
  createWindow()
  // Update checks (spec 31): automatic ones only while unlocked and when the preference is on.
  void updates.load().then(() => startAutoChecks())
  // Encoder tests run in the background after the window is up; until they finish everything uses the CPU.
  void detectHardware().then(() => {
    if (!isLocked()) void loadBenchmarkHint()
  })
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

/**
 * Everything that must happen before the app ends, however it ends (window closed, an explicit quit, Windows
 * signing out or shutting down): keys dropped, jobs saved and stopped, temporary decrypted copies removed.
 * Runs once; copies a process still holds are removed at the next start.
 */
let shutdown: Promise<void> | null = null
let shutdownDone = false
/** Option A: the bounded MIDI flush runs BEFORE the document grant is invalidated (the capture needs its authority to seal). */
function invalidateAfterMidiFlush(): Promise<void> {
  if (!hasMidiFlusher()) { documentLifetime.invalidate(); return Promise.resolve() }
  return flushMidiBeforeRevocation().then(() => undefined, () => undefined).finally(() => documentLifetime.invalidate())
}
function shutDown(reason: 'quit' | 'logout' = 'quit'): Promise<void> {
  lifetimeEnding = true
  const flushed = invalidateAfterMidiFlush()
  markQuitting()
  shutdown ??= (async () => {
    await flushed
    await stopRecordingSafely(reason)
    setHomePreviewBlocked(false)
    void saveLayout(); void pluginEditors?.broker.save().catch(() => false) // both read the open windows before closeViews() destroys them (DAW-E5a: editor snapshot taken synchronously)
    markExit()
    closeViews()
    await shutBrowser().catch(() => {})
    keyring.lockAll()
    cancelBenchmark()
    sampling?.abort()
    closeTextWorker()
    stopAiForLock() // downloads, online request, conversation and chats too (Z1)
    await embedService.stop().catch(() => {})
    await llama.stop().catch(() => {})
    cancelRenders() // a music render still going is cancelled and its partial file deleted
    disposeRetroMidiNow()
    resetPlayback()
    await stopAudioService()
    const proxies = isEncrypted() ? clearProxies() : (cancelProxies(), pruneProxies())
    await Promise.all([saveJobsNow(), flushMeta(), proxies]).catch(() => {})
    abortAllJobs()
    await clearStaging().catch(() => {})
    scheduleGuestWipe()
    endRunCleanly(app.getPath('userData'))
  })().finally(() => {
    shutdownDone = true
  })
  return shutdown
}

/**
 * A guest session leaves nothing behind: a helper process waits for this one to exit, then overwrites and removes the
 * guest's data folder (Browser data, caches, settings, projects) and its temporary work folder. Runs at sign-out and at quit.
 */
let guestWipeScheduled = false
function scheduleGuestWipe(): void {
  const r = getRole()
  if (r.kind !== 'profile' || !r.guest || guestWipeScheduled) return
  guestWipeScheduled = true
  try {
    spawnGuestWipe(process.execPath, r.folderId, process.pid, [guestFolder(profilesRoot, r.folderId), path.join(os.tmpdir(), `${WORK_FOLDER}-${r.folderId}`)])
  } catch {
    /* the next start's sweep removes the folder */
  }
}

app.on('window-all-closed', () => {
  // The picker closes its window before it launches the chosen profile; it ends itself (pickerRole.runPicker).
  if (getRole().kind === 'picker') return
  // Signed out with work still running: no window, the process ends when the queue is done (signOut below).
  if (lingering) return
  // The guard runs first: shutDown() stops jobs, which must not make an armed install-on-close look safe.
  void closeGuard()
    .then(() => shutDown())
    .finally(() => {
      if (process.platform !== 'darwin') app.quit()
    })
})

// A quit that didn't come from closing the window waits for the same clean-up.
app.on('before-quit', (e) => {
  if (shutdownDone) return
  e.preventDefault()
  // Quitting one process must never run the installer while others are alive.
  void closeGuard()
    .then(() => shutDown())
    .finally(() => app.quit())
})
