/**
 * Live webcam auto-framing (LV-10 / LIVE-blur-frame).
 *
 * Pure shared TS. A subject box comes from an injected local tracker (nothing here runs a model).
 * `stepFraming` is a deterministic, rate-limited follower: it eases the crop window toward the
 * subject, never exceeds `maxSpeed` (window widths per second), never leaves the frame, holds the
 * current framing when the subject is lost and returns the user's own crop when disabled.
 */

/** Normalised window inside the source frame (0..1). */
export interface FrameWindow {
  x: number
  y: number
  w: number
  h: number
}

/** Subject centre and height as fractions of the frame; null = lost. */
export interface SubjectBox {
  cx: number
  cy: number
}

export interface LiveFramingSettings {
  /** Explicit opt-in; default false. */
  enabled: boolean
  /** Zoom factor >= 1 (window = 1/zoom of the frame). */
  zoom: number
  /** 0 = follow instantly (still speed-limited), 1 = very slow. */
  smoothing: number
  /** Max window movement, frame-widths per second. */
  maxSpeed: number
}

export const DEFAULT_LIVE_FRAMING: LiveFramingSettings = { enabled: false, zoom: 1.5, smoothing: 0.6, maxSpeed: 0.4 }

export const FULL_WINDOW: FrameWindow = { x: 0, y: 0, w: 1, h: 1 }

const num = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d

export function cleanLiveFraming(raw: unknown): LiveFramingSettings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    enabled: o.enabled === true,
    zoom: num(o.zoom, 1, 3, DEFAULT_LIVE_FRAMING.zoom),
    smoothing: num(o.smoothing, 0, 1, DEFAULT_LIVE_FRAMING.smoothing),
    maxSpeed: num(o.maxSpeed, 0.01, 2, DEFAULT_LIVE_FRAMING.maxSpeed)
  }
}

export function cleanWindow(raw: unknown, fallback: FrameWindow = FULL_WINDOW): FrameWindow {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const o = raw as Record<string, unknown>
  const w = num(o.w, 0.05, 1, fallback.w)
  const h = num(o.h, 0.05, 1, fallback.h)
  return { w, h, x: num(o.x, 0, 1 - w, 0), y: num(o.y, 0, 1 - h, 0) }
}

export interface FramingState {
  window: FrameWindow
  /** ms since the subject was last seen. */
  lostMs: number
}

export function initialFramingState(base: FrameWindow = FULL_WINDOW): FramingState {
  return { window: { ...base }, lostMs: 0 }
}

/**
 * Advance one tick. `base` is the user's intentional crop: returned unchanged (and the state reset)
 * while disabled, so turning the feature off restores it exactly.
 */
export function stepFraming(
  state: FramingState,
  subject: SubjectBox | null,
  dtMs: number,
  settings: LiveFramingSettings,
  base: FrameWindow = FULL_WINDOW
): FramingState {
  if (!settings.enabled) return initialFramingState(base)
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0)
  if (!subject || !Number.isFinite(subject.cx) || !Number.isFinite(subject.cy)) {
    // Subject lost: hold the current framing (safe, no drift or snap).
    return { window: state.window, lostMs: state.lostMs + dt }
  }
  const win = 1 / settings.zoom
  const tx = Math.max(0, Math.min(1 - win, subject.cx - win / 2))
  const ty = Math.max(0, Math.min(1 - win, subject.cy - win / 2))
  // Exponential ease (frame-rate independent) then clamp to the speed limit.
  const alpha = settings.smoothing >= 1 ? 0 : 1 - Math.pow(settings.smoothing, dt / 100)
  const maxStep = settings.maxSpeed * (dt / 1000)
  const move = (cur: number, target: number): number => {
    const d = (target - cur) * alpha
    return cur + Math.max(-maxStep, Math.min(maxStep, d))
  }
  const cw = state.window.w
  const ch = state.window.h
  // Size eases toward the target zoom within the same speed limit.
  const nw = state.window.w + Math.max(-maxStep, Math.min(maxStep, (win - cw) * alpha))
  const nh = state.window.h + Math.max(-maxStep, Math.min(maxStep, (win - ch) * alpha))
  const w = Math.max(0.05, Math.min(1, nw))
  const h = Math.max(0.05, Math.min(1, nh))
  return {
    window: { w, h, x: Math.max(0, Math.min(1 - w, move(state.window.x, tx))), y: Math.max(0, Math.min(1 - h, move(state.window.y, ty))) },
    lostMs: 0
  }
}

/** Resample `win` of the frame to fill the whole frame (nearest neighbour, in place). */
export function applyFramingRgba(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, win: FrameWindow): void {
  if (win.w >= 1 && win.h >= 1) return
  const src = new Uint8ClampedArray(rgba)
  for (let y = 0; y < h; y++) {
    const sy = Math.min(h - 1, Math.floor((win.y + ((y + 0.5) / h) * win.h) * h))
    for (let x = 0; x < w; x++) {
      const sx = Math.min(w - 1, Math.floor((win.x + ((x + 0.5) / w) * win.w) * w))
      const o = (y * w + x) * 4
      const i = (sy * w + sx) * 4
      rgba[o] = src[i]!
      rgba[o + 1] = src[i + 1]!
      rgba[o + 2] = src[i + 2]!
      rgba[o + 3] = src[i + 3]!
    }
  }
}

export interface LiveTracker {
  /** Latest subject or null; may reject. Local-only. */
  track(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Promise<SubjectBox | null>
}

/**
 * Non-blocking tracker driver: at most one inference in flight, a stall past `timeoutMs` just drops
 * the optional work (subject reads as lost, framing holds). Never awaited by the frame path.
 */
export class LiveFramingRunner {
  private state: FramingState
  private subject: SubjectBox | null = null
  private inflightSince: number | null = null
  private lastTick: number | null = null
  private gen = 0
  notice: string | null = null

  private settings: LiveFramingSettings
  private readonly tracker: LiveTracker | null
  private readonly base: FrameWindow
  private readonly timeoutMs: number
  private readonly now: () => number

  constructor(
    settings: LiveFramingSettings,
    tracker: LiveTracker | null,
    base: FrameWindow = FULL_WINDOW,
    timeoutMs = 250,
    now: () => number = () => Date.now()
  ) {
    this.settings = settings
    this.tracker = tracker
    this.base = base
    this.timeoutMs = timeoutMs
    this.now = now
    this.state = initialFramingState(base)
    if (settings.enabled && !tracker) this.notice = 'Auto-framing is not available: no local tracking model is installed.'
  }

  setSettings(next: LiveFramingSettings): void {
    this.settings = next
    if (!next.enabled) {
      this.gen++
      this.state = initialFramingState(this.base)
      this.subject = null
      this.inflightSince = null
      this.lastTick = null
      this.notice = null
    }
  }

  /** Per frame: returns the window to apply (user's crop when disabled). */
  frame(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): FrameWindow {
    if (!this.settings.enabled) return { ...this.base }
    const t = this.now()
    if (this.inflightSince !== null && t - this.inflightSince > this.timeoutMs) {
      this.gen++
      this.inflightSince = null
      this.subject = null
      this.notice = 'Auto-framing paused one update: the local model was too slow. Your stream is unaffected.'
    }
    if (this.inflightSince === null && this.tracker) {
      const gen = this.gen
      this.inflightSince = t
      let p: Promise<SubjectBox | null>
      try {
        p = this.tracker.track(new Uint8ClampedArray(rgba), w, h)
      } catch {
        p = Promise.reject(new Error('tracker threw'))
      }
      void p.then(
        (s) => {
          if (gen !== this.gen) return
          this.inflightSince = null
          this.subject = s
        },
        () => {
          if (gen !== this.gen) return
          this.inflightSince = null
          this.subject = null
        }
      )
    }
    const dt = this.lastTick === null ? 0 : t - this.lastTick
    this.lastTick = t
    this.state = stepFraming(this.state, this.subject, dt, this.settings, this.base)
    return this.state.window
  }
}
