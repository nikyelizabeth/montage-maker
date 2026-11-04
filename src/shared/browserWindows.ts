/**
 * Several Browser windows (G7): which tabs belong to which window, moving tabs between windows, merging, the caps and
 * what is brought back at the next start. Pure rules, no Electron; `main/browser.ts` keeps the pages and windows and only
 * carries out what this decides. Window 1 is the main Browser (docked in the editor, or popped out) and never closes by
 * itself; every other window closes when its last tab leaves.
 */
import { MAX_TABS, MAX_TABS_ALL, MAX_WINDOWS, type SavedBrowserWindow } from './browser'

export const MAIN_WINDOW = 1

export interface WindowTabs {
  id: number
  /** Tab ids in the order of the tab strip. */
  tabs: number[]
  active: number | null
}

export type Windows = readonly WindowTabs[]

export const initialWindows = (): Windows => [{ id: MAIN_WINDOW, tabs: [], active: null }]

export const windowOf = (w: Windows, tabId: number): WindowTabs | undefined => w.find((x) => x.tabs.includes(tabId))
export const tabCount = (w: Windows): number => w.reduce((n, x) => n + x.tabs.length, 0)

export const windowMessage = (): string => `Up to ${MAX_WINDOWS} Browser windows can be open. Close one to open another.`
export const tabsMessage = (): string => `Up to ${MAX_TABS} tabs can be open in one window. Close a tab, or open the page in another window.`
export const allTabsMessage = (): string => `Up to ${MAX_TABS_ALL} tabs can be open in all Browser windows together. Close some first.`

/** Why a new tab cannot go into this window, or null. */
export function tabRefusal(w: Windows, winId: number): string | null {
  const x = w.find((e) => e.id === winId)
  if (!x) return 'That Browser window is not open.'
  if (x.tabs.length >= MAX_TABS) return tabsMessage()
  if (tabCount(w) >= MAX_TABS_ALL) return allTabsMessage()
  return null
}

export const windowRefusal = (w: Windows): string | null => (w.length >= MAX_WINDOWS ? windowMessage() : null)

/** Why a new window with a new tab cannot open, or null. */
export const newWindowRefusal = (w: Windows): string | null => windowRefusal(w) ?? (tabCount(w) >= MAX_TABS_ALL ? allTabsMessage() : null)

/** The next free window id (never 1, never one in use). */
export function nextWindowId(w: Windows, counter: number): number {
  let n = Math.max(counter, MAIN_WINDOW + 1)
  while (w.some((x) => x.id === n)) n++
  return n
}

export function addWindow(w: Windows, id: number): Windows {
  return w.some((x) => x.id === id) ? w : [...w, { id, tabs: [], active: null }]
}

/** Puts a tab at the end of a window's strip (and makes it the window's active tab when asked). */
export function addTab(w: Windows, winId: number, tabId: number, activate = true): Windows {
  return w.map((x) => (x.id === winId ? { ...x, tabs: [...x.tabs, tabId], active: activate || x.active === null ? tabId : x.active } : x))
}

/** Makes a tab the active one of the window that holds it. */
export const activateTab = (w: Windows, tabId: number): Windows => w.map((x) => (x.tabs.includes(tabId) ? { ...x, active: tabId } : x))

export interface Removal {
  windows: Windows
  /** Windows that emptied and must close (never the main one). */
  closed: number[]
}

/** Takes a tab out of whichever window holds it; a window left with no tabs closes, unless it is the main one. */
export function removeTab(w: Windows, tabId: number): Removal {
  const closed: number[] = []
  const next: WindowTabs[] = []
  for (const x of w) {
    if (!x.tabs.includes(tabId)) {
      next.push(x)
      continue
    }
    const tabs = x.tabs.filter((t) => t !== tabId)
    if (!tabs.length && x.id !== MAIN_WINDOW) {
      closed.push(x.id)
      continue
    }
    const at = x.tabs.indexOf(tabId)
    next.push({ ...x, tabs, active: x.active === tabId ? (tabs[Math.min(at, tabs.length - 1)] ?? null) : x.active })
  }
  return { windows: next, closed }
}

export type Move = { ok: true; windows: Windows; to: number; closed: number[] } | { ok: false; error: string }

/**
 * Moves a tab to another window, or to a new one (`'new'`, given the id the caller will make). The tab keeps its id; it
 * becomes the active tab of the window it lands in. Refuses a move into a full window, past the window cap, or of a
 * tab that is already alone in a window it would only leave to open a new one (that is a no-op).
 */
export function moveTab(w: Windows, tabId: number, to: number | 'new', newId: number): Move {
  const from = windowOf(w, tabId)
  if (!from) return { ok: false, error: 'That tab is not open.' }
  if (to === 'new') {
    if (from.tabs.length === 1 && from.id !== MAIN_WINDOW) return { ok: true, windows: w, to: from.id, closed: [] }
    const why = windowRefusal(w)
    if (why) return { ok: false, error: why }
    const { windows } = removeTab(w, tabId)
    return { ok: true, windows: addTab(addWindow(windows, newId), newId, tabId), to: newId, closed: [] }
  }
  if (to === from.id) return { ok: true, windows: w, to, closed: [] }
  const dest = w.find((x) => x.id === to)
  if (!dest) return { ok: false, error: 'That Browser window is not open.' }
  if (dest.tabs.length >= MAX_TABS) return { ok: false, error: tabsMessage() }
  const removed = removeTab(w, tabId)
  return { ok: true, windows: addTab(removed.windows, to, tabId), to, closed: removed.closed }
}

export interface Merge {
  windows: Windows
  /** Tabs that changed window, in order. */
  moved: number[]
  /** Windows that emptied and must close. */
  closed: number[]
  /** Tabs that did not fit (the window would pass the tab cap) and stayed where they were. */
  left: number
}

/** Brings every other window's tabs into one window (as many as fit), keeping their order; emptied windows close. */
export function mergeAll(w: Windows, into: number): Merge {
  const dest = w.find((x) => x.id === into)
  if (!dest) return { windows: w, moved: [], closed: [], left: 0 }
  const room = Math.max(0, MAX_TABS - dest.tabs.length)
  const moved: number[] = []
  let left = 0
  for (const x of w) {
    if (x.id === into) continue
    for (const t of x.tabs) {
      if (moved.length < room) moved.push(t)
      else left++
    }
  }
  let cur = w
  const closed: number[] = []
  for (const t of moved) {
    const r = removeTab(cur, t)
    cur = addTab(r.windows, into, t, false)
    closed.push(...r.closed)
  }
  return { windows: cur, moved, closed, left }
}

/** Where the active tab ends up when tabs are listed by id (for snapshots): the window's own active tab, else its last. */
export const activeOf = (w: Windows, winId: number): number | null => {
  const x = w.find((e) => e.id === winId)
  return x ? (x.active ?? x.tabs[x.tabs.length - 1] ?? null) : null
}

// --- Remembered windows ----------------------------------------------------------------------------------------------

export interface RestoreContext {
  /** "Remember pop-outs" in the preferences. */
  remember: boolean
  /** A guest session: nothing is kept between runs. */
  guest: boolean
  /** The Browser or the app is locked (nothing may open or be read). */
  locked: boolean
}

/** Which remembered windows may be brought back now: none for a guest, none while locked or when remembering is off. */
export function restorableWindows(saved: readonly SavedBrowserWindow[], ctx: RestoreContext): SavedBrowserWindow[] {
  if (ctx.guest || ctx.locked || !ctx.remember) return []
  return saved.slice(0, MAX_WINDOWS - 1)
}

/** Whether the extra windows are written at all (never for a guest). */
export const mayRememberWindows = (ctx: Pick<RestoreContext, 'guest'>): boolean => !ctx.guest
