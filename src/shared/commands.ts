/**
 * Command registry, static half (H2a). One descriptor per user-invokable action; no project, profile or path text ever appears
 * here (so menus and the Command Search cannot leak by construction). Handlers are bound in the renderer
 * (`store/commands.ts`); this module is pure data plus `commandState`.
 *
 * Only actions whose handler exists today are listed. Everything else the plan names is in the command map
 * (docs/spec/2026-11-03-ui-command-map.md) as "omitted: reason". Visibility/enabled state is a convenience: every handler
 * ends in a path that main re-checks (ipcLock, guardedHandle, capabilities).
 */
import { acceleratorId, formatAccelerator, parseAccelerator, type AccPlatform } from './accelerator'

export type CommandCategory = 'File' | 'Edit' | 'View' | 'Playback' | 'Timeline' | 'Media' | 'AI' | 'Tools' | 'Security' | 'Window' | 'Help'

/** Closed list of context requirements, evaluated by `commandState`. */
export type NeedKey =
  | 'unlocked' //            the app is not on the lock screen
  | 'music-studio' //        the `musicStudio` flag is on (navigation / New Music; hidden everywhere while off)
  | 'studio:music+combined' // flag on AND this window is Music or Music Video (editing / Mix as WAV; UX audit F8)
  | 'studio:combined' //      flag on AND this window is Music Video only (lyric timing / Combined timeline)
  | 'studio:not-music' //     hidden in Music Studio (video Media imports, View › Montage; UX audit F8)
  | 'project-writable' //     the open project is not locked with its own password (disabled when it is)
  | 'project-locked' //       only while the project is locked
  | 'project-protected' //    has a project password and is unlocked
  | 'project-unprotected' //  no project password and unlocked
  | 'project-secured' //      encrypted or password protected (offers the unencrypted copy)
  | 'windows-open' //         at least one pop-out or monitor window (disabled otherwise)
  | 'workspace:montage' //    only in the Montage workspace
  | 'selection:clip' //       disabled until a timeline item is selected
  | 'instrument-track' //     disabled until an unfrozen instrument track is open in the piano roll, and while its bounce runs
  | 'bounce-realtime' //      disabled unless a real-time bounce is running
  | 'audio-engine' //         disabled while the audio engine is not ready (unknown = met)
  | 'music-record-target' //  disabled until one MIDI or instrument track is selected and nothing is recording (unknown = met)
  | 'image-studio' //        the dev `imageStudio` flag is on (Image page; hidden everywhere while off)
  | 'live-studio' //         the dev `liveStudio` flag is on (Live page; hidden everywhere while off)
  | 'labs:input-presets' //   the Labs flag `labs.inputPresets` is on (hidden while off; Band setup, R12b)
  | 'labs:picture-modulation' // the Labs flag `labs.pictureModulation` is on (hidden while off; Modulate picture, R14)

/** Capability names from `capabilitiesFor` (shared/entitlements.ts). Display only; main enforces. */
export type CommandPermission = 'assistant' | 'aiModels'

/** Where a key is live (SH-2): everywhere, or only in one workspace's view. Bare keys (Space, S, Delete) belong to a workspace, never global. */
export type ShortcutScope = 'global' | 'video' | 'music' | 'piano'

export interface CommandDef {
  /** `area.verb`, unique. */
  id: string
  /** Scope of this command's key. Unset: global. A scoped key may repeat in the other workspace's scope but never a global key. */
  scope?: ShortcutScope
  label: string
  /**
   * Compact label for tabs, pills and toolbars (UX audit F14). Menus and Ctrl K keep `label`.
   * When unset, compact surfaces use `label`.
   */
  shortLabel?: string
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

/** Music Video "Switch to angle 1..9" ids (ids are letters only, so the number is spelled out). Index = take index. */
export const MV_ANGLE_COMMAND_IDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'].map((n) => `combined.angle${n}`)

export const COMMANDS: readonly CommandDef[] = [
  // File (App.tsx projectItems)
  def('file.new', 'New project', 'File', 'App.newProject', 'Start an empty project', { shortcut: 'Mod+N', needs: ['unlocked'] }),
  def('file.newMusic', 'New Music Project', 'File', 'App.newMusicProject', 'Start an empty project in Music Studio with a starter arrangement (tempo, time signature, empty tracks)', { needs: ['unlocked', 'music-studio'] }),
  def('file.open', 'Open…', 'File', 'App.openProject', 'Open a saved project', { shortcut: 'Mod+O', needs: ['unlocked'] }),
  def('file.home', 'Home', 'File', 'App.setHub(true)', 'Show Home: new and recent projects, Library and the other tools', { needs: ['unlocked'] }),
  def('file.newBrowserWindow', 'New Browser window', 'File', 'window.api.browser.do(newWindow)', 'Open another Browser window', { needs: ['unlocked'] }),
  def('browser.newPrivateWindow', 'New private window', 'File', 'window.api.browser.do(newPrivateWindow)', 'Open a Browser window with Private Browsing: no history, nothing kept', { needs: ['unlocked'], shortcut: 'Mod+Shift+N' }),
  def('browser.privateToggle', 'Private Browsing', 'Tools', 'window.api.browser.do(togglePrivate)', 'Turn Private Browsing on (opens a private window) or off (closes and wipes it)', { needs: ['unlocked'] }),
  def('browser.history', 'Browser history', 'Tools', 'App.setView(browser) + requestBrowserPanel(history)', 'Show the Browser history: search, open, delete, clear', { needs: ['unlocked'], shortcut: 'Mod+H' }),
  def('browser.bookmarks', 'Browser bookmarks', 'Tools', 'App.setView(browser) + requestBrowserPanel(bookmarks)', 'Show the Browser bookmarks: search, open, edit, folders', { needs: ['unlocked'] }),
  def('browser.settings', 'Browser settings', 'Tools', 'App.setView(browser) + requestBrowserPanel(settings)', 'Browsing preferences: homepage, search engine, bookmarks bar, popups, history', { needs: ['unlocked'] }),
  def('browser.bookmarksBar', 'Show bookmarks bar', 'Tools', 'window.api.browser.do(prefs showBar toggle)', 'Show or hide the Browser bookmarks bar', { needs: ['unlocked'], shortcut: 'Mod+Shift+B' }),
  def('browser.media', 'Media on this page', 'Tools', 'App.setView(browser) + requestBrowserPanel(media)', 'Show the Browser Media box: the video, audio and images found on the open page, to download', { needs: ['unlocked'] }),
  def('browser.saveToLibrary', 'Save to Library', 'Tools', 'App.setView(browser) + requestBrowserSaveToLibrary()', 'Open Media on this page with Add to the Library on, so you can save page media to the Library', { needs: ['unlocked'] }),
  def('browser.sendToProject', 'Send to project', 'Tools', 'App.setView(browser) + requestBrowserSendToProject()', 'Open Media on this page to save selected items to the Library and add them to the open project', { needs: ['unlocked', 'project-writable'] }),
  def('browser.downloads', 'Browser downloads', 'Tools', 'App.setView(browser) + requestBrowserPanel(downloads)', 'Show the Browser Downloads box: media downloads in progress, pause, resume and cancel', { needs: ['unlocked'] }),
  def('browser.captures', 'Browser captures', 'Tools', 'App.setView(browser) + requestBrowserPanel(captures)', 'Show the Browser Captures box: Library items saved from this Browser', { needs: ['unlocked'] }),
  def('browser.home', 'Browser home page', 'Tools', 'App.setView(browser) + window.api.browser.do(home)', 'Go to the Browser homepage in the open tab', { needs: ['unlocked'] }),
  def('library.addToProject', 'Library: Add selection to project', 'Edit', 'LibraryView registerCommands(addToProject)', 'Add the selected Library items to the open project', { needs: ['unlocked', 'project-writable'] }),
  def('library.conform', 'Library: Conform to originals...', 'Edit', 'LibraryView registerCommands(conform)', 'Point selected (or missing) reference items at the original files in a folder, matched by content, reel + timecode, then name; ambiguous or mismatched items are refused and reported', { needs: ['unlocked'] }),
  def('library.favorite', 'Library: Favourite selection', 'Edit', 'LibraryView registerCommands(favorite)', 'Mark the selected Library items as favourites, or take them out if all already are', { needs: ['unlocked'] }),
  def('library.rateNone', 'Library: Clear rating', 'Edit', 'LibraryView registerCommands(rate)', 'Clear the star rating on the selected Library items (0 stars)', { needs: ['unlocked'], shortcut: '0', local: true, shortLabel: 'Rate 0' }),
  def('library.rateOne', 'Library: Rate 1 star', 'Edit', 'LibraryView registerCommands(rate)', 'Set the selected Library items to 1 star', { needs: ['unlocked'], shortcut: '1', local: true, shortLabel: 'Rate 1' }),
  def('library.rateTwo', 'Library: Rate 2 stars', 'Edit', 'LibraryView registerCommands(rate)', 'Set the selected Library items to 2 stars', { needs: ['unlocked'], shortcut: '2', local: true, shortLabel: 'Rate 2' }),
  def('library.rateThree', 'Library: Rate 3 stars', 'Edit', 'LibraryView registerCommands(rate)', 'Set the selected Library items to 3 stars', { needs: ['unlocked'], shortcut: '3', local: true, shortLabel: 'Rate 3' }),
  def('library.rateFour', 'Library: Rate 4 stars', 'Edit', 'LibraryView registerCommands(rate)', 'Set the selected Library items to 4 stars', { needs: ['unlocked'], shortcut: '4', local: true, shortLabel: 'Rate 4' }),
  def('library.rateFive', 'Library: Rate 5 stars', 'Edit', 'LibraryView registerCommands(rate)', 'Set the selected Library items to 5 stars', { needs: ['unlocked'], shortcut: '5', local: true, shortLabel: 'Rate 5' }),
  // Flag / colour keys (P/X/U, 6–9) are handled only in LibraryView.onCullKey so they do not collide with player/trim local shortcuts.
  def('library.flagPick', 'Library: Flag as pick', 'Edit', 'LibraryView registerCommands(flag)', 'Flag the selected Library items as picks (does not delete). Key P while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Pick' }),
  def('library.flagReject', 'Library: Flag as reject', 'Edit', 'LibraryView registerCommands(flag)', 'Flag the selected Library items as rejects. Reject hides them when filtered; it never deletes the files (Remove still asks first). Key X while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Reject' }),
  def('library.flagClear', 'Library: Clear flag', 'Edit', 'LibraryView registerCommands(flag)', 'Clear the pick/reject flag on the selected Library items. Key U while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Unflag' }),
  def('library.colorNone', 'Library: Clear colour label', 'Edit', 'LibraryView registerCommands(color)', 'Clear the colour label on the selected Library items', { needs: ['unlocked'], local: true, shortLabel: 'No colour' }),
  def('library.colorRed', 'Library: Colour label red', 'Edit', 'LibraryView registerCommands(color)', 'Set the colour label on the selected Library items to red. Key 6 while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Red' }),
  def('library.colorYellow', 'Library: Colour label yellow', 'Edit', 'LibraryView registerCommands(color)', 'Set the colour label on the selected Library items to yellow. Key 7 while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Yellow' }),
  def('library.colorGreen', 'Library: Colour label green', 'Edit', 'LibraryView registerCommands(color)', 'Set the colour label on the selected Library items to green. Key 8 while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Green' }),
  def('library.colorBlue', 'Library: Colour label blue', 'Edit', 'LibraryView registerCommands(color)', 'Set the colour label on the selected Library items to blue. Key 9 while the Library list is focused.', { needs: ['unlocked'], local: true, shortLabel: 'Blue' }),
  def('library.colorOrange', 'Library: Colour label orange', 'Edit', 'LibraryView registerCommands(color)', 'Set the colour label on the selected Library items to orange', { needs: ['unlocked'], local: true, shortLabel: 'Orange' }),
  def('library.colorPurple', 'Library: Colour label purple', 'Edit', 'LibraryView registerCommands(color)', 'Set the colour label on the selected Library items to purple', { needs: ['unlocked'], local: true, shortLabel: 'Purple' }),
  def('library.compareTwo', 'Library: Compare 2-up', 'View', 'LibraryView registerCommands(compare)', 'Show two Library items side by side for culling (selection first, then neighbours)', { needs: ['unlocked'], local: true, shortLabel: 'Compare 2' }),
  def('library.compareFour', 'Library: Compare 4-up', 'View', 'LibraryView registerCommands(compare)', 'Show four Library items for culling (selection first, then neighbours)', { needs: ['unlocked'], local: true, shortLabel: 'Compare 4' }),
  def('library.compareOff', 'Library: Exit compare', 'View', 'LibraryView registerCommands(compare)', 'Leave the Library compare layout and return to the grid or list', { needs: ['unlocked'], local: true, shortLabel: 'Exit compare' }),
  def('library.hideRejects', 'Library: Hide rejects', 'View', 'LibraryView registerCommands(hideRejects)', 'Hide items flagged reject in the Library list without deleting them (toggle)', { needs: ['unlocked'], local: true, shortLabel: 'Hide rejects' }),
  def('library.smartSearch', 'Library: Smart search', 'Tools', 'LibraryView registerCommands(smartSearch)', 'Focus the Library search box for natural-language and attribute search (colour, motion, scenes, face groups)', { needs: ['unlocked'], shortLabel: 'Smart search' }),
  def('library.smartSearchFilters', 'Library: Smart search filters', 'Tools', 'LibraryView registerCommands(smartSearchFilters)', 'Show the Library attribute filters for colour, motion, scenes and face groups', { needs: ['unlocked'], shortLabel: 'Search filters' }),
  def('library.analyseMusic', 'Detect tempo and Key & chords', 'Tools', 'MusicAnalysisPanel registerCommands(analyse)', 'Detect the tempo, beats, key and chords of the sample picked in the Sample library, with a confidence for each; you can correct them', { needs: ['unlocked'], shortLabel: 'Analyse' }),
  def('library.beatsUndo', 'Undo beat edit', 'Tools', 'MusicAnalysisPanel registerCommands(beatsUndo)', 'Undo the last change you made to the beats or bars of the picked sample (add, move, delete, bar start)', { needs: ['unlocked'], shortLabel: 'Undo beat' }),
  def('browser.back', 'Browser: Back', 'Tools', 'window.api.browser.do(back)', 'Go back one page in the open Browser tab', { needs: ['unlocked'] }),
  def('browser.forward', 'Browser: Forward', 'Tools', 'window.api.browser.do(forward)', 'Go forward one page in the open Browser tab', { needs: ['unlocked'] }),
  def('browser.reload', 'Browser: Reload page', 'Tools', 'window.api.browser.do(reload)', 'Reload the page in the open Browser tab', { needs: ['unlocked'] }),
  def('browser.newTab', 'Browser: New tab', 'Tools', 'App.setView(browser) + window.api.browser.do(open)', 'Open a new blank Browser tab', { needs: ['unlocked'] }),
  def('browser.lock', 'Lock Browser', 'Tools', 'window.api.browser.do(lock)', 'Close every Browser page and hide it until you enter your PIN or password', { needs: ['unlocked'] }),
  def('file.save', 'Save', 'File', 'App.saveProject(save)', 'Save the project', { shortcut: 'Mod+S', needs: ['unlocked', 'project-writable'] }),
  def('file.saveAs', 'Save as…', 'File', 'App.saveProject(saveAs)', 'Save the project under a new name', { shortcut: 'Mod+Shift+S', needs: ['unlocked', 'project-writable'] }),
  def('file.rename', 'Rename…', 'File', 'App.setRenameAsk', 'Rename the project', { shortcut: 'F2', needs: ['unlocked', 'project-writable'] }),
  def('file.cover', 'Project cover…', 'File', 'App.openThumbnailDialog(project)', 'Choose the picture that stands for the saved project', { needs: ['unlocked', 'project-writable'] }),
  // Linked variations (VAR-UI-manager). Handlers are bound by VariationsHost; the dialog changes the project only through store/variations.ts (one undo step each).
  def('variation.manage', 'Variations…', 'File', 'VariationsHost.open', 'Open the list of variations of this project: switch, rename, duplicate, delete and resolve conflicts with the master', { needs: ['unlocked', 'project-writable'], shortLabel: 'Variations' }),
  def('variation.create', 'New variation…', 'File', 'VariationsHost.create', 'Make a variation (for example vertical 9:16) that follows this project and keeps only your own changes; nothing is copied or deleted', { needs: ['unlocked', 'project-writable'], shortLabel: 'New variation' }),
  def('variation.duplicate', 'Duplicate variation', 'File', 'VariationsHost.duplicate', 'Copy the variation you are viewing (its own changes and left-out clips) into a new variation', { needs: ['unlocked', 'project-writable'], shortLabel: 'Duplicate' }),
  def('variation.switch', 'Next variation', 'File', 'VariationsHost.next', 'Show the next variation in the preview, then the master, then the first variation again', { needs: ['unlocked'], shortLabel: 'Next' }),
  def('variation.delete', 'Delete variation…', 'File', 'VariationsHost.delete', 'Delete the variation you are viewing after you confirm; the master and all media stay exactly as they are', { needs: ['unlocked', 'project-writable'], shortLabel: 'Delete variation' }),
  def('variation.resolveConflict', 'Resolve variation conflicts…', 'File', 'VariationsHost.conflicts', 'Open the list of clips changed in both the master and this variation and choose which version to keep', { needs: ['unlocked', 'project-writable'], shortLabel: 'Conflicts' }),
  // Project branches (BRANCH-UI). Handlers are bound by BranchesHost; every change is one undo step through store/branches.ts.
  def('branch.manage', 'Branches…', 'File', 'BranchesHost.open', 'Open the list of branches of this project: switch, rename, delete, compare, merge and see the history', { needs: ['unlocked', 'project-writable'], shortLabel: 'Branches' }),
  def('branch.create', 'New branch…', 'File', 'BranchesHost.create', 'Try a different cut without risk: a branch starts as a copy of what you see now; media is never copied', { needs: ['unlocked', 'project-writable'], shortLabel: 'New branch' }),
  def('branch.switch', 'Next branch', 'File', 'BranchesHost.next', 'Show the next branch, then the first one again', { needs: ['unlocked', 'project-writable'] }),
  def('branch.rename', 'Rename branch…', 'File', 'BranchesHost.rename', 'Rename a branch in the branch list', { needs: ['unlocked', 'project-writable'], shortLabel: 'Rename branch' }),
  def('branch.delete', 'Delete branch…', 'File', 'BranchesHost.delete', 'Delete a branch you are not viewing after you confirm; main and all media stay exactly as they are', { needs: ['unlocked', 'project-writable'], shortLabel: 'Delete branch' }),
  def('branch.compare', 'Compare branches…', 'File', 'BranchesHost.compare', 'List what is different between the branch you are viewing and another branch, and show either one in the preview', { needs: ['unlocked', 'project-writable'], shortLabel: 'Compare' }),
  def('branch.merge', 'Merge branch…', 'File', 'BranchesHost.merge', 'Pick which changes of another branch to bring into the branch you are viewing (one undo step)', { needs: ['unlocked', 'project-writable'], shortLabel: 'Merge' }),
  def('branch.resolveConflict', 'Resolve merge conflicts…', 'File', 'BranchesHost.conflicts', 'Open the merge list at the items changed in both branches and choose which version to keep', { needs: ['unlocked', 'project-writable'], shortLabel: 'Conflicts' }),
  def('variation.resetClip','Reset clip to master', 'Edit', 'VariationsHost.resetClip', 'Make the selected clip follow the master again in the variation you are viewing (one undo step)', { needs: ['unlocked', 'project-writable'], shortLabel: 'Reset to master' }),
  def('file.restoreBackup', 'Restore from backup…', 'File', 'App.setBackupAsk', 'List the automatic backups of this project and restore one as a new copy', { needs: ['unlocked'] }),
  def('file.versionHistory', 'Version history…', 'File', 'App.setSnapshotsAsk', 'Name a version of this project or restore an earlier one; the current project is kept as a version first', { needs: ['unlocked'] }),
  def('file.saveUnencrypted', 'Save unencrypted copy…', 'File', 'App.saveProject(plain)', 'Save a normal project file that opens without encryption', { needs: ['unlocked', 'project-writable', 'project-secured'] }),
  def('file.export', 'Export video…', 'File', 'App.setRendering', 'Open the export dialog', { needs: ['unlocked'], shortLabel: 'Export video' }),
  def('file.importTimeline', 'Timeline from other editors…', 'File', 'App.importTimelineFile', 'Open an OTIO, FCPXML, FCP 7 XML (xmeml) or CMX 3600 EDL timeline into this project; media stay linked where they are. Shows a missing-media report when a file cannot be found. Not available for protected projects', { needs: ['unlocked', 'workspace:montage', 'project-writable'], shortLabel: 'Import timeline' }),
  def('file.exportTimeline', 'Timeline for other editors…', 'File', 'App.exportTimelineFile', 'Save the timeline as OpenTimelineIO (.otio), FCP 7 XML / xmeml (.xml), FCPXML (.fcpxml) or CMX 3600 EDL; the media stays linked where it is. Not available for protected projects, because the file is not encrypted', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Export timeline' }),
  def('file.ingestOffload', 'Ingest: offload a card…', 'File', 'App.setShowIngestOffload', 'Copy camera media from a card to one or two folders, check every file against the card (SHA-256), write a report, and offer to eject only after everything verified. The card is only read: nothing on it is ever changed or deleted. Not available for protected projects, because the copies are not encrypted', { needs: ['unlocked'], shortLabel: 'Offload card' }),
  def('file.burnDataDisc', 'Burn to disc…', 'File', 'App.setShowDataDisc', 'Burn files and folders to a blank CD, DVD or Blu-ray, or save them as an ISO image (Windows; the disc is closed, nothing is erased; not available for protected projects, because the files on the disc are not encrypted)', { needs: ['unlocked'], shortLabel: 'Burn to disc' }),
  def('file.sendTimeline','Send timeline to…', 'File', 'App.setSendTimeline', 'Save the timeline for an installed editor that supports OTIO or XML interchange, start it and show the file to import. Not available for protected projects', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Send timeline' }),
  // Security: project password (App.tsx projectItems)
  def('project.unlock', 'Unlock project…', 'Security', 'App.setUnlockAsk(session)', 'Enter the project password', { needs: ['unlocked', 'project-locked'] }),
  def('project.lock', 'Lock project', 'Security', 'App.lockProjectAndGoHome', 'Autosave, forget the project until its password is entered, and return to Home (app stays unlocked)', { shortcut: 'Mod+Alt+L', needs: ['unlocked', 'project-protected'] }),
  def('project.changePassword', 'Change project password…', 'Security', 'App.setProjectDialog(change)', 'Change the project password', { needs: ['unlocked', 'project-protected'] }),
  def('project.recovery', 'Recovery key…', 'Security', 'App.setProjectDialog(recovery)', 'Create or replace the project recovery key', { needs: ['unlocked', 'project-protected'] }),
  def('project.removePassword', 'Remove project password…', 'Security', 'App.setProjectDialog(remove)', 'Remove the project password', { needs: ['unlocked', 'project-protected'] }),
  def('project.protect', 'Protect with password…', 'Security', 'App.setProjectDialog(protect)', 'Encrypt this project with a password of its own', { needs: ['unlocked', 'project-unprotected'] }),
  def('project.collect', 'Collect external sources…', 'Security', 'App.setProjectDialog(collect)', 'Copy files used from outside protected folders into a protected Library folder', { needs: ['unlocked', 'project-writable'] }),
  def('security.lockNow', 'Lock now', 'Security', 'App.lockNow', 'Lock the app', { shortcut: 'Mod+L', needs: ['unlocked'], shortLabel: 'Lock' }),
  def('security.open', 'Security…', 'Security', 'App.setShowSecurity', 'Lock, recovery, retry limit and encryption', { needs: ['unlocked'] }),
  def('profile.open', 'Profile…', 'Security', 'App.setShowProfile', 'Your name on the home page, and whether the app opens without it', { needs: ['unlocked'] }),
  def('security.signOut', 'Sign out…', 'Security', 'App.guard(setShowSignOut)', 'Leave this profile and return to the profile list', { needs: ['unlocked'] }),
  // Edit
  def('edit.undo', 'Undo', 'Edit', 'store.undo', 'Undo the last change', { shortcut: 'Mod+Z', needs: ['unlocked'] }),
  def('edit.redo', 'Redo', 'Edit', 'store.redo', 'Redo the change that was undone', { shortcut: 'Mod+Y', also: ['Mod+Shift+Z'], needs: ['unlocked'] }),
  def('edit.history', 'Undo history…', 'Edit', 'App.setHistoryOpen', 'Show the History panel: named undo and redo steps for this session; click one to jump', { needs: ['unlocked'] }),
  // CE-match-frame: view-only (no undo). Codex decision: Match frame takes F (familiar NLE convention); Focus mode moves to Shift+F
  // (same as the Color timeline preset). Player fullscreen still owns F while the media player has focus.
  def('edit.matchFrame', 'Match frame', 'Edit', 'store/matchFrameApply.applyMatchFrame', 'Open the clip under the playhead in the source monitor at the same source frame', { shortcut: 'F', scope: 'video', needs: ['unlocked', 'workspace:montage'], shortLabel: 'Match' }),
  def('edit.reverseMatchFrame', 'Reverse match frame', 'Edit', 'store/matchFrameApply.applyReverseMatchFrame', 'Move the timeline playhead to the next place that uses the source monitor’s current frame (wraps; Ctrl K lists Match frame / Reverse match frame)', { shortcut: 'Shift+R', scope: 'video', needs: ['unlocked', 'workspace:montage'], shortLabel: 'Rev match' }),
  def('video.addPipCorner', 'Picture-in-picture: add corner panel', 'Tools', 'PipTemplatesFields.addCorner', 'Add an empty PiP inset at the bottom right (medium) of the selected scene', { needs: ['unlocked', 'workspace:montage', 'studio:not-music', 'project-writable'] }),
  def('prefs.open', 'Preferences…', 'Edit', 'App.setShowPrefs', 'Start-up mode and workspace', { needs: ['unlocked'] }),
  def(
    'prefs.maintenance',
    'Maintenance centre…',
    'Edit',
    'App.openPrefsAt(maintenance)',
    'Open Settings at Maintenance: health summary and confirm-gated cache cleanup',
    { needs: ['unlocked'] }
  ),
  def(
    'prefs.aiProviders',
    'AI provider settings…',
    'AI',
    'App.openPrefsAt(advanced, assistant-panel)',
    'Open Settings at Online AI: providers, privacy notices, local-only mode and keys',
    { needs: ['unlocked'], permission: 'assistant' }
  ),
  // AI-routing-ui: HELD (AI category is never exposed to automation). Opens the per-task routing section; changes nothing.
  def(
    'prefs.aiRouting',
    'AI task routing…',
    'AI',
    'App.openPrefsAt(advanced, ai-routing-panel)',
    'Open Settings at AI task routing: which tasks stay local and which may use an online provider',
    { needs: ['unlocked'], permission: 'assistant' }
  ),
  def(
    'prefs.localModels',
    'Local models…',
    'AI',
    'App.openPrefsAt(advanced, local-models-panel)',
    'Open Settings at Local models: local vs cloud identity, catalogue rows and VRAM advisory',
    { needs: ['unlocked'], permission: 'assistant' }
  ),
  // Capture profiles (CAP-profiles / CP-9): apply loads a setup only — never starts recording.
  def('capture.profiles', 'Capture profiles…', 'Tools', 'App.openPrefsAt(cameras, capture-profiles)', 'Open Preferences at Capture profiles: Tutorial, Gameplay, Stream archive, Meeting and your custom setups', { needs: ['unlocked'] }),
  def('capture.applyTutorial', 'Apply Tutorial capture profile', 'Tools', 'CaptureProfiles.apply(builtin-tutorial)', 'Load the Tutorial capture setup (source, quality, audio, cursor). Recording still starts only when you press Record', { needs: ['unlocked'] }),
  def('capture.applyGameplay', 'Apply Gameplay capture profile', 'Tools', 'CaptureProfiles.apply(builtin-gameplay)', 'Load the Gameplay capture setup. Recording still starts only when you press Record', { needs: ['unlocked'] }),
  def('capture.applyStreamArchive', 'Apply Stream archive capture profile', 'Tools', 'CaptureProfiles.apply(builtin-stream-archive)', 'Load the Stream archive capture setup. Recording still starts only when you press Record', { needs: ['unlocked'] }),
  def('capture.applyMeeting', 'Apply Meeting capture profile', 'Tools', 'CaptureProfiles.apply(builtin-meeting)', 'Load the Meeting capture setup. Recording still starts only when you press Record', { needs: ['unlocked'] }),
  // CAP-schedule: open the arming controls; arming never starts capture silently — Cancel is available until the timer fires.
  def('capture.schedule', 'Scheduled recording…', 'Tools', 'App.openPrefsAt(cameras, capture-schedule)', 'Open Preferences at scheduled recording: arm a delay or interval. Recording still needs the system screen picker when the timer fires', { needs: ['unlocked'] }),
  // FIX-UIREVIEW-CAP-record-core: Record / Stop / Pause stay in the registry (Ctrl K) but are HELD — never add to exposed-commands.json.
  def('capture.record', 'Record screen…', 'Tools', 'CaptureRecordPanel.start / App.openPrefsAt(cameras)', 'Open the system screen picker to start recording, or open Cameras & capture when capture is unavailable. Recording never starts silently', { needs: ['unlocked'] }),
  def('capture.stop', 'Stop screen recording', 'Tools', 'captureUiSession.stop', 'Stop the active screen recording immediately. Always available from the header indicator while recording', { needs: ['unlocked'], shortcut: 'Mod+Shift+Escape' }),
  def('capture.pause', 'Pause or resume screen recording', 'Tools', 'captureUiSession.togglePause', 'Pause or resume the active screen recording', { needs: ['unlocked'] }),
  // Account menu (UX-username-account-menu): Save and exit composes the existing dirty-project guard + window close.
  def('account.saveAndExit', 'Save and exit', 'File', 'App.guard(window.close)', 'Save open work (with the usual unsaved prompt), then quit', { needs: ['unlocked'] }),
  // Workspaces (App.tsx setView)
  def('workspace.montage', 'Montage', 'View', 'App.setView(montage)', 'Go to the Montage workspace', { needs: ['unlocked', 'studio:not-music'] }),
  def('workspace.library', 'Library', 'View', 'App.setView(library)', 'Go to the Library workspace', { needs: ['unlocked'] }),
  def('workspace.convert', 'Convert', 'Tools', 'App.setView(convert)', 'Go to the Convert workspace', { needs: ['unlocked'] }),
  def('workspace.split', 'Split / Trim', 'Tools', 'App.setView(split)', 'Go to the Split / Trim workspace', { needs: ['unlocked'] }),
  def('workspace.jobs', 'Jobs', 'Tools', 'App.setView(jobs)', 'Go to the Jobs workspace', { needs: ['unlocked'] }),
  def('workspace.documents', 'Documents', 'View', 'App.setView(documents)', 'Go to the Documents workspace', { needs: ['unlocked'] }),
  def('documents.newTxt', 'New text document', 'View', 'App.documentsNewTxt', 'Create a plain text document in the Documents workspace', { needs: ['unlocked'] }),
  def('documents.newMarkdown', 'New Markdown document', 'View', 'App.documentsNewMarkdown', 'Create a Markdown document in the Documents workspace', { needs: ['unlocked'] }),
  def('documents.newScript', 'New script document', 'View', 'App.documentsNewScript', 'Create a screenplay / script document in Documents (not video captions)', { needs: ['unlocked'] }),
  def('documents.newMindMap', 'New mind map', 'View', 'App.documentsNewMindMap', 'Create a mind map document in the Documents workspace', { needs: ['unlocked'] }),
  def('documents.newStoryboard', 'New storyboard', 'View', 'App.documentsNewStoryboard', 'Create a storyboard of ordered shot cards in the Documents workspace (separate from the timeline Storyboard view)', { needs: ['unlocked'] }),
  def('documents.newMath','New math document', 'View', 'App.documentsNewMath', 'Create a LaTeX / math document in the Documents workspace', { needs: ['unlocked'] }),
  def('documents.newPdf', 'New PDF document', 'View', 'App.documentsNewPdf', 'Create a blank PDF in Documents for annotate, form fill and visual stamps (not a legal e-sign)', { needs: ['unlocked'] }),
  def('documents.toggleOutline', 'Toggle document outline', 'View', 'DocumentsTiming.toggleOutline', 'Show or hide the Documents outline pane (headings / scene headings)', { needs: ['unlocked'] }),
  def('documents.toggleLyricsCues', 'Toggle document lyric cues', 'View', 'DocumentsTiming.toggleLyrics', 'Show or hide line-level lyric cues for the open Documents text (not Music Video lyrics)', { needs: ['unlocked'] }),
  def('documents.jumpTimecode', 'Jump to document timecode link', 'View', 'DocumentsTiming.jumpTimecode', 'Seek the playhead to the [[tc:…]] link at the caret in Documents', { needs: ['unlocked'] }),
  def('documents.insertTimecode', 'Insert document timecode link', 'View', 'DocumentsTiming.insertTimecode', 'Insert a [[tc:…]] link at the caret from the current playhead time', { needs: ['unlocked', 'project-writable'] }),
  def('documents.toggleBacklinks', 'Toggle document backlinks', 'View', 'DocumentsGraph.toggleBacklinks', 'Show or hide inbound backlinks for the open Documents note', { needs: ['unlocked'] }),
  def('documents.toggleTasks', 'Toggle document tasks', 'View', 'DocumentsGraph.toggleTasks', 'Show or hide checkbox tasks for the open Documents note', { needs: ['unlocked'] }),
  def('documents.toggleVersions', 'Toggle document versions', 'View', 'DocumentsGraph.toggleVersions', 'Show or hide saved versions for the open Documents note', { needs: ['unlocked'] }),
  def('documents.saveVersion', 'Save document version', 'View', 'DocumentsGraph.saveVersion', 'Snapshot the current Documents text as a restorable version', { needs: ['unlocked', 'project-writable'] }),
  def('documents.insertTask', 'Insert document task', 'View', 'DocumentsGraph.insertTask', 'Insert a checkbox task at the caret in Documents', { needs: ['unlocked', 'project-writable'] }),
  def('documents.toggleChordTrack', 'Toggle document chord track', 'View', 'DocumentsChord.toggleChordTrack', 'Show or hide Documents section/chord links (pads and markers; not a second chord engine)', { needs: ['unlocked'] }),
  def('documents.insertSectionLink', 'Insert document section link', 'View', 'DocumentsChord.insertSection', 'Insert a [[sec:…]] section marker token at the playhead in Documents', { needs: ['unlocked', 'project-writable'] }),
  def('documents.insertChordLink', 'Insert document chord link', 'View', 'DocumentsChord.insertChord', 'Insert a [[chord:…]] token at the playhead using existing diatonic pads / degrees', { needs: ['unlocked', 'project-writable'] }),
  def('documents.writingMode', 'Documents writing mode', 'View', 'DocumentsWorkspace.writingMode', 'Hide the document list, create buttons and inspector to give the open document the whole page (Esc leaves)', { needs: ['unlocked'] }),
  def('documents.toggleInspector', 'Toggle document inspector', 'View', 'DocumentsWorkspace.toggleInspector', 'Show or collapse the Documents inspector (stats, outline, lyrics, links, tasks, versions, chords)', { needs: ['unlocked'] }),
  def('documents.syncChordMarkers', 'Sync document chords to arrangement', 'View', 'DocumentsChord.syncMarkers', 'Link the open document to the music arrangement and sync section/chord markers (edit path only)', { needs: ['unlocked', 'project-writable'] }),
  def('workspace.browser', 'Browser', 'Tools', 'App.setView(browser)', 'Go to the Browser workspace', { needs: ['unlocked'] }),
  def('image.editIn', 'Edit in Image Studio', 'Tools', 'App.openPage(image) after store/imageHandoff.requestEditInImageStudio', 'Open the picture you asked for (Library, Player or Capture) in the Image page; the original file is never changed (dev flag)', { needs: ['unlocked', 'image-studio'], shortLabel: 'Edit in Image' }),
  def('workspace.image','Image', 'Tools', 'App.setView(image)', 'Go to the Image page: open a picture and export it as a new file (dev flag)', { needs: ['unlocked', 'image-studio'] }),
  // IMG-keymaps: quick-edit actions on the Image page. No default key; the Pixel and Layout key presets bind them.
  def('image.rotateLeft', 'Image: Rotate left', 'Tools', 'store/imageCommands requestImageCommand(rotateLeft)', 'Turn the picture on the Image page 90 degrees left in the quick-edit stack (the original file is never changed) (dev flag)', { needs: ['unlocked', 'image-studio'] }),
  def('image.rotateRight', 'Image: Rotate right', 'Tools', 'store/imageCommands requestImageCommand(rotateRight)', 'Turn the picture on the Image page 90 degrees right in the quick-edit stack (the original file is never changed) (dev flag)', { needs: ['unlocked', 'image-studio'] }),
  def('image.resetEdits', 'Image: Reset edits', 'Tools', 'store/imageCommands requestImageCommand(resetEdits)', 'Clear the quick edits on the picture on the Image page; the original file is never changed (dev flag)', { needs: ['unlocked', 'image-studio'] }),
  def('image.merges', 'Merge photos…', 'Tools', 'store/imageCommands requestImageCommand(openMerges)', 'Open panorama, HDR merge or focus stack; writes a new file via Jobs (dev flag)', { needs: ['unlocked', 'image-studio'], shortLabel: 'Merge photos' }),
  def('image.thumbnail', 'Thumbnail maker…', 'Tools', 'store/imageCommands requestImageCommand(openThumbnail)', 'Open template thumbnail maker; exports a new file at a dated platform size (dev flag)', { needs: ['unlocked', 'image-studio'], shortLabel: 'Thumbnail maker' }),
  def('image.socialTemplates', 'Social templates…', 'Tools', 'store/imageCommands requestImageCommand(openSocialTemplates)', 'Open bundled social template gallery; opens a non-destructive draft in Image Studio (dev flag)', { needs: ['unlocked', 'image-studio'], shortLabel: 'Social templates' }),
  def('workspace.live', 'Live', 'Tools', 'App.setView(live)', 'Go to the Live page: scenes, sources and program record (dev flag)', { needs: ['unlocked', 'live-studio'] }),
  // LIVE-privacy (LV-7): privacy curtain — not in docs/automation/exposed-commands.json (automation must not drive hide).
  def('live.privacyCurtain', 'Privacy curtain', 'Tools', 'LiveWorkspace.togglePrivacyCurtain', 'Hide the Live program behind a safe scene instantly (preview, local recording, and later virtual output). Stop stays available. Shortcut works while Live is open.', { needs: ['unlocked', 'live-studio'], shortcut: 'Mod+Shift+H', shortLabel: 'Curtain' }),
  // Studios (SH-2): the Video / Music / Combined workspace of the one project. A view change only.
  def('studio.video', 'Video Studio', 'View', 'App.switchStudio(video)', 'Switch this window to Video Studio; the project is unchanged', { shortcut: 'Mod+Alt+1', needs: ['unlocked'], shortLabel: 'Video' }),
  def('studio.music', 'Music Studio', 'View', 'App.switchStudio(music)', 'Switch this window to Music Studio; the project is unchanged', { shortcut: 'Mod+Alt+2', needs: ['unlocked', 'music-studio'], shortLabel: 'Music' }),
  def('studio.combined', 'Music Video Studio', 'View', 'App.switchStudio(combined)', 'Switch this window to Music Video Studio (formerly Combined Studio); the project is unchanged', { shortcut: 'Mod+Alt+3', needs: ['unlocked', 'music-studio'], shortLabel: 'Music Video' }),
  // R13-combined-actions (DAW 0B): one project, nondestructive music↔video lifecycle; pure transforms in commandsCombinedActions.ts
  def('combined.addVideo', 'Add video to this music project', 'Edit', 'store/combined/applyCombinedActions.addVideo', 'Mark this music project ready for picture without removing the song; import clips with Media afterwards (one undo step)', { needs: ['unlocked', 'music-studio', 'project-writable'], shortLabel: 'Add video' }),
  def('combined.createSynced', 'Create synchronized music video', 'Edit', 'store/combined/applyCombinedActions.createSynced', 'Prepare synchronized music and picture in this project (default sync model; one undo step); existing edits stay', { needs: ['unlocked', 'music-studio', 'project-writable'], shortLabel: 'Sync music video' }),
  def('combined.attachMusic', 'Attach or create Music Studio session', 'Edit', 'store/combined/applyCombinedActions.attachMusic', 'Add a Music Studio session to this video project, or keep the existing one; video edits are untouched (one undo step when created)', { needs: ['unlocked', 'music-studio', 'project-writable'], shortLabel: 'Attach music' }),
  def('combined.useSongInMontage', 'Use this song in Montage', 'Edit', 'store/combined/applyCombinedActions.useSongInMontage', 'Use the project song from the Montage / video side without deleting the Music Studio arrangement (one undo step)', { needs: ['unlocked', 'music-studio', 'project-writable'], shortLabel: 'Song in Montage' }),
  def('combined.openMusicArrangement', 'Open associated music arrangement', 'View', 'store/combined/applyCombinedActions.openMusicArrangement', 'Switch to Music Studio Arrange for this project’s music; the project is unchanged', { needs: ['unlocked', 'music-studio'], shortLabel: 'Open arrangement' }),
  // Music Video assists (CM-1/2/3/4/7; REVIEW-1.6.15 M4). Bound by the assists bar while the Music Video timeline shows. Category
  // Tools keeps them out of local automation: the assists stay user-initiated.
  def('combined.assistEnergy', 'Show song energy', 'Tools', 'MusicVideoAssists.toggleEnergy', 'Show or hide how loud the song is over time, under the video tracks (view only)', { needs: ['unlocked', 'studio:combined'], shortLabel: 'Energy' }),
  def('combined.assistCuts', 'Show suggested cuts', 'Tools', 'MusicVideoAssists.toggleCuts', 'Show or hide suggested cuts on section changes and strong hits (view only)', { needs: ['unlocked', 'studio:combined'], shortLabel: 'Cuts' }),
  def('combined.assistCoverage', 'Show footage coverage', 'Tools', 'MusicVideoAssists.toggleCoverage', 'Show or hide which parts of each song section still need footage (view only)', { needs: ['unlocked', 'studio:combined'], shortLabel: 'Coverage' }),
  def('combined.assistHits', 'Show song hits', 'Tools', 'MusicVideoHits.toggleHits', 'Show or hide the song hits lane (kicks, snares, accents) over the video (view only)', { needs: ['unlocked', 'studio:combined'], shortLabel: 'Hits' }),
  def('combined.autoMontage', 'Auto Montage…', 'Tools', 'AutoMontageHost.open', 'Opens Auto Montage: picks Library footage, cuts it on the song beats and lists why each shot was chosen (Keep, Leave out, Shuffle); Add to timeline makes normal editable clips in one undo step. Protected items are never used', { needs: ['unlocked', 'studio:combined', 'project-writable'], shortLabel: 'Auto Montage' }),
  def('combined.assistNext', 'Next suggested cut', 'Tools', 'MusicVideoAssists.nextSuggestion', 'Open the next suggested cut after the one open now (shows suggestions if hidden); the project is unchanged', { needs: ['unlocked', 'studio:combined'] }),
  def('combined.assistAccept', 'Accept suggested cut', 'Tools', 'MusicVideoAssists.accept', 'Split the footage at the open suggested cut (one undo step)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.assistDismiss', 'Dismiss suggested cut', 'Tools', 'assistState.dismissSuggestion', 'Hide the open suggested cut; Show dismissed brings it back (view only)', { needs: ['unlocked', 'studio:combined'] }),
  def('combined.cutToBeat', 'Cut to beat…', 'Tools', 'MusicVideoAssists.cutToBeat', 'Opens the Cut to beat dialog: move the cuts you already have onto the song beats (every beat, 2, 4 or each bar), with how far and at most chosen there; one undo step, lengths unchanged. Music Video uses the song tempo map; Video studio uses detected beats of the soundtrack (incl. beat edits), when a song is present', { needs: ['unlocked', 'studio:not-music', 'project-writable'] }),
  def('combined.hitsApply', 'Apply hit effects', 'Tools', 'MusicVideoHits.apply', 'Put the chosen effect on the picture at every hit that is on (one undo step; locked lanes are skipped)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.takesSync', 'Sync takes to the song', 'Tools', 'MusicVideoTakes.sync', 'Line each take up with the song by its sound (Takes on); the project is unchanged', { needs: ['unlocked', 'studio:combined'] }),
  def('combined.takesBuildAngles', 'Build angles', 'Tools', 'MusicVideoTakes.build', 'Stack the synced takes on the video clips as angles, in sync (one undo step)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  // Static strings only (no template holes in descriptors): one row per angle.
  def('combined.angleOne', 'Switch to angle 1', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 1 at the playhead, snapped as set (one undo step; key 1 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleTwo', 'Switch to angle 2', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 2 at the playhead, snapped as set (one undo step; key 2 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleThree', 'Switch to angle 3', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 3 at the playhead, snapped as set (one undo step; key 3 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleFour', 'Switch to angle 4', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 4 at the playhead, snapped as set (one undo step; key 4 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleFive', 'Switch to angle 5', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 5 at the playhead, snapped as set (one undo step; key 5 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleSix', 'Switch to angle 6', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 6 at the playhead, snapped as set (one undo step; key 6 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleSeven', 'Switch to angle 7', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 7 at the playhead, snapped as set (one undo step; key 7 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleEight', 'Switch to angle 8', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 8 at the playhead, snapped as set (one undo step; key 8 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  def('combined.angleNine', 'Switch to angle 9', 'Tools', 'MusicVideoTakes.switchTo', 'Switch the picture to take 9 at the playhead, snapped as set (one undo step; key 9 in the takes toolbar)', { needs: ['unlocked', 'studio:combined', 'project-writable'] }),
  // R13-send-to (CX-5 / SU-4): Send-to foundation; live vs copy badge; extension targets refuse until built
  def('sendTo.songToVideoLive', 'Send song to Video (live link)', 'Edit', 'store/sendToApply.songToVideoLive', 'Use this project’s song from Video with a live link (one undo step); Music Studio arrangement stays', { needs: ['unlocked', 'music-studio', 'project-writable'], shortLabel: 'Song → Video live' }),
  def('sendTo.songToVideoCopy', 'Send song to Video (copy)', 'Edit', 'store/sendToApply.songToVideoCopy', 'Mark the song for Video as a copy (one undo step); later Music edits do not follow automatically', { needs: ['unlocked', 'music-studio', 'project-writable'], shortLabel: 'Song → Video copy' }),
  def('sendTo.clipAudioToMusicLive', 'Send clip audio to Music (live link)', 'Edit', 'store/sendToApply.clipAudioToMusicLive', 'Send the selected soundtrack piece to Music Studio with a live link (original audio kept; one undo step)', { needs: ['unlocked', 'music-studio', 'project-writable', 'workspace:montage'], shortLabel: 'Clip → Music live' }),
  def('sendTo.clipAudioToMusicCopy', 'Send clip audio to Music (copy)', 'Edit', 'store/sendToApply.clipAudioToMusicCopy', 'Copy the selected soundtrack piece into Music Studio without a live link (one undo step)', { needs: ['unlocked', 'music-studio', 'project-writable', 'workspace:montage'], shortLabel: 'Clip → Music copy' }),
  def('sendTo.imageToLive', 'Send image to Live', 'Edit', 'store/sendToApply.imageToLive', 'Send an image to Live Studio (not available in this build yet)', { needs: ['unlocked'], shortLabel: 'Image → Live' }),
  def('sendTo.scriptToTeleprompter', 'Send script to teleprompter', 'Edit', 'store/sendToApply.scriptToTeleprompter', 'Send a script to the teleprompter (not available in this build yet)', { needs: ['unlocked'], shortLabel: 'Script → teleprompter' }),
  def('music.deviceSetup', 'Audio device setup…', 'View', 'App.setShowAudioSetup', 'Choose the audio output and input device, sample rate, buffer size and processing threads', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.bandSetup', 'Band setup…', 'Tools', 'RecordInputs.bandSetup', 'Map the inputs of the open audio device to named, coloured tracks (mono or stereo pairs), save the layout as a preset and create the tracks as one undo step (Labs: input presets)', { needs: ['unlocked', 'studio:music+combined', 'labs:input-presets', 'project-writable'], shortLabel: 'Band setup' }),
  def('music.lowLatencyRecord', 'Low-latency recording', 'Tools', 'RecordInputs.lowLatency', 'Turn low-latency recording on or off: armed tracks are not delayed to line up with slower plugins (session only; cannot change during a take)', { needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Low latency' }),
  def('music.recordSource', 'Record source…', 'Tools', 'RecordInputs.recordSource', 'Choose what a recording strip records: device inputs, another track, a bus or aux return, or the master mix (sources that would feed back are disabled with the reason)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Record source' }),
  def('music.pluginBrowser', 'Plugins…', 'Tools', 'App.setShowPlugins', 'List your VST3 plugins, scan plugin folders in a separate process, and see or clear quarantined plugins', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.loopBrowser', 'Loop browser…', 'Tools', 'LoopBrowserHost.open', 'Browse tagged Library audio loops, audition them, and drag them onto the Music arrangement', { needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Loops' }),
  def('music.controllerMapping', 'Controller mapping…', 'Tools', 'Mixer.setMidiMapOpen', 'Map a MIDI controller to track volume, pan and transport (Learn, Unbind, Clear all); the mapping belongs to your profile, not the project', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.adrCues', 'ADR cues…', 'Tools', 'AdrHost.open', 'Open the ADR cue list: add dialogue lines with a picture window, loop-record a replacement take, and line it up with the original (Labs: ADR cues)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'ADR' }),
  def('music.sfxSpotting', 'Spot sound effects…', 'Tools', 'SfxSpottingHost.open', 'Open the sound-effect spotting panel: pick a marker, search your Library and place a sound that has a permissive or user-owned licence (Labs: SFX spotting)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'SFX' }),
  def('music.dialogueConform', 'Conform dialogue to picture change…', 'Tools', 'DialogueConformHost.open', 'Open the dialogue conform panel: list where picture was added or removed, preview how your dialogue clips would move or trim, then apply as one undo step; not the Library conform (Labs: Dialogue conform)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Conform' }),
  def('music.postCueSheet', 'Post cue sheet…', 'Tools', 'PostCueSheetHost.open', 'Open the post cue sheet: list what plays and when (music, effects, dialogue) with source, licence and credit text you enter, and export it as CSV or text; not the CD cue sheet (Labs: Post cue sheet)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Cues' }),
  def('music.spectralRepair', 'Spectral repair…', 'Tools', 'SpectralRepairHost.open', 'Open spectral repair: see a clip as a spectrogram, mark hum bands or clicks to reduce or fill, and save the repair as a recipe on the clip; the source file is never changed (Labs: Spectral repair)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Spectral' }),
  def('music.performance','Performance…', 'View', 'App.setShowPerformance', 'See CPU per track, bus and plugin, core load, buffer and dropouts with their likely cause', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.exportWav', 'Mix as audio file…', 'File', 'App.setShowRenderMix', 'Render the music arrangement to WAV, AIFF, FLAC or MP3, or export stems (one file per track or group), as a job; the video export is unaffected', { needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Export mix' }),
  def('music.addAudio', 'Add audio…', 'Edit', 'App.addMusicAudio', 'Choose audio files and place them at the playhead on an audio track of the music; the files are referenced, not copied', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.importMidi', 'Import MIDI…', 'File', 'App.importMidiFile', 'Choose a .mid file and add its tracks as new MIDI tracks, merging its tempo and time signatures, as one undo step; anything not kept is listed', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.exportMidi', 'Export MIDI…', 'File', 'App.exportMidiFile', 'Save the MIDI clips and tempo map as a .mid file (not available for protected projects, because the file is not encrypted)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.exchangeSave', 'Save exchange package…', 'File', 'App.setShowExchangeSave', 'Save the song as a folder other music programs can open: one audio stem per track, one MIDI file per MIDI track, the tempo map and markers (encrypted when the project is protected)', { needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Exchange package' }),
  def('music.exchangeOpen', 'Open exchange package…', 'File', 'App.openExchangePackage', 'Add an exchange package to the song as one undo step: stems become audio tracks, MIDI files become MIDI tracks, and its tempo map and markers are applied', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.audioCd', 'Audio CD…', 'File', 'App.setShowAudioCd', 'Sequence rendered WAV files into an album, check it against the CD standard, write a BIN/CUE image and burn it to a blank CD-R (Windows; not available for protected projects, because the image is not encrypted)', { needs: ['unlocked', 'studio:music+combined'] }),
  // Music Studio keys (DAW-B9d): scope music, so they never collide with the video keys or typed text.
  def('music.playStop', 'Play / stop music', 'Playback', 'musicShortcuts.playStop', 'Start or stop the music transport', { shortcut: 'Space', scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.loopToggle', 'Music loop on/off', 'Playback', 'musicShortcuts.loopToggle', 'Turn the music loop range on or off', { shortcut: 'L', scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.locateBack', 'Music playhead back one beat', 'Playback', 'musicShortcuts.locateBack', 'Move the music playhead to the previous beat', { shortcut: 'Left', scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.locateForward', 'Music playhead forward one beat', 'Playback', 'musicShortcuts.locateForward', 'Move the music playhead to the next beat', { shortcut: 'Right', scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  // A11Y-music-transport-shortcuts: Home / R are free in music scope (ui:inventory); music.armTrack stays held (see report).
  def('music.toStart', 'Music playhead to start', 'Playback', 'TransportBar.toStart', 'Move the music playhead to the start of the song', { shortcut: 'Home', scope: 'music', needs: ['unlocked', 'studio:music+combined', 'audio-engine'] }),
  def('music.record', 'Record MIDI on the selected track', 'Playback', 'TransportBar.record', 'Arm the selected MIDI or instrument track and record a take; it is placed as one undo step when you stop', { shortcut: 'R', scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable', 'audio-engine', 'music-record-target'] }),
  // REACH-05: re-offer finished-but-unplaced MIDI takes (crash/restart). Same notice as on project open; Place it stays one undo step.
  def('music.captureMidi', 'Capture MIDI', 'Media', 'RetrospectiveMidiCapture.capture', 'Turn the notes you just played on the selected MIDI or instrument track into a clip, even when nothing was recording (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable', 'audio-engine'] }),
  def('music.recoverMidi', 'Recover MIDI takes…', 'Media', 'TransportBar.recoverMidi', 'Show finished MIDI recordings from an earlier session that were not placed yet (Place it adds one take as one undo step; Not now leaves them on disk)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Recover MIDI' }),
  def('music.muteTrack', 'Mute selected track', 'Edit', 'useTrackCommands.mute', 'Mute or unmute the selected music track (the track picked in the arrangement or mixer)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.soloTrack', 'Solo selected track', 'Edit', 'useTrackCommands.solo', 'Solo or unsolo the selected music track', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.armTrack', 'Record-arm selected track', 'Edit', 'useTrackCommands.arm', 'Arm or disarm the selected audio track for recording (needs an open input)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  // PARITY-DAW-edit-mix: named views of the same tracks (the common edit/mix window pair); tabs stay Arrange / Mix / Editor (F10).
  // "Editor", not "Edit", so the view does not collide with the Edit menu. Tooltips carry no product names (CURRENT-RULES 3).
  def('music.viewArrange', 'Arrange view', 'View', 'musicViewMode.set(arrange)', 'Show the full Music Studio layout (arrangement, lower editor and mixer)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Arrange' }),
  def('music.viewMix', 'Mix view', 'View', 'musicViewMode.set(mix)', 'Show the mixer only (same tracks as Arrange and Editor)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Mix' }),
  def('music.viewEdit', 'Editor view', 'View', 'musicViewMode.set(edit)', 'Show the arrangement with the piano roll and clip editor', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Editor' }),
  def('music.toggleEditMix', 'Toggle Editor and Mix views', 'View', 'musicViewMode.toggleEditMix', 'Switch between the Editor view and the Mix view (same tracks; from Arrange goes to Mix)', { shortcut: 'Mod+=', scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Edit/Mix' }),
  // PARITY-DAW-track-punch: primary New track commands (familiar Track › New); empty arrangement + Ctrl K.
  def('music.addAudioTrack', 'Add audio track', 'Edit', 'useTrackCommands.addAudio', 'Add an empty audio track to the arrangement', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Audio track' }),
  def('music.addInstrumentTrack', 'Add instrument track', 'Edit', 'useTrackCommands.addInstrument', 'Add a MIDI track with the default Keys instrument', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Instrument track' }),
  def('music.removeTrack', 'Delete track', 'Edit', 'useTrackCommands.remove', 'Remove the selected music track (asks first when the track has clips); Undo brings it back', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.addGroupTrack', 'Add group track', 'Edit', 'useTrackCommands.addGroup', 'Add a group (bus) track to the mix', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.addReturnTrack', 'Add return track', 'Edit', 'useTrackCommands.addReturn', 'Add a return (aux) track to the mix', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.addVca', 'Add VCA', 'Edit', 'Mixer.addVca', 'Add a VCA that moves the selected mixer strips together (no audio is summed)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.mixAb', 'Switch mix A/B', 'Edit', 'Mixer.mixAb', 'Keep the current mix in its A/B slot and switch to the other mix (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.addMacro', 'Add mixer macro', 'Edit', 'Mixer.addMacro', 'Add a macro: one slider that fades the selected mixer strips together', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // MIX-v3-names-fader-trim: HELD — not in docs/automation/exposed-commands.json. Act on the selected mixer strips, one undo step each.
  def('music.mixerResetFaders', 'Reset selected faders to 0 dB', 'Edit', 'Mixer.resetFaders', 'Set the faders of the selected mixer strips to 0 dB (one undo step; locked strips stay)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Reset faders' }),
  def('music.mixerInvertPolarity', 'Invert polarity of selected strips', 'Edit', 'Mixer.invertPolarity', 'Flip the polarity of the selected mixer strips (one undo step; locked strips stay)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Invert polarity' }),
  // MIX-v3-sections-eq-gate: HELD — not in docs/automation/exposed-commands.json. Sections are a view preference; EQ bypass is one undo step.
  def('music.mixerExpandSections', 'Expand mixer strip sections', 'View', 'Mixer.expandSections', 'Open the inputs and inserts, EQ and sends sections on every mixer strip (remembered for this profile)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Expand sections' }),
  def('music.mixerCollapseSections', 'Collapse mixer strip sections', 'View', 'Mixer.collapseSections', 'Close the inputs and inserts, EQ and sends sections on every mixer strip (remembered for this profile)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Collapse sections' }),
  def('music.mixerEqBypass', 'Bypass EQ on selected strips', 'Edit', 'Mixer.eqBypass', 'Bypass the EQ inserts of the selected mixer strips, or turn them back on (one undo step; locked strips stay)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'EQ bypass' }),
  // MIX-v3-pin-search-nav: HELD — not in docs/automation/exposed-commands.json. View state only (search, channel list, pins).
  def('music.mixerFindChannel', 'Find mixer channel…', 'View', 'Mixer.findChannel', 'Focus the channel search on the Mix page console (filters strips by name or track number)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Find channel' }),
  def('music.consoleMixing', 'Console: Mixing', 'Tools', 'mixerConsole.mixing', 'Show the Mix page as the Mixing console, the full console with sections collapsed (layout only; no level or route changes)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Mixing console' }),
  def('music.consoleRecording', 'Console: Recording', 'Tools', 'mixerConsole.recording', 'Show the Mix page as the Recording console with punch, record source and talkback (layout only; no level or route changes)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Recording console' }),
  def('music.consoleMastering', 'Console: Mastering', 'Tools', 'mixerConsole.mastering', 'Show the Mix page as the Mastering console with the master chain and the mix/reference compare (layout only; no level or route changes)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Mastering console' }),
  def('music.consoleLive', 'Console: Live', 'Tools', 'mixerConsole.live', 'Show the Mix page as the Live console: large mute/solo/record, scenes from saved mixes, banks and mix focus (Esc exits; layout only)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Live console' }),
  def('music.consoleVocal', 'Console: Vocal', 'Tools', 'mixerConsole.vocal', 'Show the Mix page as the Vocal console with the channel list, lead and doubles and the vocal chain (layout only; no level or route changes)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Vocal console' }),
  def('music.mixerChannelNav', 'Show or hide mixer channel list', 'View', 'Mixer.channelNav', 'Show or hide the channel list with bookmarks and recent picks beside the Mix page strips (remembered for this profile)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Channel list' }),
  def('music.mixerPinSelected', 'Pin or unpin selected mixer strips', 'View', 'Mixer.pinSelected', 'Pin the selected mixer strips at the left edge while the strips scroll, or unpin them (not saved)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Pin strips' }),
  // MIX-v3-customize-clipboard: HELD by category (Tools) — not in docs/automation/exposed-commands.json. Customize = view preferences; paste = one undo step.
  def('music.mixerCustomize', 'Customize mixer…', 'Tools', 'mixerCustomize.panel', 'Show or hide the Customize mixer panel: strip width, sections, channel list, meter type and console workspace (remembered for this profile)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Customize mixer' }),
  def('music.mixerCopySettings', 'Copy mixer strip settings', 'Tools', 'mixerCustomize.copy', 'Copy the settings of the one selected mixer strip: volume, pan, trim, built-in effects, sends, output, colour and icon (not its note)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Copy strip settings' }),
  def('music.mixerPasteSettings', 'Paste mixer strip settings', 'Tools', 'mixerCustomize.paste', 'Paste every copied strip setting onto the selected mixer strips (one undo step; locked strips keep their levels and routing)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Paste strip settings' }),
  def('music.mixerPasteSpecial', 'Paste special to mixer strips…', 'Tools', 'mixerCustomize.pasteSpecial', 'Choose which copied strip settings to paste onto the selected mixer strips (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Paste special' }),
  // MIX-v3-suite-gaps: HELD by category (Tools). View state only (memory): clears the strips' clip latches and peak holds.
  def('music.mixerResetClips', 'Reset clip indicators', 'Tools', 'mixerCustomize.resetClips', 'Reset the clip indicators, clip counts, max peaks and peak holds of every mixer strip (view only; metering keeps running)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Reset clips' }),
  // MIX-v3-meters-loudness: HELD by category (Tools). View state only (memory); never changes the sound or the analysis.
  def('music.loudnessHistoryClear', 'Clear loudness history', 'Tools', 'mixerViews.loudnessHistoryClear', 'Clear the drawn master loudness history in the mixer (view only; the loudness analysis keeps running)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  // MIX-v3-routing-dock: HELD by category (Tools). Read-only routing graph + view-only bus highlight (memory); never changes a route.
  def('music.routingOverview', 'Show routing overview', 'Tools', 'mixerRouting.overview', 'Open mixer Tools at the Routing overview: tracks, groups, returns and Master with their real outputs and sends', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Routing overview' }),
  def('music.routingHighlightClear', 'Clear bus highlight', 'Tools', 'mixerRouting.highlightClear', 'Stop highlighting the channels that feed a group, return or folder in the mixer (view only)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  // MIX-v3-folders-groups: HELD by category (Tools). Folder create / ungroup are one undo step each; the overview is read-only.
  def('music.mixerFolderFromSelection', 'Folder from selected mixer strips', 'Tools', 'mixerFolders.create', 'Put the selected mixer strips in a new folder that passes on mute and solo (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Folder from selected' }),
  def('music.mixerUngroupFolder', 'Ungroup mixer folder', 'Tools', 'mixerFolders.ungroup', 'Take the tracks out of the selected mixer folder and remove the folder (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Ungroup folder' }),
  def('music.mixerGroupOverview', 'Show groups overview', 'Tools', 'mixerFolders.overview', 'Open mixer Tools at the Groups overview: every group, VCA and folder with its members', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Groups overview' }),
  // MIX-v3-stereo-focus: HELD by category (Tools). View only: the Mix page fills the window below the menu row (never OS fullscreen).
  def('music.mixerFullscreen', 'Fullscreen mixer', 'Tools', 'mixerStereoFocus.fullscreen', 'Let the mixer fill the window below the menu row, or go back (Esc exits; audio unchanged)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  // MIX-v3-ref-sidechain: HELD by category (Tools). Reference comparison opens the measuring panel; Sidechain key focuses the
  // inspector's key picker (the pick itself is one undo step there).
  def('music.mixerReferenceCompare', 'Reference comparison', 'Tools', 'mixerReference.open', 'Open mixer Tools at Reference match to measure a reference and compare loudness, width and tone with the mix', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Reference compare' }),
  def('music.mixerSidechain', 'Sidechain key…', 'Tools', 'mixerSidechain.focus', 'Go to the sidechain key of the selected track in the Inspector (its compressor or gate listens to another track)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Sidechain' }),
  def('music.modulation', 'Modulation…', 'Edit', 'Mixer.modulation', 'Open Modulation: LFOs, envelopes, step sequences and MIDI sources that move volume, pan and effect parameters', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.modulatePicture', 'Modulate picture…', 'Edit', 'Mixer.modulatePicture', 'Open Modulation to let an LFO, step, envelope or MIDI modulator move the whole Music Video picture (opacity, scale, position, rotation, colour, blur) (Labs)', { scope: 'music', needs: ['unlocked', 'studio:combined', 'labs:picture-modulation', 'project-writable'], shortLabel: 'Modulate picture' }),
  def('expr.edit', 'Edit expression…', 'Edit', 'Mixer.exprEdit', 'Open Modulation on the expression field: a short formula that moves a Music Video picture setting (Labs)', { scope: 'music', needs: ['unlocked', 'studio:combined', 'labs:picture-modulation', 'project-writable'], shortLabel: 'Edit expression' }),
  def('expr.enable', 'Turn expressions on', 'Edit', 'Mixer.exprEnable', 'Turn on every expression of the Music Video picture (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:combined', 'labs:picture-modulation', 'project-writable'], shortLabel: 'Expressions on' }),
  def('expr.disable', 'Turn expressions off', 'Edit', 'Mixer.exprDisable', 'Turn off every expression of the Music Video picture; the settings play their own values (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:combined', 'labs:picture-modulation', 'project-writable'], shortLabel: 'Expressions off' }),
  def('music.punchIn','Set punch-in at playhead', 'Playback', 'TransportBar.punchIn', 'Set the punch-in mark at the music playhead (recording keeps only the punch range when punch is on)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.punchOut', 'Set punch-out at playhead', 'Playback', 'TransportBar.punchOut', 'Set the punch-out mark at the music playhead (it must be after punch-in)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.punchToggle', 'Punch on/off', 'Playback', 'TransportBar.punchToggle', 'Turn punch recording on or off (needs punch-in and punch-out marks)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.automationMode', 'Automation mode', 'Edit', 'useTrackCommands.automationMode', 'Change the automation mode of the selected music track: read, touch, latch, write, trim or off', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.memoryLocations', 'Memory locations…', 'View', 'Mixer.memoryLocations', 'List memory locations and markers: add at the playhead, rename, recall or remove', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortcut: 'Mod+Shift+M' }),
  def('music.addMemoryLocation', 'Add memory location', 'Edit', 'useTrackCommands.addMemoryLocation', 'Add a named memory location at the music playhead (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortcut: 'Mod+Enter' }),
  def('music.editEffects', 'Effects and sends…', 'Edit', 'Mixer.openStripSlots', 'Open the built-in effects (EQ, compressor, delay, reverb and more) and the sends of the selected music track: add, bypass, reorder, remove, edit, and set send levels', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // R12b-master-ui: mastering panel + reference A/B loudness match (monitoring only).
  def('music.masteringPanel', 'Mastering panel', 'View', 'MasteringPanel.focus', 'Show the Mastering tools under Mixer › Tools: master chain, gain staging, live levels and reference A/B', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Mastering' }),
  def('music.editMasterEffects', 'Effects on Master…', 'Edit', 'MasteringPanel.openStripSlots(@master)', 'Open the built-in effects on the Master bus: add, bypass, reorder, remove and edit (one undo step per change)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Master FX' }),
  def('music.masteringReferenceAB', 'Mastering: Mix / Reference', 'Playback', 'MasteringPanel.toggleListenSide', 'Switch the mastering compare between the mix and the reference (reference media playback stays unfinished; loudness match still applies)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Mix/Ref' }),
  def('music.masteringLoudnessMatch', 'Mastering: match loudness', 'Playback', 'MasteringPanel.toggleMatchLoudness', 'Turn loudness-matched reference compare on or off (monitoring gain only; never part of an export)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Match LUFS' }),
  // AU-mix-tools: gain staging, masking and mix suggestions (previewed, one undo step; never applied silently).
  def('music.mixAssistant', 'Mix assistant', 'AI', 'MixAssistant.focus', 'Show the Mix assistant under Mixer › Tools: suggested track levels, masking cuts and a master level for a chosen target, applied as one undo step', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.meterOptions', 'Meter options', 'View', 'MeterOptionsPanel.focus', 'Show the strip meter options under Mixer › Tools: meter type (peak, RMS, VU, K-system), fall, peak hold and pre-fader (display only)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Meters' }),
  def('music.masteringScopes', 'Mastering: loudness and scopes', 'View', 'MasteringScopes.toggle', 'Turn the master analysis on or off: loudness, K-meter, phase, spectrum and goniometer (analysed off the audio thread; never changes the sound)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Scopes' }),
  // Built-in effect editors: act on the open editor's effect, else the first built-in effect of the selected track.
  def('music.fxOpenEditor', 'Open effect editor', 'Edit', 'InsertStrip.fxOpenEditor', 'Open the editor of the built-in effect you are editing, else of the first built-in effect on the selected music track', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.fxBypass', 'Bypass effect', 'Edit', 'InsertStrip.fxBypass', 'Bypass or enable the built-in effect you are editing (else the first one on the selected music track) as one undo step', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // MIX-v3-sends-inserts: HELD by category (Tools) — not in docs/automation/exposed-commands.json. One undo step each.
  def('music.fxMoveEarlier', 'Move effect earlier', 'Tools', 'InsertStrip.fxMoveEarlier', 'Move the built-in effect you are editing (else the first one on the selected music track) one place earlier in its chain', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Effect earlier' }),
  def('music.fxMoveLater', 'Move effect later', 'Tools', 'InsertStrip.fxMoveLater', 'Move the built-in effect you are editing (else the first one on the selected music track) one place later in its chain', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Effect later' }),
  def('music.fxSavePreset', 'Save effect preset…', 'Edit', 'InsertStrip.fxSavePreset', 'Save the settings of the built-in effect you are editing as a preset in your profile', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.fxCompareAB', 'Compare A/B', 'Edit', 'InsertStrip.fxCompareAB', 'Switch the built-in effect you are editing between two versions of its settings (B starts as a copy of A)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.fxImportIr', 'Import impulse response…', 'Edit', 'InsertStrip.fxImportIr', 'Use your own impulse response file (WAV or AIFF; mono, stereo or 4-channel; up to 12 s) in the convolution reverb you are editing, else the first one on the selected music track', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Import IR' }),
  def('music.measureRoom', 'Measure a room…', 'Edit', 'InsertStrip.measureRoom', 'Measure a real room with a speaker and a microphone (sine sweep), edit the result and save it as a space the convolution reverb you are editing plays, else the first one on the selected music track', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Measure room' }),
  def('music.insertPlugin', 'Insert plugin...', 'Edit', 'useTrackCommands.insertPlugin', 'Open the plugins of the selected music track to add a scanned effect, choose a plugin instrument (instrument tracks), bypass a plugin or change its dry/wet or level', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // DAW-E4a2: plugin slot settings. Act on the slot last used in a Plugins dialog, else the first slot of the selected track that offers it.
  def('music.pluginRelink', 'Relink plugin...', 'Edit', 'useTrackCommands.pluginRelink', 'Point a missing plugin slot at an installed plugin of the same kind; the slot keeps its settings (or keeps the old ones aside when the plugin differs)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.pluginSavePreset', 'Save plugin preset...', 'Edit', 'useTrackCommands.pluginSavePreset', 'Save the current settings of a plugin as a preset in your profile', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.pluginLoadPreset', 'Load plugin preset...', 'Edit', 'useTrackCommands.pluginLoadPreset', 'Load one of your saved presets into a plugin slot', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.pluginApplySaved', 'Apply saved plugin settings','Edit', 'useTrackCommands.pluginApplySaved', 'Use plugin settings that were saved with another plugin version or system', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.pluginDiscardOld', 'Discard old plugin settings','Edit', 'useTrackCommands.pluginDiscardOld', 'Remove the settings a relinked plugin slot kept from the plugin it replaced', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // DAW-E5a: plugin editor windows (the plugin's own window). Show = detach, Dock = hidden and listed in the music dock; never unloads the plugin.
  def('music.pluginEditorShow', 'Show plugin editor', 'View', 'usePluginEditorCommands.show', 'Open the editor window of the plugin slot last used in a Plugins dialog (or the first docked editor)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.pluginEditorDock', 'Dock plugin editor', 'View', 'usePluginEditorCommands.dock', 'Hide a plugin editor window and keep it in the Plugin editors list of the music dock; the plugin keeps running', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.pluginEditorClose', 'Close plugin editor', 'View', 'usePluginEditorCommands.close', 'Close a plugin editor window; the plugin keeps running', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.loopIn','Set loop start at playhead', 'Playback', 'TransportBar.loopIn', 'Set the loop start at the music playhead', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'audio-engine'] }),
  def('music.loopOut', 'Set loop end at playhead', 'Playback', 'TransportBar.loopOut', 'Set the loop end at the music playhead (it must be after the loop start)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'audio-engine'] }),
  def('music.metronomeToggle', 'Metronome on/off', 'Playback', 'musicShortcuts.metronomeToggle', 'Turn the metronome click on or off; the clicks follow the song tempo and are never part of an exported mix', { shortcut: 'C', scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.tunerToggle', 'Tuner on/off', 'Playback', 'musicShortcuts.tunerToggle', 'Turn the input tuner on or off (it listens to input 1 only while on, never plays it back and never saves it)', { shortcut: 'Mod+Alt+U', scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.monitorDim', 'Speakers dim on/off', 'Playback', 'musicShortcuts.monitorDim', 'Lower the monitor speakers by the dim amount, or bring them back (monitoring only, never part of an export)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.monitorMono', 'Mono check on/off', 'Playback', 'musicShortcuts.monitorMono', 'Play the monitor speakers in mono to check the mix (monitoring only, never part of an export)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.monitorMute', 'Mute speakers on/off', 'Playback', 'musicShortcuts.monitorMute', 'Silence the monitor speakers; cue (headphone) mixes keep playing', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.monitorSpeakers', 'Speakers A/B (Main/Alt)', 'Playback', 'MonitorBar.speakers', 'Switch the monitor speakers between the main pair (A) and the alternative pair (B) to compare the mix (monitoring only, never part of an export)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Speakers A/B' }),
  def('music.mixSnapshotSave', 'Save mix snapshot', 'Tools', 'SnapshotPills.save', 'Save the current mix (faders, pan, switches, outputs, sends, inserts) as a named snapshot in this project (one undo step; rename it under Snapshots)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Save mix' }),
  def('music.mixSnapshotNext', 'Recall next mix snapshot', 'Tools', 'SnapshotPills.next', 'Bring the mix to the next saved snapshot shown in the Mix page header (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Next mix' }),
  def('music.soloMode', 'Solo mode: In place / AFL / PFL', 'Playback', 'musicShortcuts.soloMode', 'Switch how a soloed track is heard while playing: in place (only soloed tracks), AFL or PFL (the speakers play the solo bus; the mix and every export stay the same)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('timecodeSync.openSettings', 'Timecode sync settings', 'Playback', 'App.openPrefsAt(audio-midi, timecode-sync)', 'Follow another machine by LTC or MTC, or send LTC from this one (Settings > Audio & MIDI > Timecode sync)', { needs: ['unlocked'] }),
  def('timecodeSync.toggleClockLeader', 'Toggle MIDI Clock leader', 'Playback', 'timecodeSync.toggleClockLeader', 'Start or stop sending MIDI Clock, Start/Stop and song position on the MIDI output chosen in Timecode sync settings (sends only while playing)', { needs: ['unlocked'] }),
  def('timecodeSync.toggleLeader', 'Toggle timecode leader', 'Playback', 'timecodeSync.toggleTimecodeLeader', 'Start or stop sending LTC on the output channel chosen in Timecode sync settings (sends only while playing)', { needs: ['unlocked'] }),
  def('music.talkback', 'Talkback on/off', 'Playback', 'musicShortcuts.talkback', 'Talk into the chosen cue (headphone) mixes through the talkback mic; set it up under Mixer > Tools > Monitoring', { scope: 'music', needs: ['unlocked', 'studio:music+combined'] }),
  def('music.deleteClips', 'Delete selected clips', 'Edit', 'Arrangement.onKeyDown(Delete)', 'Remove the selected clips from the arrangement (the audio files stay); Undo brings them back', { shortcut: 'Delete', scope: 'music', local: true, needs: ['unlocked', 'studio:music+combined'] }),
  def('music.splitClip', 'Split clip at playhead', 'Edit', 'Arrangement.onKeyDown(S)', 'Split the selected audio clip at the playhead (the playhead must be inside it); Undo joins the halves again', { shortcut: 'S', scope: 'music', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.duplicateClip', 'Duplicate clip', 'Edit', 'Arrangement.onKeyDown(Mod+D)', 'Copy the selected audio clip right after itself on the same track; Undo removes the copy', { shortcut: 'Mod+D', scope: 'music', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // PARITY-DAW-edit-modes: named Grid / Slip / Shuffle / Spot (session prefs; arrangement toolbar + Ctrl K).
  def('music.editModeGrid', 'Edit mode: Grid', 'Edit', 'Arrangement.setEditMode(grid)', 'Snap move and trim to the Snap setting; delete leaves a gap', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Grid' }),
  def('music.editModeSlip', 'Edit mode: Slip', 'Edit', 'Arrangement.setEditMode(slip)', 'Drag the clip body to slide source audio under a fixed timeline box', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Slip' }),
  def('music.editModeShuffle', 'Edit mode: Shuffle', 'Edit', 'Arrangement.setEditMode(shuffle)', 'Move or delete closes the gap on the same track (later clips shift)', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Shuffle' }),
  def('music.editModeSpot', 'Edit mode: Spot', 'Edit', 'Arrangement.setEditMode(spot)', 'Place a clip start at a time you enter', { scope: 'music', needs: ['unlocked', 'studio:music+combined'], shortLabel: 'Spot' }),
  def('music.spotClip', 'Spot clip…', 'Edit', 'Arrangement.openSpot', 'Open the Spot dialog for the selected audio clip and place its start at the time you enter (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Spot…' }),
  // AU-quantize (MX-14): audio hit alignment to the grid. NOT Transform notes (MIDI).
  def('music.audioQuantize', 'Audio quantize…', 'Edit', 'Arrangement.openAudioQuantize', 'Align the hits of the selected audio clip to the beat grid or a groove: slices with short crossfades, previewed, one undo step; the original audio is not changed (not Transform notes, which is for MIDI)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Quantize…' }),
  def('music.fitToLength', 'Fit to length…', 'Edit', 'Arrangement.openFitToLength', 'Shorten or lengthen the selected audio clip to a length you type (or to the end of the video) by cutting or repeating whole phrases (one undo step)', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'], shortLabel: 'Fit…' }),
  def('music.clipSlip', 'Clip source offset…', 'Edit', 'MusicInspector.focusClipField(insp-clip-slip)', 'Go to the selected audio clip\'s source offset field in the Inspector (the value is typed there, not run from search)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.clipAnchor', 'Clip anchor…', 'Edit', 'MusicInspector.focusClipField(insp-clip-anchor)', 'Go to the selected audio clip\'s Anchor control in the Inspector (Musical follows tempo changes, Absolute stays at its time; chosen there, not run from search)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.clipGain', 'Clip gain…', 'Edit', 'MusicInspector.focusClipField(insp-clip-gain)', 'Go to the selected audio clip\'s gain field in the Inspector (the value is typed there, not run from search)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.clipStretch', 'Stretch and pitch…', 'Edit', 'MusicInspector.focusClipStretch(insp-clip-stretch-ratio)', 'Go to the selected audio clip\'s Stretch & pitch fields in the Inspector (values and warp markers are set there; Apply stretch renders, not search)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.transpose', 'Transpose…', 'Edit', 'TransposeControls.focusTranspose(insp-transpose-semitones)', 'Go to Transpose on the selected audio or MIDI clip (Inspector or piano roll); set the interval and Apply there, not from search', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.clipTune', 'Pitch correction…', 'Edit', 'MusicInspector.focusClipTune(insp-clip-tune-scale)', 'Go to the selected audio clip\'s Pitch correction fields in the Inspector (Scale, Key, Amount, Retune speed; Apply renders, not search)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.clipOfflineAdd', 'Offline processes: Add process', 'Edit', 'MusicInspector.clickOffline(insp-clip-offline-add)', 'Add the chosen process on the selected audio clip\'s Offline processes list (Process select + Add in the Clip Inspector; Apply renders)', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.clipOfflineApply', 'Apply processes', 'Edit', 'MusicInspector.clickOffline(insp-clip-offline-apply)', 'Render the selected audio clip through its switched-on Offline processes as new audio (one Undo step); Activity shows progress', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.clipEnvelopeClear', 'Remove clip gain envelope', 'Edit', 'musicEdits.runClipEdit(clearEnvelope)', 'Remove the gain envelope from the selected audio clip (the clip keeps its gain and fades); Undo brings the points back', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.panLaw', 'Pan law…', 'Edit', 'Mixer.focusPanLaw(mixer-pan-law)', 'Go to the project Pan law choice (0, -3, -4.5 or -6 dB) on the Mixer master strip; it applies to mono sources and Undo restores the previous law', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.clipFades', 'Clip fades…', 'Edit', 'MusicInspector.focusClipField(insp-clip-fade-in)', 'Go to the selected audio clip\'s fade fields in the Inspector (the values are typed there, not run from search)', { needs: ['unlocked', 'studio:music+combined'] }),
  // Labs strip silence (1.6.13): id uses labs.* so studioNav music.* allowlist stays intact; Arrangement binds the handler.
  def('labs.samplePencil', 'Sample pencil…', 'Edit', 'MusicInspector.focusSamplePencil', 'Open Sample pencil on the selected audio clip (Labs; maximum arrangement zoom). Apply rewrites samples as one offline process / undo step', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('labs.recordSafe', 'Record-safe…', 'Edit', 'MusicInspector.focusRecordSafe', 'Open Record-safe and record-on-signal for the selected track (Labs). One undo step per change', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('labs.inactiveTracks', 'Toggle track inactive', 'Edit', 'useTrackCommands.toggleInactive', 'Make the selected music track inactive (not played, rendered or loaded; settings kept) or active again (Labs). One undo step', { scope: 'music', needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('labs.syncedSamplePreview', 'Synced sample preview…', 'Edit', 'LoopBrowserHost.openSyncedPreview', 'Open the Loop browser with Sync tempo / Sync key preview toggles (Labs). Audition uses the stretch engine when sync is on; no project undo', { needs: ['unlocked', 'studio:music+combined'] }),
  def('labs.noteRepeat', 'Note repeat…', 'Edit', 'NoteRepeat.focusPanel', 'Open Note repeat and 16 levels for pads/keys (Labs). Rate, swing, gate and velocity follow while a pad is held', { needs: ['unlocked', 'studio:music+combined'] }),
  def('labs.automationFollow', 'Automation follows clips…', 'Edit', 'MusicInspector.focusAutomationFollow', 'Open Automation follows clips in the Track Inspector (Labs). When on (default), move/duplicate also moves or copies automation under the clip; one undo step', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('labs.automationWriteSelection', 'Write automation to selection…', 'Edit', 'MusicInspector.focusAutomationWriteSelection', 'Open Write to selection in the Track Inspector (Labs). Write current values, snapshot parameters, or relative-write volume across the loop/clip; one undo per action', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('labs.stripSilence', 'Strip silence…', 'Edit', 'Arrangement.openStripSilence', 'Split selected audio clips at silent regions (Labs; peaks or analysis RMS). One undo step; source files stay unchanged', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // Labs crossfade editor (1.6.13): same labs.* pattern; Arrangement binds openCrossfadeEditor.
  def('labs.crossfadeEditor', 'Crossfade…', 'Edit', 'Arrangement.openCrossfadeEditor', 'Edit the crossfade between two selected abutting or overlapping audio clips (Labs; equal gain or equal power). One undo step; source files stay unchanged', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  // Labs track import/export (1.6.13): labs.* keeps studioNav music.* allowlist intact; Arrangement binds handlers.
  def('labs.trackTransfer', 'Import tracks…', 'File', 'Arrangement.openTrackImport', 'Import selected tracks from another Mirage project (Labs). One undo step; sealed media stays sealed', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('labs.trackTransferExport', 'Export tracks…', 'File', 'Arrangement.exportSelectedTracks', 'Export selected arrangement tracks as a .mmtracks.json package (Labs). Media is byte-copied; sealed files stay sealed', { needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('music.showKeyboard', 'Show keyboard', 'View', 'LowerPanel.openKeysTab', 'Open the on-screen MIDI keyboard (Keyboard tab of the bottom editor)', { needs: ['unlocked', 'studio:music+combined'] }),
  def('music.toggleComputerKeys', 'Toggle computer keys', 'View', 'OnScreenKeyboard.toggleComputerKeys', 'Turn playing the on-screen keyboard with the computer keys on or off', { needs: ['unlocked', 'studio:music+combined'] }),
  // DAW-D9/D16b Freeze / Bounce of the instrument track open in the piano roll (InstrumentFreeze binds them while mounted).
  def('music.freezeTrack', 'Freeze track', 'Edit', 'InstrumentFreeze.run(freeze)', 'Render the instrument track open in the piano roll to audio and mute the instrument, as one undo step', { needs: ['unlocked', 'studio:music+combined', 'project-writable', 'instrument-track'] }),
  def('music.bounceTrack', 'Bounce to audio', 'Edit', 'InstrumentFreeze.run(bounce)', 'Render the instrument track open in the piano roll to a new audio track; the instrument stays', { needs: ['unlocked', 'studio:music+combined', 'project-writable', 'instrument-track'] }),
  def('music.cancelBounce', 'Cancel real-time bounce', 'Edit', 'instrumentBounce.cancelInstrumentBounce', 'Stop the real-time bounce that is recording; nothing is saved or added', { needs: ['unlocked', 'studio:music+combined', 'bounce-realtime'] }),
  def('piano.addNote','Add MIDI note', 'Edit', 'PianoRoll.keyDown(Insert)', 'Add a data-only note to this MIDI clip', { shortcut: 'Insert', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.deleteNotes', 'Delete selected MIDI notes', 'Edit', 'PianoRoll.keyDown(Delete)', 'Remove selected notes in one undo step', { shortcut: 'Delete', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.moveLeft', 'Move MIDI notes earlier', 'Edit', 'PianoRoll.keyDown(Left)', 'Move selected notes one grid step earlier', { shortcut: 'Left', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.moveRight', 'Move MIDI notes later', 'Edit', 'PianoRoll.keyDown(Right)', 'Move selected notes one grid step later', { shortcut: 'Right', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.pitchUp', 'Raise MIDI notes', 'Edit', 'PianoRoll.keyDown(Up)', 'Raise selected notes one semitone', { shortcut: 'Up', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.pitchDown', 'Lower MIDI notes', 'Edit', 'PianoRoll.keyDown(Down)', 'Lower selected notes one semitone', { shortcut: 'Down', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.shorten', 'Shorten MIDI notes', 'Edit', 'PianoRoll.keyDown(Shift+Left)', 'Shorten selected notes one grid step', { shortcut: 'Shift+Left', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.lengthen', 'Lengthen MIDI notes', 'Edit', 'PianoRoll.keyDown(Shift+Right)', 'Lengthen selected notes one grid step', { shortcut: 'Shift+Right', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined', 'project-writable'] }),
  def('piano.selectAll', 'Select all MIDI notes', 'Edit', 'PianoRoll.keyDown(Mod+A)', 'Select every note in the active MIDI clip', { shortcut: 'Mod+A', scope: 'piano', local: true, needs: ['unlocked', 'studio:music+combined'] }),
  // View (App.tsx viewItems)
  def('view.focusPreview', 'Focus preview', 'View', 'App.setFocusPreview', 'Show the preview on its own', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Focus' }),
  def('view.focusMode', 'Focus mode', 'View', 'App.toggleFocusMode', 'Hide every side and lower panel so the preview and timeline fill the window; press again to restore the exact layout', { shortcut: 'Shift+F', scope: 'video', needs: ['unlocked', 'workspace:montage'], shortLabel: 'Focus' }),
  def('view.fullscreen', 'Fullscreen', 'View', 'window.api.window.toggleFullscreen', 'Fill the screen; press again to leave', { shortcut: 'F11', needs: ['unlocked'] }),
  def('view.expandSections', 'Expand all sections', 'View', 'App.setAllSections(true)', 'Open every Properties section', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.collapseSections', 'Collapse all sections', 'View', 'App.setAllSections(false)', 'Close every Properties section', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.restoreWorkspace', 'Restore workspace', 'View', 'App.setUi(DEFAULT_MODE_LAYOUT)', 'Reset the sections and region sizes of the current mode', { needs: ['unlocked', 'workspace:montage'] }),
  def('view.mixer', 'Mixer', 'View', 'App.onMixer (setMixerOpen / popOut mixer)', 'Show or hide the audio mixer', { needs: ['unlocked', 'workspace:montage'] }),
  // Window (App.tsx viewItems)
  def('window.dockAll', 'Dock all windows', 'Window', 'workspace.dockAll', 'Close every pop-out and monitor window; the panels return to this window', { needs: ['unlocked', 'windows-open'] }),
  def('window.monitorsAtOnce', 'Monitor windows at once', 'Window', 'App.setUi(maxMonitors)', 'How many panel monitor windows can be open together (2 to 8)', { needs: ['unlocked'] }),
  def('window.arrange', 'Arrange detached windows', 'Window', 'workspace.arrange', 'Place every open pop-out window by the automatic placement rules', { needs: ['unlocked', 'windows-open'] }),
  def('window.resetPositions', 'Reset detached window positions', 'Window', 'workspace.resetPositions', 'Bring every pop-out window back onto a visible display', { needs: ['unlocked', 'windows-open'] }),
  def('window.reset','Reset workspace', 'Window', 'workspace.reset', 'Dock all windows and forget where they were', { needs: ['unlocked'] }),
  def('window.savePreset', 'Save workspace layout…', 'Window', 'App.setPresetDialog(save)', 'Save the panel layout and pop-out windows under a name', { needs: ['unlocked'] }),
  def('window.managePresets', 'Manage presets…', 'Window', 'App.setPresetDialog(manage)', 'Apply, rename or delete saved workspace layouts', { needs: ['unlocked'] }),
  def('window.restoreDefault', 'Restore default workspace', 'Window', 'App.applyPreset(builtin-editing)+workspace.reset', 'Back to the Editing layout with every window docked', { needs: ['unlocked'] }),
  def('window.popOutMusicMixer', 'Music mixer in its own window', 'Window', 'workspace.popOut(musicMixer)', 'Show the Music Studio mixer in a window of its own (for a second monitor); edits there are part of the same undo history', { needs: ['unlocked', 'studio:music+combined'] }),
  def('window.popOutPianoRoll', 'Piano roll in its own window', 'Window', 'workspace.popOut(pianoRoll)', 'Show the Music Studio piano roll in a window of its own (for a second monitor); note edits there are part of the same undo history', { needs: ['unlocked', 'studio:music+combined'] }),
  def('window.popOutArrangement', 'Arrangement in its own window', 'Window', 'workspace.popOut(arrangement)', 'Show the Music Studio arrangement in a window of its own (for a second monitor); clip edits there are part of the same undo history', { needs: ['unlocked', 'studio:music+combined'] }),
  def('output.pictureOpen', 'Output picture…', 'Window', 'App.setShowPictureOutput', 'Open a full-screen picture output window on a chosen display, locked to the music transport clock', { needs: ['unlocked', 'studio:music+combined', 'music-studio'] }),
  def('output.pictureStop', 'Stop picture output', 'Window', 'window.api.pictureOutput.stop', 'Close the full-screen picture output window', { needs: ['unlocked', 'music-studio'] }),
  def('output.pictureCalibrate', 'Calibrate picture output', 'Window', 'window.api.pictureOutput.calibrate', 'Flash a white frame and beep one second ahead so you can measure display latency', { needs: ['unlocked', 'music-studio'] }),
  def('window.rememberPopouts', 'Remember pop-outs', 'Window', 'App.setUi(rememberPopouts)', 'Bring pop-out windows back at the next start', { needs: ['unlocked'] }),
  // Tools (App.tsx settingsItems)
  def('perf.open', 'Performance…', 'Tools', 'App.setShowPerf', 'Hardware, encoders and how much of the computer jobs may use', { needs: ['unlocked'] }),
  def('home.pinTools', 'Pin tools to Home…', 'Tools', 'App.openPage(home)+focus(tool-pin)', 'Go to Home and choose which tools stay first (star on each tool)', { needs: ['unlocked'] }),
  def('storage.open', 'Storage and cache…', 'Tools', 'App.setShowStorage', 'Disk space used by caches and backups', { needs: ['unlocked'] }),
  // Media (App.importPaths, the same call MediaLibrary's Add buttons make)
  def('media.importFiles', 'Import files…', 'Media', 'App.importPaths(pickFiles)', 'Choose photos, GIFs and videos to add to the end of this project\'s media', { needs: ['unlocked', 'project-writable', 'studio:not-music'], shortLabel: 'Import' }),
  def('media.importFolder', 'Import folder…', 'Media', 'App.importPaths(pickFolder)', 'Choose a folder whose media to add to this project', { needs: ['unlocked', 'project-writable', 'studio:not-music'], shortLabel: 'Folder' }),
  def('media.openSourceMonitor', 'Open in source monitor', 'Media', 'App.openSourceMonitor(selection)', 'Show the selected media item in the source monitor beside the program monitor, with its own in and out marks (Alt+double-click on a card does the same)', { needs: ['unlocked', 'studio:not-music'], shortLabel: 'Source' }),
  def('media.fromLibrary', 'Add from Library…', 'Media', 'App.setPicker(media)', 'Pick photos, GIFs and videos kept in the Library to add to this project\'s media', { needs: ['unlocked', 'project-writable', 'studio:not-music'] }),
  def('media.ingestSync', 'Sync camera clips with recorder audio…', 'Media', 'App.setShowIngestSync', 'Line up separately recorded sound with camera clips by source timecode, BWF time reference or waveform, and show the result for each clip. Unclear or ambiguous matches are listed but never applied. Protected media is matched by timecode only; its audio is never decoded', { needs: ['unlocked'], shortLabel: 'Sync' }),
  def('media.insertColourBars', 'Insert colour bars', 'Media', 'generators.insertGeneratorAtPlayhead(bars)', 'Place SMPTE colour bars with a 1 kHz tone (−18 dBFS) on the timeline at the playhead (no media file)', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Colour bars' }),
  def('media.insertSolidMatte', 'Insert solid colour', 'Media', 'generators.insertGeneratorAtPlayhead(solid)', 'Place a solid colour matte on the timeline at the playhead', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Solid' }),
  def('media.insertGradientMatte', 'Insert gradient matte', 'Media', 'generators.insertGeneratorAtPlayhead(gradient)', 'Place a gradient matte on the timeline at the playhead', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Gradient' }),
  def('media.insertCountdown', 'Insert countdown leader', 'Media', 'generators.insertGeneratorAtPlayhead(countdown)', 'Place a countdown leader (numbers + beeps / 2-pop) on the timeline at the playhead', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Countdown' }),
  def('media.insertCredits', 'Insert credits roll', 'Media', 'generators.insertGeneratorAtPlayhead(credits)', 'Place a rolling or crawling credits clip on the timeline at the playhead (no media file)', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Credits' }),
  def('media.addThreeDModel', 'Add 3D model…', 'Media', 'store/layers.addModelFromPicker', 'Choose a .glb, .gltf or .obj model (and its textures) to add as a 3D layer you can orbit, light and edit in the Layers inspector; FBX and compressed models are refused with a message', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: '3D model' }),
  // NODE-comp: HELD — not in docs/automation/exposed-commands.json. Node view of the layer stack (Layers inspector › Node view).
  def('nodecomp.addSolid', 'Node view: Add solid node', 'Media', 'NodeCompPanel', 'Add a loose solid-colour node to the node view of the layer stack (wire it into a Merge; the graph becomes node-only until it fits the layer chain again)', { local: true, needs: ['unlocked', 'project-writable', 'workspace:montage'] }),
  def('nodecomp.addMerge', 'Node view: Add merge node', 'Media', 'NodeCompPanel', 'Add a Merge node that mixes a background and a foreground image in the node view', { local: true, needs: ['unlocked', 'project-writable', 'workspace:montage'] }),
  def('nodecomp.toggleSelected', 'Node view: Enable/disable selected node', 'Media', 'NodeCompPanel', 'Turn the selected node off or on (a disabled merge hides its layer); one undo step when the graph still fits the layer chain', { local: true, needs: ['unlocked', 'project-writable', 'workspace:montage'] }),
  def('nodecomp.backToLayers', 'Node view: Back to layers', 'Media', 'NodeCompPanel', 'Drop node-only changes (not saved to the project) and show the layer stack again', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  // NOTES-panel: HELD by category (Tools) — not in docs/automation/exposed-commands.json. No arguments: never note text.
  def('notes.togglePanel', 'Notes', 'Tools', 'notesPanel.toggleNotesPanel', 'Open or close the Notes panel beside the studio (notes and lyrics saved in this project)', { needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('notes.newNotes', 'New Notes document', 'Tools', 'NotesPanel.createNotesDocument(Notes)', 'Add a Notes document to this project and open it in the Notes panel (one undo step)', { needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('notes.newLyrics', 'New Lyrics document', 'Tools', 'NotesPanel.createNotesDocument(Lyrics)', 'Add a Lyrics document to this project and open it in the Notes panel (one undo step)', { needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  // NOTES-lyrics-follow: HELD (Tools). No arguments; the stamp is the playhead time, the text stays in the project.
  def('notes.insertCurrentTime', 'Lyrics: Insert current time', 'Tools', 'NotesPanel.insertCurrentTimeInNotes', 'Stamp the line at the caret of the Lyrics document in the Notes panel with the playhead time (one undo step)', { needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  // NOTES-track-v2: HELD (Tools). No arguments: the popover works on the selected track; note text stays in the project.
  def('notes.trackNotes', 'Track notes…', 'Tools', 'trackNotes.openTrackNotesForSelection', 'Open the note popover of the selected music track (several typed notes with open/done status, saved in the project)', { needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('notes.toggleBadges', 'Track note badges', 'Tools', 'trackNotes.toggleTrackNoteBadges', 'Show or hide the open-note badges on track headers and mixer strips (the Inspector entry stays)', { needs: ['unlocked', 'workspace:montage'] }),
  // NOTES-timeline: HELD (Tools). No arguments: the note is placed at the playhead / loop range or found from the playhead; text stays in the project.
  def('notes.toggleLane', 'Notes lane', 'Tools', 'timelineNotes.toggleNotesLane', 'Show or hide the NOTES lane above the Music arrangement tracks (point and region notes; click one to jump)', { needs: ['unlocked', 'workspace:montage'] }),
  def('notes.addTimelineNote', 'Add timeline note', 'Tools', 'timelineNotes.requestAddTimelineNote', 'Add a note on the NOTES lane at the playhead, or over the loop range when the loop is on (one undo step)', { needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('notes.nextTimelineNote', 'Jump to next timeline note', 'Tools', 'timelineNotes.jumpToNextTimelineNote', 'Move the Music playhead to the next note on the NOTES lane', { needs: ['unlocked', 'workspace:montage'] }),
  // NOTES-all-view: HELD (Tools). No arguments: opens the list; filters, ticks and Jump happen in the panel; text stays in the project.
  def('notes.allNotes', 'All notes', 'Tools', 'notesPanel.showAllNotes', 'Open the Notes panel on the list of every track, timeline and clip note (filter by track, type and status; tick done; jump)', { needs: ['unlocked', 'workspace:montage'] }),
  def('notes.clipNote','Note on clip…', 'Tools', 'TimelineView.addClipNote', 'Add a note over the selected video clip (a range marker with a note, listed in Markers) and edit it', { local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  // AI
  def('ai.openAssistant', 'AI', 'AI', 'App.setShowAssistant', 'Open or close AI', { needs: ['unlocked'], permission: 'assistant' }),
  // Help (App.tsx settingsItems, TopBar tutorial)
  def('notifications.open', 'Notifications', 'Help', 'App.toggleNotifications', 'Open the notification centre (exports, jobs, updates, warnings). Toasts open here too.', { needs: ['unlocked'] }),
  def('help.tutorial', 'Help', 'Help', 'App.setShowTutorial', 'Open the Help panel (guides, this screen, shortcuts). F1 or ? on a control shows what\'s this?', { shortcut: 'F1', needs: ['unlocked'] }),
  def('help.whatsNew', "What's new…", 'Help', 'App.setShowWhatsNew', 'The new features in this release, with a demo project that shows them (opened as an unsaved copy)', { needs: ['unlocked'] }),
  def('search.open', 'Command Search…', 'Help', 'App.setShowSearch', 'Find any command by name', { shortcut: 'Mod+K', also: ['Mod+Shift+P'], needs: ['unlocked'] }),
  def('search.everything', 'Search everything…', 'Help', 'App.setShowEverythingSearch', 'Find clips, songs, markers, images, comments and presets across studios (not commands — use Command Search for those)', { needs: ['unlocked'], shortLabel: 'Search everything' }),
  def('help.shortcuts','Keyboard shortcuts', 'Help', 'App.setShowShortcuts', 'List every keyboard shortcut', { needs: ['unlocked'] }),
  def('help.setup','Setup…', 'Help', 'App.setShowSetup', 'Folders, protection, performance and defaults, step by step', { needs: ['unlocked'] }),
  def('help.replayIntro','Replay intro', 'Help', 'App.setShowIntro', 'Show the short introduction again; it changes nothing', { needs: ['unlocked'] }),
  def('help.checkUpdates', 'Check for updates', 'Help', 'window.api.updates.check', 'Ask the release page whether a newer version is published', { needs: ['unlocked'] }),
  def('help.reportProblem', 'Report a problem…', 'Help', 'App.setShowReportProblem', 'Review and save a local diagnostics report; nothing is uploaded', { needs: ['unlocked'] }),
  def('help.sendFeedback', 'Send feedback…', 'Help', 'App.setShowSendFeedback', 'Write a note and save a local feedback file you can pass on; nothing is uploaded', { shortcut: 'Mod+Alt+F', needs: ['unlocked'] }),
  def('help.about','About and updates…', 'Help', 'App.setShowUpdates', 'Version, build and channel', { needs: ['unlocked'] }),
  def('text.addTitle', 'Add title', 'Edit', 'texts.addTitle', 'Add a title text over the montage at the preview playhead (the Add title button of the Text section)', { shortcut: 'Mod+Alt+T', needs: ['unlocked', 'project-writable', 'workspace:montage'] }),
  def('podcast.open', 'Podcast interview...', 'Edit', 'PodcastDialog registerCommands(open)', 'Open the two-speaker podcast setup: pick a track for each speaker, set the podcast loudness target and write chapter markers; every change is one undo step and nothing is recorded or sent anywhere', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Podcast' }),
  def('text.cutTranscriptSelection', 'Cut selected words', 'Edit', 'TranscriptPanel registerCommands(cutSelection)', 'Remove the words selected in Edit by transcript (Titles & text) from the timeline and close the gap; one undo step, the video file is not changed. Key Delete while the word list is focused.', { shortcut: 'Delete', local: true, needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Cut words' }),
  def('clip.addTransition','Add transition to selected clips', 'Edit', 'clipEdits.addTransitionToSelection', 'Give the selected clips their own dissolve transition (change its kind in the clip inspector, Effects tab); one undo step', { shortcut: 'Mod+Alt+R', needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'] }),
  def('clip.normalizeLoudness', 'Normalize clip loudness', 'Edit', 'clipEdits.normalizeSelectedLoudness', 'Measure the selected video clip(s) and write a gain to a LUFS target (non-destructive; clip inspector)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Normalize loudness' }),
  def('clip.toggleGate', 'Clip noise gate on/off', 'Edit', 'clipEdits.toggleSelectedClipGate', 'One-click noise gate on the selected video clip(s) (threshold / attack / release / hold in the clip inspector)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Noise gate' }),
  def('clip.resetColourGrade', 'Reset colour grade', 'Edit', 'clipEdits.resetSelectedColourGrade', 'Clear the nondestructive colour grade on the selected clip(s) (Inspector › Colour)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Reset colour' }),
  def('clip.toggleColourBeforeAfter', 'Colour grade before/after', 'View', 'gradePreview.toggleGradeBeforeAfter', 'Cycle graded, split view and before for the colour grade in the preview', { needs: ['unlocked', 'workspace:montage', 'selection:clip'], shortLabel: 'Grade before/after' }),
  def('clip.importLut', 'Import LUT…', 'Edit', 'ClipInspector.importLut', 'Import an Iridas/Adobe .cube LUT into the Library and apply it to the selected clip(s)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Import LUT' }),
  def('clip.clearLut', 'Clear LUT', 'Edit', 'clipEdits.resetSelectedUserLut', 'Remove the user LUT from the selected clip(s)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'] }),
  def('clip.exportLut', 'Export grade as LUT…', 'Edit', 'ClipInspector.exportLut', 'Bake the selected clip colour grade (and optional active user LUT) to an Iridas .cube (17/33/65)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Export LUT' }),
  def('clip.resetLensCorrection', 'Reset lens correction', 'Edit', 'clipEdits.resetSelectedLens', 'Clear optical lens correction on the selected clip(s) (Inspector › Lens)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Reset lens' }),
  def('clip.importLensProfile', 'Import lens profile…', 'Edit', 'ClipInspector.importLensProfile', 'Import a user-made Mirage lens JSON profile and apply it to the selected clip(s)', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Import lens' }),
  def('clip.conformToProjectRate', 'Conform to project rate', 'Edit', 'ClipInspector.conformToProjectRate', 'Retime a high-fps video so every source frame plays in this project (speeds below 0.25× only here); same as the Speed inspector button', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Conform' }),
  def('clip.undoConform', 'Undo conform (1x)', 'Edit', 'ClipInspector.undoConform', 'Clear high-fps conform and return the selected clip(s) to 1×; same as the Speed inspector button', { needs: ['unlocked', 'project-writable', 'workspace:montage', 'selection:clip'], shortLabel: 'Undo conform' }),
  def('render.fitToMusic', 'Fit video to music', 'Edit', 'renderEdits.editRender(lengthMode audio)', 'Set the video length mode to Fit to music: every item is stretched or shortened so the video ends with the music (the Fit to music button of the Music section); one undo step', { shortcut: 'Mod+Alt+M', needs: ['unlocked', 'project-writable', 'workspace:montage'] }),
  def('section.text', 'Text', 'View', 'App.setModeLayout(sections.text)', 'Open the Text section in Properties', { needs: ['unlocked', 'workspace:montage'] }),
  def('section.effects', 'Effects', 'View', 'App.setModeLayout(sections.effects)', 'Open the Effects section in Properties', { needs: ['unlocked', 'workspace:montage'] }),
  def('fx.openPresetBrowser', 'Preset browser…', 'Tools', 'App.setShowFxPresetBrowser', 'Browse effect stacks, transition sets and looks; search, favourite, preview and apply to the selected clips', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Presets' }),
  def('section.notes', 'Project notes', 'View', 'App.setModeLayout(sections.notes)', 'Open the Notes section in Properties: planning text saved with the project', { needs: ['unlocked', 'workspace:montage'] }),
  // Properties mode switch (panel-local: InspectorShell.onPanelKey; listed for Help → Keyboard shortcuts / Ctrl K)
  def('properties.modeMontage', 'Montage Properties', 'View', 'InspectorShell.onPanelKey(Mod+1)', 'Show whole-video properties in the Properties panel', { shortcut: 'Mod+1', scope: 'video', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('properties.modeSelection', 'Selection Properties', 'View', 'InspectorShell.onPanelKey(Mod+2)', 'Show properties for the selected clip or item in the Properties panel', { shortcut: 'Mod+2', scope: 'video', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('view.modeQuick', 'Quick mode', 'View', 'App.setUi(mode quick)', 'The simple layout', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Quick' }),
  def('view.modeAdvanced', 'Advanced mode', 'View', 'App.setUi(mode advanced)', 'The full layout with Library, Properties and Timeline', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Advanced' }),
  // Component-local keys (shown in help and search; the component keeps the key binding and registers the handler while mounted,
  // so a menu row exists only while the panel that owns it is on screen)
  def('preview.playPause', 'Play / pause', 'Playback', 'PreviewPlayer transport.toggle', 'Start or stop playback', { shortcut: 'Space', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('preview.stepBack', 'Previous frame', 'Playback', 'PreviewPlayer transport.step(-1)', 'Step one frame back', { shortcut: ',', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('preview.stepForward', 'Next frame', 'Playback', 'PreviewPlayer transport.step(1)', 'Step one frame forward', { shortcut: '.', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('playback.stop', 'Stop', 'Playback', 'PreviewPlayer transport.stop', 'Pause, back to the start, normal speed', { needs: ['unlocked', 'workspace:montage'] }),
  def('playback.reverse', 'Play backwards', 'Playback', 'PreviewPlayer transport.playReverse', 'Play backwards, muted (preview only)', { needs: ['unlocked', 'workspace:montage'] }),
  def('playback.slower', 'Slower', 'Playback', 'PreviewPlayer transport.setRate(stepRate -1)', 'Slower preview (not the export)', { needs: ['unlocked', 'workspace:montage'] }),
  def('playback.faster', 'Faster', 'Playback', 'PreviewPlayer transport.setRate(stepRate +1)', 'Faster preview (not the export)', { needs: ['unlocked', 'workspace:montage'] }),
  def('playback.normal', 'Normal speed', 'Playback', 'PreviewPlayer transport.setRate(1)', 'Back to normal speed', { needs: ['unlocked', 'workspace:montage'] }),
  // TL-keymap-ui: J/K/L shuttle (video scope so bare L does not collide with music.loopToggle). Repeat J/L accelerates; K stops; K held + J/L frame-steps.
  def('playback.shuttleBack', 'Shuttle reverse', 'Playback', 'PreviewPlayer shuttle(J)', 'Play backwards (J again faster); with K held, step one frame back', { shortcut: 'J', scope: 'video', needs: ['unlocked', 'workspace:montage'] }),
  def('playback.shuttleStop', 'Shuttle stop', 'Playback', 'PreviewPlayer shuttle(K)', 'Stop shuttle playback (pause at the playhead)', { shortcut: 'K', scope: 'video', needs: ['unlocked', 'workspace:montage'] }),
  def('playback.shuttleForward', 'Shuttle forward', 'Playback', 'PreviewPlayer shuttle(L)', 'Play forwards (L again faster); with K held, step one frame forward', { shortcut: 'L', scope: 'video', needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.split', 'Split at playhead', 'Timeline', 'TimelineView.editKey(s)', 'Split the selected item at the playhead', { shortcut: 'S', local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Split' }),
  def('timeline.bladeSelected', 'Blade at playhead (selected clips)', 'Timeline', 'TimelineView.editKey(Mod+B)', 'Split the selected clips at the playhead (every clip under it when none is selected)', { shortcut: 'Mod+B', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.nextSequence', 'Next sequence', 'Timeline', 'store/sequenceNav.cycleSequence(1)', 'Switch the timeline to the next sequence (wraps). Each sequence keeps its own selection; undo works across switches', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Next seq' }),
  def('timeline.newSequence', 'New sequence', 'Timeline', 'store/sequenceNav.addSequence', 'Add an empty sequence (an independent timeline in this project) and open it; one undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'] }),
  def('timeline.groupCompound', 'Group into compound clip', 'Timeline', 'store/compoundNav.groupSelected', 'Group the selected clips (two or more, next to each other in one lane) into one compound clip; move, trim and effects then act on the whole. One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Group' }),
  def('timeline.ungroupCompound', 'Ungroup compound clip', 'Timeline', 'store/compoundNav.ungroupSelected', 'Turn the selected compound clip back into the clips it was made from, in the same place. One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Ungroup' }),
  def('timeline.openCompound', 'Open compound clip', 'Timeline', 'store/compoundNav.openSelectedCompound', 'Open the selected compound clip as its own sequence to edit what is inside it', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Open compound' }),
  def('multicam.nextAngle', 'Multicam: cut to next angle', 'Timeline', 'store/multicamNav.stepAngle', 'Cut the multicam group to its next angle at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Next angle' }),
  def('multicam.prevAngle', 'Multicam: cut to previous angle', 'Timeline', 'store/multicamNav.stepAngle', 'Cut the multicam group to its previous angle at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Prev angle' }),
  def('multicam.cutAngleOne', 'Multicam: cut to angle 1', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 1 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 1' }),
  def('multicam.cutAngleTwo', 'Multicam: cut to angle 2', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 2 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 2' }),
  def('multicam.cutAngleThree', 'Multicam: cut to angle 3', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 3 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 3' }),
  def('multicam.cutAngleFour', 'Multicam: cut to angle 4', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 4 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 4' }),
  def('multicam.cutAngleFive', 'Multicam: cut to angle 5', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 5 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 5' }),
  def('multicam.cutAngleSix', 'Multicam: cut to angle 6', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 6 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 6' }),
  def('multicam.cutAngleSeven', 'Multicam: cut to angle 7', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 7 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 7' }),
  def('multicam.cutAngleEight', 'Multicam: cut to angle 8', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 8 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 8' }),
  def('multicam.cutAngleNine', 'Multicam: cut to angle 9', 'Timeline', 'store/multicamNav.cutToAngleNumber', 'Cut the multicam group to angle 9 at the playhead (whole frame). One undo step', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Angle 9' }),
  def('multicam.audioReference', 'Multicam: keep reference audio', 'Timeline', 'store/multicamNav.setAudioMode', 'Keep the reference sound running through the angle cuts', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Reference audio' }),
  def('multicam.audioFollow', 'Multicam: audio follows picture', 'Timeline', 'store/multicamNav.setAudioMode', 'The sound follows the angle shown at each cut', { needs: ['unlocked', 'project-writable', 'workspace:montage'], shortLabel: 'Audio follows' }),
  def('timeline.parentSequence', 'Back to parent sequence', 'Timeline', 'store/compoundNav.returnToParent', 'Leave the compound clip you opened and return to the sequence it sits in, with the compound clip selected', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Parent' }),
  def('timeline.prevSequence','Previous sequence', 'Timeline', 'store/sequenceNav.cycleSequence(-1)', 'Switch the timeline to the previous sequence (wraps)', { needs: ['unlocked', 'workspace:montage'], shortLabel: 'Prev seq' }),
  def('timeline.altNext', 'Next alternate', 'Timeline', 'TimelineView.editKey(Alt+])', 'Show the next stacked alternate shot or take on the selected clips (works during playback)', { shortcut: 'Alt+]', local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Next alt' }),
  def('timeline.altPrev', 'Previous alternate', 'Timeline', 'TimelineView.editKey(Alt+[)', 'Show the previous stacked alternate on the selected clips', { shortcut: 'Alt+[', local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Prev alt' }),
  def('timeline.musicAltNext', 'Next music alternate', 'Timeline', 'TimelineView.menuActs', 'Show the next stacked alternate take on the selected music piece (Alt+] also does this when no clip is selected)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.musicAltPrev', 'Previous music alternate', 'Timeline', 'TimelineView.menuActs', 'Show the previous stacked alternate take on the selected music piece', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.altPickFinal', 'Pick final alternate', 'Timeline', 'TimelineView.menuActs', 'Keep the shown alternate on the selected clips and drop the others (undo brings them back)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  // CA-take-stacks-ui: HELD — not in docs/automation/exposed-commands.json.
  def('takeStack.stackSuggested', 'Stack suggested takes on clip', 'Timeline', 'ClipInspector TakeStackFields', 'Stack the first suggested group of takes (same name stem and similar length) behind the selected clip; protected media is never grouped; the originals stay in the library', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('takeStack.confirm', 'Confirm take stack', 'Timeline', 'ClipInspector TakeStackFields', 'Keep the shown take on the selected clip and close its stack; the other takes stay in the library (undo brings the stack back)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.bladeAll','Blade across all panels', 'Timeline', 'TimelineView.editKey(Mod+Shift+K)', 'Split every clip under the playhead, in all panels, as one undo step', { shortcut: 'Mod+Shift+K', local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Blade all' }),
  def('timeline.handoffSend', 'Edit audio in Music Studio', 'Timeline', 'TimelineView.soundtrackMenu', 'Send the selected soundtrack piece to a linked Music Studio clip (the original audio is kept)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.fitMusicToVideo', 'Fit music to video…', 'Timeline', 'TimelineView.fitMusicToVideo', 'Make the one-song soundtrack end with the video by cutting or repeating whole phrases (one undo step)', { needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.handoffUse', 'Use edited audio from Music Studio', 'Timeline', 'TimelineView.soundtrackMenu', 'Bounce the linked Music Studio clip back into the soundtrack piece (undoable)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.handoffRevert', 'Back to the original audio', 'Timeline', 'TimelineView.soundtrackMenu', 'Restore the soundtrack piece’s original audio after a Music Studio hand-off', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.handoffUnlink', 'Unlink from Music Studio', 'Timeline', 'TimelineView.soundtrackMenu', 'Remove the Music Studio link from the soundtrack piece (audio stays as it is)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.bladeTool', 'Blade tool', 'Timeline', 'TimelineView.bladeTool(C)', 'Blade mode: click a clip on the timeline to split it there (C or Escape to leave)', { shortcut: 'C', local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Blade' }),
  def('timeline.selectRight', 'Select all to the right of the playhead', 'Timeline', 'TimelineView.selectFromPlayhead(right,all)', 'Select every clip that starts at or after the playhead, in all panels', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.selectLeft', 'Select all to the left of the playhead', 'Timeline', 'TimelineView.selectFromPlayhead(left,all)', 'Select every clip that ends at or before the playhead, in all panels', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.selectRightRow', 'Select this row to the right of the playhead', 'Timeline', 'TimelineView.selectFromPlayhead(right,row)', 'Select the clips of the selected clip’s panel that start at or after the playhead', { local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def('timeline.selectLeftRow', 'Select this row to the left of the playhead', 'Timeline', 'TimelineView.selectFromPlayhead(left,row)', 'Select the clips of the selected clip’s panel that end at or before the playhead', { local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  // PARITY-VIDEO-tool-names: Lift = leave gap; Extract = close gap (Premiere Extract / Ripple Delete synonym). No shortLabel — same as label (F10).
  def('timeline.delete', 'Lift', 'Timeline', 'TimelineView.editKey(delete)', 'Lift the selected clips off the timeline and leave a gap (never deletes media)', { shortcut: 'Delete', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def('timeline.rippleDelete', 'Extract', 'Timeline', 'TimelineView.editKey(Shift+Delete)', 'Extract the selected clips and close the gap (never deletes media); same action other NLEs call Ripple delete', { shortcut: 'Shift+Delete', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def('timeline.laneLock', 'Lock track', 'Timeline', 'TimelineView.menuActs', 'Lock or unlock the lane of the selected clip (or the music lane when a music piece is selected). A locked lane refuses inserts, trims, moves and deletes', { local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('timeline.laneSyncLock', 'Sync lock', 'Timeline', 'TimelineView.menuActs', 'Turn sync lock on or off for the lane of the selected clip (or the music lane). Sync-locked lanes shift together on insert and extract', { local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('timeline.duplicate', 'Duplicate', 'Timeline', 'TimelineView.editKey(Mod+D)', 'Duplicate the selected item', { shortcut: 'Mod+D', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def(
    'timeline.disableClip',
    'Disable / enable clip',
    'Timeline',
    'TimelineView.menuActs',
    'Disable the selected clips so they stay on the timeline (dimmed) but are not shown, heard or exported; press again to re-enable. Duration stays (no ripple)',
    { shortcut: 'V', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip', 'project-writable'], shortLabel: 'Disable' }
  ),
  // CE-3pt-ui: three/four-point edits from the source monitor onto a program lane (one undo step each).
  // Codex decision: keep preview/player frame-step on "," / "." and fullscreen on F11 as their own local/global
  // handlers; these edit keys are also local (no workspace scope), so validateCommands stays clean. While the
  // source monitor or timeline has focus, localCommandForKey prefers the edit commands registered there.
  // G4: additive defaults — user overlays that never listed these ids pick them up automatically; no KEYMAP_VERSION bump.
  def('timeline.insert', 'Insert edit', 'Timeline', 'SourceMonitor/TimelineView.pointEdit', 'Insert the marked source range at the playhead (or program In) on the target lane; later clips ripple', { shortcut: ',', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'], shortLabel: 'Insert' }),
  def('timeline.overwrite', 'Overwrite edit', 'Timeline', 'SourceMonitor/TimelineView.pointEdit', 'Overwrite the program span with the marked source range (no ripple of later material)', { shortcut: '.', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'], shortLabel: 'Overwrite' }),
  def('timeline.replace', 'Replace edit', 'Timeline', 'SourceMonitor/TimelineView.pointEdit', 'Replace the selected clip’s source with the marked range (same duration at the current speed)', { shortcut: 'F11', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'Replace' }),
  def('timeline.fitToFill', 'Fit to fill', 'Timeline', 'SourceMonitor/TimelineView.pointEdit', 'Fit the marked source range into the program In/Out by retiming (0.25×..4×)', { shortcut: 'Shift+F11', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  // CE-keyboard-first: the source monitor's own marks and subclip are registry commands too (Ctrl K, menus, rebinding).
  // Local without a scope like the other point-edit keys: they only run while the source monitor has focus.
  def('source.markIn', 'Mark source In', 'Timeline', 'SourceMonitor.markIn', 'Mark the start of the range at the source monitor’s current frame (Alt+I clears it)', { shortcut: 'I', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'], shortLabel: 'Source In' }),
  def('source.markOut', 'Mark source Out', 'Timeline', 'SourceMonitor.markOut', 'Mark the end of the range at the source monitor’s current frame (Alt+O clears it)', { shortcut: 'O', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'], shortLabel: 'Source Out' }),
  def('source.clearMarks', 'Clear source marks', 'Timeline', 'SourceMonitor.clearMarks', 'Clear both the source In and Out marks', { shortcut: 'X', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('source.makeSubclip', 'Create subclip from In/Out', 'Timeline', 'SourceMonitor.makeSubclip', 'Save the marked source In/Out as a named subclip of the same file (non-destructive; same as the media card menu)', { local: true, needs: ['unlocked', 'workspace:montage', 'project-writable'] }),
  def('timeline.markProgramIn', 'Mark program In', 'Timeline', 'TimelineView.programMarks', 'Set the program In mark at the playhead for three/four-point edits', { shortcut: 'I', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.markProgramOut', 'Mark program Out', 'Timeline', 'TimelineView.programMarks', 'Set the program Out mark at the playhead for three/four-point edits', { shortcut: 'O', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.clearProgramMarks', 'Clear program marks', 'Timeline', 'TimelineView.programMarks', 'Clear the program In and Out marks used by insert, overwrite and fit to fill', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.copyAttributes', 'Copy Attributes', 'Edit', 'TimelineView.copyAttributes', 'Remember the settings of the selected clip (transform, opacity, effects, audio, speed, keyframes) to paste onto other clips', { shortcut: 'Mod+Alt+C', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def('timeline.pasteAttributes', 'Paste Attributes…', 'Edit', 'TimelineView.pasteAttributes', 'Choose which copied attributes to apply to the selected clips, in one undo step', { shortcut: 'Mod+Alt+V', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def('timeline.selectAll', 'Select all', 'Timeline', 'TimelineView.editKey(Mod+A)', 'Select every item', { shortcut: 'Mod+A', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.zoomIn', 'Zoom in', 'Timeline', 'TimelineView.zoomTo(x1.5)', 'Zoom the timeline in', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.zoomOut', 'Zoom out', 'Timeline', 'TimelineView.zoomTo(/1.5)', 'Zoom the timeline out', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.zoomFit', 'Fit to window', 'Timeline', 'TimelineView.setZoom(null)', 'Fit the whole timeline in view', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def(
    'timeline.waveformZoomIn',
    'Waveform zoom in',
    'Timeline',
    'TimelineView.waveformZoom(in)',
    'Enlarge soundtrack waveforms vertically (display only; never changes gain). Alt+scroll on a clip also zooms',
    { local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Wave +' }
  ),
  def(
    'timeline.waveformZoomOut',
    'Waveform zoom out',
    'Timeline',
    'TimelineView.waveformZoom(out)',
    'Shrink soundtrack waveforms vertically (display only; never changes gain)',
    { local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Wave −' }
  ),
  def(
    'timeline.waveformZoomReset',
    'Waveform zoom reset',
    'Timeline',
    'TimelineView.waveformZoom(reset)',
    'Reset soundtrack waveform height to natural (1×); display only',
    { local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Wave 1×' }
  ),
  def('timeline.toggleGroups', 'Collapse/Expand all timeline groups', 'Timeline', 'TimelineView.toggleAllVideoGroups', 'Fold every timeline group (Video, Audio, Overlays, Titles, Backgrounds), or unfold them when any is folded (view only; same as Alt+click on a group header)', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.addMarker', 'Add marker', 'Timeline', 'TimelineView.editKey(M)', 'Add a marker at the playhead (shown on the ruler, saved in the project, exported as chapters)', { shortcut: 'M', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.nextMarker', 'Next marker', 'Timeline', 'TimelineView.onKeyDown(Alt+Shift+Right)', 'Move the playhead to the next marker', { shortcut: 'Alt+Shift+Right', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.prevMarker', 'Previous marker', 'Timeline', 'TimelineView.onKeyDown(Alt+Shift+Left)', 'Move the playhead to the previous marker', { shortcut: 'Alt+Shift+Left', local: true, needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.markers', 'Markers…', 'Timeline', 'TimelineView.markersPanel', 'List the markers: jump to one, rename, recolour, remove, export chapters list as CSV or text', { local: true, needs: ['unlocked', 'workspace:montage'] }),
  def(
    'timeline.setProgramMarkerIn',
    'Set In (program)',
    'Timeline',
    'MarkersPanel.setIn',
    'Remember the program playhead as In for a range marker (session only; open Markers… first)',
    { local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Set In' }
  ),
  def(
    'timeline.setProgramMarkerOut',
    'Set Out (program)',
    'Timeline',
    'MarkersPanel.setOut',
    'Remember the program playhead as Out for a range marker (session only; open Markers… first)',
    { local: true, needs: ['unlocked', 'workspace:montage'], shortLabel: 'Set Out' }
  ),
  def(
    'timeline.rangeFromProgramIO',
    'Range from I/O',
    'Timeline',
    'MarkersPanel.rangeFromIo',
    'Add a range marker from the remembered program In and Out (set both first; open Markers…)',
    { local: true, needs: ['unlocked', 'workspace:montage'] }
  ),
  def(
    'timeline.copyYoutubeChapters',
    'Copy chapter list (video platforms)',
    'Timeline',
    'MarkersPanel.copyYoutube',
    'Copy timeline markers as description chapter lines (0:00 Title) for video platforms; open Markers… first',
    { local: true, needs: ['unlocked', 'workspace:montage'] }
  ),
  def(
    'media.createSubclipFromInOut',
    'Create subclip from In/Out',
    'Media',
    'MediaLibrary.createSubclipFromInOut',
    'Save the selected clip’s source In/Out as a named subclip (same file, non-destructive)',
    { needs: ['unlocked', 'project-writable', 'studio:not-music'], shortLabel: 'Subclip' }
  ),
  def('timeline.editIndex', 'Edit index…', 'Timeline', 'App.setEditIndexOpen', 'List every edit: filter, sort, jump, multi-select on the timeline, export CSV (screen-reader list alternative)', { needs: ['unlocked', 'workspace:montage'] }),
  def('timeline.lyrics', 'Lyrics timing…', 'Timeline', 'LyricsHost.open', 'Time lyric lines on the Music Video clock: add at the playhead, edit, remove, or import LRC (one undo step each; analysis assist unfinished)', { local: true, needs: ['unlocked', 'workspace:montage', 'studio:combined'], shortLabel: 'Lyrics' }),
  def('timeline.addKeyframe', 'Add keyframe', 'Timeline', 'TimelineView.editKey(Mod+Alt+K)', 'Add a keyframe at the playhead for the property you edited last (Volume to start with) on the selected clip or music', { shortcut: 'Mod+Alt+K', local: true, needs: ['unlocked', 'workspace:montage'] }),
  // CE-trim-ui: trim mode. Shift+T, B, N, Y, U stay free of other timeline tools. Bare J/K/L are video-scope shuttle
  // (playback.shuttle*); trim mode owns those keys ONLY while it is on (capture-phase handler in TrimMode.tsx).
  // Add keyframe moved to Mod+Alt+K so shuttle stop can use K (TL-keymap-ui).
  def('jl.toggleJ', 'J cut: sound starts early', 'Timeline', 'jlCuts.toggleJ', 'The selected clip’s sound starts 1 s before its picture; press again to remove (exact values in the Inspector)', { shortcut: 'Shift+J', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'J cut' }),
  def('jl.toggleL', 'L cut: sound plays on', 'Timeline', 'jlCuts.toggleL', 'The selected clip’s sound keeps playing 1 s after its picture ends; press again to remove (exact values in the Inspector)', { shortcut: 'Shift+L', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'L cut' }),
  def('jl.clear', 'Clear J/L cut', 'Timeline', 'jlCuts.clear', 'Line the selected clips’ sound up with their picture again', { local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.toggle', 'Trim mode', 'Timeline', 'TrimMode.toggle', 'Trim the cut after the selected clip with a two-up view (outgoing | incoming) in the program monitor; press again to leave', { shortcut: 'Shift+T', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.ripple', 'Trim tool: ripple', 'Timeline', 'TrimMode.tool(ripple)', 'Ripple trim: move the outgoing or incoming edge; later clips follow (Tab switches the side)', { shortcut: 'B', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'Ripple' }),
  def('trimMode.roll', 'Trim tool: roll', 'Timeline', 'TrimMode.tool(roll)', 'Roll trim: move the cut between two clips; the total length stays', { shortcut: 'N', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'Roll' }),
  def('trimMode.slip', 'Trim tool: slip', 'Timeline', 'TrimMode.tool(slip)', 'Slip: change which part of the source a clip shows; position and length stay', { shortcut: 'Y', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'Slip' }),
  def('trimMode.slide', 'Trim tool: slide', 'Timeline', 'TrimMode.tool(slide)', 'Slide: move a clip between its neighbours; its length and source part stay', { shortcut: 'U', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'], shortLabel: 'Slide' }),
  def('trimMode.side', 'Trim side: outgoing / incoming', 'Timeline', 'TrimMode.side', 'In trim mode, switch a ripple trim between the outgoing and the incoming edge', { shortcut: 'Tab', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'], shortLabel: 'Side' }),
  def('trimMode.stepBack', 'Trim 1 frame earlier', 'Timeline', 'TrimMode.step(-1)', 'In trim mode, trim one frame toward earlier (one undo step)', { shortcut: ',', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.stepForward', 'Trim 1 frame later', 'Timeline', 'TrimMode.step(1)', 'In trim mode, trim one frame toward later (one undo step)', { shortcut: '.', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.stepBackTen', 'Trim 10 frames earlier', 'Timeline', 'TrimMode.step(-10)', 'In trim mode, trim ten frames toward earlier (one undo step)', { shortcut: 'Shift+,', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.stepForwardTen', 'Trim 10 frames later', 'Timeline', 'TrimMode.step(10)', 'In trim mode, trim ten frames toward later (one undo step)', { shortcut: 'Shift+.', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.runBack', 'Dynamic trim backwards', 'Timeline', 'TrimMode.run(-1)', 'In trim mode, run the edit backwards (J again for 2×, 4×); K stops and keeps it as one undo step, Esc takes it back', { shortcut: 'J', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  def('trimMode.runStop', 'Dynamic trim stop', 'Timeline', 'TrimMode.stop', 'In trim mode, stop a dynamic trim and keep it (one undo step)', { shortcut: 'K', local: true, needs: ['unlocked', 'workspace:montage', 'selection:clip'] }),
  def('trimMode.runForward', 'Dynamic trim forwards', 'Timeline', 'TrimMode.run(1)', 'In trim mode, run the edit forwards (L again for 2×, 4×); K stops and keeps it as one undo step, Esc takes it back', { shortcut: 'L', local: true, needs: ['unlocked', 'workspace:montage', 'project-writable', 'selection:clip'] }),
  // Media player (MP-1): plays source files; separate from the montage Preview. Opening it is a global command; the keys below are live only while it is open.
  def('player.openFile', 'Play a file…', 'Media', 'App.openPlayerFile', 'Choose a video, audio file, GIF or picture and play it in the media player (no project needed)', { needs: ['unlocked'] }),
  def('player.open', 'Media Player', 'Media', 'App.openMediaPlayer', 'Open the media player with no project: open files, open from the Library, or play something recent', { needs: ['unlocked'], shortLabel: 'Player' }),
  def('player.playPause', 'Player: play / pause', 'Playback', 'MediaPlayer.actions.playPause', 'Start or pause the media player', { shortcut: 'Space', also: ['K'], local: true, needs: ['unlocked'] }),
  def('player.stop', 'Player: stop', 'Playback', 'MediaPlayer.actions.stop', 'Stop the media player and go back to the start', { shortcut: 'X', local: true, needs: ['unlocked'] }),
  def('player.next', 'Player: next item', 'Playback', 'MediaPlayer.actions.next', 'Play the next item in the player', { shortcut: 'PageDown', also: ['N'], local: true, needs: ['unlocked'] }),
  def('player.previous', 'Player: previous item', 'Playback', 'MediaPlayer.actions.previous', 'Play the previous item in the player', { shortcut: 'PageUp', also: ['P'], local: true, needs: ['unlocked'] }),
  def('player.seekBack', 'Player: back 5 seconds', 'Playback', 'MediaPlayer.actions.seek(-5)', 'Jump five seconds back', { shortcut: 'ArrowLeft', local: true, needs: ['unlocked'] }),
  def('player.seekForward', 'Player: forward 5 seconds', 'Playback', 'MediaPlayer.actions.seek(5)', 'Jump five seconds forward', { shortcut: 'ArrowRight', local: true, needs: ['unlocked'] }),
  def('player.stepBack', 'Player: previous frame', 'Playback', 'MediaPlayer.actions.step(-1)', 'Step one frame back (video)', { shortcut: ',', local: true, needs: ['unlocked'] }),
  def('player.stepForward', 'Player: next frame', 'Playback', 'MediaPlayer.actions.step(1)', 'Step one frame forward (video)', { shortcut: '.', local: true, needs: ['unlocked'] }),
  def('player.slower', 'Player: slower', 'Playback', 'MediaPlayer.actions.speed(-1)', 'Play slower', { shortcut: '[', local: true, needs: ['unlocked'] }),
  def('player.faster', 'Player: faster', 'Playback', 'MediaPlayer.actions.speed(1)', 'Play faster', { shortcut: ']', local: true, needs: ['unlocked'] }),
  def('player.mute', 'Player: mute', 'Playback', 'MediaPlayer.actions.mute', 'Mute or unmute the player', { shortcut: 'M', local: true, needs: ['unlocked'] }),
  def('player.volumeUp', 'Player: volume up', 'Playback', 'MediaPlayer.actions.volume(+)', 'Raise the player volume', { shortcut: 'ArrowUp', local: true, needs: ['unlocked'] }),
  def('player.volumeDown', 'Player: volume down', 'Playback', 'MediaPlayer.actions.volume(-)', 'Lower the player volume', { shortcut: 'ArrowDown', local: true, needs: ['unlocked'] }),
  def('player.loop', 'Player: loop', 'Playback', 'MediaPlayer.actions.loop', 'Repeat the current item', { shortcut: 'L', local: true, needs: ['unlocked'] }),
  def('player.abRepeat', 'Player: A-B repeat', 'Playback', 'MediaPlayer.actions.abRepeat', 'Repeat the marked part (In to Out, or In to the end) over and over; takes over from Loop while on', { shortcut: 'A', local: true, needs: ['unlocked'] }),
  def('player.clearMarks', 'Player: clear In / Out marks', 'Playback', 'MediaPlayer.actions.clearMarks', 'Remove the marked In and Out (this also switches A-B repeat off)', { shortcut: 'Shift+X', local: true, needs: ['unlocked'] }),
  def('player.repeatAll', 'Player: repeat all', 'Playback', 'MediaPlayer.actions.repeatAll', 'Start the queue again from the first item when the last one ends', { shortcut: 'R', local: true, needs: ['unlocked'] }),
  def('player.shuffle', 'Player: shuffle', 'Playback', 'MediaPlayer.actions.shuffle', 'Play the queue in random order, every item once per round', { shortcut: 'Shift+S', local: true, needs: ['unlocked'] }),
  def('player.queue', 'Player: queue', 'Playback', 'MediaPlayer.actions.queue', 'Show or hide the queue list: jump to an item, reorder, remove or clear', { shortcut: 'Q', local: true, needs: ['unlocked'] }),
  def('player.audioTrack', 'Player: next audio track', 'Playback', 'MediaPlayer.actions.audioTrack', 'Switch to the next audio track of the playing video (only when the file has more than one)', { shortcut: 'Shift+A', local: true, needs: ['unlocked'] }),
  def('player.subtitles', 'Player: cycle subtitles', 'Playback', 'MediaPlayer.actions.subtitles', 'Switch to the next subtitle track or file, then off (only when subtitles exist)', { shortcut: 'T', local: true, needs: ['unlocked'] }),
  def('player.normalize', 'Player: normalize volume', 'Playback', 'MediaPlayer.actions.normalize', 'Even out loud and quiet files while playing (a gain toward -16 LUFS with a limiter). Off by default; never changes the file or an export', { shortcut: 'Shift+N', local: true, needs: ['unlocked'] }),
  def('player.compare', 'Player: compare with another item', 'Playback', 'MediaPlayer.actions.compare', 'Show a second item next to the playing one, side by side or with a wipe divider, on one shared play/pause/seek. Nothing is added to a project and no file is written; press again to leave', { shortcut: 'Shift+C', local: true, needs: ['unlocked'] }),
  def('player.compareLayout', 'Player: compare layout', 'Playback', 'MediaPlayer.actions.compareLayout', 'While comparing, switch between side by side and the wipe divider (Left/Right move the divider when it is focused)', { shortcut: 'Shift+L', local: true, needs: ['unlocked'] }),
  def('player.compareAudio', 'Player: compare sound A / B', 'Playback', 'MediaPlayer.actions.compareAudio', 'While comparing, hear the other item’s sound (A is heard by default)', { shortcut: 'Shift+B', local: true, needs: ['unlocked'] }),
  def('player.fullscreen','Player: fullscreen', 'Playback', 'MediaPlayer.actions.fullscreen', 'Show the player picture full screen', { shortcut: 'F', local: true, needs: ['unlocked'] }),
  def('player.fit', 'Player: fit / fill', 'Playback', 'MediaPlayer.actions.fit', 'Switch the picture between fit and fill', { shortcut: 'V', local: true, needs: ['unlocked'] }),
  def('player.zoomIn', 'Player: zoom in', 'Playback', 'MediaPlayer.actions.zoom(1)', 'Zoom the picture in (drag to pan)', { shortcut: '+', also: ['='], local: true, needs: ['unlocked'] }),
  def('player.zoomOut', 'Player: zoom out', 'Playback', 'MediaPlayer.actions.zoom(-1)', 'Zoom the picture out', { shortcut: '-', local: true, needs: ['unlocked'] }),
  def('player.info', 'Player: media info', 'Playback', 'MediaPlayer.actions.info', 'Show or hide resolution, codec, frame rate and duration', { shortcut: 'I', local: true, needs: ['unlocked'] }),
  def('player.detach', 'Player: open in its own window', 'Playback', 'MediaPlayer.actions.detach', 'Move the player into a separate window', { local: true, needs: ['unlocked'] }),
  def('player.close', 'Player: close', 'Playback', 'MediaPlayer.actions.close', 'Close the media player', { shortcut: 'Escape', local: true, needs: ['unlocked'] }),
  // Player editing actions (MP-2): the player asks the editor, which runs them through its usual operations (one undo step each).
  def('player.markIn', 'Player: mark In', 'Playback', 'MediaPlayer.actions.markIn', 'Mark the start of a range at the current position (used by Open in Split / Trim)', { shortcut: 'Shift+I', local: true, needs: ['unlocked'] }),
  def('player.markOut', 'Player: mark Out', 'Playback', 'MediaPlayer.actions.markOut', 'Mark the end of a range at the current position (used by Open in Split / Trim)', { shortcut: 'Shift+O', local: true, needs: ['unlocked'] }),
  def('player.addToProject', 'Player: add to project', 'Media', 'MediaPlayer.actions.addToProject', 'Add the shown item to the open project (one undo step)', { local: true, needs: ['unlocked'] }),
  def('player.assignToPanel', 'Player: assign to selected panel', 'Media', 'MediaPlayer.actions.assignToPanel', 'Give the shown item to the panel of the selected timeline clip: this clip, this scene or the whole panel', { local: true, needs: ['unlocked'] }),
  def('player.openInSplit', 'Player: open in Split / Trim', 'Media', 'MediaPlayer.actions.openInSplit', 'Open the shown video or sound in Split / Trim, with the marked In/Out range if there is one', { local: true, needs: ['unlocked'] }),
  def('player.sendRange', 'Player: send marked range to timeline', 'Media', 'MediaPlayer.actions.sendRange', 'Add the marked In/Out range of the shown video or sound to the timeline as one clip (one undo step; the file is not changed)', { local: true, needs: ['unlocked'] }),
  def('player.captureFrame', 'Player: capture frame', 'Media', 'MediaPlayer.actions.captureFrame', 'Keep the shown frame as the captured picture (used for Library thumbnails)', { shortcut: 'C', local: true, needs: ['unlocked'] }),
  def('player.setThumbnail', 'Player: set as thumbnail', 'Media', 'MediaPlayer.actions.setThumbnail', 'Use the shown frame as this Library item’s thumbnail (the file itself is not changed)', { local: true, needs: ['unlocked'] }),
  def('player.addToLibrary', 'Player: add to Library', 'Media', 'MediaPlayer.actions.addToLibrary', 'Add the shown file to the Library (linked, not copied; the file is not changed)', { local: true, needs: ['unlocked'] }),
  def('player.showInLibrary', 'Player: show in Library', 'Media', 'MediaPlayer.actions.showInLibrary', 'Go to the shown item in the Library', { local: true, needs: ['unlocked'] }),
  def('player.showInProjectMedia', 'Player: show in Project Media', 'Media', 'MediaPlayer.actions.showInProjectMedia', 'Go to the shown item in the project’s media list', { local: true, needs: ['unlocked'] }),
  def('player.properties', 'Player: media properties', 'Media', 'MediaPlayer.actions.properties', 'Show the file’s name, size, format, resolution, codecs and duration', { local: true, needs: ['unlocked'] })
]

const BY_ID: ReadonlyMap<string, CommandDef> = new Map(COMMANDS.map((c) => [c.id, c]))

export function commandById(id: string): CommandDef | undefined {
  return BY_ID.get(id)
}

/** Label for tabs, pills and toolbars: `shortLabel` when set, otherwise `label`. */
export function commandCompactLabel(id: string): string | undefined {
  const c = BY_ID.get(id)
  return c ? (c.shortLabel ?? c.label) : undefined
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
  /** The window's workspace mode (Video / Music / Combined Studio, SH-2). Unset: video. */
  studio?: 'video' | 'music' | 'combined'
  /** At least one timeline item is selected. */
  clipSelected?: boolean
  /** The `musicStudio` feature flag. Unset: off, so every `music-studio` command is hidden. */
  musicStudio?: boolean
  /** The dev `liveStudio` flag. Unset: off, so every `live-studio` command is hidden. */
  liveStudio?: boolean
  /** The dev `imageStudio` flag. Unset: off, so every `image-studio` command is hidden. */
  imageStudio?: boolean
  /** Freeze/Bounce state of the piano roll (DAW-D16b): an unfrozen instrument track is open, a bounce is being made, it is real time. */
  instrumentBounce?: { trackOpen: boolean; busy: boolean; realtime: boolean }
  /** The audio engine is ready. Unset = not known by this context, so the `audio-engine` need counts as met. */
  audioEngineReady?: boolean
  /** One MIDI/instrument track is selected and no take is recording. Unset = not known, so `music-record-target` counts as met. */
  musicRecordable?: boolean
  /** Labs `labs.inputPresets` is on. Unset = off, so `labs:input-presets` commands are hidden. */
  inputPresets?: boolean
  /** Labs `labs.pictureModulation` is on. Unset = off, so `labs:picture-modulation` commands are hidden. */
  pictureModulation?: boolean
  capabilities:{ assistant: boolean; aiModels: boolean }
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

/** True when an unmet requirement means the command is not offered at all (hidden rather than disabled). */
function needHidesCommand(need: NeedKey, ctx: CommandContext): boolean {
  switch (need) {
    case 'unlocked': return ctx.locked
    case 'music-studio': return !ctx.musicStudio
    case 'studio:music+combined':
      // Music editing / Mix as WAV: flag on and this window is Music or Music Video (not Video-only or pages).
      return !ctx.musicStudio || (ctx.studio !== 'music' && ctx.studio !== 'combined')
    case 'studio:combined':
      // Music Video–only surfaces (REACH-04 lyrics): flag on and this window is Combined.
      return !ctx.musicStudio || ctx.studio !== 'combined'
    case 'studio:not-music':
      // Video Media imports and View › Montage: not offered in Music Studio (no video project media there).
      return ctx.studio === 'music'
    case 'live-studio': return !ctx.liveStudio
    case 'image-studio': return !ctx.imageStudio
    case 'labs:input-presets': return !ctx.inputPresets
    case 'labs:picture-modulation': return !ctx.pictureModulation
    case 'project-locked': return !ctx.projectLocked
    case 'project-protected': return ctx.projectLocked || !ctx.projectProtected
    case 'project-unprotected': return ctx.projectLocked || ctx.projectProtected
    case 'project-secured': return !ctx.projectProtected && !ctx.projectEncrypted
    // Video commands follow the workspace: not offered in Music Studio, where there is no montage to act on.
    case 'workspace:montage': return ctx.workspace !== 'montage' || ctx.studio === 'music'
    default: return false
  }
}

/** The short reason a requirement disables (but does not hide) a command, or undefined when it is met. */
function needDisabledReason(need: NeedKey, ctx: CommandContext): string | undefined {
  switch (need) {
    case 'project-writable': return ctx.projectLocked ? 'The project is locked' : undefined
    case 'selection:clip': return ctx.clipSelected ? undefined : 'Select an item on the timeline first'
    case 'instrument-track':
      if (!ctx.instrumentBounce?.trackOpen) return 'Open an instrument track in the piano roll first'
      return ctx.instrumentBounce.busy ? 'Audio is being made for this track' : undefined
    case 'bounce-realtime': return ctx.instrumentBounce?.busy && ctx.instrumentBounce.realtime ? undefined : 'No real-time bounce is running'
    case 'audio-engine': return ctx.audioEngineReady === false ? 'The audio engine is not ready' : undefined
    case 'music-record-target': return ctx.musicRecordable === false ? 'Select one MIDI or instrument track to record' : undefined
    case 'windows-open': return ctx.windowsOpen ? undefined : 'No pop-out windows are open'
    default: return undefined
  }
}

export function commandState(c: CommandDef, ctx: CommandContext): CommandState {
  const hidden: CommandState = { visible: false, enabled: false }
  if (c.permission && !ctx.capabilities[c.permission]) return hidden
  let why: string | undefined
  for (const need of c.needs ?? []) {
    if (needHidesCommand(need, ctx)) return hidden
    // The first unmet requirement is the reason shown.
    if (why === undefined) why = needDisabledReason(need, ctx)
  }
  const out: CommandState = { visible: true, enabled: why === undefined }
  if (why) out.why = why
  const checked = ctx.checked?.[c.id]
  if (checked !== undefined) out.checked = checked
  return out
}

export interface ShortcutRow {
  id: string
  label: string
  /** Formatted for the platform, e.g. ["Ctrl+Y", "Ctrl+Shift+Z"]. */
  keys: string[]
}

/** Help > Keyboard shortcuts: every command that has an accelerator, grouped by category, from the static table only. */
export function shortcutGroups(platform: AccPlatform, list: readonly CommandDef[] = COMMANDS): { category: CommandCategory; rows: ShortcutRow[] }[] {
  const groups = new Map<CommandCategory, ShortcutRow[]>()
  for (const c of list) {
    const keys: string[] = []
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      const acc = text === undefined ? null : parseAccelerator(text)
      if (acc) keys.push(formatAccelerator(acc, platform))
    }
    if (!keys.length) continue
    const rows = groups.get(c.category) ?? []
    rows.push({ id: c.id, label: c.label, keys })
    groups.set(c.category, rows)
  }
  return [...groups].map(([category, rows]) => ({ category, rows }))
}

/** Problems in the static table (empty when sound): duplicate ids, bad accelerators, global accelerator collisions. */
export function validateCommands(list: readonly CommandDef[] = COMMANDS): string[] {
  const problems: string[] = []
  const ids = new Set<string>()
  const keys = new Map<string, { id: string; scope: ShortcutScope }[]>()
  for (const c of list) {
    if (c.scope === 'piano' && !c.local) problems.push(`${c.id}: piano keys must stay component-local`)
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
      // Component-local keys are the component's business, unless they declare a workspace scope (then they are checked too).
      if (c.local && !c.scope) continue
      const scope = c.scope ?? 'global'
      const k = acceleratorId(acc)
      const seen = keys.get(k) ?? []
      // Same scope collides; a global key collides with every scope; video vs music may repeat (Combined resolves by focus).
      for (const o of seen) if (o.scope === scope || o.scope === 'global' || scope === 'global') problems.push(`${c.id} and ${o.id} share ${text}`)
      keys.set(k, [...seen, { id: c.id, scope }])
    }
  }
  return problems
}
