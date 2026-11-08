/**
 * Workspace mode (SH-1b): which view of the ONE project a window shows. Video Studio, Music Studio
 * and Combined Studio are views, not project types. This module is pure and holds no project: a
 * switch is a change of this value only, so it can never create, convert, duplicate, close or
 * reopen a project, or touch either side's data (docs/spec/2026-11-04-workspace-lifecycle.md).
 */
import { hasMusicData, hasVideoData, type KindSource } from './projectKind'
import type { UiPrefs } from './types'
import { openableKeys } from './workspace'

export type WorkspaceMode = 'video' | 'music' | 'combined'
export const WORKSPACE_MODES: readonly WorkspaceMode[] = ['video', 'music', 'combined']
export const DEFAULT_WORKSPACE_MODE: WorkspaceMode = 'video'

export const MODE_LABEL: Record<WorkspaceMode, string> = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video Studio' }

/**
 * Studio accent (UX-shell-accent-line): the gradient under the shared top bar and the faint wash behind the workspace. Only
 * theme token references: the renderer writes them to <html> as --studio-from / --studio-to, so CSS keeps one rule for all studios.
 */
export const STUDIO_ACCENT: Record<WorkspaceMode, { from: string; to: string }> = {
  video: { from: 'var(--accent)', to: 'var(--accent-2)' },
  music: { from: 'var(--accent-2)', to: 'var(--audio)' },
  combined: { from: 'var(--accent)', to: 'var(--audio)' }
}

/** Per profile, per window: the mode a window was last in. Anything unreadable is Video Studio (today's app). */
export function parseWorkspaceMode(raw: unknown): WorkspaceMode {
  return WORKSPACE_MODES.find((m) => m === raw) ?? DEFAULT_WORKSPACE_MODE
}

/** Modes a window may switch to: Video always; Music and Combined only once the DAW engine flag is on. */
export function availableModes(flags: { musicStudio: boolean }): WorkspaceMode[] {
  return flags.musicStudio ? [...WORKSPACE_MODES] : ['video']
}

/** The mode a window ends up in when asked for `want`; one that isn't available leaves it where it is. */
export function switchMode(current: WorkspaceMode, want: WorkspaceMode, flags: { musicStudio: boolean }): WorkspaceMode {
  return availableModes(flags).includes(want) ? want : current
}

/**
 * Per-workspace layout (SH-2): leaving `from` saves the window's layout under it; entering `to` restores what `to` saved
 * (a workspace never visited keeps the layout as it is). View state only; the project is never touched.
 */
export function switchStudioLayouts(ui: UiPrefs, from: WorkspaceMode, to: WorkspaceMode, detachedNow?: readonly string[]): UiPrefs {
  if (from === to) return ui.workspaceMode === to ? ui : { ...ui, workspaceMode: to }
  const keys = openableKeys(detachedNow)
  const studios = { ...ui.studios, [from]: { mode: ui.mode, quick: ui.quick, advanced: ui.advanced, ...(keys.length ? { detached: keys } : {}) } }
  const saved = studios[to]
  return { ...ui, studios, workspaceMode: to, ...(saved ? { mode: saved.mode, quick: saved.quick, advanced: saved.advanced } : {}) }
}

/**
 * Which windows to dock and which to open when entering `to` (after `switchStudioLayouts`). A workspace never visited
 * (nothing saved) leaves the windows as they are; saved keys that can't be opened are ignored. The project stays open.
 */
export function studioWindowPlan(ui: UiPrefs, to: WorkspaceMode, open: readonly string[]): { dock: string[]; open: string[] } {
  const saved = ui.studios?.[to]
  if (!saved) return { dock: [], open: [] }
  // The Browser is not part of a studio's layout: docking or opening it would re-host its tabs (reloading every page and
  // losing scroll, forms and sign-in state). It stays where it is across a studio switch.
  const want = openableKeys(saved.detached).filter((k) => k !== 'browser')
  return { dock: open.filter((k) => k !== 'browser' && !want.includes(k)), open: want.filter((k) => !open.includes(k)) }
}

export interface EmptyAction {
  id: string
  label: string
  /** A command registered in src/shared/commands.ts. */
  command: string
}

export type WorkspaceView =
  /** The mode's content is there: show the workspace. */
  | { state: 'ready' }
  /** Content is missing: say so honestly and offer to add it to THIS project. */
  | { state: 'empty'; missing: 'video' | 'music'; title: string; message: string; actions: EmptyAction[] }
  /** The feature is not shipped yet: a plain notice, no controls. */
  | { state: 'unavailable'; title: string; message: string }

/** Add-actions per side, in order. An action whose command is not registered is left out (no inert buttons). */
const ADD_ACTIONS: Record<'video' | 'music', EmptyAction[]> = {
  video: [
    { id: 'add-video-files', label: 'Add photos, GIFs and videos…', command: 'media.importFiles' },
    { id: 'add-video-folder', label: 'Add a folder…', command: 'media.importFolder' }
  ],
  music: [
    { id: 'add-music-audio', label: 'Add audio to a music track…', command: 'music.addAudio' },
    { id: 'add-music-midi', label: 'Add a MIDI track…', command: 'music.addMidi' }
  ]
}

/**
 * What a window in `mode` shows for this project. Pure and total: it reads the project and returns
 * a description; it never changes it. `isCommand` says which command ids exist.
 */
export function workspaceView(mode: WorkspaceMode, project: KindSource, flags: { musicStudio: boolean }, isCommand: (id: string) => boolean): WorkspaceView {
  const actions = (side: 'video' | 'music'): EmptyAction[] => ADD_ACTIONS[side].filter((a) => isCommand(a.command))
  if (mode === 'video') {
    if (hasVideoData(project)) return { state: 'ready' }
    return { state: 'empty', missing: 'video', title: 'No video yet', message: 'This project has no video content. Add some here; it stays the same project.', actions: actions('video') }
  }
  if (!flags.musicStudio) {
    return { state: 'unavailable', title: `${MODE_LABEL[mode]} arrives in 1.6.5`, message: 'Music is not available in this version. Your project and everything in it is unchanged.' }
  }
  const video = hasVideoData(project)
  const music = hasMusicData(project)
  if (mode === 'music') {
    if (music) return { state: 'ready' }
    return { state: 'empty', missing: 'music', title: 'No music yet', message: 'This project has no music content. Add some here; it stays the same project.', actions: actions('music') }
  }
  // combined: both sides shown; whichever is missing is offered, never both silently created
  if (video && music) return { state: 'ready' }
  const missing = video ? 'music' : 'video'
  return {
    state: 'empty',
    missing,
    title: `No ${missing} yet`,
    message: `Music Video Studio shows video and music together. This project has no ${missing} content; add some here.`,
    actions: actions(missing)
  }
}

/** Long-running work a switch can meet. */
export type Activity = 'export' | 'download' | 'extraction' | 'job' | 'recording' | 'playback'

export interface SwitchEffects {
  /** Always true: a switch is never refused or delayed for running work. */
  allowed: true
  /** Activities that keep running exactly as they were. */
  continues: Activity[]
  /** What a switch stops, discards or retargets. Always empty. */
  stops: Activity[]
}

/**
 * Lifecycle rule (see the spec): a switch never interrupts anything. Export, download, extraction
 * and jobs run in the main process, outside any window's mode. A recording keeps its target track
 * (DAW releases implement the recorder; this rule is what they must satisfy). Preview/player
 * playback is window-local and is not a "long-running" job; it is paused by the view that hosts
 * it, as when switching tabs today, which is a view concern, not data loss.
 */
export function switchEffects(running: readonly Activity[]): SwitchEffects {
  const keep = running.filter((a) => a !== 'playback')
  return { allowed: true, continues: [...keep], stops: [] }
}
