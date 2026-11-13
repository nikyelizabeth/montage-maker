/**
 * DAW-E6c (EP-4): performance panel figures. Main asks the service for `getPerf` (protocol >= 18) twice a second, ONLY while
 * the editor's Performance panel is open; the first call switches the engine's per-node timing on and the service switches
 * it off again 3 s after the last call, so a closed panel costs nothing beyond the engine's counters. Notices (`audio:perf`)
 * carry graph track ids and numbers only. Electron-free; one instance per music playback session (a video-only project never
 * creates one and never starts the service).
 */
import { PERF_PROTOCOL } from '../shared/audioProtocol'
import { validPerfReport, type PerfReport } from '../shared/music/perfDiagnostics'
import type { AudioService } from './audioService'

/** Panel poll period (2 Hz). */
export const PERF_POLL_MS = 500

export interface PerfPollerDeps {
  service: Pick<AudioService, 'request' | 'protocolVersion'>
  emit: (r: PerfReport) => void
  timers?: { setInterval: (fn: () => void, ms: number) => unknown; clearInterval: (h: unknown) => void }
}

const DEFAULT_TIMERS = {
  setInterval: (fn: () => void, ms: number): unknown => setInterval(fn, ms),
  clearInterval: (h: unknown): void => clearInterval(h as ReturnType<typeof setInterval>),
}

export class PerfPoller {
  private readonly deps: PerfPollerDeps
  private readonly timers: NonNullable<PerfPollerDeps['timers']>
  private timer: unknown = null
  private inFlight = false
  private disposed = false

  constructor(deps: PerfPollerDeps) {
    this.deps = deps
    this.timers = deps.timers ?? DEFAULT_TIMERS
  }

  /** One getPerf (skipped while one is running: a slow service never piles requests up). */
  poll(): void {
    if (this.disposed || this.inFlight || this.deps.service.protocolVersion < PERF_PROTOCOL) return
    this.inFlight = true
    void this.deps.service.request({ type: 'getPerf' }).then((reply) => {
      this.inFlight = false
      if (this.disposed || this.timer === null || !reply.ok) return // closed meanwhile: nothing more is sent
      const r = validPerfReport(reply.result)
      if (r) this.deps.emit(r)
    }, () => { this.inFlight = false })
  }

  /** The panel opened (true) or closed (false). Closed = no requests at all (the service then stops timing by itself). */
  watch(open: boolean): void {
    if (this.disposed) return
    if (open && this.timer === null) {
      this.timer = this.timers.setInterval(() => this.poll(), PERF_POLL_MS)
      this.poll()
    } else if (!open && this.timer !== null) {
      this.timers.clearInterval(this.timer)
      this.timer = null
    }
  }

  get watching(): boolean { return this.timer !== null }

  dispose(): void {
    this.disposed = true
    if (this.timer !== null) this.timers.clearInterval(this.timer)
    this.timer = null
  }
}
