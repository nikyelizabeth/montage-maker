/**
 * DOM attach for shared menu dismiss (outside / Esc / blur / scroll / idle / exclusive).
 * Used by useMenuDismiss; kept separate so tests can drive it with fake timers + jsdom.
 */
import {
  MENU_IDLE_CLOSE_MS,
  idleCloseArm,
  idleCloseRemaining,
  idleCloseSetPaused,
  idleCloseShouldFire,
  isInsideMenu,
  registerOpenMenu,
  type IdleCloseState,
  type MenuDismissReason
} from '../../../shared/menuDismiss'

export type MenuDismissAttachOptions = {
  /** Menu surface + trigger elements that count as "inside". */
  roots: () => Array<Element | null | undefined>
  onClose: (reason: MenuDismissReason) => void
  /** Idle auto-close (default true). */
  idle?: boolean
  /** Close when another menu registers (default true). */
  exclusive?: boolean
  idleMs?: number
  /** Clock / timer injection for tests. */
  now?: () => number
  setTimeout?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>
  clearTimeout?: (id: ReturnType<typeof setTimeout>) => void
  target?: Window & typeof globalThis
}

export type MenuDismissHandle = {
  /** Pause idle while hovered / focused inside. */
  setPaused: (paused: boolean) => void
  /** Reset the idle countdown (pointer/key interaction). */
  bump: () => void
  dispose: () => void
}

export function attachMenuDismiss(opts: MenuDismissAttachOptions): MenuDismissHandle {
  const win = opts.target ?? window
  const now = opts.now ?? (() => Date.now())
  const setT = opts.setTimeout ?? ((fn, ms) => setTimeout(fn, ms))
  const clearT = opts.clearTimeout ?? ((id) => clearTimeout(id))
  const idleOn = opts.idle !== false
  const exclusive = opts.exclusive !== false
  const idleMs = opts.idleMs ?? MENU_IDLE_CLOSE_MS

  let closed = false
  let idle: IdleCloseState = idleOn ? idleCloseArm(now(), idleMs) : { paused: false, deadline: null }
  let timer: ReturnType<typeof setTimeout> | null = null
  let unregister: (() => void) | null = null

  const close = (reason: MenuDismissReason): void => {
    if (closed) return
    closed = true
    if (timer !== null) {
      clearT(timer)
      timer = null
    }
    unregister?.()
    unregister = null
    opts.onClose(reason)
  }

  const scheduleIdle = (): void => {
    if (!idleOn || closed) return
    if (timer !== null) {
      clearT(timer)
      timer = null
    }
    const rem = idleCloseRemaining(idle, now())
    if (rem === null) return
    if (rem === 0) {
      close('idle')
      return
    }
    timer = setT(() => {
      timer = null
      if (idleCloseShouldFire(idle, now())) close('idle')
      else scheduleIdle()
    }, rem)
  }

  const setPaused = (paused: boolean): void => {
    if (!idleOn || closed) return
    idle = idleCloseSetPaused(idle, paused, now(), idleMs)
    scheduleIdle()
  }

  const bump = (): void => {
    if (!idleOn || closed) return
    if (idle.paused) return
    idle = idleCloseArm(now(), idleMs)
    scheduleIdle()
  }

  const inside = (node: Node | null): boolean => isInsideMenu(node, opts.roots())

  const onDown = (e: MouseEvent): void => {
    if (!inside(e.target as Node)) close('outside')
    else bump()
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      close('escape')
      return
    }
    if (inside(e.target as Node)) bump()
  }
  const onBlur = (): void => close('blur')
  const onScroll = (e: Event): void => {
    const t = e.target
    // Prefer the window's Node (jsdom tests); fall back to duck-typing.
    const NodeCtor = win.Node as typeof Node | undefined
    if (t && ((NodeCtor && t instanceof NodeCtor) || typeof (t as Node).nodeType === 'number') && inside(t as Node)) return
    close('scroll')
  }

  win.addEventListener('mousedown', onDown)
  win.addEventListener('keydown', onKey)
  win.addEventListener('blur', onBlur)
  win.document.addEventListener('scroll', onScroll, true)

  if (exclusive) {
    unregister = registerOpenMenu(() => close('replaced'))
  }
  scheduleIdle()

  return {
    setPaused,
    bump,
    dispose: () => {
      if (closed) {
        win.removeEventListener('mousedown', onDown)
        win.removeEventListener('keydown', onKey)
        win.removeEventListener('blur', onBlur)
        win.document.removeEventListener('scroll', onScroll, true)
        return
      }
      closed = true
      if (timer !== null) {
        clearT(timer)
        timer = null
      }
      unregister?.()
      unregister = null
      win.removeEventListener('mousedown', onDown)
      win.removeEventListener('keydown', onKey)
      win.removeEventListener('blur', onBlur)
      win.document.removeEventListener('scroll', onScroll, true)
    }
  }
}
