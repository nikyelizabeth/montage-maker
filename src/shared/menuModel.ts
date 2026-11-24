/**
 * Menu model (H2a): the top-level menus as data. Every `command` must be an id in `COMMANDS` (a test fails otherwise); items
 * for features that are not built, or whose handler is still inside a component, are not listed here (not greyed): they are in
 * docs/spec/2026-11-03-ui-command-map.md as "omitted: reason" and arrive with H6/H7.
 * Dynamic lists are resolved in the renderer from profile-owned state and are never searchable.
 */
export type MenuNode =
  | { command: string }
  | { separator: true }
  | { submenu: string; items: MenuNode[] }
  | { dynamic: 'recent' | 'presets' | 'windows' | 'undoSteps' | 'redoSteps' }

export interface TopMenu {
  id: string
  label: string
  items: MenuNode[]
}

const c = (command: string): MenuNode => ({ command })
const SEP: MenuNode = { separator: true }

export const MENU_MODEL: readonly TopMenu[] = [
  {
    id: 'file',
    label: 'File',
    items: [
      c('file.home'),
      c('file.new'),
      { submenu: 'New', items: [c('file.newMusic')] }, // empty (so left out) while the musicStudio flag is off
      c('file.open'),
      { dynamic: 'recent' },
      SEP,
      c('file.save'),
      c('file.saveAs'),
      c('file.rename'),
      c('file.cover'),
      c('file.versionHistory'),
      { submenu: 'Variations', items: [c('variation.manage'), c('variation.create'), c('variation.duplicate'), c('variation.switch'), c('variation.delete'), c('variation.resolveConflict')] },
      { submenu: 'Branches', items: [c('branch.manage'), c('branch.create'), c('branch.switch'), c('branch.compare'), c('branch.merge')] },
      c('file.restoreBackup'),
      c('file.saveUnencrypted'),
      SEP,
      c('file.export'),
      { submenu: 'Import', items: [c('file.ingestOffload'), c('media.ingestSync'),c('file.importTimeline'), c('music.importMidi'), c('music.exchangeOpen'), c('labs.trackTransfer')] },
      { submenu: 'Export', items: [c('file.exportTimeline'), c('file.sendTimeline'), c('music.exportWav'), c('music.exportMidi'), c('music.exchangeSave'),c('music.audioCd'), c('file.burnDataDisc'),c('labs.trackTransferExport')] }
    ]
  },
  {
    id: 'edit',
    label: 'Edit',
    items: [
      c('edit.undo'),
      c('edit.redo'),
      c('edit.history'),
      { dynamic: 'undoSteps' },
      { dynamic: 'redoSteps' },
      SEP,
      c('timeline.duplicate'),
      c('timeline.disableClip'),
      c('timeline.delete'),
      c('timeline.selectAll'),
      SEP,
      c('timeline.copyAttributes'),
      c('timeline.pasteAttributes'),
      SEP,
      // Owner menu row (File Edit View Media AI Tools Window Help): the former top-level Trim, Timeline, Clip and Playback menus.
      // A command already listed above or in View (duplicate, delete, expand/collapse sections) appears once per menu, so it is not repeated here.
      {
        submenu: 'Trim',
        items: [c('timeline.bladeSelected'), c('timeline.bladeAll'), c('timeline.bladeTool'), SEP, c('trimMode.toggle'), c('trimMode.ripple'), c('trimMode.roll'), c('trimMode.slip'), c('trimMode.slide'), SEP, c('combined.cutToBeat'), SEP, c('jl.toggleJ'), c('jl.toggleL'), c('jl.clear'), SEP, c('timeline.selectRight'), c('timeline.selectLeft'), c('timeline.selectRightRow'), c('timeline.selectLeftRow')]
      },
      {
        submenu: 'Timeline',
        items: [c('timeline.zoomIn'), c('timeline.zoomOut'), c('timeline.zoomFit'), c('timeline.waveformZoomIn'), c('timeline.waveformZoomOut'), c('timeline.waveformZoomReset'), SEP, c('timeline.addMarker'), c('timeline.prevMarker'), c('timeline.nextMarker'), c('timeline.markers'), c('timeline.editIndex'), c('timeline.lyrics')]
      },
      { submenu: 'Clip', items: [c('timeline.split'), SEP, c('clip.addTransition'), c('text.addTitle'), c('render.fitToMusic'), c('timeline.addKeyframe')] },
      {
        submenu: 'Playback',
        // REACH-16 subset: music play/record were Ctrl K + transport only; same Playback submenu as video preview
        // (studio needs hide video rows in Music / Music Video and hide music rows elsewhere).
        items: [
          c('preview.playPause'),
          c('playback.stop'),
          c('playback.reverse'),
          SEP,
          c('preview.stepBack'),
          c('preview.stepForward'),
          SEP,
          c('playback.slower'),
          c('playback.faster'),
          c('playback.normal'),
          SEP,
          c('music.playStop'),
          c('music.record')
        ]
      },
      // UX-music-add-audio-visible (F6/F7): Music clip + Arrangement hold existing music.* commands. Named "Music clip"
      // (not a second "Clip") until UX-music-commands-studio-scope hides the video Clip submenu in Music context.
      {
        submenu: 'Music clip',
        items: [
          c('music.splitClip'),
          c('music.deleteClips'),
          c('music.duplicateClip'),
          SEP,
          c('music.clipGain'),
          c('music.clipFades'),
          c('music.clipStretch'),
          c('music.clipTune'),
          c('music.clipOfflineAdd'),
          c('music.clipOfflineApply'),
          c('music.clipEnvelopeClear')
        ]
      },
      { submenu: 'Arrangement', items: [c('music.panLaw')] },
      // The built-in effect commands (same studio scope as the other music rows).
      { submenu: 'Mixer', items: [c('music.editEffects'), SEP, c('music.fxOpenEditor'), c('music.fxBypass'), c('music.fxSavePreset'), c('music.fxCompareAB')] },
      // R13-combined-actions: Music Video lifecycle (hidden while musicStudio is off; handlers from App registerCombinedActions).
      {
        submenu: 'Music Video',
        items: [
          c('combined.addVideo'),
          c('combined.createSynced'),
          c('combined.attachMusic'),
          c('combined.useSongInMontage'),
          SEP,
          c('combined.openMusicArrangement')
        ]
      },
      // REACH-01 / R13-send-to: song↔Video and clip→Music (handlers from App registerSendTo); Live/teleprompter refuse until built.
      {
        submenu: 'Send to',
        items: [
          c('sendTo.songToVideoLive'),
          c('sendTo.songToVideoCopy'),
          SEP,
          c('sendTo.clipAudioToMusicLive'),
          c('sendTo.clipAudioToMusicCopy'),
          SEP,
          c('sendTo.imageToLive'),
          c('sendTo.scriptToTeleprompter')
        ]
      },
      SEP,
      c('prefs.open'),
      // Security lives under Preferences (was the top-level Security menu; same ids and shortcuts).
      {
        submenu: 'Security',
        items: [
          c('security.lockNow'),
          c('security.open'),
          c('profile.open'),
          c('security.signOut'),
          SEP,
          c('project.unlock'),
          c('project.lock'),
          c('project.protect'),
          c('project.changePassword'),
          c('project.recovery'),
          c('project.removePassword'),
          c('project.collect')
        ]
      }
    ]
  },
  {
    id: 'view',
    label: 'View',
    items: [
      c('studio.video'),
      c('studio.music'),
      c('studio.combined'),
      SEP,
      c('view.modeQuick'),
      c('view.modeAdvanced'),
      SEP,
      c('workspace.montage'),
      c('workspace.library'),
      c('workspace.documents'),
      SEP,
      c('view.focusPreview'),
      c('view.mixer'),
      // REACH-15: was Ctrl K only; View matches the command category (Music / Music Video only).
      c('music.deviceSetup'),
      c('view.fullscreen'),
      SEP,
      c('view.expandSections'),
      c('view.collapseSections'),
      c('view.restoreWorkspace'),
      { dynamic: 'presets' }
    ]
  },
  // Media menu. Its last group is the former Player menu (the player.* rows are bound only while the media player is open,
  // so rows for a closed player are left out, never dead rows). Same ids and shortcuts as Ctrl K and the player keys.
  {
    id: 'media',
    label: 'Media',
    items: [
      c('media.importFiles'),
      c('media.importFolder'),
      c('media.fromLibrary'),
      c('media.insertColourBars'),
      c('media.insertSolidMatte'),
      c('media.insertGradientMatte'),
      c('media.insertCountdown'),
      c('media.insertCredits'),
      c('media.addThreeDModel'),
      SEP,
      // UX-music-commands-studio-scope (F8): in Music Studio video imports hide; Add audio + Import MIDI stay.
      c('music.addAudio'),
      c('music.importMidi'),
      c('music.recoverMidi'), // REACH-05: finished-but-unplaced MIDI takes after crash/restart
      SEP,
      c('workspace.library'),
      SEP,
      c('player.open'),
      c('player.openFile'),
      SEP,
      {
        submenu: 'Playback',
        items: [
          c('player.playPause'), c('player.stop'), c('player.previous'), c('player.next'), SEP,
          c('player.seekBack'), c('player.seekForward'), c('player.stepBack'), c('player.stepForward'), SEP,
          c('player.slower'), c('player.faster'), SEP,
          c('player.loop'), c('player.abRepeat'), c('player.repeatAll'), c('player.shuffle'), c('player.queue')
        ]
      },
      { submenu: 'Audio', items: [c('player.mute'), c('player.volumeUp'), c('player.volumeDown'), SEP, c('player.audioTrack'), c('player.subtitles'), c('player.normalize')] },
      { submenu: 'Compare', items: [c('player.compare'), c('player.compareLayout'), c('player.compareAudio')] },
      { submenu: 'Marks', items: [c('player.markIn'), c('player.markOut'), c('player.clearMarks'), SEP, c('player.captureFrame'), c('player.setThumbnail')] },
      {
        submenu: 'Send to',
        items: [
          c('player.addToProject'), c('player.assignToPanel'), c('player.openInSplit'), c('player.sendRange'), SEP,
          c('player.addToLibrary'), c('player.showInLibrary'), c('player.showInProjectMedia'), c('player.properties')
        ]
      },
      { submenu: 'View', items: [c('player.fullscreen'), c('player.fit'), c('player.zoomIn'), c('player.zoomOut'), c('player.info'), SEP, c('player.detach'), c('player.close')] }
    ]
  },
  { id: 'ai', label: 'AI', items: [c('ai.openAssistant')] },
  {
    id: 'tools',
    label: 'Tools',
    items: [
      c('workspace.convert'),
      c('workspace.split'),
      c('fx.openPresetBrowser'), // FX-preset-browser; Video / Music Video montage workspace
      c('music.pluginBrowser'), // DAW-E2; hidden outside Music / Music Video and while the musicStudio flag is off
      c('music.loopBrowser'), // REACH-02; Library audio loops; same visibility as Plugins
      c('music.performance'), // DAW-E6c performance panel; same visibility as Plugins
      c('notes.togglePanel'), // FIX-NOTES-panel-review #2: Notes panel (checked while open); Tools = its command category
      // Browser items (were the top-level Browser menu and two File rows): New Browser window, Private Browsing, history, the Browser page.
      {
        submenu: 'Browser',
        items: [c('file.newBrowserWindow'), c('browser.newPrivateWindow'), c('browser.privateToggle'), SEP, c('browser.home'), c('browser.media'), c('browser.saveToLibrary'), c('browser.sendToProject'), c('browser.downloads'), c('browser.captures'), c('browser.history'), c('browser.bookmarks'), c('browser.bookmarksBar'), c('browser.settings'), SEP, c('browser.lock'), c('workspace.browser')]
      },
      // REACH-12: same Send-to studio commands as Edit › Send to (second discoverability path; not Browser › Send to project).
      {
        submenu: 'Send to',
        items: [
          c('sendTo.songToVideoLive'),
          c('sendTo.songToVideoCopy'),
          SEP,
          c('sendTo.clipAudioToMusicLive'),
          c('sendTo.clipAudioToMusicCopy'),
          SEP,
          c('sendTo.imageToLive'),
          c('sendTo.scriptToTeleprompter')
        ]
      },
      SEP,
      c('perf.open'),
      c('storage.open'),
      c('workspace.jobs')
    ]
  },
  {
    id: 'window',
    label: 'Window',
    items: [
      c('window.dockAll'),
      c('window.monitorsAtOnce'),
      c('window.rememberPopouts'),
      SEP,
      c('window.arrange'),
      c('window.resetPositions'),
      c('window.reset'),
      SEP,
      c('window.savePreset'),
      c('window.managePresets'),
      c('window.restoreDefault'),
      SEP,
      c('window.popOutMusicMixer'),
      c('window.popOutPianoRoll'),
      c('window.popOutArrangement'),
      SEP,
      c('output.pictureOpen'),
      c('output.pictureStop'),
      c('output.pictureCalibrate')
    ]
  },
  {
    id: 'help',
    label: 'Help',
    items: [c('notifications.open'), c('help.tutorial'), c('help.whatsNew'), c('search.open'), c('help.shortcuts'), c('help.setup'), c('help.replayIntro'), SEP, c('help.checkUpdates'), c('help.reportProblem'), c('help.sendFeedback'), c('help.about')]
  }
]

/** Every command id the model references, in order (duplicates kept so a test can see them). */
export function menuCommandIds(menus: readonly TopMenu[] = MENU_MODEL): string[] {
  const out: string[] = []
  const walk = (nodes: MenuNode[]): void => {
    for (const n of nodes) {
      if ('command' in n) out.push(n.command)
      else if ('items' in n) walk(n.items)
    }
  }
  for (const m of menus) walk(m.items)
  return out
}

/** Model entries that do not resolve against the given ids (empty when sound). */
export function unresolvedMenuIds(known: ReadonlySet<string>, menus: readonly TopMenu[] = MENU_MODEL): string[] {
  return menuCommandIds(menus).filter((id) => !known.has(id))
}
