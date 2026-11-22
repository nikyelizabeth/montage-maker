/**
 * The app's windows and what each may do (D3 plan §1). Pure logic, no Electron import, so it is unit-tested:
 * `ipcGuard.ts` is the only file that connects it to `ipcMain` and `BrowserWindow`.
 *
 * Roles: the `editor` (main window, the one authoritative editor), `workspace` and `monitor` views
 * (D3.3 to D3.5, not created yet) and the hidden `worker` that draws text. A web contents that was not
 * registered here, a sub-frame, or a page that is not the app's own is never trusted.
 */

export type WindowRole = 'editor' | 'workspace' | 'monitor' | 'player' | 'pictureOutput' | 'worker'

/** Who receives a message the main process sends. Anything not listed is `editor` only (fails closed). */
export type Delivery = 'editor' | 'all' | 'views' | 'shared'

/** Messages to windows (`webContents.send`). `all` = the editor and every view; never the hidden worker. */
export const DELIVERY: Readonly<Record<string, Delivery>> = {
  'updates:changed': 'all',
  'library:changed': 'all',
  'library:locked': 'all',
  'security:changed': 'all',
  'preview:proxy': 'all',
  'jobs:changed': 'all',
  'perf:changed': 'all',
  'bench:progress': 'all',
  // Theme and accent (UI-1): every window follows the editor's choice.
  'appearance:changed': 'all',
  // Model download progress: the Storage dialog lives in the editor.
  'models:progress': 'editor',
  // Optional sound-pack jobs (REACH-03): Loop browser / future manager live in the editor.
  'soundPacks:progress': 'editor',
  'soundPacks:done': 'editor',
  // Automatic sorting (S2): the Library view and its undo bar live in the editor.
  'library:sorted': 'editor',
  'project:locked': 'all',
  'power:suspend': 'all',
  'power:resume': 'all',
  // Replication (D3.3): the editor publishes to the views; a view's request reaches the editor alone.
  'replica:message': 'views',
  'replica:views': 'editor',
  'replica:resync': 'editor',
  'replica:intent': 'editor',
  'replica:result': 'views',
  // Shared UI state (D3.6): selection, clock, presets, jobs go to the editor's pop-outs; a view's intent reaches the editor alone.
  'ui:message': 'views',
  'ui:intent': 'editor',
  // Which panels are in windows: the editor's docked slots show a placeholder for them (D3.4).
  'workspace:state': 'editor',
  // Fullscreen/maximized/focused of the editor window (booleans), for the header.
  'window:state': 'editor',
  // Panel monitors (D3.5): the editor's clock and media urls go to the views; which monitors are open goes to the editor.
  'monitor:message': 'views',
  'monitor:state': 'editor',
  // The Browser (D4): pages live in the editor window only; a view window never sees tabs or bookmarks.
  'browser:state': 'editor',
  // A right-click menu choice that needs the Browser panel (a destination or conversion dialog, a message) goes to the same window.
  'browser:menu': 'editor',
  // Music transport and engine state (DAW-C10): the editor and the view windows, never the player. Payloads are positions and device
  // names only; arrangement content reaches views through the replica path (closed first on lock). Rec status/notice, meters stay editor-only.
  'audio:transportState': 'shared',
  'audio:state': 'shared',
  // Only the editor holds the project and writes autosaves.
  'project:loaded': 'editor',
  'project:flush': 'editor',
  // DAW-E5a: which plugin editors are open (keys, state, bounds) goes to the editor alone, never a view or the player.
  'plugins:editors': 'editor',
  // ST6c: timecode chase steps (locate/play/stop + speed ratio, numbers only) go to the window that owns the transport: the editor.
  'timecodeSync:step': 'editor',
  // Picture output (Phase 1a): open state to the editor; clock/config go via sendTo the picture window only.
  'pictureOutput:state': 'editor',
  'pictureOutput:displayGone': 'editor',
  // CAP-schedule: timer fire so the editor can attach MediaRecorder after main starts the session.
  'capture:schedule-fire': 'editor',
  // BC-chat-alerts: sanitized chat events for the Live workspace's Chat and alerts panel.
  // BC-chat-alerts: sanitized chat events stay in the Live editor window only (never a view/player).
  'live:chat-event': 'editor',
  'live:schedule-fire': 'editor'
}

export const deliveryOf = (channel: string): Delivery => DELIVERY[channel] ?? 'editor'

/**
 * Channels a view may invoke. Empty until the views exist: D3.3 to D3.5 add the read-only ones they need
 * (library and jobs reads, preview events, intents, lock). Mutating channels (`session:*`, `project:save*`,
 * `security:set*`) are editor-only and must never be listed here.
 */
/**
 * D3.6: what the panels in pop-out windows read and ask for through the main process. Reads, file/folder pickers (their
 * dialogs open over the editor), and the job controls of the Jobs panel. Nothing here changes the project (the editor
 * is the only window that does) or the app's settings, the Library, keys or protection.
 */
export const VIEW_READ_INVOKE: readonly string[] = [
  'media:thumbnail',
  'media:pickFiles',
  'media:pickFolder',
  'preview:peekProxy',
  'layers:probe',
  'fonts:pick',
  'fonts:read',
  'text:openScript',
  'export:targets',
  'estimate:run',
  'perf:hardware',
  'perf:preview',
  'perf:status',
  'shell:openPath',
  'shell:showItem',
  'library:playing',
  'library:snapshot',
  'jobs:list',
  'jobs:problems',
  'jobs:outputs',
  'jobs:pause',
  'jobs:resume',
  'jobs:cancel',
  'jobs:retry',
  'jobs:remove',
  'jobs:removeMany',
  'jobs:archive',
  'jobs:archiveAllFinished',
  'jobs:clearArchive',
  'jobs:deletePlan',
  'jobs:deleteOutputs',
  'jobs:continueOnCpu',
  'jobs:changeOutputDir'
]

// The Browser's pop-out window drives it; browser.ts also checks the sender is the window that hosts it.
// DAW-C10: `audio:transport` is the only audio invoke a view has. Its validator accepts play, stop, locate and loop only (pinned by a test);
// `audio:transportReports`, `audio:rec:*`, `audio:playback:*`, open/close/devices and the rest stay editor-only.
export const VIEW_AUDIO_INVOKE: readonly string[] = ['audio:transport']
export const VIEW_INVOKE: ReadonlySet<string> = new Set<string>(['browser:get', 'browser:do', 'browser:bounds', 'browser:overlay', 'appearance:get', ...VIEW_READ_INVOKE, ...VIEW_AUDIO_INVOKE])

/** Messages (`ipcRenderer.send`) the hidden text worker may send. It may invoke nothing. */
export const WORKER_SEND: ReadonlySet<string> = new Set(['text:ready', 'text:done', 'overlay:done'])

/** Messages a view may send: a request for a snapshot, and edit/undo/redo intents (the editor decides; D3.3b). */
export const VIEW_SEND: ReadonlySet<string> = new Set(['replica:request', 'replica:intent', 'ui:intent', 'ui:focusEditor'])

/**
 * The detached media player (MP-1) plays one queue of files. It may fetch that queue, read the theme, look for an existing
 * preview copy and probe the file it plays. It cannot read or change the project, the Library, keys or settings. Its editing
 * actions (MP-2) are requests: `player:act` is validated by main and forwarded to the editor window, which does the work.
 */
export const PLAYER_INVOKE: ReadonlySet<string> = new Set(['player:take', 'player:probe', 'player:sync', 'player:act', 'player:tracks', 'player:audioTrack', 'player:loudness', 'player:loudnessCancel', 'player:resetWindow', 'player:subtitle', 'appearance:get', 'preview:peekProxy'])

/**
 * Picture output sink (Phase 1a): read theme + its own take/state only. No project, Library, settings write, or transport control.
 */
export const PICTURE_OUTPUT_INVOKE: ReadonlySet<string> = new Set(['pictureOutput:take', 'appearance:get'])

/**
 * DAW-CARRY-5b: invokes a `workspace` window may use only while main's own registry says it shows one of these panels
 * (`panelOfSender`, never what the window claims). The Arrangement pop-out draws clip waveforms from the same peaks path as
 * the editor; the handler re-checks the media reference, protected peaks stay in the area's encrypted store, and a locked
 * area fails. Monitors and players never get these; an unknown panel (no resolver, closed window) is refused.
 */
export const VIEW_PANEL_INVOKE: Readonly<Record<string, readonly string[]>> = {
  'audio:playback:peaks': ['arrangement']
}

export function mayInvoke(role: WindowRole | undefined, channel: string, panel?: string | null): boolean {
  if (role === 'editor') return true
  if (role === 'workspace' && Object.hasOwn(VIEW_PANEL_INVOKE, channel)) return !!panel && VIEW_PANEL_INVOKE[channel]!.includes(panel)
  if (role === 'workspace' || role === 'monitor') return VIEW_INVOKE.has(channel)
  if (role === 'player') return PLAYER_INVOKE.has(channel)
  if (role === 'pictureOutput') return PICTURE_OUTPUT_INVOKE.has(channel)
  return false
}

export function maySend(role: WindowRole | undefined, channel: string): boolean {
  if (role === 'editor') return true
  if (role === 'worker') return WORKER_SEND.has(channel)
  if (role === 'workspace') return VIEW_SEND.has(channel)
  // A monitor only reads: it may ask for a snapshot, never send an edit intent.
  if (role === 'monitor') return channel === 'replica:request'
  // Picture output is receive-only (clock/config via main sendTo).
  if (role === 'pictureOutput') return false
  return false
}

/** A page that is the app's own renderer: the dev server's origin, or the packaged `renderer/index.html`. */
export function isAppUrl(url: string, devUrl?: string): boolean {
  if (devUrl) {
    try {
      return new URL(url).origin === new URL(devUrl).origin
    } catch {
      return false
    }
  }
  try {
    const u = new URL(url)
    return u.protocol === 'file:' && /\/renderer\/index\.html$/i.test(decodeURIComponent(u.pathname))
  } catch {
    return false
  }
}

/** What the guard knows about one IPC message's sender. */
export interface Sender {
  /** `event.sender.id` */
  id: number
  /** `event.senderFrame === event.sender.mainFrame` */
  topFrame: boolean
  /** `event.senderFrame.url` */
  url: string
}

export class WindowRegistry<W> {
  private readonly byId = new Map<number, { role: WindowRole; win: W }>()

  /** Register before the window loads anything, so its first message already has a role. */
  register(id: number, role: WindowRole, win: W): void {
    if (role === 'editor' && this.editorId() !== null) throw new Error('There is already an editor window.')
    this.byId.set(id, { role, win })
  }

  unregister(id: number): void {
    this.byId.delete(id)
  }

  roleOf(id: number): WindowRole | undefined {
    return this.byId.get(id)?.role
  }

  editorId(): number | null {
    for (const [id, e] of this.byId) if (e.role === 'editor') return id
    return null
  }

  windows(role?: WindowRole): W[] {
    return [...this.byId.values()].filter((e) => !role || e.role === role).map((e) => e.win)
  }

  /** Windows that get a message with this delivery (the editor first, unless it is for the views only). */
  targets(delivery: Delivery): W[] {
    const out: W[] = []
    if (delivery !== 'views') for (const e of this.byId.values()) if (e.role === 'editor') out.push(e.win)
    if (delivery === 'all' || delivery === 'views' || delivery === 'shared') for (const e of this.byId.values()) if (e.role === 'workspace' || e.role === 'monitor') out.push(e.win)
    // The player follows the theme and the lock messages, and nothing else.
    if (delivery === 'all') for (const e of this.byId.values()) if (e.role === 'player') out.push(e.win)
    // Picture output follows theme/lock (all) and audio transport (shared) for late-bind frame pick.
    if (delivery === 'all' || delivery === 'shared') for (const e of this.byId.values()) if (e.role === 'pictureOutput') out.push(e.win)
    return out
  }

  /** Every window except the editor (closed first when the editor goes; plan §3 "Shutdown"). */
  others(): W[] {
    return [...this.byId.values()].filter((e) => e.role !== 'editor').map((e) => e.win)
  }

  /** The reason a message must be refused, or null. */
  refusal(s: Sender, channel: string, kind: 'invoke' | 'send', devUrl?: string): string | null {
    const role = this.roleOf(s.id)
    if (!role) return 'unknown window'
    if (!s.topFrame) return 'not the top frame'
    if (!isAppUrl(s.url, devUrl)) return 'not the app page'
    // The panel is looked up only for a vetted workspace sender and a panel-scoped channel, at call time (a closed window is null).
    const panel = kind === 'invoke' && role === 'workspace' && Object.hasOwn(VIEW_PANEL_INVOKE, channel) ? (this.panelOf?.(s.id) ?? null) : null
    const ok = kind === 'invoke' ? mayInvoke(role, channel, panel) : maySend(role, channel)
    return ok ? null : `${role} may not ${kind} ${channel}`
  }

  private panelOf: ((id: number) => string | null) | null = null

  /** DAW-CARRY-5b: how the guard learns which panel a workspace window shows (`workspaceWindows.panelOfSender`). */
  setPanelResolver(fn: ((id: number) => string | null) | null): void {
    this.panelOf = fn
  }
}

/** Display geometry used by test-window placement (no Electron import). */
export type DisplayRect = { x: number; y: number; width: number; height: number }

/**
 * Prefer a secondary monitor's work area; else the bottom-right of the primary work area.
 * Keeps the requested content size (clamped to the work area) so screenshot dimensions stay exact.
 */
export function testWindowPlacement(
  content: { width: number; height: number },
  displays: readonly { bounds: DisplayRect; workArea: DisplayRect; primary: boolean }[]
): { x: number; y: number } {
  if (!displays.length) return { x: 0, y: 0 }
  const secondary = displays.find((d) => !d.primary)
  const target = secondary?.workArea ?? displays.find((d) => d.primary)?.workArea ?? displays[0]!.workArea
  const w = Math.min(Math.max(1, content.width), target.width)
  const h = Math.min(Math.max(1, content.height), target.height)
  if (secondary) return { x: target.x, y: target.y }
  return { x: target.x + Math.max(0, target.width - w), y: target.y + Math.max(0, target.height - h) }
}
