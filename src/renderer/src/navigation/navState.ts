/**
 * Navigation store (ARCH-navigation-store, owner 2026-11-08 17:34 PT): the ONE place where the shown page and the
 * session studio change. Every bar, menu, command, shortcut and Home card calls an action of useNavigation(); nothing
 * else sets view/studio state. Pure: no React, no I/O, so every transition is unit-tested (test/navigationStore.test.ts).
 *
 * State
 * - page: what fills the window. 'montage' is the studio editor; every other value is a page (Home, Library, Browser,
 *   Split, Convert, Jobs, Player).
 * - studioAsk: the studio picked in this session. null = the profile's saved studio (settings.ui.workspaceMode).
 *   Shown studio = studioAsk ?? saved (selector shownStudio).
 * - history: earlier pages for back(), newest last, at most HISTORY_MAX.
 *
 * The Player is a page like the others (OP-2, owner 2026-11-09): 'player.open', the page selector and Home's Player tab
 * open it; its queue lives in store/player.ts. The small floating player (queue actions on another page only) is not a
 * page and never changes page or studio (shared/playerFloat).
 *
 * Feature flags: Music and Music Video are real studios only with musicStudio. openStudio still shows the picked studio
 * for the session (a StudioNotice explains it is not available), but studioSwitch() says it must not be remembered,
 * so no layout or saved studio is written for a studio that does not exist.
 */
import { availableModes, type WorkspaceMode } from '../../../shared/workspaceMode'
import type { View } from '../components/viewTypes'

export type { View }
export type Flags = { musicStudio: boolean }

export const VIEWS: readonly View[] = ['home', 'montage', 'library', 'convert', 'split', 'jobs', 'browser', 'player']
export const HISTORY_MAX = 20

export interface NavState {
  page: View
  studioAsk: WorkspaceMode | null
  history: readonly View[]
}

export type NavAction =
  /** Show a page (or the editor with 'montage'); the studio is unchanged. */
  | { type: 'openPage'; page: View }
  /** Show a studio's editor: a studio tab leaves whatever page is open. */
  | { type: 'openStudio'; studio: WorkspaceMode }
  /** A project was opened or created: Home gives way to the editor; any other page stays. */
  | { type: 'enterEditor' }
  /** Startup (SH-1 launch preference): Home, or the chosen workspace. Clears history. */
  | { type: 'launch'; hub: boolean; view: View | 'music' }
  /** The previous page; the studio is not restored (a studio switch also moves windows). No history = no change. */
  | { type: 'back' }

export const initialNav: NavState = { page: 'montage', studioAsk: null, history: [] }

const withPage = (s: NavState, page: View): NavState =>
  page === s.page ? s : { ...s, page, history: [...s.history, s.page].slice(-HISTORY_MAX) }

/** The page a launch preference opens on. 'music' is the editor shown as the Music studio. */
export function launchPage(hub: boolean, view: View | 'music'): View {
  return hub ? 'home' : view === 'music' ? 'montage' : view
}

export function navReduce(s: NavState, a: NavAction): NavState {
  switch (a.type) {
    case 'openPage':
      return withPage(s, a.page)
    case 'openStudio': {
      const n = withPage(s, 'montage')
      return n.studioAsk === a.studio ? n : { ...n, studioAsk: a.studio }
    }
    case 'enterEditor':
      return s.page === 'home' ? withPage(s, 'montage') : s
    case 'launch':
      return { ...s, page: launchPage(a.hub, a.view), history: [] }
    case 'back': {
      if (!s.history.length) return s
      return { ...s, page: s.history[s.history.length - 1], history: s.history.slice(0, -1) }
    }
  }
}

/** What a studio switch persists: only a studio that exists is remembered and gets a layout of its own. */
export function studioSwitch(want: WorkspaceMode, flags: Flags): { remember: boolean } {
  return { remember: availableModes(flags).includes(want) }
}

/** The studio a launch preference remembers (the saved studio and its layouts), or null. */
export function launchStudio(hub: boolean, view: View | 'music'): WorkspaceMode | null {
  return !hub && view === 'music' ? 'music' : null
}

// Selectors

/** The studio shown in the editor and named by the tabs. */
export const shownStudio = (s: NavState, saved: WorkspaceMode): WorkspaceMode => s.studioAsk ?? saved

/** Music Studio draws its own area instead of the video editor (only when the DAW is real). */
export const musicShown = (studio: WorkspaceMode, flags: Flags): boolean => studio === 'music' && flags.musicStudio

export const inEditor = (s: NavState): boolean => s.page === 'montage'

export const canGoBack = (s: NavState): boolean => s.history.length > 0
