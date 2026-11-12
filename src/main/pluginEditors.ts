/**
 * DAW-E5 plugin editor broker (docs/spec/2026-11-05-plugin-host-design.md section 15). Main decides which editors are
 * open, where, and what is remembered; the native window itself belongs to the plugin host and is reached only through
 * an `EditorSurface` (service relay). The renderer never gets a handle. DAW-E5a: `serviceEditorSurface` drives the host's
 * native window through protocol 16; index.ts creates the broker and the `plugin:editor:*` IPC (editor window only).
 */
import type { Area, Rect } from '../shared/workspace'
import {
  EDITOR_DEFAULT_SIZE,
  EditorWindows,
  editorKey,
  editorTitle,
  parseEditorKey,
  parseEditorLayout,
  restorableEditors,
  serializeEditorLayout,
  withProjectEditors,
  type EditorChain,
  type EditorKey,
  type SavedEditor
} from '../shared/plugins/editorWindows'

/** The host side of an editor. `show` may refuse (no editor, host not running, not built yet). */
export interface EditorSurface {
  show(key: EditorKey, bounds: Rect, title: string): { ok: true } | { ok: false; reason: string }
  move(key: EditorKey, bounds: Rect): void
  hide(key: EditorKey): void
  close(key: EditorKey): void
}

/** Used until the host can show editors (native follow-up): every request is refused with a reason. */
export const UNAVAILABLE_SURFACE: EditorSurface = {
  show: () => ({ ok: false, reason: 'host-has-no-editor' }),
  move: () => {},
  hide: () => {},
  close: () => {}
}

/** DAW-E5a: what the surface needs from the plugin slot relay (main/audioPluginSlots.ts PluginSlotRelay). */
export interface EditorRelay {
  /** The service runs this project slot now. */
  hosts(chain: string, slotId: string): boolean
  /** Plugin name of a running project slot (for the window title), or null. */
  pluginName(chain: string, slotId: string): string | null
  /** Sends a protocol 16 `pluginEditor` request for a running slot; false when it does not run or was refused. */
  editor(chain: string, slotId: string, msg: { op: 'show' | 'move' | 'hide' | 'close'; x?: number; y?: number; w?: number; h?: number; title?: string; activate?: boolean }): Promise<boolean>
}

/** Electron DIP <-> physical screen pixels (Windows: screen.dipToScreenRect / screenToDipRect) and the display of a rect. */
export interface PixelMapper {
  toPhysical(r: Rect): Rect
  toDip(r: Rect): Rect
  displayOf(r: Rect): number | null
}

/** Relay chain id of an editor key's chain: the music track id, or "@master". */
export const relayChain = (chain: EditorChain): string => (chain.kind === 'master' ? '@master' : chain.trackId)

/** Editor key of a relay chain + slot id (null for ids that are not valid music ids). */
export const keyOfRelay = (chain: string, slotId: string): EditorKey | null =>
  editorKey(chain === '@master' ? { kind: 'master' } : { kind: 'track', trackId: chain }, slotId)

const BOUND = 16384
const toWire = (r: Rect): { x: number; y: number; w: number; h: number } => {
  const c = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(v) ? v : 0)))
  return { x: c(r.x, -100000, 100000), y: c(r.y, -100000, 100000), w: c(r.width, 0, BOUND), h: c(r.height, 0, BOUND) }
}

/**
 * DAW-E5a: the real surface. Requests go to the slot's host through the audio service (fire and forget: the outcome comes
 * back as a `pluginEditor` event -> broker.hostEvent). A slot that does not run is refused at once ("not-running").
 */
export function serviceEditorSurface(relay: () => EditorRelay | null, px: PixelMapper): EditorSurface {
  const target = (key: EditorKey): { chain: string; slotId: string; r: EditorRelay } | null => {
    const k = parseEditorKey(key)
    const r = relay()
    if (!k || !r) return null
    const chain = relayChain(k.chain)
    return r.hosts(chain, k.slotId) ? { chain, slotId: k.slotId, r } : null
  }
  return {
    show: (key, bounds, title) => {
      const t = target(key)
      if (!t) return { ok: false, reason: 'not-running' }
      void t.r.editor(t.chain, t.slotId, { op: 'show', ...toWire(px.toPhysical(bounds)), title, activate: true })
      return { ok: true }
    },
    move: (key, bounds) => { const t = target(key); if (t) void t.r.editor(t.chain, t.slotId, { op: 'move', ...toWire(px.toPhysical(bounds)) }) },
    hide: (key) => { const t = target(key); if (t) void t.r.editor(t.chain, t.slotId, { op: 'hide' }) },
    close: (key) => { const t = target(key); if (t) void t.r.editor(t.chain, t.slotId, { op: 'close' }) }
  }
}

export interface EditorSession {
  decoy: boolean
  locked: boolean
  /** The open project's record id, or null when none is open. */
  projectId: string | null
  /** null = not known yet: treated as protected. */
  protectedProject: boolean | null
}

export interface EditorBrokerDeps {
  surface: EditorSurface
  session: () => EditorSession
  areas: () => readonly Area[]
  /** FIX-DAW-E5a M1: the main app window's content bounds (DIP), or null; new editors open near it. */
  anchor?: () => Rect | null
  /** Reads/writes `plugineditors.json` text for this profile (storage decides plain vs encrypted). */
  readFile: () => Promise<string | null>
  writeFile: (text: string) => Promise<void>
}

export type OpenResult = { ok: true; editor: SavedEditor } | { ok: false; reason: string }

/** FIX-DAW-E5a M1: offset of a first editor from the app window's content top-left, and the cascade step. */
export const EDITOR_FIRST_OFFSET = 80
export const EDITOR_CASCADE_STEP = 32

/**
 * FIX-DAW-E5a M1: where an editor without a saved place opens. On the display of the app window (`anchor`, DIP; else the
 * first display), at the window's content top-left + 80,80, inside that display's workArea. `prev` = the last editor
 * placed this way: the next one cascades +32,+32 from it and wraps back when it would leave the workArea.
 */
export function firstEditorPlacement(anchor: Rect | null, areas: readonly Area[], prev: { bounds: Rect; displayId: number | null } | null, size: { width: number; height: number } = EDITOR_DEFAULT_SIZE): { bounds: Rect; displayId: number | null } {
  if (!areas.length) {
    const x = (anchor?.x ?? 0) + EDITOR_FIRST_OFFSET
    const y = (anchor?.y ?? 0) + EDITOR_FIRST_OFFSET
    return { bounds: { x, y, ...size }, displayId: null }
  }
  const overlap = (a: Rect, b: Rect): number => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  let area = areas[0]!
  if (anchor) {
    const cx = anchor.x + anchor.width / 2
    const cy = anchor.y + anchor.height / 2
    const holds = areas.find((a) => cx >= a.workArea.x && cx < a.workArea.x + a.workArea.width && cy >= a.workArea.y && cy < a.workArea.y + a.workArea.height)
    area = holds ?? areas.reduce((best, a) => (overlap(a.workArea, anchor) > overlap(best.workArea, anchor) ? a : best), area)
  }
  const w = area.workArea
  const width = Math.min(size.width, w.width)
  const height = Math.min(size.height, w.height)
  const fit = (x: number, y: number): Rect => ({ x: Math.min(Math.max(x, w.x), w.x + w.width - width), y: Math.min(Math.max(y, w.y), w.y + w.height - height), width, height })
  const base = fit((anchor?.x ?? w.x) + EDITOR_FIRST_OFFSET, (anchor?.y ?? w.y) + EDITOR_FIRST_OFFSET)
  if (!prev || prev.displayId !== area.id) return { bounds: base, displayId: area.id }
  const nx = prev.bounds.x + EDITOR_CASCADE_STEP
  const ny = prev.bounds.y + EDITOR_CASCADE_STEP
  if (nx + width <= w.x + w.width && ny + height <= w.y + w.height) return { bounds: fit(nx, ny), displayId: area.id }
  // Wrap: back to the start place; when that is where the last one sits (app window near the bottom-right), the workArea's corner.
  const wrapped = base.x === prev.bounds.x && base.y === prev.bounds.y ? fit(w.x + EDITOR_CASCADE_STEP, w.y + EDITOR_CASCADE_STEP) : base
  return { bounds: wrapped, displayId: area.id }
}

export class PluginEditorBroker {
  private readonly open = new EditorWindows()

  /** M1: the last editor placed without a saved place (cascade origin). */
  private lastPlaced: { bounds: Rect; displayId: number | null } | null = null

  private readonly deps: EditorBrokerDeps

  constructor(deps: EditorBrokerDeps) {
    this.deps = deps
  }

  private refusal(): string | null {
    const s = this.deps.session()
    if (s.locked) return 'locked'
    if (!s.projectId) return 'no-project'
    return null
  }

  list(): SavedEditor[] {
    return this.refusal() ? [] : this.open.snapshot()
  }

  /** Shows (detaches) the editor of one slot. Audio is never touched. */
  show(key: EditorKey, names: { pluginName: string; trackName: string | null }, bounds?: Rect, displayId: number | null = null): OpenResult {
    const r = this.refusal()
    if (r) return { ok: false, reason: r }
    const areas = this.deps.areas()
    const existed = this.open.get(key)
    // M1: no saved place and not open yet -> near the app window, cascading. A saved/open place always wins.
    const first = !bounds && !existed ? firstEditorPlacement(this.deps.anchor?.() ?? null, areas, this.lastPlaced) : null
    const start = bounds ?? first?.bounds ?? { x: (areas[0]?.workArea.x ?? 0) + EDITOR_FIRST_OFFSET, y: (areas[0]?.workArea.y ?? 0) + EDITOR_FIRST_OFFSET, ...EDITOR_DEFAULT_SIZE }
    const e = this.open.open(key, start, first ? first.displayId : displayId, areas)
    if (!e) return { ok: false, reason: 'refused' }
    const s = this.deps.session()
    const shown = this.deps.surface.show(key, e.bounds, editorTitle({ ...names, protectedProject: s.protectedProject, decoy: s.decoy, locked: s.locked }))
    if (!shown.ok) {
      if (!existed) this.open.close(key)
      else this.open.park(key)
      return { ok: false, reason: shown.reason }
    }
    if (first) this.lastPlaced = { bounds: e.bounds, displayId: first.displayId }
    return { ok: true, editor: e }
  }

  /** Docks (parks) an editor: window hidden, plugin keeps running. */
  park(key: EditorKey): boolean {
    if (this.refusal() || !this.open.park(key)) return false
    this.deps.surface.hide(key)
    return true
  }

  /** Closes an editor window. The plugin is not unloaded. */
  close(key: EditorKey): boolean {
    if (!this.open.close(key)) return false
    this.deps.surface.close(key)
    return true
  }

  /** The host reported a move/resize (untrusted rect). */
  hostMoved(key: EditorKey, rect: unknown, displayId: unknown): boolean {
    if (this.refusal()) return false
    return this.open.hostMoved(key, rect, displayId, this.deps.areas())
  }

  /** The host closed the window or died: the entry is kept as parked so the user can show it again. */
  hostClosed(key: EditorKey): void {
    this.open.park(key)
  }

  /** Display change: fits every editor (parked too) and moves the shown ones. */
  displaysChanged(): EditorKey[] {
    const moved = this.open.refit(this.deps.areas())
    for (const key of moved) {
      const e = this.open.get(key)
      if (e?.state === 'detached') this.deps.surface.move(key, e.bounds)
    }
    return moved
  }

  /** Slots removed from the project: their editors close. */
  slotsChanged(exists: (chain: EditorChain, slotId: string) => boolean): EditorKey[] {
    const dropped = this.open.dropMissing(exists)
    for (const k of dropped) this.deps.surface.close(k)
    return dropped
  }

  /**
   * Writes this project's editors (call BEFORE closeAll, e.g. at clean exit or project close). Never in a decoy or locked
   * session and never for a protected or not-yet-known project. Returns whether the file was written.
   */
  async save(): Promise<boolean> {
    const s = this.deps.session()
    if (s.decoy || s.locked || !s.projectId || s.protectedProject !== false) return false
    // Snapshot BEFORE the first await: shutdown calls save() and then closeViews() -> closeAll() synchronously.
    const editors = this.open.snapshot()
    const projectId = s.projectId
    const layout = parseEditorLayout(await this.deps.readFile())
    await this.deps.writeFile(serializeEditorLayout(withProjectEditors(layout, projectId, editors)))
    return true
  }

  /**
   * DAW-E5a: an event from the host (via the service relay). Bounds are untrusted and already converted to DIP by the
   * caller. Returns a user notice when the editor could not be shown, else null.
   */
  hostEvent(key: EditorKey, e: { kind: 'bounds' | 'closed' | 'unavailable'; state: string; reason?: string; rect?: Rect; displayId?: number | null }): string | null {
    if (!this.open.get(key)) return null
    if (e.kind === 'bounds') {
      if (e.state === 'shown' && e.rect) this.hostMoved(key, e.rect, e.displayId ?? null)
      return null
    }
    if (e.kind === 'closed') {
      if (e.reason !== 'command') this.hostClosed(key) // user closed the window, the host ended or restarted: listed as parked
      return null
    }
    this.hostClosed(key)
    return e.reason === 'no-editor' ? 'This plugin has no editor window.'
      : e.reason === 'not-running' ? 'The plugin is not running, so its editor cannot open.'
      : 'The plugin editor could not be opened.'
  }

  /** The audio service restarted or stopped: every editor window went with its host; entries stay, parked. */
  hostsLost(): void {
    for (const e of this.open.snapshot()) this.open.park(e.key)
  }

  /**
   * Project opened: the saved editors of THIS project that can host come back (fitted to the current displays). Parked
   * ones stay parked; detached ones are shown. Nothing in a decoy or locked session or for a protected project.
   */
  async restore(hostable: (chain: EditorChain, slotId: string) => boolean, names: (key: EditorKey) => { pluginName: string; trackName: string | null }): Promise<EditorKey[]> {
    const s = this.deps.session()
    if (s.decoy || s.locked || !s.projectId || s.protectedProject !== false) return []
    const saved = parseEditorLayout(await this.deps.readFile()).get(s.projectId) ?? []
    const shown: EditorKey[] = []
    for (const e of restorableEditors(saved, hostable, this.deps.areas())) {
      if (e.state === 'detached') {
        if (this.show(e.key, names(e.key), e.bounds, e.displayId).ok) shown.push(e.key)
      } else if (this.open.open(e.key, e.bounds, e.displayId, this.deps.areas())) {
        this.open.park(e.key)
      }
    }
    return shown
  }

  /**
   * Lock, logout, project close, shutdown: closes every editor window and forgets them. Writes nothing (the caller
   * saves first when it may). Returns the keys that were open.
   */
  closeAll(): EditorKey[] {
    const keys = this.open.clear()
    this.lastPlaced = null
    for (const k of keys) this.deps.surface.close(k)
    return keys
  }
}

// ---- DAW-E5a: main wiring (Electron-free; index.ts supplies screen, storage, session and broadcast) -----------------------

/** A validated `pluginEditor` event as the relay forwards it (physical rect). */
export interface RelayEditorEvent { kind: 'bounds' | 'closed' | 'unavailable'; state: string; reason?: string; x?: number; y?: number; w?: number; h?: number }

export interface EditorControllerDeps {
  relay: () => EditorRelay | null
  px: PixelMapper
  session: () => EditorSession
  areas: () => readonly Area[]
  /** FIX-DAW-E5a M1: main app window content bounds (DIP), or null. */
  anchor?: () => Rect | null
  readFile: () => Promise<string | null>
  writeFile: (text: string) => Promise<void>
  /** Music Studio flag (or test hooks): the editor IPC refuses without it. */
  musicStudio: () => boolean
  /** Tells the editor window what is open now (keys, state, bounds only) and an optional notice. */
  changed: (list: SavedEditor[], notice: { key: EditorKey; message: string } | null) => void
}

export type EditorReply = { ok: true } | { ok: false; reason: string }

/** Track name for titles from the last synced music section (names only; the title rule decides whether they are used). */
function trackNameOf(section: unknown, trackId: string): string | null {
  const tracks = (section as { tracks?: unknown } | null)?.tracks
  if (!Array.isArray(tracks)) return null
  const t = tracks.find((x) => (x as { id?: unknown })?.id === trackId) as { name?: unknown } | undefined
  return typeof t?.name === 'string' ? t.name : null
}

/** Project slots that exist in a section, by relay chain id ("@master" or the track id). */
function sectionHas(section: unknown, chain: string, slotId: string): boolean {
  const s = section as { tracks?: unknown; master?: unknown } | null
  const slotsOf = (owner: unknown): unknown[] => { const p = (owner as { pluginSlots?: unknown } | null)?.pluginSlots; return Array.isArray(p) ? p : [] }
  const owner = chain === '@master' ? s?.master : Array.isArray(s?.tracks) ? s.tracks.find((t) => (t as { id?: unknown })?.id === chain) : null
  return slotsOf(owner).some((x) => (x as { id?: unknown })?.id === slotId)
}

/**
 * DAW-E5a: the broker plus the IPC rules (`plugin:editor:open|park|close|list`, `project`), the relay hooks and the project
 * switch. Keys are validated with parseEditorKey; refused without Music Studio, while locked (handled by the IPC wrapper
 * too) and without a project.
 */
export function createEditorController(deps: EditorControllerDeps) {
  const broker = new PluginEditorBroker({ surface: serviceEditorSurface(deps.relay, deps.px), session: deps.session, areas: deps.areas, anchor: deps.anchor, readFile: deps.readFile, writeFile: deps.writeFile })
  let section: unknown = null
  let restorePending = false
  const tell = (notice: { key: EditorKey; message: string } | null = null): void => deps.changed(broker.list(), notice)
  const names = (key: EditorKey): { pluginName: string; trackName: string | null } => {
    const k = parseEditorKey(key)
    if (!k) return { pluginName: 'Plugin', trackName: null }
    const chain = relayChain(k.chain)
    return { pluginName: deps.relay()?.pluginName(chain, k.slotId) ?? 'Plugin', trackName: k.chain.kind === 'master' ? 'Master' : trackNameOf(section, k.chain.trackId) }
  }
  const gate = (keyRaw: unknown): { key: EditorKey } | { ok: false; reason: string } => {
    if (!deps.musicStudio()) return { ok: false, reason: 'music-studio-off' }
    if (typeof keyRaw !== 'string' || keyRaw.length > 200 || !parseEditorKey(keyRaw)) return { ok: false, reason: 'bad-key' }
    return { key: keyRaw }
  }
  let restoring = false
  let attempts = 0
  /** Restores this project's saved editors for the slots the service runs now; stays pending until one came back (at most 5 tries). */
  const tryRestore = (): void => {
    const relay = deps.relay()
    if (!restorePending || restoring || !relay) return
    if (++attempts > 5) { restorePending = false; return }
    restoring = true
    void broker.restore((chain, slotId) => relay.hosts(relayChain(chain), slotId), names)
      .then(() => { if (broker.list().length) restorePending = false; tell() }, () => undefined)
      .finally(() => { restoring = false })
  }
  const NOTICE: Record<string, string> = {
    'not-running': 'The plugin is not running, so its editor cannot open.',
    locked: 'Montage Maker is locked.',
    'no-project': 'Open a project first.'
  }

  return {
    broker,
    open(keyRaw: unknown): EditorReply {
      const g = gate(keyRaw)
      if (!('key' in g)) return g
      const e = broker.list().find((x) => x.key === g.key)
      const r = broker.show(g.key, names(g.key), e?.bounds, e?.displayId ?? null)
      tell(r.ok ? null : { key: g.key, message: NOTICE[r.reason] ?? 'The plugin editor could not be opened.' })
      return r.ok ? { ok: true } : { ok: false, reason: r.reason }
    },
    park(keyRaw: unknown): EditorReply {
      const g = gate(keyRaw)
      if (!('key' in g)) return g
      const ok = broker.park(g.key)
      tell()
      return ok ? { ok: true } : { ok: false, reason: 'not-open' }
    },
    close(keyRaw: unknown): EditorReply {
      const g = gate(keyRaw)
      if (!('key' in g)) return g
      const ok = broker.close(g.key)
      tell()
      return ok ? { ok: true } : { ok: false, reason: 'not-open' }
    },
    list(): SavedEditor[] {
      return deps.musicStudio() ? broker.list() : []
    },
    /** Before the open project changes (open, new, close): saves this project's editors, closes them all. */
    async leaveProject(): Promise<void> {
      await broker.save().catch(() => false)
      broker.closeAll()
      // `section` stays: it is what the service runs now (the relay's slots come from it), and the next project's first
      // sync may already have arrived before the window named that project.
      restorePending = false
      tell()
    },
    /**
     * After the open project changed: its saved editors come back as soon as the service runs their slots. The first slot
     * sync of a project may come before or after the window names the project, so this tries at once and again on every
     * sync until something was restored (or the project changes).
     */
    enterProject(): void {
      restorePending = true
      attempts = 0
      tryRestore()
    },
    /** Display added / removed / changed: every editor fitted again (parked too), shown ones moved. */
    displaysChanged(): void {
      if (broker.displaysChanged().length) tell()
    },
    /** Lock, logout, shutdown (onViewsClosed): every window closed, nothing written. */
    closeAll(): void {
      broker.closeAll()
      restorePending = false
      section = null
    },
    /** Relay hooks (audioPlaybackIpc setPluginEditorHooks). */
    hooks: {
      event: (chain: string, slotId: string, e: RelayEditorEvent): void => {
        const key = keyOfRelay(chain, slotId)
        if (!key) return
        const rect = e.kind === 'bounds' && e.x !== undefined && e.y !== undefined && e.w !== undefined && e.h !== undefined
          ? deps.px.toDip({ x: e.x, y: e.y, width: e.w, height: e.h }) : undefined
        const notice = broker.hostEvent(key, { kind: e.kind, state: e.state, ...(e.reason ? { reason: e.reason } : {}), ...(rect ? { rect, displayId: deps.px.displayOf(rect) } : {}) })
        tell(notice ? { key, message: notice } : null)
      },
      lost: (): void => { broker.hostsLost(); tell() },
      synced: (s: unknown): void => {
        section = s
        const dropped = broker.slotsChanged((chain, slotId) => sectionHas(s, relayChain(chain), slotId))
        if (restorePending) tryRestore()
        else if (dropped.length) tell()
      }
    }
  }
}
export type EditorController = ReturnType<typeof createEditorController>
