// Main-side Live tracker service. Electron-free (the process is created by an injected `fork`). Verifies the pinned YuNet
// file and runtime in main, hands the bytes to its own worker, validates every frame, and answers `null` for anything
// refused: locked/decoy, bad payload, rate limit, a frame already in flight for that sender, model missing, worker failure.
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { MODELS, YUNET_ID, type ModelEntry } from '../../shared/models'
import type { SubjectBox } from '../../shared/live/framing'
import { isYunetInstalled } from './yunetProvider'

export type TrackRequest =
  | { id: number; op: 'init'; root: string; model: Uint8Array }
  | { id: number; op: 'track'; rgba: Uint8Array; w: number; h: number }
  | { id: number; op: 'bye' }
type TrackRequestBody = TrackRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never
export type TrackReply = { id: number; ok: true; box: SubjectBox | null } | { id: number; ok: false; error: string }

export interface TrackWorkerHandle {
  postMessage(m: TrackRequest): void
  on(event: 'message', cb: (m: TrackReply) => void): void
  on(event: 'exit', cb: (code: number | null) => void): void
  kill(): boolean
}

export const TRACK_MAX_W = 320
export const TRACK_MAX_H = 640
export const TRACK_MIN_INTERVAL_MS = 120 // ~8 Hz ceiling per sender; the renderer asks at ~5 Hz
export const TRACK_NEG_CACHE_MS = 5000

export interface TrackServiceDeps {
  root: string
  fork: () => TrackWorkerHandle
  entry?: ModelEntry
  blocked?: () => boolean
  now?: () => number
  requestTimeoutMs?: number
  /** Worker error text (security-safe diagnostics line). */
  onDiag?: (error: string) => void
}

export interface TrackFrame {
  rgba: unknown
  w: unknown
  h: unknown
  /** True when the frame comes from a protected source: always refused. */
  protected?: unknown
}

/** Frame payload check; returns the typed bytes or null. */
export function validateTrackFrame(f: TrackFrame | null | undefined): { rgba: Uint8Array; w: number; h: number } | null {
  if (!f || f.protected === true) return null
  const { w, h } = f
  if (typeof w !== 'number' || typeof h !== 'number' || !Number.isInteger(w) || !Number.isInteger(h)) return null
  if (w < 1 || h < 1 || w > TRACK_MAX_W || h > TRACK_MAX_H) return null
  const raw = f.rgba
  const bytes = raw instanceof Uint8Array ? raw : raw instanceof Uint8ClampedArray ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength) : null
  if (!bytes || bytes.byteLength !== w * h * 4) return null
  return { rgba: bytes, w, h }
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0)

/** Clamp a worker subject centre to finite 0..1 values; null if it is unusable. */
export function sanitizeBox(b: SubjectBox | null): SubjectBox | null {
  if (!b || !Number.isFinite(b.cx) || !Number.isFinite(b.cy)) return null
  return { cx: clamp01(b.cx), cy: clamp01(b.cy) }
}

export class TrackService {
  private worker: TrackWorkerHandle | null = null
  private starting: Promise<TrackWorkerHandle | null> | null = null
  private generation = 0
  private nextId = 1
  private pending = new Map<number, { resolve: (b: SubjectBox | null | 'error') => void; timer: NodeJS.Timeout }>()
  private lastAt = new Map<number, number>()
  private inflight = new Set<number>()
  private missingUntil = 0
  private readonly d: TrackServiceDeps

  constructor(deps: TrackServiceDeps) {
    this.d = deps
  }

  get running(): boolean {
    return this.worker !== null
  }

  private now(): number {
    return (this.d.now ?? Date.now)()
  }

  private failAll(): void {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.resolve('error')
    }
    this.pending.clear()
  }

  private request(w: TrackWorkerHandle, req: TrackRequestBody, ms = this.d.requestTimeoutMs ?? 2000): Promise<SubjectBox | null | 'error'> {
    const id = this.nextId++
    const g = this.generation
    return new Promise((resolve) => {
      if (this.worker !== w) return resolve('error') // stale handle (stopped meanwhile): nothing to post to, nothing to kill
      const timer = setTimeout(() => {
        this.pending.delete(id)
        resolve('error')
        // Only the worker this request was sent to is stopped: a late timer must never kill a newer healthy worker.
        if (g === this.generation && this.worker === w) void this.stop()
      }, ms)
      this.pending.set(id, { resolve, timer })
      w.postMessage({ ...req, id } as TrackRequest)
    })
  }

  private onReply(gen: number, r: TrackReply): void {
    if (gen !== this.generation) return // late reply after stop/lock: discarded
    const p = this.pending.get(r.id)
    if (!p) return
    this.pending.delete(r.id)
    clearTimeout(p.timer)
    if (!r.ok) this.d.onDiag?.(String(r.error).slice(0, 200)) // error text only: never pixels or paths
    p.resolve(r.ok ? r.box : 'error')
  }

  private async start(): Promise<TrackWorkerHandle | null> {
    const g = this.generation
    const cancelled = (): boolean => g !== this.generation || !!this.d.blocked?.()
    const entry = this.d.entry ?? MODELS.find((e) => e.id === YUNET_ID)
    if (!entry || !(await isYunetInstalled({ root: this.d.root, entry })) || cancelled()) {
      this.missingUntil = this.now() + TRACK_NEG_CACHE_MS
      return null
    }
    const file = entry.files[0]!
    const model = await readFile(path.join(this.d.root, entry.id, file.name)).catch(() => null)
    // Verified again in memory: the bytes that run are exactly the pinned ones.
    if (!model || createHash('sha256').update(model).digest('hex') !== file.sha256 || cancelled()) {
      this.missingUntil = this.now() + TRACK_NEG_CACHE_MS
      return null
    }
    const gen = ++this.generation
    const w = this.d.fork()
    w.on('message', (m) => this.onReply(gen, m))
    w.on('exit', () => {      if (this.worker === w) this.worker = null
      if (gen === this.generation) this.failAll()
    })
    this.worker = w
    const ok = await this.request(w, { op: 'init', root: this.d.root, model: new Uint8Array(model) }, 15_000)
    if (ok === 'error' || this.worker !== w || gen !== this.generation) {
      await this.stop()
      this.missingUntil = this.now() + TRACK_NEG_CACHE_MS
      return null
    }
    return w
  }

  /** One validated frame -> subject box or null. Never throws. */
  async track(senderId: number, frame: TrackFrame | null | undefined): Promise<SubjectBox | null> {
    if (this.d.blocked?.()) {
      await this.stop()
      return null
    }
    const f = validateTrackFrame(frame)
    if (!f) return null
    const t = this.now()
    if (this.inflight.has(senderId) || t - (this.lastAt.get(senderId) ?? -Infinity) < TRACK_MIN_INTERVAL_MS) return null
    if (!this.worker && t < this.missingUntil) return null
    this.lastAt.set(senderId, t)
    this.inflight.add(senderId)
    try {
      // Start only when there is no worker: a second start() would bump the generation and drop the running frame's reply.
      if (!this.worker) this.starting ??= this.start().finally(() => (this.starting = null))
      const w = this.worker ?? (await this.starting)
      if (!w || this.d.blocked?.()) return null
      const gen = this.generation
      const r = await this.request(w, { op: 'track', rgba: f.rgba, w: f.w, h: f.h })
      if (gen !== this.generation || this.d.blocked?.() || r === 'error') return null
      return sanitizeBox(r)
    } catch {
      return null
    } finally {
      this.inflight.delete(senderId)
    }
  }

  /** Kills the worker (lock, decoy, quit, Live stop, model removal); pending frames resolve null. */
  async stop(): Promise<void> {    const w = this.worker
    this.generation++
    this.worker = null
    this.failAll()
    if (w) w.kill()
  }
}
