/**
 * Capture controller (CAP-record-core). Electron-free glue between the pure session machine (`shared/capture.ts`) and the path-B
 * writer (`captureStore.ts`). A real source (Chromium display-media grant brokered in main) feeds `push(chunk)`; the dry-run/null
 * device feeds it from tests. Nothing here starts capture by itself: `start` needs `userInitiated: true`.
 *
 * Failure rules: a write error (locked profile, disk full) pauses the session with a notice and keeps every segment already on disk;
 * `stop` always finishes the journal; nothing is ever deleted here.
 */
import { CaptureStore, type CaptureJournal, type CaptureWriter } from './captureStore'
import { CaptureRing } from './captureRing'
import { addCaptureMarker, clampReplaySeconds, REPLAY_DEFAULT_MAX_BYTES, replayOff, type ReplayStatus } from '../shared/captureReplay'
import type { Marker } from '../shared/montage/markers'
import { indicatorFor, newSession, reduceCapture, type CaptureAction, type CaptureGrant, type CaptureIndicator, type CaptureSession, type CaptureSource } from '../shared/capture'

export class CaptureController {
  private session: CaptureSession
  private writer: CaptureWriter | null = null
  private readonly store: CaptureStore
  /** Serialises writes so chunks land in order and stop waits for the last one. */
  private chain: Promise<void> = Promise.resolve()

  private readonly now: () => number
  /** Recorded time excludes pauses: markers and ring stamps use it so they line up with the saved footage. */
  private recordedMs = 0
  private runningSince: number | null = null
  private markerList: Marker[] = []
  private ring: CaptureRing | null = null
  private replayKeep: number | null = null
  private replayMaxBytes = REPLAY_DEFAULT_MAX_BYTES
  private ringNotice: string | null = null

  constructor(store: CaptureStore, canPause = true, now: () => number = Date.now) {
    this.store = store
    this.session = newSession(canPause)
    this.now = now
  }

  private elapsedMs(): number { return this.recordedMs + (this.runningSince === null ? 0 : this.now() - this.runningSince) }
  private halt(): void { if (this.runningSince !== null) { this.recordedMs += this.now() - this.runningSince; this.runningSince = null } }

  get markers(): readonly Marker[] { return this.markerList }

  /**
   * Turns the save-last buffer on (`seconds`, clamped 5-600) or off (null). It never buffers outside a recording the person started;
   * when a recording is already running it takes effect immediately.
   */
  async setReplay(seconds: number | null, maxBytes?: number): Promise<ReplayStatus> {
    await this.chain
    this.replayKeep = seconds === null ? null : clampReplaySeconds(seconds)
    if (maxBytes !== undefined && Number.isFinite(maxBytes) && maxBytes > 0) this.replayMaxBytes = maxBytes
    if (this.replayKeep === null) await this.dropRing()
    else if (this.writer && !this.ring) { await this.dropRing(); this.makeRing() }
    return this.replayStatus
  }

  get replayStatus(): ReplayStatus {
    if (!this.ring) return { ...replayOff(), keepSeconds: this.replayKeep ?? replayOff().keepSeconds, maxBytes: this.replayMaxBytes, notice: this.ringNotice }
    return { ...this.ring.status, notice: this.ringNotice ?? this.ring.status.notice }
  }

  private makeRing(): void {
    if (!this.writer || this.replayKeep === null) return
    this.ringNotice = null
    this.ring = new CaptureRing(this.store.captureDir(this.writer.id), this.store.currentProtection(), { keepSeconds: this.replayKeep, maxBytes: this.replayMaxBytes })
  }

  private async dropRing(): Promise<void> {
    const r = this.ring
    this.ring = null
    await r?.dispose().catch(() => {})
  }

  /** Preview before commit: what Save last would keep right now. Null when the buffer is off. */
  async previewReplay(): Promise<{ seconds: number; chunks: number; bytes: number } | null> {
    await this.chain
    return this.ring ? this.ring.preview() : null
  }

  /** Saves the buffered clip as a new capture; the running recording keeps going. Null when cancelled, nothing buffered or buffer off. */
  async saveReplay(signal?: { aborted: boolean }): Promise<CaptureJournal | null> {
    await this.chain
    if (!this.ring || !this.writer) return null
    const label = `${this.session.source?.label ?? 'Capture'} (last ${Math.round(this.ring.status.heldSeconds)}s)`
    return this.ring.saveLast(this.store, label, signal)
  }

  /** Adds a marker at the current recorded time (hotkey or button). Saved with the capture at once, so a crash keeps it. */
  async addMarker(opts: { name?: string; color?: string } = {}): Promise<{ marker: Marker | null; notice: string | null }> {
    await this.chain
    if (this.session.state !== 'recording' || !this.writer) return { marker: null, notice: 'Markers can be added while recording.' }
    const r = addCaptureMarker(this.markerList, this.elapsedMs() / 1000, opts)
    if (!r.added) return { marker: null, notice: r.notice }
    try {
      await this.store.saveMarkers(this.writer.id, r.markers)
    } catch (e) {
      return { marker: null, notice: e instanceof Error ? e.message : 'The marker could not be saved.' }
    }
    this.markerList = r.markers
    return { marker: r.added, notice: null }
  }

  get state(): CaptureSession { return this.session }
  get indicator(): CaptureIndicator { return indicatorFor(this.session) }
  get captureId(): string | null { return this.writer?.id ?? null }

  private apply(a: CaptureAction): CaptureSession {
    this.session = reduceCapture(this.session, a)
    return this.session
  }

  async start(source: CaptureSource, userInitiated: boolean): Promise<CaptureSession> {
    const next = reduceCapture(this.session, { type: 'start', source, userInitiated })
    if (next.state !== 'recording') { this.session = next; return next }
    try {
      this.writer = await this.store.begin(source.label)
    } catch (e) {
      this.session = { ...this.session, state: 'idle', notice: e instanceof Error ? e.message : 'The recording could not start.' }
      return this.session
    }
    this.session = next
    this.recordedMs = 0
    this.runningSince = this.now()
    this.markerList = []
    this.makeRing()
    return next
  }

  /** One encoder chunk. Ignored (not buffered in memory) while paused or idle. */
  push(chunk: Uint8Array): Promise<void> {
    this.chain = this.chain.then(async () => {
      if (this.session.state !== 'recording' || !this.writer) return
      try {
        await this.writer.write(chunk)
        if (this.ring) {
          // The buffer is a convenience: a ring failure never stops or damages the recording.
          try { await this.ring.push(chunk, this.elapsedMs()) } catch (re) {
            this.ringNotice = `${re instanceof Error ? re.message : 'The save-last buffer stopped.'} Recording continues without it.`
            await this.dropRing()
          }
        }
      } catch (e) {
        this.halt()
        // Keep what is on disk; pause so the user sees why and decides.
        this.session = { ...this.session, state: 'paused', notice: `${e instanceof Error ? e.message : 'The recording could not be saved.'} Recording is paused.` }
        await this.writer?.pause().catch(() => {})
      }
    })
    return this.chain
  }

  async pause(): Promise<CaptureSession> {
    await this.chain
    const next = this.apply({ type: 'pause' })
    if (next.state === 'paused') this.halt()
    if (next.state === 'paused' && this.writer) await this.writer.pause().catch(() => {})
    return this.session
  }

  async resume(source: CaptureSource): Promise<CaptureSession> {
    await this.chain
    const next = reduceCapture(this.session, { type: 'resume', source })
    if (next.state === 'recording' && this.session.state === 'paused' && this.writer) {
      try { await this.writer.resume(); this.runningSince = this.now() } catch (e) {
        this.session = { ...this.session, notice: e instanceof Error ? e.message : 'The recording could not resume.' }
        return this.session
      }
    }
    this.session = next
    return next
  }

  /** The OS revoked or the device vanished: pause with a notice, keep the segments. */
  async setGrant(grant: CaptureGrant): Promise<CaptureSession> {
    await this.chain
    const was = this.session.state
    const next = this.apply({ type: 'grant', grant })
    if (was === 'recording' && next.state === 'paused') this.halt()
    if (was === 'recording' && next.state === 'paused' && this.writer) await this.writer.pause().catch(() => {})
    return next
  }

  /** Always available while live. Returns the finished journal, or null when nothing was recording. */
  async stop(): Promise<CaptureJournal | null> {
    await this.chain
    const w = this.writer
    this.apply({ type: 'stop' })
    this.halt()
    await this.dropRing()
    if (!w) return null
    this.writer = null
    return w.finish()
  }
}
