/**
 * Capture controller (CAP-record-core). Electron-free glue between the pure session machine (`shared/capture.ts`) and the path-B
 * writer (`captureStore.ts`). A real source (Chromium display-media grant brokered in main) feeds `push(chunk)`; the dry-run/null
 * device feeds it from tests. Nothing here starts capture by itself: `start` needs `userInitiated: true`.
 *
 * Failure rules: a write error (locked profile, disk full) pauses the session with a notice and keeps every segment already on disk;
 * `stop` always finishes the journal; nothing is ever deleted here.
 */
import { CaptureStore, type CaptureJournal, type CaptureWriter } from './captureStore'
import { indicatorFor, newSession, reduceCapture, type CaptureAction, type CaptureGrant, type CaptureIndicator, type CaptureSession, type CaptureSource } from '../shared/capture'

export class CaptureController {
  private session: CaptureSession
  private writer: CaptureWriter | null = null
  private readonly store: CaptureStore
  /** Serialises writes so chunks land in order and stop waits for the last one. */
  private chain: Promise<void> = Promise.resolve()

  constructor(store: CaptureStore, canPause = true) {
    this.store = store
    this.session = newSession(canPause)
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
    return next
  }

  /** One encoder chunk. Ignored (not buffered in memory) while paused or idle. */
  push(chunk: Uint8Array): Promise<void> {
    this.chain = this.chain.then(async () => {
      if (this.session.state !== 'recording' || !this.writer) return
      try {
        await this.writer.write(chunk)
      } catch (e) {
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
    if (next.state === 'paused' && this.writer) await this.writer.pause().catch(() => {})
    return this.session
  }

  async resume(source: CaptureSource): Promise<CaptureSession> {
    await this.chain
    const next = reduceCapture(this.session, { type: 'resume', source })
    if (next.state === 'recording' && this.session.state === 'paused' && this.writer) {
      try { await this.writer.resume() } catch (e) {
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
    if (was === 'recording' && next.state === 'paused' && this.writer) await this.writer.pause().catch(() => {})
    return next
  }

  /** Always available while live. Returns the finished journal, or null when nothing was recording. */
  async stop(): Promise<CaptureJournal | null> {
    await this.chain
    const w = this.writer
    this.apply({ type: 'stop' })
    if (!w) return null
    this.writer = null
    return w.finish()
  }
}
