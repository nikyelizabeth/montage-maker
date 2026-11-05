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
import type { RecordingStore, TakeWriter } from './recordingStore'

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const PULL_FRAMES = 4096
const PULL_IDLE_MS = 40

export type RecResult = { ok: true; status: RecStatusReport } | { ok: false; error: string }

interface TrackSetup {
  armed: boolean
  gain: number
  monitor: RecMonitor
}

export interface RecordingOptions {
  /** True when recording may be offered (music studio enabled, or test hooks). */
  available: () => boolean
  /**
   * DAW-C5 crash-safe capture: when set, a take is pulled from the service (`recPull`, about every 40 ms) and every block is written
   * and flushed through the store before the next is requested; a protected profile's store only writes encrypted records.
   * Without it nothing is written (the service keeps a bounded memory queue only), which only the unit tests use.
   */
  capture?: { store: RecordingStore; sampleRate: () => number | null }
}

export interface TakeInfo {
  id: string
  /** Frames flushed to disk per configured track. */
  frames: number[]
  /** Why the capture ended early (disk or key problem, engine restart). The flushed audio is kept and offered for recovery at the next start. */
  error?: string
  finished: boolean
  /** Set when the take was stopped by the profile locking, a logout or the input device disconnecting (DAW-C9). */
  stoppedBy?: StopReason
  /** Plain-language notice for the user; the flushed audio is kept as a recoverable take (never merged or deleted by itself). */
  notice?: string
  recoverable?: boolean
}

export type StopReason = 'lock' | 'logout' | 'device'

const NOTICES: Record<StopReason, string> = {
  lock: 'The profile was locked, so the recording was stopped. What was captured is saved (encrypted) and can be recovered after you unlock.',
  logout: 'You signed out, so the recording was stopped. What was captured is saved and can be recovered the next time you sign in.',
  device: 'The audio device was disconnected, so the recording was stopped. What was captured is saved and can be recovered.'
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
      if (e.name === 'deviceState') {
        if ((e.data as Record<string, unknown> | undefined)?.['state'] === 'disconnected') void this.safeStop('device')
        return
      }
      if (e.name !== 'recStatus') return
      const v = validateRecStatus(e.data)
      if (!v.ok) return
      this.last = v.value
      this.takeRunning = v.value.recording || this.writer !== null
      this.listener?.(v.value)
    })
  }

  private noticeListener: ((reason: StopReason, message: string) => void) | null = null
  /** Called when a take was stopped by lock, logout or device disconnect (the visible notice). */
  onNotice(fn: (reason: StopReason, message: string) => void): void {
    this.noticeListener = fn
  }

  private safe: StopReason | null = null

  /**
   * Stops a running take safely for lock, logout or device disconnect. The key copy is pinned synchronously (call this before the
   * lock destroys the key); the engine is stopped, every queued block is pulled, sealed and flushed, and the take is left
   * recoverable (journal still `recording`, so the next start offers it). Resolves when everything is on disk. No-op without a take.
   */
  async safeStop(reason: StopReason): Promise<TakeInfo | null> {
    const w = this.writer
    const pump = this.pump
    if (!w || !pump || this.safe) return this.take
    w.pinKey()
    this.safe = reason
    if (this.take) {
      this.take.stoppedBy = reason
      this.take.notice = NOTICES[reason]
      this.take.recoverable = true
    }
    this.noticeListener?.(reason, NOTICES[reason])
    const r = await this.service.request({ type: 'recStop' }).catch(() => null)
    if (r?.ok) this.takeRunning = false
    this.stopping = true
    await pump
    return this.take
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

  // ---- crash-safe capture (DAW-C5) ----
  private writer: TakeWriter | null = null
  private pump: Promise<void> | null = null
  private stopping = false
  private aborted = false
  private pulled: number[] = []
  private take: TakeInfo | null = null

  /** The last take's capture result (null before the first). */
  get lastTake(): TakeInfo | null {
    return this.take
  }

  async start(): Promise<RecResult> {
    if (!this.opts.available()) return fail(NOT_AVAILABLE)
    if (this.writer) return fail('Already recording.')
    this.interrupted = false
    const cap = this.opts.capture
    let w: TakeWriter | null = null
    if (cap) {
      const rate = cap.sampleRate()
      if (!rate) return fail('Open an audio device first.')
      try {
        w = await cap.store.begin({ sampleRate: rate, channels: this.tracks.map((t) => t.length), startPosition: Math.max(0, this.last?.samplePosition ?? 0) })
      } catch (err) {
        return fail((err as Error).message)
      }
    }
    const r = await this.send({ type: 'recStart' })
    if (!r.ok) {
      if (w) {
        await w.abandon()
        await cap!.store.discard(w.id).catch(() => {}) // nothing was recorded: the empty take is not offered for recovery
      }
      return r
    }
    this.takeRunning = true
    if (w) {
      this.writer = w
      this.stopping = false
      this.aborted = false
      this.pulled = this.setup.map((s) => (s.armed ? 1 : 0))
      this.take = { id: w.id, frames: this.tracks.map(() => 0), finished: false }
      this.pump = this.runPump(w)
    }
    return r
  }

  async stop(): Promise<RecResult> {
    const r = await this.send({ type: 'recStop' })
    if (r.ok) this.takeRunning = false
    if (this.pump) {
      this.stopping = true
      await this.pump
    }
    return r
  }

  /** Pulls, writes and flushes blocks until the take is over. Never throws: a failure is kept in `lastTake.error`. */
  private async runPump(w: TakeWriter): Promise<void> {
    let error: string | undefined
    try {
      for (;;) {
        if (this.aborted) throw new Error('The audio engine restarted during the recording.')
        const finalPass = this.stopping
        const more = await this.pullOnce(w)
        if (finalPass && !more) break
        if (!more) await sleep(PULL_IDLE_MS)
      }
    } catch (err) {
      error = (err as Error).message
      // Stop the engine side too, so it does not keep filling its queue for a take that can no longer be saved.
      void this.service.request({ type: 'recStop' }).catch(() => {})
    }
    const t = this.take
    if (t) {
      t.frames = this.tracks.map((_, i) => w.framesWritten(i))
      if (error) t.error = error
    }
    try {
      if (error || this.safe) await w.abandon() // stays `recording` in its journal: offered as a recovered take at the next start
      else {
        await w.finish()
        if (t) t.finished = true
      }
    } catch (err) {
      if (t) t.error = (err as Error).message
    }
    this.writer = null
    this.pump = null
    this.safe = null
    this.takeRunning = false
  }

  /** One round over the armed tracks; true when any track still has queued frames. */
  private async pullOnce(w: TakeWriter): Promise<boolean> {
    let more = false
    for (let i = 0; i < this.pulled.length; i++) {
      if (!this.pulled[i]) continue
      const r = await this.service.request({ type: 'recPull', track: i, frames: PULL_FRAMES })
      if (!r.ok) throw new Error(r.error === 'timeout' || r.error === 'engine stopped' ? 'The audio engine stopped during the recording.' : r.error)
      const o = r.result['offset']
      const n = r.result['frames']
      const ch = r.result['channels']
      const data = r.result['data']
      const rest = r.result['remaining']
      if (typeof o !== 'number' || typeof n !== 'number' || typeof ch !== 'number' || typeof data !== 'string' || typeof rest !== 'number') throw new Error('The audio engine sent a damaged piece of audio.')
      const buf = Buffer.from(data, 'base64')
      if (ch !== this.tracks[i]?.length || buf.length !== n * ch * 4 || o !== w.framesWritten(i)) throw new Error('The audio engine sent a damaged piece of audio.')
      if (n > 0) {
        const f = new Float32Array(n * ch)
        Buffer.from(f.buffer).set(buf)
        await w.write(i, o, f)
      }
      if (rest > 0) more = true
    }
    return more
  }

  async status(): Promise<RecResult> {
    return this.send({ type: 'recStatus' })
  }

  /** On every ready event: sends the track setup again. A take that was running is over (interrupted); it is never restarted. */
  async resync(): Promise<void> {
    if (this.takeRunning) {
      this.takeRunning = false
      this.interrupted = true
      this.aborted = true // the pump ends the capture; what was flushed stays saved and is offered for recovery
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
