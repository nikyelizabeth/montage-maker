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
  | { dynamic: 'recent' | 'presets' | 'windows' }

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
      c('file.newBrowserWindow'),
      c('browser.newPrivateWindow'),
      SEP,
      c('file.save'),
      c('file.saveAs'),
      c('file.rename'),
      c('file.cover'),
      c('file.restoreBackup'),
      c('file.saveUnencrypted'),
      SEP,
      c('file.export'),
      { submenu: 'Export', items: [c('music.exportWav')] } // empty (so left out) while the musicStudio flag is off
    ]
  },
  {
    id: 'edit',
    label: 'Edit',
    items: [
      c('edit.undo'),
      c('edit.redo'),
      SEP,
      c('timeline.duplicate'),
      c('timeline.delete'),
      c('timeline.selectAll'),
      SEP,
      c('timeline.copyAttributes'),
      c('timeline.pasteAttributes'),
      SEP,
      c('prefs.open')
    ]
  },
  { id: 'trim', label: 'Trim', items: [c('timeline.split'), c('timeline.bladeSelected'), c('timeline.bladeAll'), c('timeline.bladeTool'), SEP, c('timeline.selectRight'), c('timeline.selectLeft'), c('timeline.selectRightRow'), c('timeline.selectLeftRow')] },
  {
    id: 'timeline',
    label: 'Timeline',
    items: [c('timeline.zoomIn'), c('timeline.zoomOut'), c('timeline.zoomFit'), SEP, c('timeline.addMarker'), c('timeline.prevMarker'), c('timeline.nextMarker'), c('timeline.markers'), SEP, c('view.expandSections'), c('view.collapseSections')]
  },
  { id: 'clip', label: 'Clip', items: [c('timeline.split'), c('timeline.duplicate'), c('timeline.delete'), SEP, c('timeline.addKeyframe')] },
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
      SEP,
      c('view.focusPreview'),
      c('view.mixer'),
      c('view.fullscreen'),
      SEP,
      c('view.expandSections'),
      c('view.collapseSections'),
      c('view.restoreWorkspace'),
      { dynamic: 'presets' }
    ]
  },
  {
    id: 'playback',
    label: 'Playback',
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
      c('playback.normal')
    ]
  },
  { id: 'media', label: 'Media', items: [c('media.importFiles'), c('media.importFolder'), SEP, c('workspace.library'), c('player.openFile')] },
  { id: 'ai', label: 'AI', items: [c('ai.openAssistant')] },
  {
    id: 'tools',
    label: 'Tools',
    items: [
      c('workspace.convert'),
      c('workspace.split'),
      c('workspace.browser'),
      SEP,
      c('perf.open'),
      c('storage.open'),
      c('workspace.jobs')
    ]
  },
  {
    id: 'security',
    label: 'Security',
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
      c('window.restoreDefault')
    ]
  },
  {
    id: 'help',
    label: 'Help',
    items: [c('help.tutorial'), c('search.open'), c('help.shortcuts'), c('help.setup'), c('help.replayIntro'), SEP, c('help.checkUpdates'), c('help.reportProblem'), c('help.about')]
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
