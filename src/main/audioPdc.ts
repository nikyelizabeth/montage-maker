/**
 * DAW-E6-3: plugin delay compensation figures for the Mix view. Main asks the service for `getPdc` (protocol >= 17) after a
 * graph or plugin slot change, and at most 2 times a second while the Mix view is open; the service's `pdcChanged` events
 * (a re-plan, possibly during a take) pass straight through. Notices carry graph track ids and numbers only (no plugin
 * paths, no names). Electron-free; one instance per music playback session, so a video-only project never creates one
 * and never starts the service. A session end (lock, project close) drops the instance with the session.
 */
import { PDC_PROTOCOL, pdcOutputFigures, validPdcChangedEvent, validPdcReport, type PdcReport } from '../shared/audioProtocol'
import type { AudioService } from './audioService'

/** Mix view poll period (2 Hz at most). */
export const PDC_POLL_MS = 500

/** What `audio:pdc` carries to the editor window (checked again there: shared/music/pdcDisplay.ts validatePdcNotice). */
export type PdcWireNotice = PdcReport & { duringRecording: boolean; changed: boolean }

export interface PdcPollerDeps {
  service: Pick<AudioService, 'request' | 'addEventListener' | 'addReadyListener' | 'protocolVersion'>
  emit: (n: PdcWireNotice) => void
  /** Test seam for the poll timer. */
  timers?: { setInterval: (fn: () => void, ms: number) => unknown; clearInterval: (h: unknown) => void }
}

const DEFAULT_TIMERS = {
  setInterval: (fn: () => void, ms: number): unknown => setInterval(fn, ms),
  clearInterval: (h: unknown): void => clearInterval(h as ReturnType<typeof setInterval>),
}

export class PdcPoller {
  private readonly deps: PdcPollerDeps
  private readonly timers: NonNullable<PdcPollerDeps['timers']>
  private timer: unknown = null
  private inFlight = false
  private again = false
  private lastKey = ''
  private disposed = false

  constructor(deps: PdcPollerDeps) {
    this.deps = deps
    this.timers = deps.timers ?? DEFAULT_TIMERS
    deps.service.addEventListener((e) => {
      if (this.disposed) return
      if (e.name === 'pdcChanged') {
        if (!validPdcChangedEvent(e.data)) return
        const d = e.data
        this.lastKey = keyOf(d)
        this.deps.emit(notice(d, d.duringRecording, true))
      } else if (e.name === 'pluginSlot') this.poke() // a slot started, crashed or restarted: its latency may differ
    })
    deps.service.addReadyListener((restarted) => {
      if (this.disposed || !restarted) return
      this.lastKey = '' // a new service: report again even if the figures match
      this.poke()
    })
  }

  /** A graph or plugin slot change: one `getPdc` (a request already running is followed by one more). */
  poke(): void {
    if (this.disposed || this.deps.service.protocolVersion < PDC_PROTOCOL) return
    if (this.inFlight) { this.again = true; return }
    this.inFlight = true
    void this.deps.service.request({ type: 'getPdc' }).then((reply) => {
      this.inFlight = false
      if (this.disposed) return
      if (reply.ok && validPdcReport(reply.result)) {
        const r = reply.result
        const k = keyOf(r)
        if (k !== this.lastKey) {
          this.lastKey = k
          this.deps.emit(notice(r, false, false))
        }
      }
      if (this.again) { this.again = false; this.poke() }
    })
  }

  /** The Mix view opened (true) or closed (false). While open: a poll every PDC_POLL_MS; closed: polls only on changes. */
  watch(open: boolean): void {
    if (this.disposed) return
    if (open && this.timer === null) {
      this.lastKey = '' // a freshly opened view gets the current figures
      this.poke()
      this.timer = this.timers.setInterval(() => this.poke(), PDC_POLL_MS)
    } else if (!open && this.timer !== null) {
      this.timers.clearInterval(this.timer)
      this.timer = null
    }
  }

  get watching(): boolean { return this.timer !== null }

  /** Session end: no more requests or notices. */
  dispose(): void {
    this.disposed = true
    if (this.timer !== null) this.timers.clearInterval(this.timer)
    this.timer = null
  }
}

/** Only the known fields travel on (no extra service keys); 3589aa fields filled in for older services. */
const notice = (r: PdcReport, duringRecording: boolean, changed: boolean): PdcWireNotice => ({
  totalSamples: r.totalSamples, ...pdcOutputFigures(r), limited: r.limited, replans: r.replans,
  tracks: r.tracks.map((t) => ({ track: t.track, latencySamples: t.latencySamples })), duringRecording, changed,
})

const keyOf = (r: PdcReport): string => {
  const f = pdcOutputFigures(r)
  return `${r.totalSamples}|${f.masterSamples}|${f.outputSamples}|${r.limited}|${r.tracks.map((t) => `${t.track}:${t.latencySamples}`).join(',')}`
}
