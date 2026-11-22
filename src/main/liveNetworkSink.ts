/**
 * RTMP/RTMPS network sink for Live Go Live (BC-stream-core). Main process; Electron-free so it is testable.
 *
 * - Network traffic starts ONLY in `start()` and only with `userInitiated === true` and a profile the user typed.
 * - Frames come from the already privacy-authorized program path (`authorizeLiveOutput`, done by the caller). This sink
 *   never composes or reads captures itself and never touches the local recording (`CaptureController`): a drop or a
 *   stop here cannot stop the recording, and the recording does not wait on the network.
 * - ffmpeg only encodes raw frames to FLV on stdout; `rtmpPublisher` (Node net/tls) connects and forwards the tags. The
 *   server address and the stream key therefore never appear in any child's argv, and are never logged.
 * - Reconnect with exponential backoff (+ optional backup ingest after repeated failures). Frames are dropped (bounded
 *   backlog) while reconnecting or when the encoder is behind.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import {
  BACKOFF_MAX_ATTEMPTS,
  buildSinkArgs,
  ingestForAttempt,
  nextBackoffMs,
  safeSinkText,
  validateBroadcastProfile,
  validateStreamKey,
  type BroadcastProfile
} from '../shared/live/broadcastProfile'
import { FlvDemuxer, openRtmp, type OpenRtmpOptions, type RtmpSession } from './rtmpPublisher'

export type SinkState = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'failed' | 'stopped'

export interface SinkStatus {
  state: SinkState
  attempt: number
  backup: boolean
  framesSent: number
  /** Dropped while live because the encoder backlog was full. */
  framesDropped: number
  /** Skipped while connecting/reconnecting (not accepted as live frames). */
  framesSkipped: number
  /** FLV tag payload bytes forwarded to the publisher (for bitrate estimates). */
  bytesSent: number
  /** Current stdin write backlog (0..SINK_MAX_PENDING_WRITES). */
  encoderPending: number
  /** Profile target video bitrate, or null when idle. */
  targetKbps: number | null
  /** Redacted, short, safe to show. */
  lastError: string | null
}

export interface SinkDeps {
  bin: string
  /** Test seams. */
  spawnFn?: (bin: string, args: string[]) => ChildProcess
  openFn?: (o: OpenRtmpOptions) => Promise<RtmpSession>
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (h: unknown) => void
  onStatus?: (s: SinkStatus) => void
  /** Use ffmpeg's lavfi test pattern instead of pushed frames (loopback CI). */
  testSource?: boolean
  maxAttempts?: number
  jitter?: () => number
}

/** Most queued frame writes before new frames are dropped (a few frames: live prefers fresh over late). */
export const SINK_MAX_PENDING_WRITES = 4

export class LiveNetworkSink {
  private state: SinkState = 'idle'
  private child: ChildProcess | null = null
  private session: RtmpSession | null = null
  private profile: BroadcastProfile | null = null
  private key = ''
  private attempt = 0
  private failuresInARow = 0
  private backup = false
  private sent = 0
  private dropped = 0
  private skipped = 0
  private bytesSent = 0
  private pending = 0
  private lastError: string | null = null
  private timer: unknown = null
  private stopping = false
  /** True while tearing down for an intentional adaptive reconfigure (ignore child close as failure). */
  private adapting = false
  private frameBytes = 0
  private readonly d: SinkDeps

  constructor(d: SinkDeps) {
    this.d = d
  }

  status(): SinkStatus {
    return {
      state: this.state,
      attempt: this.attempt,
      backup: this.backup,
      framesSent: this.sent,
      framesDropped: this.dropped,
      framesSkipped: this.skipped,
      bytesSent: this.bytesSent,
      encoderPending: this.pending,
      targetKbps: this.profile?.videoKbps ?? null,
      lastError: this.lastError
    }
  }

  get active(): boolean { return this.state === 'connecting' || this.state === 'live' || this.state === 'reconnecting' }

  /** Begin publishing. Returns an error message (state stays idle) or null. */
  async start(profile: BroadcastProfile, key: string, userInitiated: boolean): Promise<string | null> {
    if (userInitiated !== true) return 'Press Go Live to start.'
    if (this.active) return 'A broadcast is already running.'
    const bad = validateBroadcastProfile(profile) ?? validateStreamKey(key)
    if (bad) return bad
    this.profile = profile
    this.key = key
    this.attempt = 0
    this.failuresInARow = 0
    this.backup = false
    this.sent = 0
    this.dropped = 0
    this.skipped = 0
    this.bytesSent = 0
    this.lastError = null
    this.stopping = false
    this.frameBytes = profile.width * profile.height * 4
    this.set('connecting')
    this.launch()
    return null
  }

  /** One-click Stop: ends the broadcast; never touches the local recording. Safe to call any time. */
  async stop(): Promise<void> {
    this.stopping = true
    this.clear()
    this.teardown()
    this.key = ''
    if (this.state !== 'idle') this.set('stopped')
  }

  /**
   * Soft-relaunch the encoder at a new bitrate/resolution while keeping the same key and ingest.
   * Does not count as a network failure (failuresInARow unchanged). Never touches local recording.
   * Returns false when off-air / stopping, or when the new size/bitrate is invalid.
   */
  adaptEncoding(next: { width: number; height: number; videoKbps: number }): boolean {
    const p = this.profile
    if (!p || this.stopping || !this.key) return false
    if (this.state !== 'live' && this.state !== 'reconnecting' && this.state !== 'connecting') return false
    if (!Number.isInteger(next.width) || next.width % 2 !== 0 || next.width < 160 || next.width > 3840) return false
    if (!Number.isInteger(next.height) || next.height % 2 !== 0 || next.height < 90 || next.height > 2160) return false
    if (!Number.isInteger(next.videoKbps) || next.videoKbps < 200 || next.videoKbps > 30000) return false
    this.adapting = true
    this.clear()
    this.teardown()
    this.adapting = false
    this.profile = { ...p, width: next.width, height: next.height, videoKbps: next.videoKbps }
    this.frameBytes = next.width * next.height * 4
    this.lastError = null
    this.set('connecting')
    this.launch()
    return true
  }

  /**
   * Hand one authorized RGBA frame (width*height*4 bytes) to the encoder. Returns false when it was dropped
   * (not live, wrong size, or the encoder is behind). Never blocks.
   */
  pushFrame(rgba: Uint8Array): boolean {
    if (this.d.testSource) return false
    const c = this.child
    if (this.state !== 'live' || !c?.stdin || !c.stdin.writable || rgba.byteLength !== this.frameBytes) {
      // Connecting/reconnecting: skipped (never reached the encoder). Wrong size while live: dropped.
      if (this.active) {
        if (this.state === 'live') this.dropped++
        else this.skipped++
      }
      return false
    }
    if (this.pending >= SINK_MAX_PENDING_WRITES) { this.dropped++; return false }
    this.pending++
    c.stdin.write(rgba, () => { this.pending = Math.max(0, this.pending - 1) })
    this.sent++
    return true
  }

  private set(s: SinkState): void {
    this.state = s
    this.d.onStatus?.(this.status())
  }

  private clear(): void {
    if (this.timer !== null) (this.d.clearTimer ?? ((h) => clearTimeout(h as NodeJS.Timeout)))(this.timer)
    this.timer = null
  }

  private teardown(): void {
    const c = this.child
    const s = this.session
    this.child = null
    this.session = null
    if (c) { try { c.stdin?.end() } catch { /* closed */ } try { c.kill() } catch { /* gone */ } }
    if (s) s.close()
  }

  /** Ends the current attempt (encoder + connection) and schedules the next one, unless Stop was pressed. */
  private attemptFailed(reason: string): void {
    if (this.adapting || this.stopping || this.state === 'failed' || this.state === 'stopped') return
    this.teardown()
    this.failuresInARow++
    this.lastError = safeSinkText(reason, [this.key])
    const max = this.d.maxAttempts ?? BACKOFF_MAX_ATTEMPTS
    if (this.failuresInARow >= max) { this.key = ''; this.set('failed'); return }
    this.set('reconnecting')
    const ms = nextBackoffMs(this.failuresInARow, this.d.jitter?.() ?? 0)
    const t = this.d.setTimer ?? ((fn, m) => setTimeout(fn, m))
    this.timer = t(() => { this.timer = null; this.launch() }, ms)
  }

  private launch(): void {
    const p = this.profile
    if (!p || this.stopping) return
    this.attempt++
    const ingest = ingestForAttempt(p, this.failuresInARow)
    this.backup = ingest.backup
    let child: ChildProcess
    try {
      child = (this.d.spawnFn ?? ((b, a) => spawn(b, a, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })))(this.d.bin, buildSinkArgs({ profile: p, testSource: this.d.testSource }))
    } catch {
      this.attemptFailed('The encoder could not be started.')
      return
    }
    this.child = child
    this.pending = 0
    const mine = (): boolean => this.child === child
    let errText = ''
    child.stdin?.on('error', () => { /* surfaces through exit */ })
    child.stderr?.on('data', (b: Buffer) => { if (errText.length < 2000) errText += b.toString('utf8') })
    child.on('error', () => { if (mine() && !this.adapting) this.attemptFailed('The encoder could not be started.') })
    child.on('close', (code) => {
      if (mine() && !this.adapting) this.attemptFailed(errText.trim() || `The encoder stopped (code ${code ?? '?'}).`)
    })

    // Tags that arrive before the publisher is ready are kept (bounded) so the sequence headers are not lost.
    const early: Array<[number, number, Buffer]> = []
    let earlyBytes = 0
    const demux = new FlvDemuxer((type, ts, data) => {
      if (type !== 8 && type !== 9 && type !== 18) return
      const s = this.session
      if (s && mine()) {
        if (s.sendTag(type, ts, data)) this.bytesSent += data.length
        return
      }
      earlyBytes += data.length
      if (earlyBytes <= 1024 * 1024) early.push([type, ts, data])
    })
    child.stdout?.on('data', (b: Buffer) => { if (mine() && !demux.push(b)) this.attemptFailed('The encoder output was not valid.') })

    const open = this.d.openFn ?? openRtmp
    open({ url: ingest.url, key: this.key }).then(
      (s) => {
        if (!mine() || this.stopping) { s.close(); return }
        this.session = s
        for (const [t, ts, data] of early.splice(0)) {
          if (s.sendTag(t as 8 | 9 | 18, ts, data)) this.bytesSent += data.length
        }
        this.failuresInARow = 0
        this.attempt = 0
        this.lastError = null
        this.set('live')
        void s.closed.then((why) => { if (mine() && this.session === s) this.attemptFailed(why) })
      },
      (e: unknown) => { if (mine()) this.attemptFailed(e instanceof Error ? e.message : 'The connection could not be made.') }
    )
  }
}
