/**
 * Adaptive startup (SH-1): what the app shows on launch, and the Home / Project Hub's contents.
 * Pure data and decisions; the renderer binds them to commands. Nothing here carries a project,
 * profile or file name, so the model cannot leak by construction (recent names are added by the
 * renderer, after unlock, from the profile's own settings).
 */

import type { WorkspaceMode } from './workspaceMode'

/** Per-profile choice. `restore` is the default so existing users keep today's behaviour. */
export type StartupMode = 'home' | 'restore' | 'workspace'
/** `music` = the Montage area shown as Music Studio (a studio of the one project, not a separate view). Offered only with the `musicStudio` flag. */
export type StartupWorkspace = 'montage' | 'music' | 'library' | 'convert' | 'split' | 'jobs' | 'browser'

export interface StartupPref {
  mode: StartupMode
  /** For `workspace`: where to open. */
  workspace: StartupWorkspace
}

export const DEFAULT_STARTUP: StartupPref = { mode: 'restore', workspace: 'montage' }
export const STARTUP_WORKSPACES: readonly StartupWorkspace[] = ['montage', 'music', 'library', 'convert', 'split', 'jobs', 'browser']

/** The workspaces the preference offers: Music Studio only with the flag. */
export const startupWorkspaces = (flags: { musicStudio: boolean }): StartupWorkspace[] => STARTUP_WORKSPACES.filter((w) => w !== 'music' || flags.musicStudio)

export function parseStartupPref(raw: unknown): StartupPref | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const mode: StartupMode = r['mode'] === 'home' || r['mode'] === 'workspace' || r['mode'] === 'restore' ? r['mode'] : 'restore'
  const workspace = STARTUP_WORKSPACES.find((w) => w === r['workspace']) ?? 'montage'
  return { mode, workspace }
}

export interface Launch {
  /** Show the Home / Project Hub. */
  hub: boolean
  /** Workspace to show when the hub is not. */
  view: StartupWorkspace
  /** Put the autosaved project in the workspace. */
  restoreSession: boolean
}

/**
 * What a launch does. `hasSession`: an autosaved project exists to restore.
 * - restore: the session when there is one (as before this feature); with none, the Hub.
 * - home: the Hub; the session is still loaded in the background, so Home's "Continue" works.
 * - workspace: the chosen workspace, the session loaded behind it.
 */
export function resolveLaunch(pref: StartupPref | undefined, hasSession: boolean, flags: { musicStudio: boolean } = { musicStudio: false }): Launch {
  const p = pref ?? DEFAULT_STARTUP
  if (p.mode === 'home') return { hub: true, view: 'montage', restoreSession: hasSession }
  // A saved Music Studio choice with the flag off falls back to Montage (the choice itself is kept).
  if (p.mode === 'workspace') return { hub: false, view: p.workspace === 'music' && !flags.musicStudio ? 'montage' : p.workspace, restoreSession: hasSession }
  return hasSession ? { hub: false, view: 'montage', restoreSession: true } : { hub: true, view: 'montage', restoreSession: false }
}

export type HubGroup = 'start' | 'tools'
export interface HubTile {
  id: string
  label: string
  hint: string
  group: HubGroup
  /** Command id run by the tile (src/shared/commands.ts). */
  command: string
  /**
   * For "New" tiles: the workspace the new project OPENS IN. Every New tile makes the same kind of
   * project (one container, empty); only the starting view differs, and any view can be switched
   * to later without changing the project (shared/workspaceMode.ts).
   */
  startIn?: WorkspaceMode
}

export interface HubFlags {
  /** The DAW engine release (off until it ships). */
  musicStudio: boolean
  /**
   * Unified Media tools window (Convert + Split/Trim). When off/absent, Convert and Split stay separate pages.
   * Unfinished GAPS (smart-split UI, chapters file wiring) still ship dark inside the shell.
   */
  mediaTools?: boolean
}

/** Feature flags. `musicStudio` is on from 1.6.5 (DAW engine release). `mediaTools` on for 1.6.10 merge. */
export const FLAGS: HubFlags = { musicStudio: true, mediaTools: true }

/** The Hub's tiles. Music tiles exist only behind the flag; nothing here is a placeholder. */
export function hubTiles(flags: HubFlags): HubTile[] {
  const tiles: HubTile[] = [
    { id: 'new-video', label: 'New Video / Montage Project', hint: 'Start a project in Video Studio', group: 'start', command: 'file.new', startIn: 'video' },
    { id: 'open', label: 'Open Project…', hint: 'Open a saved project', group: 'start', command: 'file.open' }
  ]
  if (flags.musicStudio) {
    tiles.push(
      { id: 'new-music', label: 'New Music Project', hint: 'Start a project in Music Studio', group: 'start', command: 'file.newMusic', startIn: 'music' },
      { id: 'new-combined', label: 'New Music Video Project', hint: 'Start a project in Music Video Studio', group: 'start', command: 'studio.combined', startIn: 'combined' }
    )
  }
  tiles.push(
    { id: 'library', label: 'Library', hint: 'Media kept for reuse', group: 'tools', command: 'workspace.library' },
    { id: 'browser', label: 'Browser', hint: 'Browse the web in an isolated window', group: 'tools', command: 'workspace.browser' },
    { id: 'convert', label: 'Convert', hint: 'Open Media tools on Output (convert formats)', group: 'tools', command: 'workspace.convert' },
    { id: 'split', label: 'Split / Trim', hint: 'Open Media tools on Cut (trim and split)', group: 'tools', command: 'workspace.split' },
    { id: 'player', label: 'Media Player', hint: 'Play videos, sounds and pictures, no project needed', group: 'tools', command: 'player.open' },
    { id: 'jobs', label: 'Jobs', hint: 'Queued, running and finished jobs', group: 'tools', command: 'workspace.jobs' }
  )
  return tiles
}

/** Recent project files the Hub lists: the profile's own list, de-duplicated, capped; never more than the menu shows. */
export function hubRecents(recent: readonly string[], max = 6): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const f of recent) {
    if (typeof f !== 'string' || !f || seen.has(f)) continue
    seen.add(f)
    out.push(f)
    if (out.length >= max) break
  }
  return out
}
