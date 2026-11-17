/**
 * DAW-E6-3: plugin delay compensation figures for the Mix view. Main asks the service for `getPdc` (protocol >= 17) after a
 * graph or plugin slot change, and at most 2 times a second while the Mix view is open; the service's `pdcChanged` events
 * (a re-plan, possibly during a take) pass straight through. Notices carry graph track ids and numbers only (no plugin
 * paths, no names). Electron-free; one instance per music playback session, so a video-only project never creates one
 * and never starts the service. A session end (lock, project close) drops the instance with the session.
 */
import { LOW_LATENCY_PROTOCOL, PDC_PROTOCOL, pdcOutputFigures, validPdcChangedEvent, validPdcReport, type PdcReport } from '../shared/audioProtocol'
import { isValidId } from '../shared/audioGraph'
import type { AudioService } from './audioService'

/** Mix view poll period (2 Hz at most). */
export const PDC_POLL_MS = 500

/** What `audio:pdc` carries to the editor window (checked again there: shared/music/pdcDisplay.ts validatePdcNotice).
 *  R12b: lowLatency / liveSamples are always filled in (older service: off, liveSamples = totalSamples). */
export type PdcWireNotice = PdcReport & { duringRecording: boolean; changed: boolean; lowLatency: boolean; liveSamples: number }

/** R12b low-latency record mode request: the live (armed / monitored) graph track ids, at most this many. */
export const MAX_LOW_LATENCY_TRACKS = 256
export type LowLatencyResult = { ok: true; applied: boolean } | { ok: false; error: string }

/** Checks an `audio:pdc:lowLatency` payload from the editor window; null = refused. Ids are de-duplicated. */
export function parseLowLatency(onRaw: unknown, tracksRaw: unknown): { on: boolean; tracks: string[] } | null {
  if (typeof onRaw !== 'boolean' || !Array.isArray(tracksRaw) || tracksRaw.length > MAX_LOW_LATENCY_TRACKS || !tracksRaw.every(isValidId)) return null
  return { on: onRaw, tracks: onRaw ? [...new Set(tracksRaw as string[])] : [] }
}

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
  // R12b: the wanted low-latency mode, and the key of what this service has (null = unknown, e.g. after a restart).
  private low: { on: boolean; tracks: string[] } = { on: false, tracks: [] }
  private lowSent: string | null = JSON.stringify({ on: false, tracks: [] }) // a fresh service starts with the mode off
  private lowChain: Promise<unknown> = Promise.resolve()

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
      this.lowSent = JSON.stringify({ on: false, tracks: [] }) // a restarted service plans normally: send the wanted mode again
      if (this.low.on) void this.applyLow()
      this.poke()
    })
  }

  /**
   * R12b low-latency record mode: while on, the given graph tracks (armed / monitored) are never delayed to line up with
   * slower tracks. Session state only (never saved): a restarted service gets it again, dispose() switches it off. The service
   * refuses a change during a take (the result says so; nothing is retried behind the caller's back).
   */
  setLowLatency(on: boolean, tracks: readonly string[]): Promise<LowLatencyResult> {
    this.low = { on, tracks: on ? [...tracks] : [] }
    return this.applyLow()
  }

  get lowLatency(): { on: boolean; tracks: readonly string[] } { return this.low }

  private applyLow(): Promise<LowLatencyResult> {
    const run = async (): Promise<LowLatencyResult> => {
      if (this.disposed) return { ok: false, error: 'No music session.' }
      const want = { ...this.low }
      const key = JSON.stringify(want)
      if (key === this.lowSent) return { ok: true, applied: false }
      if (this.deps.service.protocolVersion < LOW_LATENCY_PROTOCOL) return want.on ? { ok: false, error: 'The audio service is too old for low-latency recording.' } : { ok: true, applied: false }
      const reply = await this.deps.service.request({ type: 'pdcLowLatency', on: want.on, tracks: want.tracks })
      if (!reply.ok) return { ok: false, error: reply.error }
      this.lowSent = key
      if (!this.disposed && validPdcReport(reply.result)) {
        this.lastKey = keyOf(reply.result)
        this.deps.emit(notice(reply.result, false, true))
      }
      return { ok: true, applied: true }
    }
    const p = this.lowChain.then(run, run) // serialised: the last wanted state is what the service ends with
    this.lowChain = p.catch(() => undefined)
    return p.catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : 'The audio service did not answer.' }))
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

  /** Session end: no more requests or notices. R12b: a low-latency mode this session switched on is switched off (best effort;
   *  a stopped service has no mode to restore anyway). */
  dispose(): void {
    if (this.disposed) return
    const wasOn = this.low.on || this.lowSent !== JSON.stringify({ on: false, tracks: [] })
    this.low = { on: false, tracks: [] }
    if (wasOn && this.deps.service.protocolVersion >= LOW_LATENCY_PROTOCOL) {
      const off = (): Promise<unknown> => this.deps.service.request({ type: 'pdcLowLatency', on: false, tracks: [] }).catch(() => undefined)
      this.lowChain = this.lowChain.then(off, off)
    }
    this.disposed = true
    if (this.timer !== null) this.timers.clearInterval(this.timer)
    this.timer = null
  }
}

/** Only the known fields travel on (no extra service keys); 3589aa fields filled in for older services. */
const notice = (r: PdcReport, duringRecording: boolean, changed: boolean): PdcWireNotice => ({
  totalSamples: r.totalSamples, ...pdcOutputFigures(r), limited: r.limited, replans: r.replans,
  tracks: r.tracks.map((t) => ({ track: t.track, latencySamples: t.latencySamples })), duringRecording, changed,
  lowLatency: r.lowLatency === true, liveSamples: r.liveSamples ?? r.totalSamples,
})

const keyOf = (r: PdcReport): string => {
  const f = pdcOutputFigures(r)
  return `${r.totalSamples}|${f.masterSamples}|${f.outputSamples}|${r.limited}|${r.lowLatency === true}|${r.liveSamples ?? r.totalSamples}|${r.tracks.map((t) => `${t.track}:${t.latencySamples}`).join(',')}`
}
