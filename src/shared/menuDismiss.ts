/**
 * Shared menu / popover / dropdown dismiss rules (UX-menus-dismiss-outside-click-and-idle).
 * Pure helpers + exclusive-open registry; DOM wiring lives in the renderer hook.
 */

/** Idle auto-close when the pointer is outside and focus is not inside the menu. */
export const MENU_IDLE_CLOSE_MS = 8000

export type MenuDismissReason = 'outside' | 'escape' | 'blur' | 'scroll' | 'idle' | 'replaced'

export type IdleCloseState = {
  /** True while pointer is over the surface or keyboard focus is inside it. */
  paused: boolean
  /** Absolute deadline (ms); null while paused or when idle is disabled. */
  deadline: number | null
}

/** Start / reset the idle countdown from `now`. */
export function idleCloseArm(now: number, ms: number = MENU_IDLE_CLOSE_MS): IdleCloseState {
  return { paused: false, deadline: now + ms }
}

/** Pause (hover/focus inside) or resume the idle countdown. */
export function idleCloseSetPaused(state: IdleCloseState, paused: boolean, now: number, ms: number = MENU_IDLE_CLOSE_MS): IdleCloseState {
  if (paused) return { paused: true, deadline: null }
  if (state.paused === false && state.deadline !== null) return state
  return { paused: false, deadline: now + ms }
}

/** True when the idle deadline has been reached while not paused. */
export function idleCloseShouldFire(state: IdleCloseState, now: number): boolean {
  return !state.paused && state.deadline !== null && now >= state.deadline
}

/** Remaining ms until idle close, or null when paused / disarmed. */
export function idleCloseRemaining(state: IdleCloseState, now: number): number | null {
  if (state.paused || state.deadline === null) return null
  return Math.max(0, state.deadline - now)
}

type Closer = { close: () => void }

const openMenus: Closer[] = []

/**
 * Register an open menu. Closes every other registered menu (reason: replaced), then
 * returns an unregister function. Safe under re-entrant close.
 */
export function registerOpenMenu(close: () => void): () => void {
  const entry: Closer = { close }
  const others = openMenus.slice()
  openMenus.length = 0
  openMenus.push(entry)
  for (const o of others) {
    try {
      o.close()
    } catch {
      /* ignore */
    }
  }
  return (): void => {
    const i = openMenus.indexOf(entry)
    if (i >= 0) openMenus.splice(i, 1)
  }
}

/** Test helper: how many menus are currently registered as open. */
export function openMenuCount(): number {
  return openMenus.length
}

/** Test helper: clear the exclusive-open registry. */
export function resetOpenMenus(): void {
  openMenus.length = 0
}

/** True when `node` is inside any of the given elements (missing refs ignored). */
export function isInsideMenu(node: Node | null, roots: Array<Element | null | undefined>): boolean {
  if (!node) return false
  for (const r of roots) {
    if (r && r.contains(node)) return true
  }
  return false
}
