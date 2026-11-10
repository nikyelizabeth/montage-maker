/**
 * DAW-E5 plugin editor broker (docs/spec/2026-11-05-plugin-host-design.md section 15). Main decides which editors are
 * open, where, and what is remembered; the native window itself belongs to the plugin host and is reached only through
 * an `EditorSurface` (service relay). The renderer never gets a handle. Not wired to IPC yet: the handlers land with the
 * native surface and the dock list (follow-up), so there is no unused channel.
 */
import type { Area, Rect } from '../shared/workspace'
import {
  EDITOR_DEFAULT_SIZE,
  EditorWindows,
  editorTitle,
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
  /** Reads/writes `plugineditors.json` text for this profile (storage decides plain vs encrypted). */
  readFile: () => Promise<string | null>
  writeFile: (text: string) => Promise<void>
}

export type OpenResult = { ok: true; editor: SavedEditor } | { ok: false; reason: string }

export class PluginEditorBroker {
  private readonly open = new EditorWindows()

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
    const start = bounds ?? { x: (areas[0]?.workArea.x ?? 0) + 80, y: (areas[0]?.workArea.y ?? 0) + 80, ...EDITOR_DEFAULT_SIZE }
    const existed = this.open.get(key)
    const e = this.open.open(key, start, displayId, areas)
    if (!e) return { ok: false, reason: 'refused' }
    const s = this.deps.session()
    const shown = this.deps.surface.show(key, e.bounds, editorTitle({ ...names, protectedProject: s.protectedProject, decoy: s.decoy, locked: s.locked }))
    if (!shown.ok) {
      if (!existed) this.open.close(key)
      else this.open.park(key)
      return { ok: false, reason: shown.reason }
    }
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
    const layout = parseEditorLayout(await this.deps.readFile())
    await this.deps.writeFile(serializeEditorLayout(withProjectEditors(layout, s.projectId, this.open.snapshot())))
    return true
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
    for (const k of keys) this.deps.surface.close(k)
    return keys
  }
}
