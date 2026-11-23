/**
 * UX organisation data for the command registry (UX-AUDIT-organisation-map-and-usability, owner philosophy 2026-11-08).
 * Pure data, read only by `npm run ui:inventory` and its tests: which studio or shared system owns a command, the priority
 * tier it SHOULD have (Primary / Secondary / Advanced / Rare, per studio or page where it differs), and the on-screen controls
 * (outside the menu row and Ctrl K) that reach it today, with the label each one shows.
 *
 * Nothing here changes the UI. Menu paths, shortcuts, needs and permissions come from the registry itself; availability per
 * studio is computed from `commandState`. A command with no entry gets its owner from OWNER_RULES and its tier from TIER_DEFAULT.
 */
import { COMMANDS, MV_ANGLE_COMMAND_IDS } from './commands'

export type Tier = 'primary' | 'secondary' | 'advanced' | 'rare'
export type Owner = 'shared' | 'video' | 'music' | 'home' | 'library' | 'browser' | 'player' | 'settings' | 'tools'
/** Where a tier applies: the three studios and the non-studio pages. */
export type OrgContext = 'video' | 'music' | 'combined' | 'home' | 'library' | 'browser' | 'player'
export const ORG_CONTEXTS: readonly OrgContext[] = ['video', 'music', 'combined', 'home', 'library', 'browser', 'player']
export type TierSpec = Tier | Partial<Record<OrgContext | 'default', Tier>>

/** How an on-screen control reaches the action. `registry`: it calls runCommand(id). `direct`: it calls the same handler itself. */
export type SurfaceKind = 'studio-bar' | 'top-bar' | 'toolbar' | 'transport' | 'context-menu' | 'panel' | 'inspector' | 'page-button'
export interface Surface {
  kind: SurfaceKind
  /** Where on screen, plain words ("Timeline edit toolbar"). */
  where: string
  /** The text or accessible name the control shows. */
  label: string
  via: 'registry' | 'direct'
  /** Shortcut text written into the control by hand instead of formatted from the registry. */
  shortcutText?: string
}

/** First match wins: exact id, then `prefix.` */
export const OWNER_RULES: readonly (readonly [string, Owner])[] = [
  ['file.home', 'home'],
  ['file.newBrowserWindow', 'browser'],
  ['file.', 'shared'],
  ['browser.', 'browser'],
  ['project.', 'settings'],
  ['security.', 'settings'],
  ['profile.', 'settings'],
  ['prefs.', 'settings'],
  ['account.', 'settings'],
  ['perf.', 'settings'],
  ['storage.', 'settings'],
  ['edit.', 'shared'],
  ['workspace.library', 'library'],
  ['workspace.browser', 'browser'],
  ['workspace.montage', 'video'],
  ['workspace.', 'tools'],
  ['studio.', 'shared'],
  ['sendTo.', 'shared'],
  ['combined.', 'shared'],
  ['music.', 'music'],
  ['piano.', 'music'],
  ['view.fullscreen', 'shared'],
  ['view.', 'video'],
  ['window.', 'shared'],
  ['media.', 'video'],
  ['ai.', 'shared'],
  ['help.', 'shared'],
  ['search.', 'shared'],
  ['text.', 'video'],
  ['clip.', 'video'],
  ['render.', 'video'],
  ['section.', 'video'],
  ['preview.', 'video'],
  ['playback.', 'video'],
  ['timeline.', 'video'],
  ['variation.', 'video'],
  ['player.', 'player']
]

/** Default tier by owner when a command has no TIERS entry. */
export const TIER_DEFAULT: Record<Owner, Tier> = {
  shared: 'advanced',
  video: 'secondary',
  music: 'secondary',
  home: 'primary',
  library: 'secondary',
  browser: 'secondary',
  player: 'secondary',
  settings: 'rare',
  tools: 'secondary'
}

/** Recommended tier (where the control should live), by task, frequency, importance and safety; not where it is today. */
export const TIERS: Readonly<Record<string, TierSpec>> = {
  // Project file
  'file.new': { default: 'secondary', home: 'primary' },
  'file.newMusic': { default: 'advanced', home: 'primary' },
  'file.open': { default: 'secondary', home: 'primary' },
  'file.home': 'secondary',
  'file.save': 'secondary',
  'file.saveAs': 'advanced',
  'file.rename': 'secondary',
  'file.cover': 'advanced',
  'file.restoreBackup': 'rare',
  'file.versionHistory': 'advanced',
  // Linked variations (VAR-UI-manager): the switcher is secondary in the studio bar; managing/conflicts are advanced; kind settings rare.
  'variation.switch': 'secondary',
  'variation.manage': 'secondary',
  'variation.create': 'advanced',
  'variation.duplicate': 'advanced',
  'variation.delete': 'advanced',
  'variation.resolveConflict': 'advanced',
  'variation.resetClip': 'advanced',
  // Project branches (BRANCH-UI): switcher + manager secondary; compare/merge/conflicts advanced; rename/delete rare (inside the list).
  'branch.switch': 'secondary',
  'branch.manage': 'secondary',
  'branch.create': 'advanced',
  'branch.compare': 'advanced',
  'branch.merge': 'advanced',
  'branch.resolveConflict': 'advanced',
  'branch.rename': 'rare',
  'branch.delete': 'rare',
  'file.saveUnencrypted': 'rare',
  'file.export': 'primary',
  'file.newBrowserWindow': 'advanced',
  // Browser page (owner 2026-11-08 15:55: Home, Media and Lock visible)
  'browser.home': 'primary',
  'browser.media': 'primary',
  'browser.saveToLibrary': 'primary',
  'browser.sendToProject': 'primary',
  'browser.lock': 'primary',
  'library.addToProject': 'primary',
  'library.favorite': 'secondary',
  'library.analyseMusic': 'advanced',
  'library.beatsUndo': 'advanced',
  'browser.back': 'primary',
  'browser.forward': 'primary',
  'browser.reload': 'primary',
  'browser.newTab': 'secondary',
  'browser.history': 'secondary',
  'browser.bookmarks': 'secondary',
  'browser.downloads': 'secondary',
  'browser.captures': 'secondary',
  'browser.settings': 'rare',
  'browser.bookmarksBar': 'advanced',
  'browser.newPrivateWindow': 'secondary',
  'browser.privateToggle': 'advanced',
  // Security and settings
  'project.unlock': 'primary',
  'project.lock': 'advanced',
  'security.lockNow': 'primary',
  // Edit
  'edit.undo': 'primary',
  'edit.redo': 'primary',
  'edit.history': 'secondary',
  'timeline.nextSequence': 'secondary',
  'timeline.prevSequence': 'secondary',
  'timeline.newSequence': 'secondary',
  'timeline.groupCompound': 'secondary',
  'timeline.ungroupCompound': 'secondary',
  'timeline.openCompound': 'secondary',
  'timeline.parentSequence': 'secondary',
  'edit.matchFrame': 'secondary',
  'edit.reverseMatchFrame': 'secondary',
  'prefs.open': 'rare',
  'account.saveAndExit': 'rare',
  // Navigation
  'workspace.montage': 'secondary',
  'workspace.library': 'secondary',
  'workspace.browser': 'secondary',
  'workspace.convert': 'secondary',
  'workspace.split': 'secondary',
  'workspace.jobs': 'secondary',
  'studio.video': 'primary',
  'studio.music': 'primary',
  'studio.combined': 'primary',
  // Music Video assists (REVIEW-1.6.15 M4): contextual bar/toolbar controls in Music Video; Ctrl K elsewhere never lists them.
  'combined.assistEnergy': { combined: 'secondary' },
  'combined.assistCuts': { combined: 'secondary' },
  'combined.assistCoverage': { combined: 'secondary' },
  'combined.assistHits': { combined: 'secondary' },
  'combined.assistNext': { combined: 'advanced' },
  'combined.assistAccept': { combined: 'secondary' },
  'combined.assistDismiss': { combined: 'secondary' },
  'combined.cutToBeat': { combined: 'secondary' },
  'combined.autoMontage': { combined: 'secondary' },
  'combined.hitsApply': { combined: 'secondary' },
  'combined.takesSync': { combined: 'secondary' },
  'combined.takesBuildAngles': { combined: 'secondary' },
  ...Object.fromEntries(MV_ANGLE_COMMAND_IDS.map((id) => [id, { combined: 'secondary' as const }])),
  'search.open': 'primary',
  'ai.openAssistant': 'primary',
  // FIX-NOTES-panel-review #4: the one beginner Notes button on the Video, Music and Music Video bars.
  'notes.togglePanel': 'primary',
  // Music
  'music.playStop': 'primary',
  'music.loopToggle': 'primary',
  'music.toStart': 'primary',
  'music.record': 'primary',
  'music.recoverMidi': 'secondary',
  'music.loopIn': 'secondary',
  'music.loopOut': 'secondary',
  'music.muteTrack': 'primary',
  'music.soloTrack': 'primary',
  'music.armTrack': 'primary',
  'music.addGroupTrack': 'secondary',
  'music.addReturnTrack': 'secondary',
  'music.addVca': 'secondary',
  'music.addMacro': 'advanced',
  'music.mixAb': 'secondary',
  'music.modulation': 'advanced',
  'music.modulatePicture': 'advanced',
  'expr.edit': 'advanced',
  'expr.enable': 'rare',
  'expr.disable': 'rare',
  'music.insertPlugin': 'secondary',
  'music.editEffects': 'secondary',
  'music.masteringPanel': 'secondary',
  'music.mixAssistant': 'secondary',
  'music.editMasterEffects': 'secondary',
  'music.masteringReferenceAB': 'secondary',
  'music.masteringLoudnessMatch': 'secondary',
  'music.meterOptions': 'advanced',
  'music.masteringScopes': 'secondary',
  // the strip shows Open and Bypass on every effect row (primary there); as commands they are secondary like Save / A-B
  'music.fxOpenEditor': 'secondary',
  'music.fxBypass': 'secondary',
  'music.fxSavePreset': 'secondary',
  'music.fxCompareAB': 'secondary',
  'music.fxImportIr': 'advanced',
  'music.measureRoom': 'advanced',
  'music.automationMode': 'secondary',
  'music.memoryLocations': 'secondary',
  'music.bandSetup': 'secondary',
  'music.recordSource': 'secondary',
  'music.lowLatencyRecord': 'secondary',
  'music.addMemoryLocation': 'secondary',
  'music.metronomeToggle': 'primary',
  'music.locateBack': 'secondary',
  'music.locateForward': 'secondary',
  'music.tunerToggle': 'secondary',
  'music.exportWav': 'primary',
  'music.addAudio': 'primary',
  'music.importMidi': 'secondary',
  'music.exportMidi': 'advanced',
  'music.exchangeSave': 'advanced',
  'music.exchangeOpen': 'advanced',
  'music.audioCd': 'advanced',
  'file.importTimeline': 'advanced',
  'file.exportTimeline': 'advanced',
  'file.sendTimeline': 'advanced',
  'file.ingestOffload': 'advanced',
  'media.ingestSync': 'advanced',
  'file.burnDataDisc': 'advanced',
  'music.deviceSetup': 'advanced',
  'music.pluginBrowser': 'advanced',
  'music.loopBrowser': 'secondary',
  'music.adrCues': 'advanced',
  'music.sfxSpotting': 'advanced',
  'music.dialogueConform': 'advanced',
  'music.spectralRepair': 'advanced',
  'music.postCueSheet': 'advanced',
  'music.performance': 'advanced',
  'music.deleteClips': 'primary',
  'music.splitClip': 'primary',
  'music.duplicateClip': 'secondary',
  'music.clipEnvelopeClear': 'advanced',
  'music.panLaw': 'advanced',
  'music.toggleComputerKeys': 'advanced',
  'music.freezeTrack': 'secondary',
  'music.bounceTrack': 'secondary',
  'music.cancelBounce': 'secondary',
  // Video: preview and timeline
  'preview.playPause': 'primary',
  'preview.stepBack': 'secondary',
  'preview.stepForward': 'secondary',
  'playback.stop': 'secondary',
  'playback.reverse': 'advanced',
  'playback.slower': 'advanced',
  'playback.faster': 'advanced',
  'playback.normal': 'advanced',
  'timeline.split': 'primary',
  'timeline.delete': 'primary',
  'timeline.bladeTool': 'primary',
  'timeline.handoffSend': 'advanced',
  'timeline.handoffUse': 'advanced',
  'timeline.handoffRevert': 'advanced',
  'timeline.handoffUnlink': 'advanced',
  'sendTo.songToVideoLive': 'advanced',
  'sendTo.songToVideoCopy': 'advanced',
  'sendTo.clipAudioToMusicLive': 'advanced',
  'sendTo.clipAudioToMusicCopy': 'advanced',
  'sendTo.imageToLive': 'rare',
  'sendTo.scriptToTeleprompter': 'rare',
  'timeline.selectLeft': 'advanced',
  'timeline.selectRight': 'advanced',
  'timeline.selectLeftRow': 'advanced',
  'timeline.selectRightRow': 'advanced',
  'timeline.markers': 'advanced',
  'timeline.editIndex': 'secondary',
  'timeline.lyrics': 'secondary',
  'timeline.toggleGroups': 'advanced',
  'timeline.nextMarker': 'advanced',
  'timeline.prevMarker': 'advanced',
  'media.importFiles': 'primary',
  'render.fitToMusic': 'advanced',
  'section.notes': 'advanced',
  'view.modeQuick': 'primary',
  'view.modeAdvanced': 'primary',
  'view.focusPreview': 'advanced',
  'view.expandSections': 'advanced',
  'view.collapseSections': 'advanced',
  'view.restoreWorkspace': 'rare',
  'view.fullscreen': 'advanced',
  // Window management
  'window.savePreset': 'advanced',
  'window.managePresets': 'advanced',
  'window.dockAll': 'advanced',
  'window.arrange': 'rare',
  'window.resetPositions': 'rare',
  'window.monitorsAtOnce': 'rare',
  'window.rememberPopouts': 'rare',
  'window.reset': 'rare',
  'window.restoreDefault': 'rare',
  'output.pictureOpen': 'primary',
  'output.pictureStop': 'primary',
  'output.pictureCalibrate': 'advanced',
  // Help / notifications
  'notifications.open': 'secondary',
  'help.tutorial': 'advanced',
  'help.whatsNew': 'advanced',
  'help.shortcuts': 'advanced',
  'help.setup': 'rare',
  'help.replayIntro': 'rare',
  'help.checkUpdates': 'rare',
  'help.reportProblem': 'rare',
  'help.sendFeedback': 'rare',
  'help.about': 'rare',
  // Player page
  'player.open': { default: 'secondary', home: 'primary' },
  'player.openFile': 'secondary',
  'player.playPause': 'primary',
  'player.stop': 'primary',
  'player.next': 'primary',
  'player.previous': 'primary',
  'player.seekBack': 'primary',
  'player.seekForward': 'primary',
  'player.mute': 'primary',
  'player.volumeUp': 'primary',
  'player.volumeDown': 'primary',
  'player.zoomIn': 'advanced',
  'player.zoomOut': 'advanced',
  'player.info': 'advanced',
  'player.normalize': 'advanced',
  'player.abRepeat': 'advanced',
  'player.clearMarks': 'advanced',
  'player.audioTrack': 'advanced',
  'player.subtitles': 'advanced',
  'player.compareLayout': 'advanced',
  'player.compareAudio': 'advanced',
  'player.detach': 'advanced',
  'player.assignToPanel': 'advanced',
  'player.captureFrame': 'advanced',
  'player.setThumbnail': 'advanced',
  'player.addToLibrary': 'advanced',
  'player.showInLibrary': 'advanced',
  'player.showInProjectMedia': 'advanced',
  'player.properties': 'advanced'
}

/**
 * On-screen controls (not the menu row, not Ctrl K) that reach a registry command today, from reading the renderer
 * (file:line in the audit report). `direct` controls run their own copy of the handler instead of `runCommand(id)`.
 */
export const SURFACES: Readonly<Record<string, readonly Surface[]>> = {
  'studio.video': [
    { kind: 'studio-bar', where: 'Studio bar page pill', label: 'Video Studio', via: 'registry' },
    { kind: 'studio-bar', where: 'Studio bar studio tabs', label: 'Video', via: 'registry' }
  ],
  'studio.music': [
    { kind: 'studio-bar', where: 'Studio bar page pill', label: 'Music Studio', via: 'registry' },
    { kind: 'studio-bar', where: 'Studio bar studio tabs', label: 'Music', via: 'registry' }
  ],
  'studio.combined': [
    { kind: 'studio-bar', where: 'Studio bar page pill', label: 'Music Video Studio', via: 'registry' },
    { kind: 'studio-bar', where: 'Studio bar studio tabs', label: 'Music Video', via: 'registry' }
  ],
  'file.home': [{ kind: 'studio-bar', where: 'Studio bar page pill', label: 'Home', via: 'registry' }],
  'workspace.library': [{ kind: 'studio-bar', where: 'Studio bar page pill', label: 'Library', via: 'registry' }],
  'player.open': [{ kind: 'studio-bar', where: 'Studio bar page pill', label: 'Player', via: 'registry' }],
  'workspace.browser': [{ kind: 'studio-bar', where: 'Studio bar page pill', label: 'Browser', via: 'registry' }],
  'workspace.split': [{ kind: 'studio-bar', where: 'Studio bar page pill', label: 'Split / Trim', via: 'registry' }],
  'workspace.convert': [{ kind: 'studio-bar', where: 'Studio bar page pill', label: 'Convert', via: 'registry' }],
  'workspace.jobs': [
    { kind: 'studio-bar', where: 'Studio bar page pill', label: 'Jobs', via: 'registry' },
    { kind: 'studio-bar', where: 'Studio bar jobs chip (only while jobs run)', label: '<n> ring', via: 'direct' }
  ],
  'search.open': [
    { kind: 'top-bar', where: 'Top bar (menu row)', label: 'Search Ctrl K', via: 'registry', shortcutText: 'Ctrl K' },
    { kind: 'top-bar', where: 'Home top bar', label: 'Search projects, media, commands…', via: 'registry', shortcutText: 'Ctrl K' }
  ],
  'security.lockNow': [
    { kind: 'top-bar', where: 'Top bar (menu row)', label: 'Lock', via: 'direct' },
    { kind: 'top-bar', where: 'Home top bar', label: 'Lock', via: 'direct' },
    { kind: 'top-bar', where: 'Account menu (Home + studio bars)', label: 'Switch profile', via: 'registry' }
  ],
  'prefs.open': [{ kind: 'top-bar', where: 'Account menu (Home + studio bars)', label: 'Preferences', via: 'registry' }],
  'security.open': [{ kind: 'top-bar', where: 'Account menu (Home + studio bars)', label: 'Security', via: 'registry' }],
  'account.saveAndExit': [{ kind: 'top-bar', where: 'Account menu (Home + studio bars)', label: 'Save and exit', via: 'registry' }],
  'ai.openAssistant': [
    { kind: 'studio-bar', where: 'Studio bar, right end', label: 'AI', via: 'direct' },
    { kind: 'top-bar', where: 'Home top bar', label: 'AI', via: 'direct' }
  ],
  'file.export': [
    { kind: 'studio-bar', where: 'Video / Music Video studio bar primary button', label: 'Export video', via: 'registry' },
    { kind: 'studio-bar', where: 'Quick mode last step', label: 'Export video…', via: 'direct' }
  ],
  'music.exportWav': [
    { kind: 'studio-bar', where: 'Music studio bar estimate chip', label: '<estimate>', via: 'registry' },
    { kind: 'studio-bar', where: 'Music studio bar primary button', label: 'Export mix', via: 'registry' }
  ],
  'file.rename': [{ kind: 'studio-bar', where: 'Studio bar project name', label: '<project name>', via: 'direct', shortcutText: 'F2' }],
  'view.modeQuick': [{ kind: 'studio-bar', where: 'Studio bar Quick | Advanced switch (More ▾ below 1100 px)', label: 'Quick', via: 'direct' }],
  'view.modeAdvanced': [{ kind: 'studio-bar', where: 'Studio bar Quick | Advanced switch (More ▾ below 1100 px)', label: 'Advanced', via: 'direct' }],
  'player.compare': [{ kind: 'studio-bar', where: 'Player page bar', label: 'Compare A/B', via: 'registry' }],
  // Montage toolbar model (shared/toolbarModel.ts TOOLBARS.montage)
  'file.save': [{ kind: 'toolbar', where: 'Montage toolbar (Quick)', label: 'Save', via: 'registry' }],
  'media.importFiles': [
    { kind: 'toolbar', where: 'Montage toolbar (Quick)', label: 'Import', via: 'registry' },
    { kind: 'panel', where: 'Project media panel', label: 'Add files', via: 'direct' },
    { kind: 'panel', where: 'Project media panel (empty)', label: 'Import Media', via: 'direct' }
  ],
  'media.importFolder': [
    { kind: 'toolbar', where: 'Montage toolbar', label: 'Folder', via: 'registry' },
    { kind: 'panel', where: 'Project media panel', label: 'Add folder', via: 'direct' }
  ],
  'section.text': [{ kind: 'toolbar', where: 'Montage toolbar (Quick)', label: 'Text', via: 'registry' }],
  'section.effects': [{ kind: 'toolbar', where: 'Montage toolbar (Quick)', label: 'Effects', via: 'registry' }],
  'view.mixer': [{ kind: 'toolbar', where: 'Montage toolbar (Quick)', label: 'Mixer', via: 'registry' }],
  'view.focusPreview': [{ kind: 'toolbar', where: 'Montage toolbar', label: 'Focus', via: 'registry' }],
  // Video: one edit group on the timeline toolbar (registry). Preview header keeps Focus in its view cluster (audit F5 / UX-one-edit-toolbar).
  'timeline.split': [
    { kind: 'toolbar', where: 'Timeline edit toolbar', label: 'Split', via: 'registry', shortcutText: 'S' },
    { kind: 'context-menu', where: 'Timeline text item menu', label: 'Split at the playhead', via: 'direct' }
  ],
  'timeline.bladeAll': [{ kind: 'toolbar', where: 'Timeline edit toolbar', label: 'Blade all', via: 'registry', shortcutText: 'Ctrl+Shift+K' }],
  'timeline.bladeTool': [{ kind: 'toolbar', where: 'Timeline edit toolbar', label: 'Blade', via: 'registry', shortcutText: 'C' }],
  'timeline.handoffSend': [{ kind: 'context-menu', where: 'Timeline soundtrack piece menu', label: 'Edit audio in Music Studio', via: 'direct' }],
  'timeline.handoffUse': [{ kind: 'context-menu', where: 'Timeline soundtrack piece menu', label: 'Use edited audio from Music Studio', via: 'direct' }],
  'timeline.handoffRevert': [{ kind: 'context-menu', where: 'Timeline soundtrack piece menu', label: 'Back to the original audio', via: 'direct' }],
  'timeline.handoffUnlink': [{ kind: 'context-menu', where: 'Timeline soundtrack piece menu', label: 'Unlink from Music Studio', via: 'direct' }],
  'timeline.fitMusicToVideo': [{ kind: 'context-menu', where: 'Timeline soundtrack piece menu', label: 'Fit music to video…', via: 'registry' }],
  'music.fitToLength': [{ kind: 'context-menu', where: 'Music Studio audio clip menu', label: 'Fit to length…', via: 'registry' }],
  'music.audioQuantize': [{ kind: 'context-menu', where: 'Music Studio audio clip menu', label: 'Audio quantize…', via: 'registry' }],
  'timeline.duplicate': [{ kind: 'toolbar', where: 'Timeline edit toolbar', label: 'Duplicate', via: 'registry', shortcutText: 'Ctrl+D' }],
  'timeline.disableClip': [
    { kind: 'panel', where: 'Edit › Disable / enable clip', label: 'Disable / enable clip', via: 'registry', shortcutText: 'V' },
    { kind: 'context-menu', where: 'Timeline clip menu', label: 'Disable clip', via: 'direct', shortcutText: 'V' },
    { kind: 'inspector', where: 'Clip inspector › Disable', label: 'Disable clip', via: 'direct' }
  ],
  'timeline.delete': [
    { kind: 'toolbar', where: 'Timeline edit toolbar', label: 'Lift', via: 'registry', shortcutText: 'Delete' },
    { kind: 'context-menu', where: 'Timeline clip menu', label: 'Lift', via: 'direct', shortcutText: 'Delete' }
  ],
  'timeline.rippleDelete': [
    { kind: 'toolbar', where: 'Timeline edit toolbar', label: 'Extract', via: 'registry', shortcutText: 'Shift+Delete' },
    { kind: 'context-menu', where: 'Timeline clip menu', label: 'Extract', via: 'direct', shortcutText: 'Shift+Delete' }
  ],
  'view.focusMode': [{ kind: 'toolbar', where: 'Preview view cluster (Advanced)', label: 'Focus', via: 'registry' }],
  'timeline.copyAttributes': [{ kind: 'context-menu', where: 'Timeline clip menu', label: 'Copy Attributes', via: 'direct', shortcutText: 'Ctrl+Alt+C' }],
  'timeline.pasteAttributes': [{ kind: 'context-menu', where: 'Timeline clip menu', label: 'Paste Attributes…', via: 'direct', shortcutText: 'Ctrl+Alt+V' }],
  // Video transport (TransportBar.tsx, drawn by PreviewPlayer and by TimelineView)
  'preview.playPause': [{ kind: 'transport', where: 'Video transport', label: 'Play/Pause', via: 'direct' }],
  'playback.stop': [{ kind: 'transport', where: 'Video transport', label: 'Stop', via: 'direct' }],
  'preview.stepBack': [{ kind: 'transport', where: 'Video transport', label: 'Previous frame', via: 'direct' }],
  'preview.stepForward': [{ kind: 'transport', where: 'Video transport', label: 'Next frame', via: 'direct' }],
  'playback.reverse': [{ kind: 'transport', where: 'Video transport', label: 'Reverse', via: 'direct' }],
  'playback.slower': [{ kind: 'transport', where: 'Video transport', label: 'Slower', via: 'direct' }],
  'playback.faster': [{ kind: 'transport', where: 'Video transport', label: 'Faster', via: 'direct' }],
  'playback.normal': [{ kind: 'transport', where: 'Video transport', label: '<n>× speed, click for normal', via: 'direct' }],
  // Undo / Redo: on the Quick/page bar only; the Advanced studio bar has none.
  'edit.undo': [{ kind: 'studio-bar', where: 'Quick / page bar', label: 'Undo', via: 'direct' }],
  'edit.redo': [{ kind: 'studio-bar', where: 'Quick / page bar', label: 'Redo', via: 'direct' }],
  'edit.history': [{ kind: 'panel', where: 'Edit › Undo history…', label: 'Undo history…', via: 'registry' }],
  // Project media panel (MediaLibrary.tsx)
  'media.openSourceMonitor': [{ kind: 'panel', where: 'Project media panel (card menu)', label: 'Open in source monitor', via: 'direct' }],
  'media.fromLibrary': [{ kind: 'panel', where: 'Project media panel', label: 'From Library…', via: 'direct' }],
  // Music transport and mixer tools (music/TransportBar.tsx, MetronomePanel, TunerPanel, Mixer)
  'music.playStop': [
    { kind: 'transport', where: 'Music transport', label: 'Play', via: 'direct' },
    { kind: 'transport', where: 'Music transport', label: 'Stop', via: 'direct' }
  ],
  'music.loopToggle': [{ kind: 'transport', where: 'Music transport', label: 'Loop on/off', via: 'direct' }],
  'music.toStart': [{ kind: 'transport', where: 'Music transport', label: 'Back to the start', via: 'registry' }],
  'music.record': [{ kind: 'transport', where: 'Music transport', label: 'Record MIDI', via: 'registry' }],
  'music.loopIn': [{ kind: 'transport', where: 'Music transport › More', label: 'Loop in', via: 'registry' }],
  'music.loopOut': [{ kind: 'transport', where: 'Music transport › More', label: 'Loop out', via: 'registry' }],
  'music.muteTrack': [{ kind: 'panel', where: 'Mixer / Arrangement track strip', label: 'Mute', via: 'direct' }],
  'music.soloTrack': [{ kind: 'panel', where: 'Mixer / Arrangement track strip', label: 'Solo', via: 'direct' }],
  'music.armTrack': [{ kind: 'panel', where: 'Mixer / Arrangement track strip', label: 'Record arm', via: 'direct' }],
  'music.addGroupTrack': [{ kind: 'panel', where: 'Mixer › Add routing track', label: 'Add group', via: 'registry' }],
  'music.addReturnTrack': [{ kind: 'panel', where: 'Mixer › Add routing track', label: 'Add return', via: 'registry' }],
  'music.addVca': [{ kind: 'panel', where: 'Mixer › Add routing track', label: 'Add VCA', via: 'registry' }],
  'music.addMacro': [{ kind: 'panel', where: 'Mixer › Add routing track', label: 'Add macro', via: 'registry' }],
  'music.mixAb': [{ kind: 'panel', where: 'Mixer › Snapshots', label: 'Mix A / B', via: 'direct' }],
  'music.modulation': [{ kind: 'panel', where: 'Mixer › Add routing track', label: 'Modulation…', via: 'registry' }],
  'expr.edit': [{ kind: 'panel', where: 'Modulation dialog › Expressions (Music Video, Labs)', label: 'Expressions', via: 'direct' }],
  'expr.enable': [{ kind: 'panel', where: 'Modulation dialog › Expressions › On (Music Video, Labs)', label: 'On', via: 'direct' }],
  'expr.disable': [{ kind: 'panel', where: 'Modulation dialog › Expressions › On (Music Video, Labs)', label: 'On', via: 'direct' }],
  'music.modulatePicture': [{ kind: 'panel', where: 'Modulation dialog › modulator card (Music Video, Labs)', label: 'Modulate picture', via: 'direct' }],
  'music.insertPlugin': [{ kind: 'panel', where: 'Mixer track strip insert chips', label: 'Plugins on <track>', via: 'direct' }],
  'music.editEffects': [{ kind: 'panel', where: 'Mixer track strip insert chips, send bars and ⋯ › Sends', label: 'Effects on <track>', via: 'direct' }],
  'music.loopBrowser': [{ kind: 'panel', where: 'Tools › Loop browser…', label: 'Loop browser…', via: 'registry' }],
  'music.adrCues': [{ kind: 'panel', where: 'Ctrl K › ADR cues… (Labs: ADR cues)', label: 'ADR cues…', via: 'registry' }],
  'music.sfxSpotting': [{ kind: 'panel', where: 'Ctrl K › Spot sound effects… (Labs: SFX spotting)', label: 'Spot sound effects…', via: 'registry' }],
  'music.postCueSheet': [{ kind: 'panel', where: 'Ctrl K › Post cue sheet… (Labs: Post cue sheet)', label: 'Post cue sheet…', via: 'registry' }],
  'music.dialogueConform': [{ kind: 'panel', where: 'Ctrl K › Conform dialogue to picture change… (Labs: Dialogue conform)', label: 'Conform dialogue to picture change…', via: 'registry' }],
  'music.spectralRepair': [{ kind: 'panel', where: 'Ctrl K › Spectral repair… (Labs: Spectral repair)', label: 'Spectral repair…', via: 'registry' }],
  'timeline.lyrics': [{ kind: 'panel', where: 'Edit › Timeline › Lyrics timing…', label: 'Lyrics timing…', via: 'registry' }],
  'music.masteringPanel': [{ kind: 'panel', where: 'Mixer › Tools › Mastering', label: 'Mastering', via: 'registry' }],
  'music.mixAssistant': [{ kind: 'panel', where: 'Mixer › Tools › Mix assistant', label: 'Mix assistant', via: 'registry' }],
  'music.editMasterEffects': [{ kind: 'panel', where: 'Mixer › Tools › Mastering', label: 'Effects on Master…', via: 'direct' }],
  'music.masteringReferenceAB': [{ kind: 'panel', where: 'Mixer › Tools › Mastering › Reference A/B', label: 'Mix / Reference', via: 'direct' }],
  'music.masteringLoudnessMatch': [{ kind: 'panel', where: 'Mixer › Tools › Mastering › Reference A/B', label: 'Match loudness', via: 'direct' }],
  'music.meterOptions': [{ kind: 'panel', where: 'Mixer › Tools › Meters', label: 'Meters', via: 'registry' }],
  'music.masteringScopes': [{ kind: 'panel', where: 'Mixer › Tools › Mastering › Scopes', label: 'Loudness and scopes', via: 'direct' }],
  'music.fxOpenEditor': [{ kind: 'panel', where: 'Effects on <track> › Inserts, effect name', label: 'Edit <effect>', via: 'direct' }],
  'music.fxBypass': [{ kind: 'panel', where: 'Effects on <track> › Inserts, ● button', label: 'Bypass <effect> on <track>', via: 'direct' }],
  'music.fxSavePreset': [{ kind: 'panel', where: 'Effect editor › Presets', label: 'Save as preset…', via: 'direct' }],
  'music.fxCompareAB': [{ kind: 'panel', where: 'Effect editor header', label: 'A / B', via: 'direct' }],
  'music.fxImportIr': [{ kind: 'panel', where: 'Convolution reverb editor', label: 'Import impulse response…', via: 'direct' }],
  'music.measureRoom': [{ kind: 'panel', where: 'Convolution reverb editor', label: 'Measure a room…', via: 'direct' }],
  'music.automationMode': [{ kind: 'panel', where: 'Mixer / Arrangement track strip', label: 'Automation mode', via: 'direct' }],
  'music.memoryLocations': [{ kind: 'panel', where: 'Mixer › Tools', label: 'Memory locations…', via: 'registry' }],
  'music.bandSetup': [{ kind: 'panel', where: 'Mixer › Tools: recorder', label: 'Band setup…', via: 'registry' }],
  'music.recordSource': [{ kind: 'panel', where: 'Mixer › Tools: recorder strip', label: 'Source', via: 'registry' }],
  'music.lowLatencyRecord': [{ kind: 'panel', where: 'Mixer › Tools: recorder', label: 'Low latency', via: 'direct' }],
  'music.addMemoryLocation': [{ kind: 'panel', where: 'Memory locations dialog', label: 'Add at playhead', via: 'direct' }],
  'music.metronomeToggle': [{ kind: 'panel', where: 'Mixer › Tools › Metronome', label: 'Click while playing', via: 'direct' }],
  'music.tunerToggle': [{ kind: 'panel', where: 'Mixer › Tools › Tuner', label: 'Turn tuner on/off', via: 'direct' }],
  'music.panLaw': [{ kind: 'panel', where: 'Mixer master strip ⋯ options', label: 'Pan law', via: 'direct' }],
  'music.showKeyboard': [{ kind: 'panel', where: 'Lower panel tabs', label: 'Keyboard', via: 'direct' }],
  // Piano roll › More (InstrumentFreeze.tsx): the buttons call runCommand.
  'music.freezeTrack': [{ kind: 'panel', where: 'Piano roll › More', label: 'Freeze track', via: 'registry' }],
  'music.bounceTrack': [{ kind: 'panel', where: 'Piano roll › More', label: 'Bounce to audio', via: 'registry' }],
  'music.cancelBounce': [{ kind: 'panel', where: 'Piano roll › More (while a real-time bounce runs)', label: 'Cancel', via: 'registry' }],
  // Player page (MediaPlayer.tsx): every button runs the same `actions.*` function as the registry command, not runCommand.
  'player.playPause': [{ kind: 'transport', where: 'Player controls', label: 'Play/Pause', via: 'direct' }],
  // FIX-UX-player-real-page-review: on the Player page and the float, secondary controls sit in the transport's "⋯" menu (one
  // placement each); the detached window keeps them all on screen.
  'player.stop': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Stop', via: 'direct' }],
  'player.previous': [{ kind: 'transport', where: 'Player controls', label: 'Previous item', via: 'direct' }],
  'player.next': [{ kind: 'transport', where: 'Player controls', label: 'Next item', via: 'direct' }],
  'player.stepBack': [{ kind: 'transport', where: 'Player controls', label: 'Previous frame', via: 'direct' }],
  'player.stepForward': [{ kind: 'transport', where: 'Player controls', label: 'Next frame', via: 'direct' }],
  'player.seekBack': [{ kind: 'transport', where: 'Player seek slider', label: 'Seek', via: 'direct' }],
  'player.seekForward': [{ kind: 'transport', where: 'Player seek slider', label: 'Seek', via: 'direct' }],
  'player.volumeUp': [{ kind: 'transport', where: 'Player volume slider', label: 'Volume', via: 'direct' }],
  'player.volumeDown': [{ kind: 'transport', where: 'Player volume slider', label: 'Volume', via: 'direct' }],
  'player.queue': [{ kind: 'transport', where: 'Floating player / player window controls (the Player page always shows the playlist)', label: 'Queue', via: 'direct' }],
  'player.markIn': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: '[ In', via: 'direct' }],
  'player.markOut': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Out ]', via: 'direct' }],
  'player.clearMarks': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Clear', via: 'direct' }],
  'player.abRepeat': [{ kind: 'transport', where: 'Player controls (float: ⋯ menu)', label: 'A–B loop', via: 'direct' }],
  'player.mute': [{ kind: 'transport', where: 'Player controls', label: 'Mute', via: 'direct' }],
  'player.normalize': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Norm', via: 'direct' }],
  'player.loop': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Loop', via: 'direct' }],
  'player.fit': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Fit or fill', via: 'direct' }],
  'player.zoomIn': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Zoom in', via: 'direct' }],
  'player.zoomOut': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Zoom out', via: 'direct' }],
  'player.fullscreen': [{ kind: 'transport', where: 'Player controls (page/float: ⋯ menu)', label: 'Fullscreen', via: 'direct' }],
  'player.shuffle': [{ kind: 'panel', where: 'Playlist header', label: 'Shuffle', via: 'direct' }],
  'player.repeatAll': [{ kind: 'panel', where: 'Playlist header', label: 'Repeat', via: 'direct' }],
  'player.info': [
    { kind: 'panel', where: 'Player window header', label: 'ⓘ Info', via: 'direct' },
    { kind: 'panel', where: 'Player playlist card', label: 'ⓘ Info', via: 'direct' }
  ],
  'player.detach': [{ kind: 'panel', where: 'Player page ⋯ menu (Open in its own window)', label: '⧉ Detach', via: 'direct' }],
  'player.close': [{ kind: 'panel', where: 'Player playlist tools / floating player header', label: '✕ Close player', via: 'direct' }],
  // Browser page (BrowserView.tsx): toolbar buttons and the ⋯ menu repeat several actions.
  'library.addToProject': [
    { kind: 'panel', where: 'Library action bar', label: 'Add to project', via: 'direct' },
    { kind: 'context-menu', where: 'Library item menu', label: 'Add to project', via: 'direct' }
  ],
  'library.favorite': [{ kind: 'panel', where: 'Library action bar', label: 'Favourite', via: 'direct' }],
  'library.analyseMusic': [{ kind: 'panel', where: 'Sample library › picked sample › Tempo, key & chords', label: 'Analyse', via: 'direct' }],
  'library.beatsUndo': [{ kind: 'panel', where: 'Sample library › picked sample › Beats', label: 'Undo beat edit', via: 'direct' }],
  'browser.back': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Back', via: 'direct' }],
  'browser.forward': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Forward', via: 'direct' }],
  'browser.reload': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Reload', via: 'direct' }],
  'browser.newTab': [{ kind: 'toolbar', where: 'Browser tab strip', label: 'New tab', via: 'direct' }],
  'browser.home': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Home', via: 'direct' }],
  'browser.media': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Media', via: 'direct' }],
  'browser.saveToLibrary': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Save to Library', via: 'direct' }],
  'browser.sendToProject': [
    { kind: 'toolbar', where: 'Browser toolbar', label: 'Send to project', via: 'direct' },
    { kind: 'context-menu', where: 'Browser page media menu', label: 'Send to project…', via: 'direct' },
    { kind: 'context-menu', where: 'Browser Captures row', label: 'Send to project', via: 'direct' }
  ],
  'browser.downloads': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Downloads', via: 'direct' }],
  'browser.captures': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Captures', via: 'direct' }],
  'browser.bookmarks': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Bookmarks', via: 'direct' }],
  'browser.history': [
    { kind: 'toolbar', where: 'Browser toolbar', label: 'History', via: 'direct' },
    { kind: 'toolbar', where: 'Browser ⋯ menu', label: 'History', via: 'direct' }
  ],
  'browser.privateToggle': [
    { kind: 'toolbar', where: 'Browser toolbar', label: 'Private Browsing', via: 'direct' },
    { kind: 'toolbar', where: 'Browser ⋯ menu', label: 'Turn on/off Private Browsing', via: 'direct' }
  ],
  'browser.lock': [{ kind: 'toolbar', where: 'Browser toolbar', label: 'Lock Browser', via: 'direct' }],
  'browser.settings': [{ kind: 'toolbar', where: 'Browser ⋯ menu', label: 'Browser settings…', via: 'direct' }],
  'browser.bookmarksBar': [{ kind: 'toolbar', where: 'Browser ⋯ menu', label: 'Show/Hide bookmarks bar', via: 'direct' }],
  'file.newBrowserWindow': [{ kind: 'toolbar', where: 'Browser ⋯ menu', label: 'New Browser window', via: 'direct', shortcutText: 'Ctrl+N' }],
  'browser.newPrivateWindow': [{ kind: 'toolbar', where: 'Browser ⋯ menu', label: 'New private window', via: 'direct' }],
  // Home (HubView create cards and tiles call runCommand)
  'file.new': [{ kind: 'page-button', where: 'Home create card', label: 'Video', via: 'registry' }],
  'file.newMusic': [{ kind: 'page-button', where: 'Home create card', label: 'Music', via: 'registry' }],
  'file.open': [{ kind: 'page-button', where: 'Home', label: 'Open project…', via: 'registry' }],
  'help.about': [{ kind: 'page-button', where: 'Home sidebar', label: 'About this version', via: 'registry' }],
  'notifications.open': [{ kind: 'toolbar', where: 'Top bar bell', label: 'Notifications', via: 'registry' }],
  // Music Video assists bar (studio bar slot) and its toolbars over the video tracks; the buttons call the same functions.
  'combined.assistEnergy': [{ kind: 'studio-bar', where: 'Music Video assists bar', label: 'Energy', via: 'direct' }],
  'combined.assistCuts': [{ kind: 'studio-bar', where: 'Music Video assists bar', label: 'Cuts', via: 'direct' }],
  'combined.assistCoverage': [{ kind: 'studio-bar', where: 'Music Video assists bar', label: 'Coverage', via: 'direct' }],
  'combined.assistHits': [{ kind: 'studio-bar', where: 'Music Video assists bar', label: 'Hits', via: 'direct' }],
  'combined.cutToBeat': [
    { kind: 'studio-bar', where: 'Music Video assists bar', label: 'Cut to beat', via: 'direct' },
    { kind: 'context-menu', where: 'Timeline clip menu', label: 'Cut to beat…', via: 'direct' }
  ],
  'combined.assistAccept': [{ kind: 'panel', where: 'Suggested cut card', label: 'Accept (Tab)', via: 'direct', shortcutText: 'Tab' }],
  'combined.assistDismiss': [{ kind: 'panel', where: 'Suggested cut card', label: 'Dismiss (Esc)', via: 'direct', shortcutText: 'Esc' }],
  'combined.hitsApply': [{ kind: 'toolbar', where: 'Music Video hits toolbar', label: 'Apply', via: 'direct' }],
  'combined.takesSync': [{ kind: 'toolbar', where: 'Music Video takes toolbar', label: 'Sync', via: 'direct' }],
  'combined.takesBuildAngles': [{ kind: 'toolbar', where: 'Music Video takes toolbar', label: 'Build angles', via: 'direct' }],
  ...Object.fromEntries(
    MV_ANGLE_COMMAND_IDS.map((id, i) => [id, [{ kind: 'toolbar' as const, where: 'Music Video takes toolbar', label: `${i + 1} <take name>`, via: 'direct' as const, shortcutText: `${i + 1}` }]])
  )
}

export interface CommandOrg {
  owner: Owner
  /** Tier per context; `default` applies wherever the command is available and no context entry exists. */
  tiers: Partial<Record<OrgContext | 'default', Tier>>
  surfaces: readonly Surface[]
}

export function ownerOf(id: string): Owner {
  for (const [key, owner] of OWNER_RULES) if (key === id || (key.endsWith('.') && id.startsWith(key))) return owner
  return 'shared'
}

export function tierIn(org: CommandOrg, ctx: OrgContext): Tier {
  return org.tiers[ctx] ?? org.tiers.default ?? TIER_DEFAULT[org.owner]
}

export function commandOrganisation(id: string): CommandOrg {
  const owner = ownerOf(id)
  const spec = TIERS[id]
  const tiers = spec === undefined ? { default: TIER_DEFAULT[owner] } : typeof spec === 'string' ? { default: spec } : spec
  return { owner, tiers, surfaces: SURFACES[id] ?? [] }
}

/** Entries that name no registered command (a typo would silently drop data). */
export function organisationProblems(): string[] {
  const ids = new Set(COMMANDS.map((c) => c.id))
  const out: string[] = []
  for (const id of Object.keys(TIERS)) if (!ids.has(id)) out.push(`TIERS names unknown command ${id}`)
  for (const id of Object.keys(SURFACES)) if (!ids.has(id)) out.push(`SURFACES names unknown command ${id}`)
  return out
}
