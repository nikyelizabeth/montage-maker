/**
 * Command registry, static half (H2a). One descriptor per user-invokable action; no project, profile or path text ever appears
 * here (so menus and the Command Search cannot leak by construction). Handlers are bound in the renderer
 * (`store/commands.ts`); this module is pure data plus `commandState`.
 *
 * Only actions whose handler exists today are listed. Everything else the plan names is in the command map
 * (docs/spec/2026-11-03-ui-command-map.md) as "omitted: reason". Visibility/enabled state is a convenience: every handler
 * ends in a path that main re-checks (ipcLock, guardedHandle, capabilities).
 */
import { acceleratorId, parseAccelerator } from './accelerator'

export type CommandCategory = 'File' | 'Edit' | 'View' | 'Playback' | 'Timeline' | 'AI' | 'Tools' | 'Security' | 'Window' | 'Help'

/** Closed list of context requirements, evaluated by `commandState`. */
export type NeedKey =
  | 'unlocked' //            the app is not on the lock screen
  | 'project-writable' //     the open project is not locked with its own password (disabled when it is)
  | 'project-locked' //       only while the project is locked
  | 'project-protected' //    has a project password and is unlocked
  | 'project-unprotected' //  no project password and unlocked
  | 'project-secured' //      encrypted or password protected (offers the unencrypted copy)
  | 'windows-open' //         at least one pop-out or monitor window (disabled otherwise)
  | 'workspace:montage' //    only in the Montage workspace

/** Capability names from `capabilitiesFor` (shared/entitlements.ts). Display only; main enforces. */
export type CommandPermission = 'assistant' | 'aiModels'

export interface CommandDef {
  /** `area.verb`, unique. */
  id: string
  label: string
  description: string
  category: CommandCategory
  /** Platform-neutral accelerator ("Mod+Shift+S"); parsed by shared/accelerator.ts. */
  shortcut?: string
  /** Extra accelerators bound to the same command. */
  also?: string[]
  /** A key handled inside a component (timeline, preview): shown in help and search, no global binding. */
  local?: boolean
  needs?: NeedKey[]
  permission?: CommandPermission
  /** Static note: the existing handler this command runs (checked against the command map document). */
  handler: string
}

const def = (
  id: string,
  label: string,
  category: CommandCategory,
  handler: string,
  description: string,
  extra: Partial<CommandDef> = {}
): CommandDef => ({ id, label, category, handler, description, ...extra })

export const COMMANDS: readonly CommandDef[] = [
  // File (App.tsx projectItems)
  def('file.new', 'New project', 'File', 'App.newProject', 'Start an empty project', { shortcut: 'Mod+N', needs: ['unlocked'] }),
  def('file.open', 'Open…', 'File', 'App.openProject', 'Open a saved project', { shortcut: 'Mod+O', needs: ['unlocked'] }),
  def('file.newBrowserWindow', 'New Browser window', 'File', 'window.api.browser.do(newWindow)', 'Open another Browser window', { needs: ['unlocked'] }),
  def('file.save', 'Save', 'File', 'App.saveProject(save)', 'Save the project', { shortcut: 'Mod+S', needs: ['unlocked', 'project-writable'] }),
  def('file.saveAs', 'Save as…', 'File', 'App.saveProject(saveAs)', 'Save the project under a new name', { shortcut: 'Mod+Shift+S', needs: ['unlocked', 'project-writable'] }),
  def('file.rename', 'Rename…', 'File', 'App.setRenameAsk', 'Rename the project', { shortcut: 'F2', needs: ['unlocked', 'project-writable'] }),
  def('file.cover', 'Project cover…', 'File', 'App.openThumbnailDialog(project)', 'Choose the picture that stands for the saved project', { needs: ['unlocked', 'project-writable'] }),
  def('file.saveUnencrypted', 'Save unencrypted copy…', 'File', 'App.saveProject(plain)', 'Save a normal project file that opens without encryption', { needs: ['unlocked', 'project-writable', 'project-secured'] }),
  def('file.export', 'Export…', 'File', 'App.setRendering', 'Open the export dialog', { needs: ['unlocked'] }),
  // Security: project password (App.tsx projectItems)
  def('project.unlock', 'Unlock project…', 'Security', 'App.setUnlockAsk(session)', 'Enter the project password', { needs: ['unlocked', 'project-locked'] }),
  def('project.lock', 'Lock project', 'Security', 'App.lockProject', 'Autosave, then forget the project until its password is entered', { needs: ['unlocked', 'project-protected'] }),
  def('project.changePassword', 'Change project password…', 'Security', 'App.setProjectDialog(change)', 'Change the project password', { needs: ['unlocked', 'project-protected'] }),
  def('project.recovery', 'Recovery key…', 'Security', 'App.setProjectDialog(recovery)', 'Create or replace the project recovery key', { needs: ['unlocked', 'project-protected'] }),
  def('project.removePassword', 'Remove project password…', 'Security', 'App.setProjectDialog(remove)', 'Remove the project password', { needs: ['unlocked', 'project-protected'] }),
  def('project.protect', 'Protect with password…', 'Security', 'App.setProjectDialog(protect)', 'Encrypt this project with a password of its own', { needs: ['unlocked', 'project-unprotected'] }),
  def('project.collect', 'Collect external sources…', 'Security', 'App.setProjectDialog(collect)', 'Copy files used from outside protected folders into a protected Library folder', { needs: ['unlocked', 'project-writable'] }),
  def('security.lockNow', 'Lock now', 'Security', 'App.lockNow', 'Lock the app', { shortcut: 'Mod+L', needs: ['unlocked'] }),
  def('security.open', 'Security…', 'Security', 'App.setShowSecurity', 'Lock, recovery, retry limit and encryption', { needs: ['unlocked'] }),
  def('profile.open', 'Profile…', 'Security', 'App.setShowProfile', 'Your name on the home page, and whether the app opens without it', { needs: ['unlocked'] }),
  // Edit
  def('edit.undo', 'Undo', 'Edit', 'store.undo', 'Undo the last change', { shortcut: 'Mod+Z', needs: ['unlocked'] }),
  def('edit.redo', 'Redo', 'Edit', 'store.redo', 'Redo the change that was undone', { shortcut: 'Mod+Y', also: ['Mod+Shift+Z'], needs: ['unlocked'] }),
  def('prefs.open', 'Preferences…', 'Edit', 'App.setShowPrefs', 'Start-up mode and workspace', { needs: ['unlocked'] }),
  // Workspaces (App.tsx setView)
  def('workspace.montage', 'Montage', 'View', 'App.setView(montage)', 'Go to the Montage workspace', { needs: ['unlocked'] }),
  def('workspace.library', 'Library', 'View', 'App.setView(library)', 'Go to the Library workspace', { needs: ['unlocked'] }),
  def('workspace.convert', 'Convert', 'Tools', 'App.setView(convert)', 'Go to the Convert workspace', { needs: ['unlocked'] }),
  def('workspace.split', 'Split/Trim', 'Tools', 'App.setView(split)', 'Go to the Split/Trim workspace', { needs: ['unlocked'] }),
  def('workspace.jobs', 'Background jobs', 'Tools', 'App.setView(jobs)', 'Go to the Jobs workspace', { needs: ['unlocked'] }),
  def('workspace.browser', 'Browser', 'Tools', 'App.setView(browser)', 'Go to the Browser workspace', { needs: ['unlocked'] }),
  // View (App.tsx viewItems)
  def('view.focusPreview', 'Focus preview', 'View', 'App.setFocusPreview', 'Show the preview on its own', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.fullscreen', 'Fullscreen', 'View', 'window.api.window.toggleFullscreen', 'Fill the screen; press again to leave', { shortcut: 'F11', needs: ['unlocked'] }),
  def('view.expandSections', 'Expand all sections', 'View', 'App.setAllSections(true)', 'Open every Properties section', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.collapseSections', 'Collapse all sections', 'View', 'App.setAllSections(false)', 'Close every Properties section', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.restoreWorkspace', 'Restore workspace', 'View', 'App.setUi(DEFAULT_MODE_LAYOUT)', 'Reset the sections and region sizes of the current mode', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.mixer', 'Mixer', 'View', 'App.onMixer (setMixerOpen / popOut mixer)', 'Show or hide the audio mixer', { needs: ['unlocked', 'workspace:montage'] }),
  // Window (App.tsx viewItems)
  def('window.dockAll', 'Dock all windows', 'Window', 'workspace.dockAll', 'Close every pop-out and monitor window; the panels return to this window', { needs: ['unlocked', 'windows-open'] }),
  def('window.monitorsAtOnce', 'Monitor windows at once', 'Window', 'App.setUi(maxMonitors)', 'How many panel monitor windows can be open together (2 to 8)', { needs: ['unlocked'] }),
  def('window.reset', 'Reset workspace', 'Window', 'workspace.reset', 'Dock all windows and forget where they were', { needs: ['unlocked'] }),
  def('window.rememberPopouts', 'Remember pop-outs', 'Window', 'App.setUi(rememberPopouts)', 'Bring pop-out windows back at the next start', { needs: ['unlocked'] }),
  // Tools (App.tsx settingsItems)
  def('perf.open', 'Performance…', 'Tools', 'App.setShowPerf', 'Hardware, encoders and how much of the computer jobs may use', { needs: ['unlocked'] }),
  def('storage.open', 'Storage and cache…', 'Tools', 'App.setShowStorage', 'Disk space used by caches and backups', { needs: ['unlocked'] }),
  // AI
  def('ai.openAssistant', 'Assistant', 'AI', 'App.setShowAssistant', 'Open or close the assistant', { needs: ['unlocked'], permission: 'assistant' }),
  // Help (App.tsx settingsItems, TopBar tutorial)
  def('help.tutorial', 'Tutorial', 'Help', 'App.setShowTutorial', 'Open the tutorial', { shortcut: 'F1', needs: ['unlocked'] }),
  def('help.setup', 'Setup…', 'Help', 'App.setShowSetup', 'Folders, protection, performance and defaults, step by step', { needs: ['unlocked'] }),
  def('help.checkUpdates', 'Check for updates', 'Help', 'window.api.updates.check', 'Ask the release page whether a newer version is published', { needs: ['unlocked'] }),
  def('help.about', 'About and updates…', 'Help', 'App.setShowUpdates', 'Version, build and channel', { needs: ['unlocked'] }),
  // Component-local keys (shown in help and search; the component keeps the binding)
  def('preview.playPause', 'Play / pause', 'Playback', 'PreviewPlayer keydown', 'Start or stop playback', { shortcut: 'Space', local: true }),
  def('preview.stepBack', 'Previous frame', 'Playback', 'PreviewPlayer keydown', 'Step one frame back', { shortcut: ',', local: true }),
  def('preview.stepForward', 'Next frame', 'Playback', 'PreviewPlayer keydown', 'Step one frame forward', { shortcut: '.', local: true }),
  def('timeline.split', 'Split at playhead', 'Timeline', 'TimelineView keydown', 'Split the selected item at the playhead', { shortcut: 'S', local: true }),
  def('timeline.delete', 'Remove from timeline', 'Timeline', 'TimelineView keydown', 'Remove the selected item from the timeline (never deletes media)', { shortcut: 'Delete', local: true }),
  def('timeline.duplicate', 'Duplicate', 'Timeline', 'TimelineView keydown', 'Duplicate the selected item', { shortcut: 'Mod+D', local: true }),
  def('timeline.selectAll', 'Select all', 'Timeline', 'TimelineView keydown', 'Select every item', { shortcut: 'Mod+A', local: true })
]

const BY_ID: ReadonlyMap<string, CommandDef> = new Map(COMMANDS.map((c) => [c.id, c]))

export function commandById(id: string): CommandDef | undefined {
  return BY_ID.get(id)
}

/** Closed-list check for ids that arrive from elsewhere (macOS native menu, H4b). */
export function isCommandId(id: unknown): id is string {
  return typeof id === 'string' && BY_ID.has(id)
}

/** Facts the renderer supplies when it asks for command state. Computed on menu open, not on every render. */
export interface CommandContext {
  locked: boolean
  projectLocked: boolean
  projectProtected: boolean
  projectEncrypted: boolean
  windowsOpen: boolean
  workspace: string
  capabilities: { assistant: boolean; aiModels: boolean }
  /** Checked state of toggle commands, from real state. */
  checked?: Readonly<Record<string, boolean>>
}

export interface CommandState {
  visible: boolean
  enabled: boolean
  checked?: boolean
  /** Short generic reason shown for a disabled command; never names a project or other object. */
  why?: string
}

export function commandState(c: CommandDef, ctx: CommandContext): CommandState {
  const hidden: CommandState = { visible: false, enabled: false }
  if (c.permission && !ctx.capabilities[c.permission]) return hidden
  let enabled = true
  let why: string | undefined
  for (const need of c.needs ?? []) {
    switch (need) {
      case 'unlocked':
        if (ctx.locked) return hidden
        break
      case 'project-locked':
        if (!ctx.projectLocked) return hidden
        break
      case 'project-protected':
        if (ctx.projectLocked || !ctx.projectProtected) return hidden
        break
      case 'project-unprotected':
        if (ctx.projectLocked || ctx.projectProtected) return hidden
        break
      case 'project-secured':
        if (!ctx.projectProtected && !ctx.projectEncrypted) return hidden
        break
      case 'workspace:montage':
        if (ctx.workspace !== 'montage') return hidden
        break
      case 'project-writable':
        if (ctx.projectLocked && enabled) {
          enabled = false
          why = 'The project is locked'
        }
        break
      case 'windows-open':
        if (!ctx.windowsOpen && enabled) {
          enabled = false
          why = 'No pop-out windows are open'
        }
        break
    }
  }
  const out: CommandState = { visible: true, enabled }
  if (why) out.why = why
  const checked = ctx.checked?.[c.id]
  if (checked !== undefined) out.checked = checked
  return out
}

/** Problems in the static table (empty when sound): duplicate ids, bad accelerators, global accelerator collisions. */
export function validateCommands(list: readonly CommandDef[] = COMMANDS): string[] {
  const problems: string[] = []
  const ids = new Set<string>()
  const keys = new Map<string, string>()
  for (const c of list) {
    if (!/^[a-z][A-Za-z]*\.[a-z][A-Za-z]*$/.test(c.id)) problems.push(`bad id ${c.id}`)
    if (ids.has(c.id)) problems.push(`duplicate id ${c.id}`)
    ids.add(c.id)
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      if (text === undefined) continue
      const acc = parseAccelerator(text)
      if (!acc) {
        problems.push(`${c.id}: unparsable accelerator ${text}`)
        continue
      }
      if (c.local) continue
      const k = acceleratorId(acc)
      const other = keys.get(k)
      if (other) problems.push(`${c.id} and ${other} share ${text}`)
      keys.set(k, c.id)
    }
  }
  return problems
}
