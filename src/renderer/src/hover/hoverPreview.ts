/**
 * Hover previews on media cards. One controller per window: at most one preview plays at a time,
 * and starting one stops previews in the app's other windows (BroadcastChannel 'mm-hover').
 * The controller itself is pure (timers injected) so its rules can be unit tested.
 */

export const HOVER_DELAY_MS = 450

/** A card that can show a preview. start() may resolve its source asynchronously; stop() must release its element. */
export interface HoverTarget {
  start(): void
  stop(): void
}

export interface HoverDeps {
  setTimer: (fn: () => void, ms: number) => number
  clearTimer: (id: number) => void
  /** Tells other windows to stop their previews. */
  post?: () => void
  delayMs?: number
}

export class HoverController {
  private active: HoverTarget | null = null
  private pending: { target: HoverTarget; timer: number } | null = null
  /** Hover autoplay (off by setting or reduced motion); the ▶ button works either way. */
  autoplay = true

  private deps: HoverDeps

  constructor(deps: HoverDeps) {
    this.deps = deps
  }

  /** Pointer entered a card: start after the delay unless autoplay is off. */
  enter(target: HoverTarget): void {
    this.cancelPending()
    if (!this.autoplay || this.active === target) return
    const timer = this.deps.setTimer(() => {
      this.pending = null
      this.play(target)
    }, this.deps.delayMs ?? HOVER_DELAY_MS)
    this.pending = { target, timer }
  }

  /** ▶ button or keyboard: start now; pressing it again on the playing card stops it. */
  toggle(target: HoverTarget): void {
    this.cancelPending()
    if (this.active === target) this.stop(target)
    else this.play(target)
  }

  /** Pointer left, card unmounted, or its preview failed. */
  stop(target: HoverTarget): void {
    if (this.pending?.target === target) this.cancelPending()
    if (this.active === target) {
      this.active = null
      target.stop()
    }
  }

  /** Window hidden or blurred, workspace switched, something locked, setting changed, another window started one. */
  stopAll(): void {
    this.cancelPending()
    const a = this.active
    this.active = null
    a?.stop()
  }

  isActive(target: HoverTarget): boolean {
    return this.active === target
  }

  private play(target: HoverTarget): void {
    if (this.active && this.active !== target) this.active.stop()
    this.active = target
    this.deps.post?.()
    target.start()
  }

  private cancelPending(): void {
    if (!this.pending) return
    this.deps.clearTimer(this.pending.timer)
    this.pending = null
  }
}

export type HoverSource = { as: 'img' | 'video'; url: string } | null

/**
 * What a card plays: GIFs as an image of the original; videos as their existing preview copy, else the original
 * (plain or `mmlib:` while unlocked). Only local files: anything that looks like a remote URL is refused.
 */
export function hoverSource(kind: string, file: string, proxy: string | null, toUrl: (file: string) => string, hdr = false): HoverSource {
  if (!file || /^[a-z][a-z0-9+.-]+:\/\//i.test(file)) return null
  if (kind === 'gif') return { as: 'img', url: toUrl(file) }
  // An HDR original would be shown with the wrong colours: only its tone-mapped preview copy is played.
  if (kind === 'video') return hdr && !proxy ? null : { as: 'video', url: toUrl(proxy ?? file) }
  return null
}

let controller: HoverController | null = null

/** This window's controller (created on first use, wired to the window's events). */
export function hoverController(): HoverController {
  if (controller) return controller
  let channel: BroadcastChannel | null = null
  try {
    channel = new BroadcastChannel('mm-hover')
  } catch {
    channel = null
  }
  const c = new HoverController({
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (id) => window.clearTimeout(id),
    post: () => channel?.postMessage('stop')
  })
  if (channel) channel.onmessage = () => c.stopAll()
  document.addEventListener('visibilitychange', () => document.hidden && c.stopAll())
  window.addEventListener('blur', () => c.stopAll())
  controller = c
  return c
}

/** Stops any hover preview in this window (workspace switch, locking). */
export const stopHoverPreviews = (): void => {
  controller?.stopAll()
  homeController?.stopAll()
}

/** Applies the setting and reduced motion; turning autoplay off stops a playing preview. */
export function setHoverAutoplay(on: boolean): void {
  const c = hoverController()
  if (c.autoplay && !on) c.stopAll()
  c.autoplay = on
}

let homeController: HoverController | null = null

/** Home project-card hover play (700 ms delay; shares the mm-hover stop channel with media cards). */
export function homeHoverController(delayMs: number): HoverController {
  if (homeController) {
    homeController.autoplay = hoverController().autoplay
    return homeController
  }
  let channel: BroadcastChannel | null = null
  try {
    channel = new BroadcastChannel('mm-hover')
  } catch {
    channel = null
  }
  const c = new HoverController({
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (id) => window.clearTimeout(id),
    post: () => channel?.postMessage('stop'),
    delayMs
  })
  if (channel) channel.onmessage = () => c.stopAll()
  document.addEventListener('visibilitychange', () => document.hidden && c.stopAll())
  window.addEventListener('blur', () => c.stopAll())
  c.autoplay = hoverController().autoplay
  homeController = c
  return c
}
