/**
 * The one list of app pages (owner 2026-11-08 23:09: ONE page selector, always on the LEFT of the studio bar).
 * Home's tab row (HomeTopBar) and the studio-bar pill (Header) both read this list, so a page is added or renamed once.
 * Every destination is a command of the registry (commands.ts), so Ctrl K lists the same destinations.
 * Pure: no React, no I/O.
 */
export type PageId = 'home' | 'library' | 'player' | 'browser' | 'split' | 'convert' | 'jobs'

export interface PageDestination {
  id: PageId
  label: string
  title: string
  /** The registry command that opens the page. */
  command: string
}

export const PAGE_DESTINATIONS: readonly PageDestination[] = [
  { id: 'home', label: 'Home', title: 'New and recent projects', command: 'file.home' },
  { id: 'library', label: 'Library', title: 'Media kept for reuse in any project', command: 'workspace.library' },
  { id: 'player', label: 'Player', title: 'Play videos, sounds and pictures, no project needed', command: 'player.open' },
  { id: 'browser', label: 'Browser', title: 'Browse the web in an isolated window', command: 'workspace.browser' },
  { id: 'split', label: 'Split', title: 'Cut a video into parts', command: 'workspace.split' },
  { id: 'convert', label: 'Convert', title: 'Convert files to another format', command: 'workspace.convert' },
  { id: 'jobs', label: 'Jobs', title: 'Exports and other background work', command: 'workspace.jobs' }
]

/** The page shown, or null when a studio (the montage view) is shown. */
export function currentPage(view: string, playerOpen: boolean): PageId | null {
  if (playerOpen) return 'player'
  return PAGE_DESTINATIONS.some((d) => d.id === view) ? (view as PageId) : null
}

export interface StudioTabState<S extends string> {
  id: S
  /** Pressed look + aria-checked: only in a studio, never on a page (the pill names the page). */
  checked: boolean
  /** Roving tab stop: the project's studio, also on a page. */
  tabStop: boolean
  /** On a page: the studio of the open project (a subtle hint, no pressed look). */
  projectStudio: boolean
}

/**
 * The Video | Music | Music Video tabs beside the pill. In a studio the shown studio is checked;
 * on a page no tab is checked, so the pill and the tabs give one answer to "where am I".
 */
export function studioTabStates<S extends string>(modes: readonly S[], studio: S, page: PageId | null): StudioTabState<S>[] {
  return modes.map((m) => ({ id: m, checked: !page && m === studio, tabStop: m === studio, projectStudio: !!page && m === studio }))
}

/** Colour token of the pill dot: the studio colour in a studio, neutral on a page (green for the Browser). Existing tokens only. */
export function pillDotColour(studio: string, page: PageId | null): string {
  if (page === 'browser') return 'var(--ok)'
  if (page) return 'var(--muted)'
  if (studio === 'music') return 'var(--mirage-pink)'
  if (studio === 'combined') return 'var(--mirage-violet)'
  return 'var(--track-5)'
}
