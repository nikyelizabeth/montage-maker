/**
 * Recording session (task DAW-C2b): main's control-side memory of the input recorder in the native service (protocol v5).
 * Electron-free; works with any `AudioService`.
 *
 *  - The service owns the live recorder. Main keeps the track configuration (input channels per track) and each track's
 *    arm / input gain / monitor mode, so after the supervisor restarts a crashed service the setup is sent again.
 *    A take is NEVER restarted by itself: if the service dies during a take, the take is reported as interrupted.
 *  - Captured audio is written nowhere until the crash-safe capture sink (DAW-C5) exists. Until then `available()` is false in a
 *    normal build, `start` is refused here and by the service, and no UI shows the record controls. With the test hooks on, the
 *    service keeps the take in a bounded memory buffer so the path can be tested.
 *  - The renderer never sees device handles or pipe details; it sends plain numbers and gets a validated status.
 */
import { validateRecStatus, validateRequest, type AudioReply, type AudioRequest, type RecMonitor, type RecStatusReport } from '../shared/audioProtocol'
import type { AudioService } from './audioService'

export type RecResult = { ok: true; status: RecStatusReport } | { ok: false; error: string }

interface TrackSetup {
  armed: boolean
  gain: number
  monitor: RecMonitor
}

export interface RecordingOptions {
  /** True only when recorded audio has somewhere safe to go (DAW-C5), or in test builds with the memory sink. */
  available: () => boolean
}

const NOT_AVAILABLE = 'Recording is not available yet.'
const fail = (error: string): RecResult => ({ ok: false, error })

export class RecordingSession {
  private tracks: number[][] = []
  private setup: TrackSetup[] = []
  private takeRunning = false
  /** Set when the service restarted during a take; cleared by the next start. The take's audio so far is whatever the sink kept. */
  private interrupted = false
  private last: RecStatusReport | null = null
  private listener: ((s: RecStatusReport) => void) | null = null

  private readonly service: AudioService
  private readonly opts: RecordingOptions

  constructor(service: AudioService, opts: RecordingOptions) {
    this.service = service
    this.opts = opts
    service.addReadyListener(() => void this.resync())
    service.addEventListener((e) => {
      if (e.name !== 'recStatus') return
      const v = validateRecStatus(e.data)
      if (!v.ok) return
      this.last = v.value
      this.takeRunning = v.value.recording
      this.listener?.(v.value)
    })
  }

  /** Called with each validated `recStatus` event (about 10 per second while a track is armed or recording). */
  onStatus(fn: (s: RecStatusReport) => void): void {
    this.listener = fn
  }

  get state(): { available: boolean; recording: boolean; interrupted: boolean; tracks: number[][]; setup: TrackSetup[]; last: RecStatusReport | null } {
    return { available: this.opts.available(), recording: this.takeRunning, interrupted: this.interrupted, tracks: this.tracks, setup: this.setup, last: this.last }
  }

  private async send(req: Parameters<AudioService['request']>[0]): Promise<RecResult> {
    const checked = validateRequest({ ...req, id: 0 })
    if (!checked.ok) return fail(checked.error)
    const r: AudioReply = await this.service.request(req)
    if (!r.ok) return fail(r.error)
    const v = validateRecStatus(r.result)
    if (!v.ok) return fail('The audio engine sent an unexpected reply.')
    this.last = v.value
    return { ok: true, status: v.value }
  }

  /** Declares the recording tracks (device input channels per track). Refused while a take runs. Resets arm, gain and monitor. */
  async configure(tracks: unknown): Promise<RecResult> {
    if (this.takeRunning) return fail('Stop the recording first.')
    const checked = validateRequest({ type: 'recConfigure', id: 0, tracks })
    if (!checked.ok) return fail(checked.error)
    const r = await this.send({ type: 'recConfigure', tracks: (checked.value as Extract<AudioRequest, { type: 'recConfigure' }>).tracks })
    if (r.ok) {
      this.tracks = structuredClone((checked.value as Extract<AudioRequest, { type: 'recConfigure' }>).tracks)
      this.setup = this.tracks.map(() => ({ armed: false, gain: 1, monitor: 'off' as RecMonitor }))
    }
    return r
  }

  /** Arm, input gain (clamped to 0..4 by the service) and software monitoring for one track. Allowed during a take (they apply to the next). */
  async setTrack(track: unknown, change: { armed?: boolean; gain?: number; monitor?: RecMonitor }): Promise<RecResult> {
    const req = { type: 'recTrack' as const, track: track as number, ...pick(change) }
    const checked = validateRequest({ ...req, id: 0 })
    if (!checked.ok) return fail(checked.error)
    const r = await this.send(req)
    const t = this.setup[req.track]
    if (r.ok && t) {
      const s = r.status.tracks[req.track]
      if (s) Object.assign(t, { armed: s.armed, gain: s.gain, monitor: s.monitor })
    }
    return r
  }

  async start(): Promise<RecResult> {
    if (!this.opts.available()) return fail(NOT_AVAILABLE)
    this.interrupted = false
    const r = await this.send({ type: 'recStart' })
    if (r.ok) this.takeRunning = true
    return r
  }

  async stop(): Promise<RecResult> {
    const r = await this.send({ type: 'recStop' })
    if (r.ok) this.takeRunning = false
    return r
  }

  async status(): Promise<RecResult> {
    return this.send({ type: 'recStatus' })
  }

  /** On every ready event: sends the track setup again. A take that was running is over (interrupted); it is never restarted. */
  async resync(): Promise<void> {
    if (this.takeRunning) {
      this.takeRunning = false
      this.interrupted = true
    }
    if (this.tracks.length === 0) return
    const r = await this.send({ type: 'recConfigure', tracks: this.tracks })
    if (!r.ok) return
    for (let i = 0; i < this.setup.length; i++) {
      const s = this.setup[i]!
      await this.send({ type: 'recTrack', track: i, armed: s.armed, gain: s.gain, monitor: s.monitor })
    }
  }
}

const pick = (c: { armed?: boolean; gain?: number; monitor?: RecMonitor }): { armed?: boolean; gain?: number; monitor?: RecMonitor } => {
  const o: { armed?: boolean; gain?: number; monitor?: RecMonitor } = {}
  if (c.armed !== undefined) o.armed = c.armed
  if (c.gain !== undefined) o.gain = c.gain
  if (c.monitor !== undefined) o.monitor = c.monitor
  return o
}
