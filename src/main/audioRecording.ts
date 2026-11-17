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
import { MAX_COUNT_IN_SAMPLES } from '../shared/audioGraph'
import { validateRecStatus, validateRequest, type AudioReply, type AudioRequest, type RecMonitor, type RecStatusReport, type RecTrackSpec } from '../shared/audioProtocol'
import type { RecordOnSignalSettings } from '../shared/music/recordSafe'
import type { AudioService } from './audioService'
import type { BufferKey } from './crypto'
import type { ExportedTake, RecordingStore, TakeMark, TakeWriter } from './recordingStore'

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const PULL_FRAMES = 4096
const PULL_IDLE_MS = 40

/** layout (configure / status replies): what each configured recording track records (R12b-resampling-b record sources). */
export type RecResult = { ok: true; status: RecStatusReport; layout?: RecTrackSpec[] } | { ok: false; error: string }

interface TrackSetup {
  armed: boolean
  gain: number
  monitor: RecMonitor
  /** Kept so resync() sends them again after a service restart (recConfigure resets them in the service). */
  recordSafe?: boolean
  recordOnSignal?: RecordOnSignalSettings
}

type TrackChange = { armed?: boolean; gain?: number; monitor?: RecMonitor; recordSafe?: boolean; recordOnSignal?: RecordOnSignalSettings }

export interface RecordingOptions {
  /** True when recording may be offered (music studio enabled, or test hooks). */
  available: () => boolean
  /**
   * DAW-C5 crash-safe capture: when set, a take is pulled from the service (`recPull`, about every 40 ms) and every block is written
   * and flushed through the store before the next is requested; a protected profile's store only writes encrypted records.
   * Without it nothing is written (the service keeps a bounded memory queue only), which only the unit tests use.
   */
  /** MX-2c: called after the track setup (channels, arm, monitor) changed, so the monitoring engine mirrors it. */
  onSetup?: (tracks: number[][], setup: { armed: boolean; monitor: string }[]) => void
  capture?: { store: RecordingStore; sampleRate: () => number | null; /** Where finished takes are written as WAV files for clips (DAW-C11). */ mediaDir: string }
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

export type StopReason = 'lock' | 'project' | 'logout' | 'quit' | 'device'
export type RecordingNoticeReason = StopReason | 'capture'

const NOTICES: Record<StopReason, string> = {
  project: 'A project was closed or locked, so the recording was stopped. Captured audio is retained for recovery; unlock its original project to recover protected audio.',
  lock: 'The profile was locked, so the recording was stopped. What was captured is saved (encrypted) and can be recovered after you unlock.',
  logout: 'You signed out, so the recording was stopped. What was captured is saved and can be recovered the next time you sign in.',
  quit: 'The app closed, so the recording was stopped. Captured audio can be recovered the next time you open the app.',
  device: 'The audio device was disconnected, so the recording was stopped. What was captured is saved and can be recovered.'
}

const NOT_AVAILABLE = 'Recording is not available. Turn on the music studio to record.'

/** The record window of `recStart` (timeline samples). `origin` is not sent by the app: the recorder starts at the transport position. */
export interface RecWindowInput { punchIn?: number; punchOut?: number; loopStart?: number; loopEnd?: number }
export interface StartOptions { window?: RecWindowInput; play?: boolean; playFrom?: number }
interface PendingStart {
  reason: StopReason | null; writer: TakeWriter | null; nativeSent: boolean; engineChanged: boolean
  channels: number[]; armed: number[]; done: Promise<void>; settle: () => void
}
const START_CANCELLED = 'Recording start was cancelled. Any captured audio is retained for recovery.'
/** What the window of one finished take looks like to the project: files, positions and counts per recorded track. */
export interface TakeResult {
  id: string
  /** compensation: present for a track that recorded an internal source (its tap latency, used instead of the device round trip). */
  tracks: { track: number; takes: ExportedTake[]; compensation?: number }[]
  /** Why no clips could be made (protected profile, damaged file); the audio is still safe in the recordings folder. */
  notice?: string
}

const sample = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 2 ** 53 - 1

/**
 * Rejects a window the app should never send (the service checks it again). Window positions are timeline positions (>= 0);
 * only `playFrom` may be negative: that is the count-in start from `planRecording` (origin), where the clicks play and nothing is kept.
 */
export function windowProblem(w: RecWindowInput, playFrom?: number): string | null {
  for (const [k, v] of Object.entries(w)) {
    if (!['punchIn', 'punchOut', 'loopStart', 'loopEnd'].includes(k)) return `Unknown record setting: ${k}.`
    if (v !== undefined && !sample(v)) return 'A record position is out of range.'
  }
  if (playFrom !== undefined && !(Number.isSafeInteger(playFrom) && playFrom >= -MAX_COUNT_IN_SAMPLES && playFrom <= 2 ** 53 - 1)) return 'The start position is out of range.'
  if (playFrom !== undefined && playFrom < 0 && w.punchIn === undefined) return 'A count-in needs a punch-in so the clicks are not recorded.'
  if ((w.loopStart === undefined) !== (w.loopEnd === undefined)) return 'A loop needs a start and an end.'
  if (w.punchIn !== undefined && w.punchOut !== undefined && w.punchOut <= w.punchIn) return 'Punch-out must be after punch-in.'
  return null
}

/** Take boundaries from a `recPull` reply, tolerant of anything unexpected (they are only metadata about the audio). */
function takeMarks(raw: unknown): TakeMark[] {
  if (!Array.isArray(raw)) return []
  const out: TakeMark[] = []
  for (const m of raw.slice(0, 64)) {
    if (typeof m !== 'object' || m === null) continue
    const x = m as Record<string, unknown>
    if (sample(x['startFrame']) && typeof x['timelinePos'] === 'number' && Number.isSafeInteger(x['timelinePos']) && sample(x['cycle'])) out.push({ startFrame: x['startFrame'], timelinePos: x['timelinePos'], cycle: x['cycle'] })
  }
  return out
}
const fail = (error: string): RecResult => ({ ok: false, error })
/** Channels a configured recording track records: its input channels, or 2 for an internal source (R12b-resampling-b: stereo tap). */
export const trackChannels = (t: RecTrackSpec): number => Array.isArray(t) ? t.length : 2
/** The device input channels of a configured track (none for an internal source: nothing to monitor). */
const inputChannels = (t: RecTrackSpec): number[] => Array.isArray(t) ? t : []

export class RecordingSession {
  private tracks: RecTrackSpec[] = []
  private setup: TrackSetup[] = []
  private takeRunning = false
  /** True when this session started the transport for the take (it stops it with the take). */
  private startedPlay = false
  /** Set when the service restarted during a take; cleared by the next start. The take's audio so far is whatever the sink kept. */
  private interrupted = false
  private last: RecStatusReport | null = null
  private inputOperations = 0
  private listener: ((s: RecStatusReport) => void) | null = null

  private readonly service: AudioService
  private readonly opts: RecordingOptions

  constructor(service: AudioService, opts: RecordingOptions) {
    this.service = service
    this.opts = opts
    service.addReadyListener(() => {
      if (this.pendingStart) { this.pendingStart.reason ??= 'device'; this.pendingStart.engineChanged = true }
      void this.resync()
    })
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

  private noticeListener: ((reason: RecordingNoticeReason, message: string) => void) | null = null
  /** Called when a take was stopped by lock, logout or device disconnect (the visible notice). */
  onNotice(fn: (reason: RecordingNoticeReason, message: string) => void): void {
    this.noticeListener = fn
  }

  private safe: StopReason | null = null
  private safeStopWork: Promise<TakeInfo | null> | null = null
  private safeStopReason: StopReason | null = null

  /**
   * Stops a running take safely for lock, logout or device disconnect. The key copy is pinned synchronously (call this before the
   * lock destroys the key); the engine is stopped, every queued block is pulled, sealed and flushed, and the take is left
   * recoverable (journal still `recording`, so the next start offers it). Resolves when everything is on disk. No-op without a take.
   */
  async safeStop(reason: StopReason, flushKey?: { domain: string; key: BufferKey }): Promise<TakeInfo | null> {
    const pending = this.pendingStart
    if (pending) {
      pending.reason ??= reason // Cancellation is synchronous, before any key revocation.
      pending.writer?.pinKey(flushKey)
      flushKey = undefined // Never retain/reuse a borrowed live key across the wait.
      await pending.done
    }
    if (this.safeStopWork) {
      const work = this.safeStopWork
      if (reason !== 'project' && this.safeStopReason === 'project') {
        // Pin synchronously while a profile lock's borrowed key is still live. Never
        // carry that borrowed buffer into the asynchronous retry below.
        this.writer?.pinKey(flushKey)
        try { return await work }
        catch {
          if (this.safeStopWork === work) { this.safeStopWork = null; this.safeStopReason = null }
          return this.safeStop(reason) // The existing writer owns its final-flush key copy.
        }
      }
      return work
    }
    const w = this.writer
    const pump = this.pump
    if (!w || !pump) {
      if (this.takeRunning) {
        const reply = await this.service.request({ type: 'recStop' }).catch(() => null)
        if (reason === 'project' && !reply?.ok) throw new Error('The audio input did not confirm a safe stop. Keep the project open.')
        if (reply?.ok) this.takeRunning = false
        if (this.startedPlay) { this.startedPlay = false; await this.service.request({ type: 'transport', action: 'stop' }).catch(() => null) }
      }
      return this.take
    }
    w.pinKey(flushKey)
    const work = this.finishSafeStop(reason, pump)
    this.safeStopWork = work
    this.safeStopReason = reason
    try { return await work }
    finally { if (this.safeStopWork === work) { this.safeStopWork = null; this.safeStopReason = null } }
  }

  private async finishSafeStop(reason: StopReason, pump: Promise<void>): Promise<TakeInfo | null> {
    this.safe = reason
    const r = await this.service.request({ type: 'recStop' }).catch(() => null)
    if (reason === 'project' && !r?.ok) {
      this.safe = null
      throw new Error('The audio input did not confirm a safe stop. Its project key was kept; stop recording before closing or locking the project.')
    }
    if (r?.ok) this.takeRunning = false
    if (this.take) {
      this.take.stoppedBy = reason
      this.take.notice = NOTICES[reason]
      this.take.recoverable = true
    }
    this.noticeListener?.(reason, NOTICES[reason])
    if (this.startedPlay) {
      this.startedPlay = false
      await this.service.request({ type: 'transport', action: 'stop' }).catch(() => null)
    }
    this.stopping = true
    await pump
    return this.take
  }

  /** Called with each validated `recStatus` event (about 10 per second while a track is armed or recording). */
  onStatus(fn: (s: RecStatusReport) => void): void {
    this.listener = fn
  }

  get state(): { available: boolean; recording: boolean; interrupted: boolean; tracks: RecTrackSpec[]; setup: TrackSetup[]; last: RecStatusReport | null } {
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
    if (this.takeRunning || this.pendingStart || this.safeStopWork) return fail('Stop the recording first.')
    const checked = validateRequest({ type: 'recConfigure', id: 0, tracks })
    if (!checked.ok) return fail(checked.error)
    this.inputOperations++
    try {
      const r = await this.send({ type: 'recConfigure', tracks: (checked.value as Extract<AudioRequest, { type: 'recConfigure' }>).tracks })
      if (r.ok) {
        this.tracks = structuredClone((checked.value as Extract<AudioRequest, { type: 'recConfigure' }>).tracks)
        this.setup = this.tracks.map(() => ({ armed: false, gain: 1, monitor: 'off' as RecMonitor }))
        this.opts.onSetup?.(this.tracks.map(inputChannels), this.setup)
        return { ...r, layout: structuredClone(this.tracks) }
      }
      return r
    } finally { this.inputOperations-- }
  }

  /**
   * Arm, input gain (clamped to 0..4 by the service) and software monitoring for one track. Allowed during a take (they apply
   * to the next). recordSafe makes the service refuse to arm; recordOnSignal (refused by the service while recording) keeps
   * audio only from the threshold crossing minus the pre-roll.
   */
  async setTrack(track: unknown, change: TrackChange): Promise<RecResult> {
    if (this.pendingStart) return fail('Wait for recording to start or stop before changing its inputs.')
    const req = { type: 'recTrack' as const, track: track as number, ...pick(change) }
    const checked = validateRequest({ ...req, id: 0 })
    if (!checked.ok) return fail(checked.error)
    this.inputOperations++
    try {
      const r = await this.send(req)
      const t = this.setup[req.track]
      if (r.ok && t) {
        const s = r.status.tracks[req.track]
        if (s) Object.assign(t, { armed: s.armed, gain: s.gain, monitor: s.monitor })
        if (req.recordSafe !== undefined) t.recordSafe = req.recordSafe
        if (req.recordOnSignal !== undefined) t.recordOnSignal = structuredClone(req.recordOnSignal)
        this.opts.onSetup?.(this.tracks.map(inputChannels), this.setup)
      }
      return r
    } finally { this.inputOperations-- }
  }

  // ---- crash-safe capture (DAW-C5) ----
  private writer: TakeWriter | null = null
  private pendingStart: PendingStart | null = null
  private pump: Promise<void> | null = null
  private captureLoss: string | null = null

  get hasOpenTake(): boolean {
    return this.takeRunning || this.writer !== null || this.pendingStart !== null
  }
  private stopping = false
  private aborted = false
  private pulled: number[] = []
  private take: TakeInfo | null = null

  /** The last take's capture result (null before the first). */
  get lastTake(): TakeInfo | null {
    return this.take
  }

  /**
   * Starts the take. `window` (timeline samples; the renderer computes it with `planRecording`) keeps only [punchIn, punchOut) and
   * makes every loop pass a take; without it the take records from the transport position. `play` (default true) starts the
   * transport at `playFrom` (pre-roll) first, so the recorder and the transport run together, and stops it again with the take.
   * A negative `playFrom` is a count-in: the transport starts before timeline 0 and the take keeps only [punchIn, ...).
   */
  async start(o: StartOptions = {}): Promise<RecResult> {
    if (!this.opts.available()) return fail(NOT_AVAILABLE)
    if (this.inputOperations) return fail('Wait for recording input setup to finish.')
    if (this.writer || this.takeRunning || this.pendingStart || this.safeStopWork) return fail('Already recording or stopping.')
    const win = o.window ?? {}
    const problem = windowProblem(win, o.playFrom)
    if (problem) return fail(problem)
    let settle!: () => void
    const done = new Promise<void>(resolve => { settle = resolve })
    const pending: PendingStart = { reason: null, writer: null, nativeSent: false, engineChanged: false, channels: this.tracks.map(trackChannels), armed: this.setup.map(s => s.armed ? 1 : 0), done, settle }
    this.pendingStart = pending
    let result: RecResult
    try { result = await this.beginStart(structuredClone(o), pending) }
    catch (error) { result = fail(error instanceof Error ? error.message : 'Recording could not start.') }
    finally {
      if (this.pendingStart === pending) this.pendingStart = null
      pending.settle() // Stop waiters can now drain; never await safeStop before settling.
    }
    if (pending.reason && pending.nativeSent && !pending.engineChanged) {
      try { await this.safeStop(pending.reason) }
      catch (error) { return fail(error instanceof Error ? error.message : START_CANCELLED) }
    }
    return result
  }

  private async beginStart(o: StartOptions, pending: PendingStart): Promise<RecResult> {
    const win = o.window ?? {}
    this.interrupted = false
    this.captureLoss = null
    const cap = this.opts.capture
    let w: TakeWriter | null = null
    if (cap) {
      const rate = cap.sampleRate()
      if (!rate) return fail('Open an audio device first.')
      try {
        w = await cap.store.begin({ sampleRate: rate, channels: pending.channels, startPosition: Math.max(0, o.playFrom ?? this.last?.samplePosition ?? 0), needsPlacement: true })
        pending.writer = w
      } catch (err) {
        return fail((err as Error).message)
      }
    }
    const play = o.play !== false
    this.startedPlay = false
    const abandonBeforeNative = async (message: string): Promise<RecResult> => {
      if (this.startedPlay && !pending.engineChanged) await this.service.request({ type: 'transport', action: 'stop' }).catch(() => null)
      this.startedPlay = false
      if (w) {
        await w.abandon()
        if (pending.reason) this.take = { id: w.id, frames: pending.channels.map(() => 0), finished: false, stoppedBy: pending.reason, recoverable: true, notice: START_CANCELLED }
        else await cap!.store.discard(w.id).catch(() => {}) // No native start was attempted.
      }
      return fail(message)
    }
    if (pending.reason) return abandonBeforeNative(START_CANCELLED)
    if (play) {
      const t = await this.transportStart(o.playFrom, win, pending)
      if (t) return abandonBeforeNative(t)
    }
    if (pending.reason) return abandonBeforeNative(START_CANCELLED)
    pending.nativeSent = true
    const r = await this.send({ type: 'recStart', ...win })
    if (pending.engineChanged) {
      this.startedPlay = false; this.takeRunning = false; this.interrupted = true
      if (w) {
        await w.abandon()
        this.take = { id: w.id, frames: pending.channels.map(() => 0), finished: false, recoverable: true, stoppedBy: 'device', error: 'The audio engine restarted during recording start; retain the incomplete take for recovery.' }
      }
      return fail('The audio engine changed during recording start; capture was not resumed.')
    }
    if (!r.ok) pending.reason ??= 'device' // A timeout/negative reply does not prove no native data exists.
    this.takeRunning = true
    if (w) {
      this.writer = w
      this.stopping = false
      this.aborted = false
      this.pulled = pending.armed
      this.take = { id: w.id, frames: pending.channels.map(() => 0), finished: false, ...(!r.ok ? { error: 'The audio engine did not confirm recording start; captured audio was retained for recovery.', recoverable: true } : {}) }
      this.pump = this.runPump(w)
    }
    return pending.reason ? fail(!r.ok ? r.error : START_CANCELLED) : r
  }

  /** Locate (pre-roll), loop and play, in that order, so the transport runs the region the recorder expects. Returns a reason on failure. */
  private async transportStart(playFrom: number | undefined, win: RecWindowInput, pending: PendingStart): Promise<string | null> {
    const step = async (req: Parameters<AudioService['request']>[0]): Promise<string | null> => {
      if (pending.reason) return START_CANCELLED
      if (req.type === 'transport' && req.action === 'play') this.startedPlay = true
      const r = await this.service.request(req)
      return pending.reason ? START_CANCELLED : r.ok ? null : r.error
    }
    if (playFrom !== undefined) {
      const e = await step({ type: 'transport', action: 'locate', position: playFrom })
      if (e) return e
    }
    if (win.loopStart !== undefined && win.loopEnd !== undefined) {
      const e = await step({ type: 'transport', action: 'loop', start: win.loopStart, end: win.loopEnd, enabled: true })
      if (e) return e
    }
    return step({ type: 'transport', action: 'play' })
  }

  /** The finished take as clips-ready files (set by `stop` when the take ended normally and its profile is not protected). */
  async stop(): Promise<RecResult & { take?: TakeResult }> {
    if (this.pendingStart) {
      try { await this.safeStop('project'); return fail(START_CANCELLED) }
      catch (error) { return fail(error instanceof Error ? error.message : START_CANCELLED) }
    }
    const r = await this.send({ type: 'recStop' })
    if (r.ok) this.takeRunning = false
    if (this.startedPlay) {
      this.startedPlay = false
      await this.service.request({ type: 'transport', action: 'stop' }).catch(() => null)
    }
    if (this.pump) {
      this.stopping = true
      await this.pump
    }
    const cap = this.opts.capture
    const t = this.take
    if (t?.error) return fail(t.error)
    if (!r.ok || !cap || !t || !t.finished || t.error) return r
    const out: TakeResult = { id: t.id, tracks: [] }
    try {
      const files = await cap.store.exportTakes(t.id, cap.mediaDir)
      const by = new Map<number, ExportedTake[]>()
      for (const f of files) by.set(f.track, [...(by.get(f.track) ?? []), f])
      // R12b-resampling-b: a track that recorded an internal source is late by its tap latency (latched by the service at the
      // start), not by the device round trip: that is its placement compensation.
      out.tracks = [...by.entries()].map(([track, takes]) => {
        const st = r.status.tracks[track]
        return st?.source !== undefined ? { track, takes, compensation: st.tapLatency ?? 0 } : { track, takes }
      })
    } catch (err) {
      out.notice = (err as Error).message
    }
    if (r.status.sourceLost) out.notice = [out.notice, 'A recorded source was removed from the project during the take, so part of it is silent.'].filter(Boolean).join(' ')
    return { ...r, take: out }
  }

  /** Pulls, writes and flushes blocks until the take is over. Never throws: a failure is kept in `lastTake.error`. */
  private async runPump(w: TakeWriter): Promise<void> {
    let error: string | undefined
    try {
      for (;;) {
        if (this.aborted) throw new Error('The audio engine restarted during the recording.')
        const finalPass = this.stopping
        const more = await this.pullOnce(w)
        if (finalPass && !more) {
          if (this.captureLoss) throw new Error(this.captureLoss)
          break
        }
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
      if (error) {
        t.error = error
        t.recoverable = true
        t.notice = error
        this.noticeListener?.('capture', error)
      }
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
      if (!this.captureLoss && ((typeof r.result['dropped'] === 'number' && r.result['dropped'] > 0) || this.last?.tracks.some((track) => track.lostFrames > 0))) {
        this.captureLoss = 'The audio engine dropped recording frames. Recording stopped; saved audio has been kept for recovery.'
        await this.service.request({ type: 'recStop' })
        this.stopping = true
      }
      for (const m of takeMarks(r.result['takes'])) w.addMark(i, m)
      if (typeof o !== 'number' || typeof n !== 'number' || typeof ch !== 'number' || typeof data !== 'string' || typeof rest !== 'number') throw new Error('The audio engine sent a damaged piece of audio.')
      const buf = Buffer.from(data, 'base64')
      if (ch !== (this.tracks[i] ? trackChannels(this.tracks[i]!) : undefined) || buf.length !== n * ch * 4 || o !== w.framesWritten(i)) throw new Error('The audio engine sent a damaged piece of audio.')
      if (n > 0) {
        const f = new Float32Array(n * ch)
        Buffer.from(f.buffer).set(buf)
        await w.write(i, o, f)
      }
      if (rest > 0 || (typeof r.result['takesLeft'] === 'number' && r.result['takesLeft'] > 0)) more = true
    }
    return more
  }

  async status(): Promise<RecResult> {
    const r = await this.send({ type: 'recStatus' })
    return r.ok ? { ...r, layout: structuredClone(this.tracks) } : r
  }

  /** On every ready event: sends the track setup again. A take that was running is over (interrupted); it is never restarted. */
  async resync(): Promise<void> {
    if (this.pendingStart) await this.pendingStart.done
    this.inputOperations++
    try {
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
        // Record-safe and record-on-signal go first in the same request, so the arm below honours them.
        await this.send({
          type: 'recTrack', track: i, armed: s.armed, gain: s.gain, monitor: s.monitor,
          ...(s.recordSafe !== undefined ? { recordSafe: s.recordSafe } : {}),
          ...(s.recordOnSignal !== undefined ? { recordOnSignal: s.recordOnSignal } : {})
        })
      }
    } finally { this.inputOperations-- }
  }
}

const pick = (c: TrackChange): TrackChange => {
  const o: TrackChange = {}
  if (c.armed !== undefined) o.armed = c.armed
  if (c.gain !== undefined) o.gain = c.gain
  if (c.monitor !== undefined) o.monitor = c.monitor
  if (c.recordSafe !== undefined) o.recordSafe = c.recordSafe
  if (c.recordOnSignal !== undefined) o.recordOnSignal = c.recordOnSignal
  return o
}
