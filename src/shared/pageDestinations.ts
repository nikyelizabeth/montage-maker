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
