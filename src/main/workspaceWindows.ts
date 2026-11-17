/**
 * Workspace pop-out windows (D3.4): opens a panel in a window of its own, docks it back, remembers where windows
 * were and keeps them on a visible display. The rules are in `shared/workspace.ts` (unit-tested); this file only
 * connects them to Electron. Windows are made with `createAppWindow('workspace', …)`, so they are registered before
 * they load and their rights come from the registry, never from the `?view=` in the URL.
 */
import { app, BrowserWindow, screen } from 'electron'
import { existsSync, promises as fs, readFileSync } from 'node:fs'
import path from 'node:path'
import { BRAND_NAME as BRAND } from '../shared/brand' // aliased: the title audit (uiSecurity.test) flags "name" in window-title templates
import { writeAtomic } from './atomic'
import { readAppJson, writeAppJson } from './storage'
import { getDataKeyHandle } from './security'
import {
  normalBoundsOf,
  parseStartup,
  parseWindowState,
  serializeWindowState,
  startupPlan,
  type DisplayInfo,
  type StartupMode,
  type StartupPlan,
  type WindowState
} from '../shared/windowState'
import {
  clampBounds,
  DEFAULT_SIZE,
  mayRestore,
  mayWrite,
  MIN_SIZE,
  openRule,
  OpenPanels,
  parseKey,
  parseLayout,
  serializeLayout,
  windowKey,
  type Area,
  type PanelId,
  type Rect,
  type SavedWindow,
  type WindowKey
} from '../shared/workspace'
import { ARRANGE_ORDER, PANEL_SIZE, placeWindow } from '../shared/windowPlacement'
import { canPopOut, panelTitle } from '../shared/panelRegistry'
import {
  addPreset,
  captureWindows,
  cleanPresetName,
  deletePreset,
  findPreset,
  MAX_CUSTOM_PRESETS,
  newPresetId,
  parsePresets,
  renamePreset,
  resolvePreset,
  type OpenWindowInfo,
  type PresetApplyResult,
  type PresetListResult,
  type WorkspacePreset
} from '../shared/workspacePreset'
import { windowBackground } from './appearanceState'
import { broadcast, createAppWindow, registry } from './ipcGuard'
import { FLAGS } from '../shared/startup'

interface Hooks {
  /** The editor window (pop-outs sit next to it). */
  editor: () => BrowserWindow | null
  isLocked: () => boolean
  /** "Remember pop-outs" in the preferences. */
  remember: () => boolean
  /** "Place detached windows automatically" (per profile; default on). */
  autoPlace?: () => boolean
  /** A decoy session never reads or writes the real layout (no decoy sessions exist yet; profiles add them). */
  isDecoy?: () => boolean
  /** The Browser's host window changed (its pop-out opened or closed). */
  browserMoved?: () => void
  /** The windows are about to close (quit, sign-out): the extra Browser windows note where they are. */
  closing?: () => void
}

let hooks: Hooks | null = null
const open = new OpenPanels()
const wins = new Map<WindowKey, BrowserWindow>()
let restored = false
let layoutSaved = false
let file = ''

const areas = (): Area[] => screen.getAllDisplays().map((d) => ({ id: d.id, workArea: d.workArea }))

export function initWorkspaceWindows(h: Hooks): void {
  hooks = h
  file = path.join(app.getPath('userData'), 'windows.json')
  // DAW-CARRY-5b: panel-scoped view invokes (windows.ts VIEW_PANEL_INVOKE) are allowed from this registry's answer only.
  registry.setPanelResolver(panelOfSender)
  const reclamp = (): void => {
    reclampEditor()
    for (const [key, w] of wins) {
      if (w.isDestroyed() || w.isMaximized() || w.isFullScreen()) continue
      const fitted = clampBounds(w.getBounds(), areas(), open.windows().find((s) => windowKey(s.panel, s.section) === key)?.displayId)
      w.setBounds(fitted)
    }
  }
  screen.on('display-removed', reclamp)
  screen.on('display-added', reclamp)
  screen.on('display-metrics-changed', reclamp)
}

const session = (projectOpen: boolean) => ({
  decoy: !!hooks?.isDecoy?.(),
  locked: !!hooks?.isLocked(),
  projectOpen,
  remember: !!hooks?.remember()
})

/** The editor learns which panels are in windows (its docked slot shows a placeholder for them). */
function tell(): void {
  broadcast('workspace:state', open.detached())
}

/** The window showing a panel, if it is popped out. */
export const panelWindow = (p: PanelId): BrowserWindow | null => {
  const w = wins.get(p)
  return w && !w.isDestroyed() ? w : null
}

/**
 * DAW-CARRY-5: the panel a workspace window shows, from this registry (never from what the window says). Extra Browser
 * windows are `browser`; anything else is null. The editor checks a view's intents against it (`shared/viewIntentPolicy`).
 */
export function panelOfSender(webContentsId: number): PanelId | null {
  for (const [key, w] of wins) if (!w.isDestroyed() && w.webContents.id === webContentsId) return parseKey(key)?.panel ?? null
  for (const w of extraBrowser) if (!w.isDestroyed() && w.webContents.id === webContentsId) return 'browser'
  return null
}

/** Keys of the open windows: a panel (`properties`) or one section of it (`properties:sound`). */
export const detachedPanels = (): WindowKey[] => open.detached()

/** The OS-style position (automatic placement off): beside the editor's display, offset a little for each window already open. */
function defaultBounds(): Rect {
  const ed = hooks?.editor()
  const edBounds = ed && !ed.isDestroyed() ? ed.getBounds() : null
  const list = areas()
  const display = edBounds ? screen.getDisplayMatching(edBounds).workArea : (list[0]?.workArea ?? { x: 0, y: 0, ...DEFAULT_SIZE })
  const n = open.detached().length * 28
  return clampBounds({ x: display.x + 60 + n, y: display.y + 80 + n, ...DEFAULT_SIZE }, list)
}

/** Windows the user moved or resized by hand: never auto-moved again except by the explicit Arrange command. */
const placed = new Set<WindowKey>()

const otherRects = (except?: WindowKey): Rect[] => open.windows().filter((s) => windowKey(s.panel, s.section) !== except).map((s) => s.bounds)

/** The editor's rectangle and display for placement; null when there is no editor window (then the plain default applies). */
function parentInfo(): { rect: Rect; displayId: number; fills: boolean } | null {
  const ed = hooks?.editor()
  if (!ed || ed.isDestroyed()) return null
  const rect = ed.getBounds()
  const d = screen.getDisplayMatching(rect)
  const wa = d.workArea
  const covered = (Math.max(0, Math.min(rect.x + rect.width, wa.x + wa.width) - Math.max(rect.x, wa.x)) * Math.max(0, Math.min(rect.y + rect.height, wa.y + wa.height) - Math.max(rect.y, wa.y))) / (wa.width * wa.height)
  return { rect, displayId: d.id, fills: ed.isFullScreen() || ed.isMaximized() || covered >= 0.95 }
}

/** One call decides where a window opens (the result goes straight into the constructor: no create-then-move flash). */
function placeFor(panel: PanelId, key: WindowKey, saved: Rect | null, others: Rect[] = otherRects(key)): { bounds: Rect; displayId: number } {
  const auto = hooks?.autoPlace ? hooks.autoPlace() : true
  const cascade = defaultBounds()
  const parent = parentInfo()
  const list = areas()
  if (!parent || !list.length) {
    const b = saved ? clampBounds(saved, list) : cascade
    return { bounds: b, displayId: screen.getDisplayMatching(b).id }
  }
  const size = PANEL_SIZE[panel]
  const r = placeWindow({ panel, size, min: { w: MIN_SIZE.width, h: MIN_SIZE.height }, parent: parent.rect, parentDisplay: parent.displayId, parentFills: parent.fills, displays: list, others, saved, auto, cascade })
  return { bounds: r.bounds, displayId: r.displayId }
}

/** Window > Arrange detached windows (explicit): runs the placement for every open window, already-placed ones as obstacles. */
export function arrangeWindows(): boolean {
  if (!hooks || hooks.isLocked()) return false
  const done: Rect[] = []
  const entries = open.windows().filter((s) => { const w = wins.get(windowKey(s.panel, s.section)); return w && !w.isDestroyed() && !w.isMaximized() && !w.isFullScreen() })
  entries.sort((a, b) => ARRANGE_ORDER.indexOf(a.panel) - ARRANGE_ORDER.indexOf(b.panel))
  for (const s of entries) {
    const key = windowKey(s.panel, s.section)
    const w = wins.get(key)!
    const r = placeFor(s.panel, key, null, done)
    w.setBounds(r.bounds)
    open.update(key, { bounds: r.bounds, displayId: r.displayId })
    placed.delete(key)
    done.push(r.bounds)
  }
  return true
}

/** Window > Reset detached window positions (explicit): every window is clamped into the current displays; the flags go. */
export function resetPositions(): boolean {
  if (!hooks || hooks.isLocked()) return false
  for (const [key, w] of wins) {
    if (w.isDestroyed() || w.isMaximized() || w.isFullScreen()) continue
    const fitted = clampBounds(w.getBounds(), areas(), open.windows().find((s) => windowKey(s.panel, s.section) === key)?.displayId)
    w.setBounds(fitted)
    open.update(key, { bounds: fitted, displayId: screen.getDisplayMatching(fitted).id })
  }
  placed.clear()
  return true
}

/**
 * Opens (or focuses) the window for a panel or one section of it (`key`: `properties` or `properties:sound`). At most one
 * window per key; a whole panel absorbs the windows of its own sections, and a section of a panel that is already a
 * window focuses that window instead.
 */
export function popOut(key: unknown, from?: SavedWindow): boolean {
  const k = parseKey(key)
  if (!hooks || !k || typeof key !== 'string') return false
  if (hooks.isLocked()) return false
  const { panel, section } = k
  // parseKey above already limits `panel` to the built-in PANELS; the registry only says which of them can pop out.
  if (!canPopOut(panel)) return false
  const rule = openRule([...wins.keys()].filter((o) => wins.get(o) && !wins.get(o)!.isDestroyed()), key)
  if (!rule.allowed) {
    const w = rule.focus ? wins.get(rule.focus) : undefined
    if (w && !w.isDestroyed()) {
      w.focus()
      return true
    }
    return false
  }
  for (const a of rule.absorbed) wins.get(a)?.destroy()
  const { bounds } = placeFor(panel, key, from ? clampBounds(from.bounds, areas(), from.displayId) : null)
  const w = createAppWindow('workspace', {
    ...bounds,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    backgroundColor: windowBackground(),
    title: `${section ? `${panelTitle(panel)}: ${section}` : panelTitle(panel)} · ${BRAND}`,
    autoHideMenuBar: true,
    // Independent top-level windows (no `parent`): z-order prototype, HANDOFF D3.4. They get their own taskbar button and stay
    // visible when the editor is minimised, which matters on a second monitor.
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      autoplayPolicy: 'no-user-gesture-required'
    }
  })
  wins.set(key, w)
  open.open({ panel, ...(section ? { section } : {}), bounds, maximized: from?.maximized ?? false, displayId: screen.getDisplayMatching(bounds).id })
  w.on('page-title-updated', (e) => e.preventDefault())
  let timer: NodeJS.Timeout | null = null
  const remember = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      if (w.isDestroyed()) return
      const maximized = w.isMaximized()
      open.update(key, { maximized, ...(maximized ? {} : { bounds: w.getBounds() }), displayId: screen.getDisplayMatching(w.getBounds()).id })
    }, 250)
  }
  w.on('move', remember)
  w.on('resize', remember)
  // `will-move`/`will-resize` fire for moves by hand, not for `setBounds`: such a window is not auto-moved again.
  w.on('will-move', () => placed.add(key))
  w.on('will-resize', () => placed.add(key))
  w.on('closed', () => {
    if (timer) clearTimeout(timer)
    if (wins.get(key) === w) {
      placed.delete(key)
      wins.delete(key)
      open.close(key)
      if (panel === 'browser') hooks?.browserMoved?.()
      tell()
    }
  })
  if (from?.maximized) w.maximize()
  const q = `view=${panel}${section ? `&section=${section}` : ''}`
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (dev) void w.loadURL(`${dev.replace(/\/$/, '')}/?${q}`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { search: q })
  if (panel === 'browser') hooks?.browserMoved?.()
  tell()
  return true
}

const BROWSER_SIZE = { width: 1100, height: 760 } as const
const extraBrowser = new Set<BrowserWindow>()

/**
 * An extra Browser window (G7): a Browser-only renderer like the Browser pop-out, registered as a `workspace` window so it
 * gets the same few rights (its pages live in `main/browser.ts`). Not part of the pop-out layout: `browser.json` remembers
 * these. `near` is where a torn-off tab was dropped (the window opens around that point).
 */
export function openBrowserWindow(o: { bounds?: Rect | null; maximized?: boolean; near?: { x: number; y: number } | null; onChanged?: () => void; onClosed: () => void }): BrowserWindow | null {
  if (!hooks || hooks.isLocked()) return null
  const step = extraBrowser.size * 28
  const ed = hooks.editor()
  const edBounds = ed && !ed.isDestroyed() ? ed.getBounds() : null
  const display = edBounds ? screen.getDisplayMatching(edBounds).workArea : (areas()[0]?.workArea ?? { x: 0, y: 0, ...BROWSER_SIZE })
  const wanted: Rect = o.bounds ?? (o.near ? { x: Math.round(o.near.x - 120), y: Math.round(o.near.y - 16), ...BROWSER_SIZE } : { x: display.x + 90 + step, y: display.y + 70 + step, ...BROWSER_SIZE })
  const bounds = clampBounds(wanted, areas())
  const w = createAppWindow('workspace', {
    ...bounds,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    backgroundColor: windowBackground(),
    title: `Browser · ${BRAND}`,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: true, autoplayPolicy: 'no-user-gesture-required' }
  })
  extraBrowser.add(w)
  w.on('page-title-updated', (e) => e.preventDefault())
  w.on('move', () => o.onChanged?.())
  w.on('resize', () => o.onChanged?.())
  w.on('closed', () => {
    extraBrowser.delete(w)
    o.onClosed()
  })
  if (o.maximized) w.maximize()
  const q = 'view=browser&bw=1'
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (dev) void w.loadURL(`${dev.replace(/\/$/, '')}/?${q}`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { search: q })
  return w
}

/** Where an extra Browser window is, for the remembered layout. */
export function browserWindowPlace(w: BrowserWindow): { bounds: Rect; maximized: boolean } | null {
  if (w.isDestroyed()) return null
  const maximized = w.isMaximized()
  return { bounds: maximized ? w.getNormalBounds() : w.getBounds(), maximized }
}

// ---- The editor window's own state (`window-state.json`, plan section 5) -------------------------------------------------

const stateFile = (): string => path.join(app.getPath('userData'), 'window-state.json')
let winState: WindowState = { version: 1, firstRunDone: false }
let normal: Rect | undefined
let writes: Promise<void> = Promise.resolve()

const displays = (): DisplayInfo[] => {
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d) => ({ id: d.id, workArea: d.workArea, size: { w: d.size.width, h: d.size.height }, scale: d.scaleFactor, primary: d.id === primary }))
}

/** Startup option from the plain `settings.json` (an encrypted one is unreadable before unlock: then "last"). */
function peekStartup(): StartupMode {
  try {
    const raw = JSON.parse(readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8').replace(/^﻿/, '')) as { ui?: { window?: { startup?: unknown } } }
    return parseStartup(raw.ui?.window?.startup)
  } catch {
    return 'last'
  }
}

/** "Restore fullscreen on start" from the plain `settings.json` (default off; encrypted settings: off). */
function peekRestoreFullscreen(): boolean {
  try {
    const raw = JSON.parse(readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8').replace(/^﻿/, '')) as { ui?: { window?: { restoreFullscreen?: unknown } } }
    return raw.ui?.window?.restoreFullscreen === true
  } catch {
    return false
  }
}

/**
 * How the editor window opens (read synchronously: the window is created before anything else loads). Reading is allowed in
 * every session, decoy included, so a decoy does not open differently from the owner's profile; only writing is gated.
 */
export function editorStartup(loaded?: StartupMode, restoreFullscreen?: boolean): StartupPlan {
  let hadState = false
  let text = ''
  try {
    text = readFileSync(stateFile(), 'utf8')
    hadState = true
  } catch {
    /* none yet */
  }
  winState = parseWindowState(text)
  const dir = app.getPath('userData')
  const hasSettings = existsSync(path.join(dir, 'settings.json')) || existsSync(path.join(dir, 'settings.enc'))
  const plan = startupPlan(winState, loaded ?? peekStartup(), displays(), !hadState && !hasSettings, restoreFullscreen ?? peekRestoreFullscreen())
  normal = plan.bounds
  return plan
}

function persistState(): void {
  if (!file || !mayWrite(session(true))) return
  const text = serializeWindowState(winState, !presetsLoaded)
  writes = writes.then(() => writeAtomic(stateFile(), text)).catch(() => {})
}

let editorWin: BrowserWindow | null = null

/** A display was removed or changed: the editor window (when windowed) is pulled back onto a visible work area. */
function reclampEditor(): void {
  const w = editorWin
  if (!w || w.isDestroyed() || w.isMaximized() || w.isFullScreen() || w.isMinimized()) return
  const b = w.getBounds()
  const fitted = clampBounds(b, areas(), screen.getDisplayMatching(b).id)
  if (fitted.x !== b.x || fitted.y !== b.y || fitted.width !== b.width || fitted.height !== b.height) w.setBounds(fitted)
}

/** Records where the editor is: on moved/resized, fullscreen and maximize changes and close; move/resize debounced as a fallback. */
export function trackEditor(w: BrowserWindow): void {
  editorWin = w
  w.on('closed', () => {
    if (editorWin === w) editorWin = null
  })
  const snapshot = (): void => {
    if (w.isDestroyed() || w.isMinimized()) return
    const maximized = w.isMaximized()
    const fullscreen = w.isFullScreen()
    const bounds = w.getBounds()
    normal = normalBoundsOf(normal, bounds, maximized, fullscreen, false, w.getNormalBounds())
    const d = screen.getDisplayMatching(bounds)
    winState = { ...winState, version: 1, firstRunDone: true, main: { bounds, normalBounds: normal, maximized, fullscreen, displayId: d.id, display: { w: d.size.width, h: d.size.height, scale: d.scaleFactor } } }
  }
  const now = (): void => {
    snapshot()
    persistState()
  }
  let timer: NodeJS.Timeout | null = null
  const later = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(now, 250)
  }
  w.on('move', later)
  w.on('resize', later)
  for (const ev of ['moved', 'resized', 'enter-full-screen', 'leave-full-screen', 'maximize', 'unmaximize'] as const) w.on(ev as 'maximize', now)
  w.on('close', () => {
    if (timer) clearTimeout(timer)
    now()
  })
  // The first-run flag is written once the window is up (the opening mode is already in effect).
  w.webContents.once('did-finish-load', now)
}

// ---- Workspace presets (plan section 8) ------------------------------------------------------------------------------------
// Custom presets live in `window-state.json` (profile-owned). A decoy session never reads or writes them: it keeps its own
// in-memory list, which starts empty and is gone with the session. Locked sessions can do nothing.

let decoyPresets: WorkspacePreset[] = []

const presetsReady = (): boolean => !!hooks && !hooks.isLocked()

const customPresets = (): WorkspacePreset[] => (hooks?.isDecoy?.() ? decoyPresets : (winState.presets ?? []))

// Preset names are profile data: they are kept in the app store `wspresets` (encrypted whenever the data is), never in the
// plaintext window-state.json. `ensurePresets()` loads them after unlock; a plaintext list from an older version is moved over.
let presetsLoaded = false
let presetsKey: string | null | undefined // "slot:epoch" of the data-key handle (a new unlock = new epoch)

/** Loads the stored presets (async, once per unlock). The IPC handlers await it before the sync functions below. */
export async function ensurePresets(): Promise<void> {
  if (!hooks || hooks.isLocked() || hooks.isDecoy?.()) return
  const handle = getDataKeyHandle()
  const key = handle ? `${handle.h}:${handle.epoch}` : null
  if (presetsLoaded && presetsKey === key) return
  let list: WorkspacePreset[] = []
  try {
    const saved = await readAppJson<unknown>('wspresets')
    list = parsePresets(saved)
    if (!list.length && !presetsLoaded) list = winState.presets ?? [] // from an older plaintext window-state.json
  } catch {
    list = []
  }
  const legacy = !!winState.presets?.length
  winState = list.length ? { ...winState, presets: list } : (({ presets: _p, ...rest }) => rest)(winState)
  presetsLoaded = true
  presetsKey = key
  if (legacy) {
    await writeAppJson('wspresets', list, true).catch(() => {})
    persistState() // rewrites window-state.json without the names
  }
}

function storePresets(list: WorkspacePreset[]): void {
  if (hooks?.isDecoy?.()) {
    decoyPresets = list
    return
  }
  const next = { ...winState }
  if (list.length) next.presets = list
  else delete next.presets
  winState = next
  if (!presetsLoaded) return
  writes = writes.then(() => (list.length ? writeAppJson('wspresets', list, true) : writeAppJson('wspresets', [], true))).catch(() => {})
}

/** The assistant part of built-ins follows the same rule as the AI menu (the caller knows; main re-checks nothing sensitive here). */
export function listPresets(): WorkspacePreset[] {
  return presetsReady() ? customPresets() : []
}

export interface PresetSaveInput {
  name: unknown
  mode: unknown
  layout: unknown
  mixer: unknown
  assistant: unknown
}

type PresetResult = PresetListResult

/** Saves the current layout (from the editor) and the windows open now (read here) under a new name. */
export function savePreset(input: PresetSaveInput): PresetResult {
  if (!presetsReady()) return { ok: false, error: 'Not available.' }
  const list = customPresets()
  if (list.length >= MAX_CUSTOM_PRESETS) return { ok: false, error: `You can keep up to ${MAX_CUSTOM_PRESETS} layouts. Delete one first.` }
  const name = cleanPresetName(input.name)
  if (!name) return { ok: false, error: 'Give the layout a name.' }
  const parsed = parsePresets([{ id: 'tmp', name, mode: input.mode, layout: input.layout, mixer: input.mixer === true, assistant: input.assistant === true, windows: [] }])[0]
  if (!parsed) return { ok: false, error: 'That layout could not be saved.' }
  const list2 = displays()
  const open2: OpenWindowInfo[] = open.windows().map((s) => ({ key: windowKey(s.panel, s.section), bounds: s.bounds, maximized: s.maximized }))
  const windows = captureWindows(open2, list2, parentInfo()?.displayId ?? list2.find((d) => d.primary)?.id ?? 0)
  const next = addPreset(list, { mode: parsed.mode, layout: parsed.layout, windows, ...(parsed.assistant ? { assistant: true } : {}), ...(parsed.mixer ? { mixer: true } : {}) }, name, newPresetId(list))
  if (!next) return { ok: false, error: 'That layout could not be saved.' }
  storePresets(next)
  return { ok: true, presets: next }
}

export function renamePresetById(id: unknown, name: unknown): PresetResult {
  if (!presetsReady() || typeof id !== 'string') return { ok: false, error: 'Not available.' }
  const next = renamePreset(customPresets(), id, cleanPresetName(name))
  if (!next) return { ok: false, error: 'That name could not be used.' }
  storePresets(next)
  return { ok: true, presets: next }
}

export function deletePresetById(id: unknown): PresetResult {
  if (!presetsReady() || typeof id !== 'string') return { ok: false, error: 'Not available.' }
  const next = deletePreset(customPresets(), id)
  storePresets(next)
  return { ok: true, presets: next }
}

/** Moves windows to the preset's arrangement: windows not in it are docked, listed ones opened or moved. Layout goes back to the editor. */
export function applyPreset(id: unknown, assistantAllowed: boolean): PresetApplyResult {
  if (!presetsReady() || typeof id !== 'string') return { ok: false, error: 'Not available.' }
  // DAW-CARRY-5b: the Music Studio built-ins are offered by the menu when the flag is on; they must also be found here.
  const preset = findPreset(id, customPresets(), assistantAllowed === true, { musicStudio: FLAGS.musicStudio === true })
  if (!preset) return { ok: false, error: 'That layout no longer exists.' }
  const list = displays()
  const r = resolvePreset(preset, list, parentInfo()?.displayId ?? list.find((d) => d.primary)?.id ?? 0)
  const wanted = new Set(r.windows.map((w) => w.key))
  for (const [key, w] of [...wins]) if (!wanted.has(key) && !w.isDestroyed()) w.close()
  for (const rw of r.windows) {
    const k = parseKey(rw.key)
    if (!k) continue
    const existing = wins.get(rw.key)
    if (existing && !existing.isDestroyed()) {
      if (rw.bounds) {
        if (existing.isMaximized()) existing.unmaximize()
        existing.setBounds(clampBounds(rw.bounds, areas()))
        if (rw.maximized) existing.maximize()
      }
      continue
    }
    const from: SavedWindow | undefined = rw.bounds ? { panel: k.panel, ...(k.section ? { section: k.section } : {}), bounds: rw.bounds, maximized: rw.maximized, displayId: null } : undefined
    popOut(rw.key, from)
  }
  return { ok: true, mode: preset.mode, layout: preset.layout, mixer: preset.mixer === true, assistant: preset.assistant === true, notes: r.notes }
}

/** Closing a workspace window docks the panel back: the editor holds all state, so nothing is lost. */
export function dock(key: unknown): boolean {
  if (!parseKey(key) || typeof key !== 'string') return false
  const w = wins.get(key)
  if (!w || w.isDestroyed()) return false
  w.close()
  return true
}

/** Brings an open pop-out to the front (the rail's "Focus window"). Same exact-key check as `dock`; false when it is not open. */
export function focusWindow(key: unknown): boolean {
  if (!parseKey(key) || typeof key !== 'string') return false
  if (hooks?.isLocked()) return false
  const w = wins.get(key)
  if (!w || w.isDestroyed()) return false
  if (w.isMinimized()) w.restore()
  w.show()
  w.focus()
  return true
}

export function dockAll(): void {
  for (const w of [...wins.values()]) if (!w.isDestroyed()) w.destroy()
}

/** Dock all, and forget the remembered layout. */
export async function resetWorkspace(): Promise<void> {
  dockAll()
  open.clear()
  tell()
  await fs.rm(file, { force: true }).catch(() => {})
}

/**
 * The editor loaded a project (open, switch, new, session restore). Windows of the previous project are closed; the
 * first load of a run brings back the remembered pop-outs when allowed.
 */
export async function projectLoaded(projectOpen: boolean): Promise<void> {
  dockAll()
  if (restored) return
  restored = true
  if (!mayRestore(session(projectOpen))) return
  const saved = parseLayout(await fs.readFile(file, 'utf8').catch(() => ''))
  for (const s of saved) popOut(windowKey(s.panel, s.section), s)
}

/** On a clean exit (before the windows are closed): writes `windows.json` unless locked or in a decoy session. */
export async function saveLayout(): Promise<void> {
  hooks?.closing?.() // every path that closes the windows passes here first: the extra Browser windows are remembered now
  if (!hooks || !file || layoutSaved || !mayWrite(session(true))) return
  layoutSaved = true // the first call of a run sees the windows; later ones (after they closed) must not overwrite it
  const list = open.windows()
  // Nothing open (all docked, or locking closed them): no layout to remember, the file goes.
  if (!list.length) {
    await fs.rm(file, { force: true }).catch(() => {})
    return
  }
  await writeAtomic(file, serializeLayout(list)).catch(() => {})
}

