/**
 * Resolves menu nodes (ids from shared/menuModel.ts style data) into the `MenuItem[]` the current dropdowns render (H2b).
 * Visibility and enabled state come from `commandState`; the click runs the bound handler from `store/commands.ts`.
 * The three legacy dropdowns (Project, View, Settings) keep their layout until the new Header (H5) replaces them.
 * Pure apart from reading the binding map; no React.
 */
import type { MenuItem } from '../components/Menu'
import { commandById, commandState, type CommandContext } from '../../../shared/commands'
import type { MenuNode } from '../../../shared/menuModel'
import { formatAccelerator, parseAccelerator, type AccPlatform } from '../../../shared/accelerator'
import { getBinding } from './commands'

const c = (command: string): MenuNode => ({ command })
const SEP: MenuNode = { separator: true }

/** The pre-H5 dropdown layouts, expressed as command ids. */
export const LEGACY_MENUS: Readonly<Record<'project' | 'settings' | 'view', MenuNode[]>> = {
  project: [
    c('file.new'),
    c('file.open'),
    { dynamic: 'recent' },
    c('file.newBrowserWindow'),
    SEP,
    c('file.save'),
    c('file.saveAs'),
    c('file.rename'),
    c('file.cover'),
    c('file.saveUnencrypted'),
    SEP,
    c('project.unlock'),
    c('project.lock'),
    c('project.changePassword'),
    c('project.recovery'),
    c('project.removePassword'),
    c('project.protect'),
    c('project.collect')
  ],
  settings: [
    c('perf.open'),
    c('security.open'),
    c('storage.open'),
    c('profile.open'),
    c('prefs.open'),
    SEP,
    c('help.setup'),
    c('help.whatsNew'),
    c('help.replayIntro'),
    c('help.checkUpdates'),
    c('help.reportProblem'),
    c('help.sendFeedback'),
    c('help.about')
  ],
  view: [
    c('view.focusPreview'),
    SEP,
    c('view.expandSections'),
    c('view.collapseSections'),
    SEP,
    c('window.dockAll'),
    c('window.monitorsAtOnce'),
    c('window.arrange'),
    c('window.resetPositions'),
    c('window.reset'),
    c('window.rememberPopouts'),
    c('view.restoreWorkspace')
  ]
}

/** Checked rows that are one-of-a-set choices (rendered as radio items). */
const RADIO_IDS: ReadonlySet<string> = new Set(['view.modeQuick', 'view.modeAdvanced', 'studio.video', 'studio.music', 'studio.combined'])

/** A handler App assigns each render; the stable binding registered at mount delegates to it. */
export interface AppCommand {
  run: () => void | Promise<void>
  label?: () => string
  checked?: () => boolean | undefined
}

/** Every command id whose handler lives in App.tsx (the rest of COMMANDS are component-local keys). */
export const APP_COMMAND_IDS: readonly string[] = [
  'file.home', 'file.new', 'file.open', 'file.newBrowserWindow', 'browser.newPrivateWindow', 'browser.privateToggle', 'browser.history', 'browser.bookmarks', 'browser.downloads', 'browser.captures', 'browser.settings', 'browser.bookmarksBar', 'browser.media', 'browser.saveToLibrary', 'browser.sendToProject', 'browser.home', 'browser.lock', 'file.save', 'file.saveAs', 'file.rename', 'file.cover', 'file.versionHistory', 'file.restoreBackup','file.saveUnencrypted', 'file.export', 'file.importTimeline', 'file.exportTimeline', 'file.sendTimeline', 'file.burnDataDisc', 'file.ingestOffload', 'media.ingestSync',
  'project.unlock', 'project.lock', 'project.changePassword', 'project.recovery', 'project.removePassword', 'project.protect', 'project.collect',
  'security.lockNow', 'security.open', 'profile.open', 'security.signOut', 'media.importFiles', 'media.importFolder', 'media.fromLibrary', 'media.openSourceMonitor',
  // REVIEW-1.6.17 M1: Media › Generators / Ctrl K (handlers live in App.tsx).
  'media.insertColourBars', 'media.insertSolidMatte', 'media.insertGradientMatte', 'media.insertCountdown', 'media.insertCredits', 'media.addThreeDModel', 'player.openFile', 'player.open', 'help.shortcuts', 'search.open', 'search.everything',
  'edit.undo', 'edit.redo', 'edit.history', 'prefs.open', 'prefs.aiProviders', 'prefs.localModels',
  'studio.video', 'studio.music', 'studio.combined', 'file.newMusic', 'music.deviceSetup', 'music.pluginBrowser', 'music.performance', 'music.addAudio', 'music.exportWav', 'music.importMidi', 'music.exportMidi', 'music.exchangeSave', 'music.exchangeOpen', 'music.audioCd', 'music.cancelBounce',
  // REACH-16: play/record must be App-bound so Edit › Playback resolves while Music Studio is selected (Lazy MusicWorkspace binds too late for the first menu paint).
  'music.playStop', 'music.record',
  // UX-music-add-audio-visible (F7): bind Edit › Music clip / Arrangement rows (handlers already lived on App for Ctrl K).
  'music.splitClip', 'music.deleteClips', 'music.duplicateClip', 'music.clipGain', 'music.clipFades', 'music.clipStretch', 'music.clipTune', 'music.clipOfflineAdd', 'music.clipOfflineApply', 'music.clipEnvelopeClear', 'music.panLaw',
  'workspace.montage', 'workspace.library', 'workspace.convert', 'workspace.split', 'workspace.jobs', 'workspace.documents', 'workspace.image', 'image.editIn', 'image.rotateLeft', 'image.rotateRight', 'image.resetEdits', 'image.merges', 'image.thumbnail', 'image.socialTemplates', 'documents.newTxt', 'documents.newMarkdown', 'documents.newScript', 'documents.newMindMap', 'documents.newStoryboard', 'documents.newMath', 'documents.newPdf', 'documents.toggleOutline', 'documents.toggleLyricsCues', 'documents.jumpTimecode', 'documents.insertTimecode', 'documents.toggleBacklinks', 'documents.toggleTasks', 'documents.toggleVersions', 'documents.saveVersion', 'documents.insertTask', 'documents.toggleChordTrack', 'documents.insertSectionLink', 'documents.insertChordLink', 'documents.syncChordMarkers', 'workspace.browser',
  'view.focusPreview', 'view.expandSections', 'view.collapseSections', 'view.restoreWorkspace', 'view.mixer', 'text.addTitle', 'clip.addTransition', 'render.fitToMusic', 'section.text', 'section.effects', 'section.notes', 'fx.openPresetBrowser', 'view.modeQuick', 'view.modeAdvanced',
  'window.dockAll', 'window.monitorsAtOnce', 'window.arrange', 'window.resetPositions', 'window.reset', 'window.rememberPopouts', 'window.savePreset', 'window.managePresets', 'window.restoreDefault', 'window.popOutMusicMixer', 'window.popOutPianoRoll', 'window.popOutArrangement',
  'output.pictureOpen', 'output.pictureStop', 'output.pictureCalibrate',
  'perf.open', 'storage.open', 'ai.openAssistant', 'notes.togglePanel', 'notes.newNotes', 'notes.newLyrics', 'notes.insertCurrentTime', 'notes.trackNotes', 'notes.toggleBadges', 'notes.toggleLane', 'notes.addTimelineNote', 'notes.nextTimelineNote', 'notes.allNotes',
  'timecodeSync.openSettings', 'timecodeSync.toggleLeader', 'timecodeSync.toggleClockLeader', // ST6c, ST6a
  'notifications.open', 'help.tutorial', 'help.whatsNew', 'help.setup', 'help.replayIntro', 'help.checkUpdates', 'help.reportProblem', 'help.sendFeedback', 'help.about'
]

export function platformOf(): AccPlatform {
  const p = typeof navigator !== 'undefined' ? navigator.platform : ''
  return /mac/i.test(p) ? 'darwin' : /linux/i.test(p) ? 'linux' : 'win32'
}

export interface ResolveOptions {
  ctx: CommandContext
  platform?: AccPlatform
  /** Items for `{ dynamic: ... }` nodes, supplied by the caller from profile-owned state. */
  dynamic?: Partial<Record<'recent' | 'presets' | 'windows' | 'undoSteps' | 'redoSteps', MenuItem[]>>
}

const DYNAMIC_LABEL: Record<'recent' | 'presets' | 'windows' | 'undoSteps' | 'redoSteps', string> = {
  recent: 'Open recent',
  presets: 'Workspace presets',
  windows: 'windows',
  undoSteps: 'Undo',
  redoSteps: 'Redo'
}

/** Resolve nodes to menu items: hidden commands vanish, unbound ones are omitted (never dead rows), separators are tidied. */
export function resolveMenu(nodes: readonly MenuNode[], opts: ResolveOptions): MenuItem[] {
  const out: MenuItem[] = []
  for (const n of nodes) {
    if ('separator' in n) out.push({ separator: true, label: '' })
    else if ('dynamic' in n) {
      const items = opts.dynamic?.[n.dynamic]
      if (items?.length) out.push({ label: DYNAMIC_LABEL[n.dynamic], items })
    } else if ('submenu' in n) {
      const items = resolveMenu(n.items, opts)
      if (items.length) out.push({ label: n.submenu, items })
    } else {
      const def = commandById(n.command)
      const b = getBinding(n.command)
      if (!def || !b) continue
      const st = commandState(def, opts.ctx)
      if (!st.visible) continue
      const acc = def.shortcut ? parseAccelerator(def.shortcut) : null
      const item: MenuItem = {
        label: b.label?.() ?? def.label,
        title: def.description,
        disabled: !st.enabled,
        onSelect: () => void b.run()
      }
      if (acc) item.shortcut = formatAccelerator(acc, opts.platform ?? platformOf())
      const checked = st.checked ?? b.checked?.()
      if (checked !== undefined) {
        item.checked = checked
        if (RADIO_IDS.has(n.command)) item.radio = true
      }
      if (st.why && !st.enabled) item.title = st.why
      out.push(item)
    }
  }
  // Drop leading, trailing and doubled separators left behind by hidden commands.
  return out.filter((it, i) => !it.separator || (i > 0 && i < out.length - 1 && !out[i - 1].separator))
}
