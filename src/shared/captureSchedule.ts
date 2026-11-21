/**
 * Capture schedule arming (CAP-schedule / CP-10 delayed + interval). Pure and Electron-free.
 *
 * Privacy (binding):
 * - Arming is an explicit user action (`userInitiated: true`). A timer never arms itself.
 * - A fire only happens after a successful arm; cancel before the first fire leaves the scheduler idle
 *   with zero fires — nothing to hand to CaptureController.start, so no capture exists.
 * - While armed, `status.visible` is true (countdown / armed label). Silent background capture is impossible
 *   in this model: there is no path that emits a fire without a prior visible arm.
 * - Each FireEvent carries `userInitiated: true` from the original arm. Callers must pass that through to
 *   CaptureController.start / capture:start — never invent a silent start.
 * - Advanced time-lapse polish is out of scope here (1.6.23b candidate).
 */

export type CaptureScheduleMode = 'delay' | 'interval'

/** Suggested delay presets (3 / 5 / 10 s). UI may offer these; values are not exclusive. */
export const CAPTURE_DELAY_PRESETS_MS = [3_000, 5_000, 10_000] as const

/** Suggested interval presets: 5 s, 10 s, 30 s, 1 min, 5 min. */
export const CAPTURE_INTERVAL_PRESETS_MS = [5_000, 10_000, 30_000, 60_000, 300_000] as const

export const CAPTURE_SCHEDULE_CAPS = {
  /** Shortest allowed delay/interval (avoid accidental zero / sub-frame spam). */
  minEveryMs: 1_000,
  /** Longest allowed delay/interval (24 h). */
  maxEveryMs: 24 * 60 * 60 * 1_000,
  /** Safety cap on interval fires from one arm (person can re-arm). */
  maxFires: 10_000
} as const

export interface CaptureArmRequest {
  mode: CaptureScheduleMode
  /** Delay before the single fire, or interval between fires. */
  everyMs: number
  /** Must be true — timers never arm from automation. */
  userInitiated: boolean
  /** Interval only: stop after this many fires. Capped; omit = until cancel / maxFires. */
  maxFires?: number
}

export type CaptureArmPhase = 'idle' | 'armed'

export interface CaptureArmStatus {
  phase: CaptureArmPhase
  mode: CaptureScheduleMode | null
  everyMs: number | null
  /** Ms until the next fire; null when idle. */
  remainingMs: number | null
  /** True the whole time a timer is armed — privacy: never silent. */
  visible: boolean
  label: string
  cancelEnabled: boolean
  notice: string | null
  fireCount: number
}

/** Emitted when a timer fires. Always user-initiated from the arm that created it. */
export interface CaptureFireEvent {
  userInitiated: true
  mode: CaptureScheduleMode
  /** 0-based index within this arm. */
  fireIndex: number
  atMs: number
}

function idleStatus(notice: string | null = null, fireCount = 0): CaptureArmStatus {
  return {
    phase: 'idle',
    mode: null,
    everyMs: null,
    remainingMs: null,
    visible: false,
    label: '',
    cancelEnabled: false,
    notice,
    fireCount
  }
}

function validateEveryMs(everyMs: number): string | null {
  if (!Number.isFinite(everyMs) || everyMs < CAPTURE_SCHEDULE_CAPS.minEveryMs) {
    return `Choose at least ${CAPTURE_SCHEDULE_CAPS.minEveryMs / 1000} second.`
  }
  if (everyMs > CAPTURE_SCHEDULE_CAPS.maxEveryMs) {
    return 'That delay is too long.'
  }
  return null
}

function formatDuration(ms: number): string {
  if (ms >= 60_000 && ms % 60_000 === 0) {
    const m = ms / 60_000
    return m === 1 ? '1 minute' : `${m} minutes`
  }
  const s = Math.max(1, Math.round(ms / 1000))
  return s === 1 ? '1 second' : `${s} seconds`
}

function armedLabel(mode: CaptureScheduleMode, remainingMs: number, everyMs: number): string {
  const left = formatDuration(Math.max(0, remainingMs))
  if (mode === 'delay') return `Recording starts in ${left}`
  return `Next recording in ${left} (every ${formatDuration(everyMs)})`
}

/**
 * Fake-clock-friendly arming scheduler. Inject `now` in tests; call `tick()` after advancing the clock
 * (or on a real timer). Does not start capture itself — only emits FireEvents for the glue layer.
 */
export class CaptureArmScheduler {
  private readonly now: () => number
  private phase: CaptureArmPhase = 'idle'
  private mode: CaptureScheduleMode | null = null
  private everyMs: number | null = null
  private nextAt: number | null = null
  private fireCount = 0
  private maxFires: number = CAPTURE_SCHEDULE_CAPS.maxFires
  private notice: string | null = null

  constructor(now: () => number = Date.now) {
    this.now = now
  }

  get status(): CaptureArmStatus {
    if (this.phase !== 'armed' || this.mode === null || this.everyMs === null || this.nextAt === null) {
      return idleStatus(this.notice, this.fireCount)
    }
    const remainingMs = Math.max(0, this.nextAt - this.now())
    return {
      phase: 'armed',
      mode: this.mode,
      everyMs: this.everyMs,
      remainingMs,
      visible: true,
      label: armedLabel(this.mode, remainingMs, this.everyMs),
      cancelEnabled: true,
      notice: this.notice,
      fireCount: this.fireCount
    }
  }

  /** Arms a delayed or interval timer. Refuses without `userInitiated: true`. */
  arm(req: CaptureArmRequest): CaptureArmStatus {
    if (!req.userInitiated) {
      this.notice = 'Arming starts only when you choose it.'
      return this.status
    }
    const bad = validateEveryMs(req.everyMs)
    if (bad) {
      this.notice = bad
      return this.status
    }
    if (req.mode !== 'delay' && req.mode !== 'interval') {
      this.notice = 'Choose a delay or an interval.'
      return this.status
    }
    let maxFires: number = CAPTURE_SCHEDULE_CAPS.maxFires
    if (req.mode === 'delay') maxFires = 1
    else if (typeof req.maxFires === 'number' && Number.isFinite(req.maxFires) && req.maxFires >= 1) {
      maxFires = Math.min(CAPTURE_SCHEDULE_CAPS.maxFires, Math.floor(req.maxFires))
    }

    this.phase = 'armed'
    this.mode = req.mode
    this.everyMs = req.everyMs
    this.nextAt = this.now() + req.everyMs
    this.fireCount = 0
    this.maxFires = maxFires
    this.notice = null
    return this.status
  }

  /** Cancels a pending arm. Safe when idle. Leaves no pending fire (no capture). */
  cancel(): CaptureArmStatus {
    const had = this.phase === 'armed'
    this.phase = 'idle'
    this.mode = null
    this.everyMs = null
    this.nextAt = null
    this.maxFires = CAPTURE_SCHEDULE_CAPS.maxFires
    this.notice = had ? 'Scheduled recording cancelled.' : this.notice
    // fireCount kept so tests can see prior fires; cancel-before-fire keeps it 0.
    return this.status
  }

  /**
   * Poll after the clock advances. Returns every fire that is due (usually 0 or 1).
   * Delay: one fire then idle. Interval: re-arms until cancel or maxFires.
   */
  tick(): { status: CaptureArmStatus; fires: CaptureFireEvent[] } {
    const fires: CaptureFireEvent[] = []
    while (
      this.phase === 'armed' &&
      this.mode !== null &&
      this.everyMs !== null &&
      this.nextAt !== null &&
      this.now() >= this.nextAt &&
      this.fireCount < this.maxFires
    ) {
      const atMs = this.nextAt
      const mode = this.mode
      const every = this.everyMs
      const fireIndex = this.fireCount
      this.fireCount += 1
      fires.push({ userInitiated: true, mode, fireIndex, atMs })

      if (mode === 'delay' || this.fireCount >= this.maxFires) {
        this.phase = 'idle'
        this.mode = null
        this.everyMs = null
        this.nextAt = null
        this.notice = null
        break
      }
      // Interval: schedule the next fire from the previous due time (no drift pile-up if tick is late).
      this.nextAt = atMs + every
    }
    return { status: this.status, fires }
  }
}

/** True when a FireEvent is safe to pass to CaptureController.start as user-initiated. */
export function fireIsUserInitiated(ev: CaptureFireEvent): boolean {
  return ev.userInitiated === true
}
