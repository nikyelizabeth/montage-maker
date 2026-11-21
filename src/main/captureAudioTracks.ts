/**
 * Separate synchronized capture audio tracks, main side (CAP-audio-tracks). Electron-free.
 *
 * Every track is written as its own capture through `CaptureStore` (same encrypted, fsync'd, recoverable path-B files), so a protected
 * profile never gets plaintext and recovery works per track. Producers hand chunks to a bounded queue (never blocks, drops + counts);
 * `drain` moves them to disk on the writer side. `finish` saves the layout manifest next to the owning capture.
 */
import { BoundedChunkQueue, measureSync, planTracks, type AudioManifest, type AudioSource, type AudioTrackSpec, type SyncReport, type TrackTiming } from '../shared/captureAudioTracks'
import type { CaptureStore, CaptureWriter } from './captureStore'

export interface AudioChunk { data: Uint8Array; /** Capture clock in ms of the first sample in `data`. */ startMs: number; endMs: number }

interface Lane { spec: AudioTrackSpec; writer: CaptureWriter; queue: BoundedChunkQueue<AudioChunk>; first: number | null; last: number }

export class CaptureAudioSession {
  private readonly lanes = new Map<string, Lane>()
  private finished = false

  private readonly store: CaptureStore
  private readonly ownerId: string
  readonly skipped: Array<{ source: string; reason: string }>

  private constructor(store: CaptureStore, ownerId: string, skipped: Array<{ source: string; reason: string }>) {
    this.store = store
    this.ownerId = ownerId
    this.skipped = skipped
  }

  static async begin(store: CaptureStore, ownerId: string, sources: readonly AudioSource[], opts: { mixed?: boolean; queueChunks?: number } = {}): Promise<CaptureAudioSession> {
    const plan = planTracks(sources, opts)
    const s = new CaptureAudioSession(store, ownerId, plan.skipped)
    try {
      for (const spec of plan.tracks) {
        const writer = await store.begin(`${spec.label} (${spec.kind} audio)`)
        s.lanes.set(spec.id, { spec, writer, queue: new BoundedChunkQueue(opts.queueChunks ?? 256), first: null, last: 0 })
      }
    } catch (e) {
      await s.abandon()
      throw e
    }
    return s
  }

  get tracks(): AudioTrackSpec[] { return [...this.lanes.values()].map((l) => l.spec) }

  /** Real-time safe: no await, no IO. Returns false when the chunk was dropped. */
  offer(trackId: string, chunk: AudioChunk): boolean {
    const l = this.lanes.get(trackId)
    return l ? l.queue.push(chunk) : false
  }

  /** Writer side: flushes every queued chunk to disk. */
  async drain(): Promise<void> {
    for (const l of this.lanes.values()) {
      for (let c = l.queue.shift(); c; c = l.queue.shift()) {
        await l.writer.write(c.data)
        if (l.first === null) l.first = c.startMs
        l.last = c.endMs
      }
    }
  }

  async finish(): Promise<{ manifest: AudioManifest; sync: SyncReport }> {
    if (this.finished) throw new Error('The audio tracks are already closed.')
    await this.drain()
    this.finished = true
    const timings: TrackTiming[] = []
    for (const l of this.lanes.values()) {
      await l.writer.finish()
      if (l.first !== null) timings.push({ trackId: l.spec.id, firstMs: l.first, lastMs: l.last, dropped: l.queue.droppedCount })
      else if (l.queue.droppedCount) timings.push({ trackId: l.spec.id, firstMs: 0, lastMs: 0, dropped: l.queue.droppedCount })
    }
    const sync = measureSync(timings)
    const manifest: AudioManifest = {
      format: 1,
      tracks: [...this.lanes.values()].map((l) => ({ ...l.spec, captureId: l.writer.id, offsetMs: sync.offsetsMs[l.spec.id] ?? 0 }))
    }
    await this.store.saveAudioManifest(this.ownerId, manifest)
    return { manifest, sync }
  }

  /** Closes files WITHOUT marking tracks stopped; everything written stays recoverable. */
  async abandon(): Promise<void> {
    this.finished = true
    for (const l of this.lanes.values()) await l.writer.abandon()
  }
}
