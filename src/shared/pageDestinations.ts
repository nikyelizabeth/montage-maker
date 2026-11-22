/**
 * The one list of app pages (owner 2026-11-08 23:09: ONE page selector, always on the LEFT of the studio bar).
 * Home's tab row (HomeTopBar) and the studio-bar pill (Header) both read this list, so a page is added or renamed once.
 * Every destination is a command of the registry (commands.ts), so Ctrl K lists the same destinations.
 * Labels come from the registry (`shortLabel ?? label`) so pills and Home tiles stay aligned (UX audit F14).
 * Pure: no React, no I/O.
 */
import { commandById } from './commands'

export type PageId = 'home' | 'library' | 'player' | 'browser' | 'split' | 'convert' | 'jobs' | 'documents' | 'live' | 'image'

export interface PageDestination {
  id: PageId
  label: string
  title: string
  /** The registry command that opens the page. */
  command: string
}

function page(id: PageId, command: string, title: string): PageDestination {
  const c = commandById(command)
  return { id, label: c?.shortLabel ?? c?.label ?? id, title, command }
}

export const PAGE_DESTINATIONS: readonly PageDestination[] = [
  page('home', 'file.home', 'New and recent projects'),
  page('library', 'workspace.library', 'Media kept for reuse in any project'),
  page('player', 'player.open', 'Play videos, sounds and pictures, no project needed'),
  page('browser', 'workspace.browser', 'Browse the web in an isolated window'),
  page('split', 'workspace.split', 'Cut a video into parts'),
  page('convert', 'workspace.convert', 'Convert files to another format'),
  page('jobs', 'workspace.jobs', 'Exports and other background work'),
  page('documents', 'workspace.documents', 'Text and Markdown documents kept with the project')
]

/** Pages that exist only while their dev flag is on; never part of PAGE_DESTINATIONS (so a dark build draws nothing extra). */
export const LIVE_PAGE: PageDestination = page('live', 'workspace.live', 'Scenes and sources for live recording (dev flag)')

/** IMG-core: the Image page, in the same one list while `imageStudio` is on (never a second selector). */
export const IMAGE_PAGE: PageDestination = page('image', 'workspace.image', 'Open a picture and export it as a new file (dev flag)')

/** The shared page list plus the flagged ones that are on. The ONE list both the pill and Home's tab row draw. */
export function pageDestinationsFor(flags: { liveStudio?: boolean; imageStudio?: boolean }): readonly PageDestination[] {
  if (flags.liveStudio !== true && flags.imageStudio !== true) return PAGE_DESTINATIONS
  return [...PAGE_DESTINATIONS, ...(flags.imageStudio === true ? [IMAGE_PAGE] : []), ...(flags.liveStudio === true ? [LIVE_PAGE] : [])]
}

/** The page shown, or null when a studio (the montage view) is shown. The Player is a page (OP-2). */
export function currentPage(view: string): PageId | null {
  return PAGE_DESTINATIONS.some((d) => d.id === view) || view === LIVE_PAGE.id || view === IMAGE_PAGE.id ? (view as PageId) : null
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
  if (page === 'player') return 'var(--accent)' // PlayerV3: accent dot (UIREVIEW D11)
  if (page) return 'var(--muted)'
  if (studio === 'music') return 'var(--mirage-pink)'
  if (studio === 'combined') return 'var(--mirage-violet)'
  return 'var(--track-5)'
}
