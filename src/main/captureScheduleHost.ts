/**
 * Capture schedule host (CAP-schedule). Glue between CaptureArmScheduler and the record-core start path.
 *
 * Electron-free: inject `now`, timers, and `onFire`. Never starts capture by itself without a FireEvent that
 * carries `userInitiated: true` from an explicit arm. Cancel clears the timer so no later fire can occur.
 */
import {
  CaptureArmScheduler,
  type CaptureArmRequest,
  type CaptureArmStatus,
  type CaptureFireEvent
} from '../shared/captureSchedule'

export type ScheduleTimerHandle = { __brand: 'schedule-timer' }

export interface CaptureScheduleHostDeps {
  now?: () => number
  /** Schedule a one-shot timer; tests inject a fake. */
  setTimer?: (fn: () => void, ms: number) => ScheduleTimerHandle
  clearTimer?: (h: ScheduleTimerHandle) => void
  /**
   * Called for each due fire. Must start capture only with `ev.userInitiated` (never invent a silent start).
   * Errors are swallowed into `lastNotice` so a failed fire does not leave a zombie timer without cancel.
   */
  onFire: (ev: CaptureFireEvent) => void | Promise<void>
}

export class CaptureScheduleHost {
  private readonly scheduler: CaptureArmScheduler
  private readonly setTimer: (fn: () => void, ms: number) => ScheduleTimerHandle
  private readonly clearTimer: (h: ScheduleTimerHandle) => void
  private readonly onFire: (ev: CaptureFireEvent) => void | Promise<void>
  private timer: ScheduleTimerHandle | null = null
  private lastNotice: string | null = null
  private busy = false

  constructor(deps: CaptureScheduleHostDeps) {
    this.scheduler = new CaptureArmScheduler(deps.now ?? Date.now)
    this.setTimer =
      deps.setTimer ??
      ((fn, ms) => setTimeout(fn, ms) as unknown as ScheduleTimerHandle)
    this.clearTimer =
      deps.clearTimer ??
      ((h) => clearTimeout(h as unknown as ReturnType<typeof setTimeout>))
    this.onFire = deps.onFire
  }

  get status(): CaptureArmStatus {
    const st = this.scheduler.status
    if (this.lastNotice && !st.notice) return { ...st, notice: this.lastNotice }
    return st
  }

  /** Arms only when `req.userInitiated`. Replaces any previous arm. */
  arm(req: CaptureArmRequest): CaptureArmStatus {
    this.clearPending()
    this.lastNotice = null
    const st = this.scheduler.arm(req)
    if (st.phase === 'armed') this.armNext()
    return this.status
  }

  cancel(): CaptureArmStatus {
    this.clearPending()
    this.lastNotice = null
    return this.scheduler.cancel()
  }

  /** Test/poll hook: advance due fires without waiting for the real timer. */
  async tickNow(): Promise<{ status: CaptureArmStatus; fires: CaptureFireEvent[] }> {
    return this.due()
  }

  private clearPending(): void {
    if (this.timer) {
      this.clearTimer(this.timer)
      this.timer = null
    }
  }

  private armNext(): void {
    this.clearPending()
    const rem = this.scheduler.status.remainingMs
    if (rem == null || this.scheduler.status.phase !== 'armed') return
    this.timer = this.setTimer(() => {
      this.timer = null
      void this.due()
    }, Math.max(0, rem))
  }

  private async due(): Promise<{ status: CaptureArmStatus; fires: CaptureFireEvent[] }> {
    if (this.busy) return { status: this.status, fires: [] }
    this.busy = true
    try {
      const { fires } = this.scheduler.tick()
      for (const ev of fires) {
        if (ev.userInitiated !== true) continue
        try {
          await this.onFire(ev)
        } catch (e) {
          this.lastNotice = e instanceof Error ? e.message : 'Scheduled recording could not start.'
          this.scheduler.cancel()
          this.clearPending()
          return { status: this.status, fires }
        }
      }
      if (this.scheduler.status.phase === 'armed') this.armNext()
      else this.clearPending()
      return { status: this.status, fires }
    } finally {
      this.busy = false
    }
  }
}
