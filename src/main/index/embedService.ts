// Main-side embedding API (AI plan E1). Owns the index worker: starts it on demand (model bytes read and hash-checked
// here, then handed over), turns image bytes / text into unit vectors, and stops it. Electron-free: the process is
// created by an injected `fork`, so tests drive it with a fake worker and the measurement script with child_process.
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { CLIP_FILES, verifyClipBytes, type ClipBytes, type ClipFileKey, type WorkerReply, type WorkerRequest } from './embedCore'
import { preprocessImage } from './clipImage'
import { CLIP_MODEL_ID, MODELS, type ModelEntry } from '../../shared/models'

export interface WorkerHandle {
  postMessage(m: WorkerRequest): void
  on(event: 'message', cb: (m: WorkerReply) => void): void
  on(event: 'exit', cb: (code: number | null) => void): void
  kill(): boolean
}

export type EmbedErrorCode = 'unavailable' | 'stopped' | 'timeout' | 'failed'
export class EmbedServiceError extends Error {
  readonly code: EmbedErrorCode
  constructor(code: EmbedErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export interface EmbedServiceDeps {
  /** `<models>` root (resolved with MM_MODELS_DIR). */
  root: string
  fork: () => WorkerHandle
  entry?: ModelEntry
  /** Security-log hook: fixed kinds only. */
  onEvent?: (kind: 'index-worker-start' | 'index-worker-kill') => void
  /** Blocked while locked / in a decoy session. */
  blocked?: () => boolean
  requestTimeoutMs?: number
  /** How long `stop` waits for the process to exit before giving up. */
  exitWaitMs?: number
}

/** Reads the four CLIP files of the entry and verifies size + SHA-256 in memory. Throws `EmbedError('hash')`. */
export async function readClipBytes(root: string, entry: ModelEntry): Promise<ClipBytes> {
  const dir = path.join(root, entry.id)
  const out = {} as ClipBytes
  for (const key of Object.keys(CLIP_FILES) as ClipFileKey[]) {
    const f = entry.files.find((x) => x.name === CLIP_FILES[key])
    if (f && f.size > 0) {
      const st = await stat(path.join(dir, f.name)).catch(() => null)
      if (!st || st.size !== f.size) throw new EmbedServiceError('unavailable', 'The search model is not installed')
    }
    out[key] = await readFile(path.join(dir, CLIP_FILES[key])).catch(() => {
      throw new EmbedServiceError('unavailable', 'The search model is not installed')
    })
  }
  verifyClipBytes(entry, out)
  return out
}

interface Pending {
  resolve: (r: WorkerReply & { ok: true }) => void
  reject: (e: Error) => void
  timer: NodeJS.Timeout
}

export class EmbedService {
  private worker: WorkerHandle | null = null
  private starting: Promise<WorkerHandle> | null = null
  /** The current worker has answered `init` (model loaded). */
  private initialised = false
  private exited: Promise<void> = Promise.resolve()
  private pending = new Map<number, Pending>()
  private nextId = 1
  private generation = 0
  peakRssMb = 0
  lastColdStartMs = 0

  private readonly d: EmbedServiceDeps

  constructor(deps: EmbedServiceDeps) {
    this.d = deps
  }

  get running(): boolean {
    return this.worker !== null
  }

  private get entry(): ModelEntry {
    const e = this.d.entry ?? MODELS.find((m) => m.id === CLIP_MODEL_ID)
    if (!e) throw new EmbedServiceError('unavailable', 'The search model is not part of this build')
    return e
  }

  private send(w: WorkerHandle, req: WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never): Promise<WorkerReply & { ok: true }> {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new EmbedServiceError('timeout', 'The search model did not answer in time'))
        void this.stop()
      }, this.d.requestTimeoutMs ?? 120_000)
      this.pending.set(id, { resolve, reject, timer })
      w.postMessage({ ...req, id } as WorkerRequest)
    })
  }

  private onReply(gen: number, r: WorkerReply): void {
    if (gen !== this.generation) return
    this.peakRssMb = Math.max(this.peakRssMb, r.rssMb)
    const p = this.pending.get(r.id)
    if (!p) return
    this.pending.delete(r.id)
    clearTimeout(p.timer)
    if (r.ok) p.resolve(r)
    else p.reject(new EmbedServiceError('failed', r.error))
  }

  private failAll(err: Error): void {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.reject(err)
    }
    this.pending.clear()
  }

  /** Starts the worker if it is not running (verifies and hands over the model bytes). Safe to call concurrently. */
  ready(): Promise<WorkerHandle> {
    if (this.d.blocked?.()) return Promise.reject(new EmbedServiceError('unavailable', 'Search is not available'))
    // A forked worker is only handed out once `init` has finished: a request sent earlier would reach a worker with no model.
    if (this.worker && this.initialised) return Promise.resolve(this.worker)
    this.starting ??= this.start().finally(() => (this.starting = null))
    return this.starting
  }

  private async start(): Promise<WorkerHandle> {
    // A stop() or lock while this start waits must win: it bumps `generation`, and nothing is forked afterwards.
    const g = this.generation
    const cancelled = (): boolean => g !== this.generation || !!this.d.blocked?.()
    await this.exited // a previous worker must be gone before the next one starts
    if (cancelled()) throw new EmbedServiceError('stopped', 'The search helper stopped')
    const t0 = performance.now()
    const files = await readClipBytes(this.d.root, this.entry)
    if (cancelled()) throw new EmbedServiceError('stopped', 'The search helper stopped')
    const gen = ++this.generation
    const w = this.d.fork()
    let resolveExit!: () => void
    this.exited = new Promise((r) => (resolveExit = r))
    w.on('message', (m) => this.onReply(gen, m))
    this.initialised = false
    w.on('exit', () => {
      if (this.worker === w) {
        this.worker = null
        this.initialised = false
      }
      if (gen === this.generation) this.failAll(new EmbedServiceError('stopped', 'The search helper stopped'))
      this.d.onEvent?.('index-worker-kill')
      resolveExit()
    })
    this.d.onEvent?.('index-worker-start')
    this.worker = w
    try {
      await this.send(w, { op: 'init', root: this.d.root, files })
    } catch (e) {
      await this.stop()
      throw e
    }
    if (this.worker === w) this.initialised = true
    this.lastColdStartMs = Math.round(performance.now() - t0)
    return w
  }

  /** One image (encoded bytes of any format sharp reads) -> unit vector. Decoding happens here, not in the worker. */
  async embedImage(bytes: Uint8Array): Promise<Float32Array> {
    const pixels = await preprocessImage(bytes)
    return this.embedPixels(pixels)
  }

  /** One normalised 3x224x224 tensor -> unit vector. */
  async embedPixels(pixels: Float32Array): Promise<Float32Array> {
    const w = await this.ready()
    return (await this.send(w, { op: 'image', pixels })).vector as Float32Array
  }

  async embedText(text: string): Promise<Float32Array> {
    const w = await this.ready()
    return (await this.send(w, { op: 'text', text })).vector as Float32Array
  }

  /** Kills the worker (not asked) and waits until the process is gone. Pending requests fail with `stopped`. */
  async stop(): Promise<void> {
    const w = this.worker
    if (!w) {
      this.generation++ // cancels a start that has not forked yet
      return this.exited
    }
    this.worker = null
    this.initialised = false
    this.generation++
    this.failAll(new EmbedServiceError('stopped', 'The search helper stopped'))
    const gone = this.exited
    w.kill()
    await Promise.race([gone, new Promise<void>((r) => setTimeout(r, this.d.exitWaitMs ?? 5000).unref?.())])
  }

  /**
   * Kill-then-await-then-remove (IDX 11.1.4): `fn` (for example deleting a staging folder) only runs once the worker
   * process has really exited, so it can never hold or rewrite what is being removed.
   */
  async stopThen<T>(fn: () => Promise<T> | T): Promise<T> {
    await this.stop()
    return fn()
  }
}
