/**
 * Offline render jobs (DAW-B8). Electron-free: works with any `AudioService`, so tests drive the real native service.
 *
 * A render is a job in the Jobs list (registered through `ExternalJobs`, like extraction): it never waits for or blocks the video
 * export queue, and nothing about a workspace switch or a window lock touches it. The mix is made by the native engine (a private
 * engine instance over the current graph, device-free, fixed dither seed), pulled back in chunks and written HERE, never by the
 * service:
 *   - plain destination: `<file>.part` in the target folder, renamed over the target when complete (so a crash or cancel leaves
 *     no half file under the final name, and the partial is deleted);
 *   - protected destination: the same bytes go through `ChunkedWriter` (MMENC2), so no plaintext reaches the disk at all.
 */
import { open, rm, type FileHandle } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { DITHER_SEED, RENDER_CHANNELS, validateRenderRequest, wavHeader, wavSizeProblem, type RenderBitDepth, type RenderRequest } from '../shared/audioRender'
import { MAX_RENDER_PULL_FRAMES } from '../shared/audioProtocol'
import type { JobStatus, JobSummary } from '../shared/jobs'
import { ChunkedWriter } from './chunked'
import { renameRetrying } from './atomic'
import type { AudioService } from './audioService'
import type { InstrumentScore } from '../shared/music/instrumentScore'

/** Where the bytes go. `write` is sequential; `commit` makes the file appear under its final name; `abort` leaves nothing. */
export interface RenderSink {
  write(data: Uint8Array): Promise<void>
  commit(): Promise<void>
  abort(): Promise<void>
}

/** Temp name in the SAME folder as the target, so the final rename is atomic on one volume. */
export const partName = (file: string): string => `${file}.part`

export async function plainSink(file: string): Promise<RenderSink> {
  const tmp = partName(file)
  const fh: FileHandle = await open(tmp, 'w')
  let closed = false
  const close = async (): Promise<void> => {
    if (closed) return
    closed = true
    await fh.close().catch(() => {})
  }
  return {
    write: async (data) => {
      await fh.write(data)
    },
    commit: async () => {
      try {
        await fh.sync()
        await close()
        await renameRetrying(tmp, file)
      } catch (err) {
        await close()
        await rm(tmp, { force: true }).catch(() => {})
        throw err
      }
    },
    abort: async () => {
      await close()
      await rm(tmp, { force: true }).catch(() => {})
    }
  }
}

/** A protected destination: `domainKey`/`domain` are the area's key and 16-byte id (from the keyring); the file is MMENC2. */
export async function encryptedSink(file: string, domainKey: Buffer, domain: Buffer): Promise<RenderSink> {
  const w = await ChunkedWriter.create(domainKey, domain, file)
  return { write: (d) => w.write(d), commit: () => w.finish(), abort: () => w.abort() }
}

export interface MediaPrep {
  ok: boolean
  error?: string
  /** Media the section uses that could not be loaded (a render with gaps is refused, never written). */
  missing: string[]
  failed: { key: string; error: string }[]
}

export interface RenderJobParams {
  title: string
  /** Output file as the user chose it (used for the name in the list and for the reservation). */
  file: string
  request: RenderRequest
  sampleRate: number
  startSample: number
  lengthSamples: number
  /** Test-hooks only (DAW-D8c 6c): instrument tracks + MIDI score from `buildInstrumentScore`; sent as `renderOffline.instruments`. The service refuses it without its own test hooks, so this never plays in a product run. */
  instruments?: InstrumentScore
  /** DAW-D10 cp4d-3d: sampler tracks. After `prepare`, `attach` streams the samples (clip handles) into the wire tracks; `release` unloads them when the attempt ends. */
  samples?: {
    attach: (tracks: InstrumentScore['tracks']) => Promise<{ ok: true; tracks: InstrumentScore['tracks'] } | { ok: false; error: string }>
    release: () => Promise<void>
  }
  /** Loads the clips and sets the graph in the service (the same code path as playback); runs at the start of each attempt. */
  prepare: () => Promise<MediaPrep>
  /** Opens the sink at the start of each attempt. */
  openSink: () => Promise<RenderSink>
  /** Optional free-space check for the target volume; a message when there is not enough. */
  spaceProblem?: (bytes: number) => Promise<string | null>
}

export interface RenderResult {
  frames: number
  floatHash: string
  peak: number
  bytes: number
}

interface RJob {
  id: string
  p: RenderJobParams
  status: JobStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  warnings?: string[]
  done: number
  total: number
  abort: AbortController
  result?: RenderResult
  archivedAt?: number
}

const ENGINE_STOPPED = 'The audio engine stopped during the render. Nothing was saved. Try again.'

/** Files other render jobs are writing: two renders never target the same file. */
const samePath = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

export class AudioRenderJobs {
  private jobs: RJob[] = []
  private chain: Promise<unknown> = Promise.resolve()
  private changeListeners: (() => void)[] = []

  private readonly service: AudioService
  constructor(service: AudioService) {
    this.service = service
  }

  onChange(fn: () => void): void {
    this.changeListeners.push(fn)
  }
  private changed(): void {
    for (const fn of this.changeListeners) fn()
  }

  /** Queues a render. Resolves with the job id as soon as it is queued (the work runs in the background). */
  add(p: RenderJobParams): { ok: true; id: string } | { ok: false; error: string } {
    const v = validateRenderRequest(p.request)
    if (!v.ok) return v
    if (!Number.isInteger(p.lengthSamples) || p.lengthSamples < 1 || !Number.isInteger(p.startSample) || p.startSample < 0) return { ok: false, error: 'There is nothing to render.' }
    const size = wavSizeProblem(p.lengthSamples, RENDER_CHANNELS, p.request.bitDepth)
    if (size) return { ok: false, error: size }
    if (this.jobs.some((j) => (j.status === 'queued' || j.status === 'running') && samePath(j.p.file, p.file))) return { ok: false, error: 'Another render is already writing that file.' }
    const job: RJob = { id: randomUUID(), p, status: 'queued', createdAt: Date.now(), done: 0, total: p.lengthSamples, abort: new AbortController() }
    this.jobs.push(job)
    this.changed()
    this.enqueue(job)
    return { ok: true, id: job.id }
  }

  private enqueue(job: RJob): void {
    // One render at a time (the service holds one render session); renders never wait for video exports.
    this.chain = this.chain.then(() => this.run(job)).catch(() => undefined)
  }

  result(id: string): RenderResult | undefined {
    return this.jobs.find((j) => j.id === id)?.result
  }

  /** Resolves when no render is queued or running (tests and quit). */
  idle(): Promise<void> {
    return this.chain.then(() => undefined)
  }

  private async run(job: RJob): Promise<void> {
    if (job.status !== 'queued' || job.abort.signal.aborted) return
    job.status = 'running'
    job.startedAt = Date.now()
    job.error = undefined
    this.changed()
    let sink: RenderSink | null = null
    let sessionOpen = false
    let samplesUsed = false
    const signal = job.abort.signal
    try {
      if (!(await this.service.ensureStarted())) throw new Error('The audio engine is not available.')
      const space = await job.p.spaceProblem?.(job.total * RENDER_CHANNELS * (job.p.request.bitDepth / 8))
      if (space) throw new Error(space)
      const prep = await job.p.prepare()
      if (signal.aborted) throw new Error('cancelled')
      if (!prep.ok) throw new Error(prep.error ?? 'The music could not be prepared.')
      if (prep.failed.length || prep.missing.length) {
        const n = prep.failed.length + prep.missing.length
        const why = prep.failed[0]?.error
        throw new Error(`${n} audio ${n === 1 ? 'file' : 'files'} could not be loaded, so the mix would have gaps${why ? ` (${why})` : ''}. Fix or relink ${n === 1 ? 'it' : 'them'} and render again.`)
      }
      let instruments = job.p.instruments
      if (instruments && job.p.samples) {
        samplesUsed = true
        const wired = await job.p.samples.attach(instruments.tracks)
        if (!wired.ok) throw new Error(wired.error)
        if (signal.aborted) throw new Error('cancelled')
        instruments = { ...instruments, tracks: wired.tracks }
      }
      const start = await this.service.request({
        type: 'renderOffline',
        sampleRate: job.p.sampleRate,
        startSample: job.p.startSample,
        lengthSamples: job.p.lengthSamples,
        format: 'wav',
        bitDepth: job.p.request.bitDepth,
        dither: job.p.request.dither,
        seed: DITHER_SEED,
        ...(instruments ? { instruments } : {})
      })
      if (!start.ok) throw new Error(start.error === 'timeout' || start.error === 'engine stopped' ? ENGINE_STOPPED : start.error)
      sessionOpen = true
      const channels = start.result['channels']
      const bitDepth = start.result['bitDepth']
      const total = start.result['totalFrames']
      if (typeof channels !== 'number' || !Number.isInteger(channels) || channels < 1 || channels > 8 || bitDepth !== job.p.request.bitDepth || total !== job.total) throw new Error('The audio engine answered with an unexpected render.')
      sink = await job.p.openSink()
      await sink.write(wavHeader(channels, job.p.sampleRate, bitDepth as RenderBitDepth, total))
      const frameBytes = channels * (job.p.request.bitDepth / 8)
      let bytes = 0
      for (;;) {
        if (signal.aborted) throw new Error('cancelled')
        const r = await this.service.request({ type: 'renderPull', frames: MAX_RENDER_PULL_FRAMES })
        if (!r.ok) throw new Error(r.error === 'timeout' || r.error === 'engine stopped' || r.error === 'engine not ready' ? ENGINE_STOPPED : r.error)
        const frames = r.result['frames']
        const data = r.result['data']
        if (typeof frames !== 'number' || typeof data !== 'string') throw new Error('The audio engine answered with an unexpected render.')
        const buf = Buffer.from(data, 'base64')
        if (buf.length !== frames * frameBytes) throw new Error('The audio engine sent a damaged piece of audio.')
        if (buf.length > 0) await sink.write(buf)
        bytes += buf.length
        job.done += frames
        this.changed()
        if (r.result['done'] === true) {
          sessionOpen = false
          if (job.done !== job.total) throw new Error('The render ended early.')
          const peak = Number(r.result['peak'])
          job.result = { frames: job.done, floatHash: String(r.result['floatHash']), peak, bytes }
          if (peak > 1 && bitDepth !== 32) job.warnings = ['The mix is louder than full scale; the loudest parts were clipped. Lower the master or track levels.']
          break
        }
        if (frames < 1) throw new Error('The render stopped making progress.')
      }
      await sink.commit()
      sink = null
      job.status = 'done'
      job.finishedAt = Date.now()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      await sink?.abort().catch(() => {})
      if (signal.aborted) {
        job.status = 'cancelled'
        job.error = undefined
      } else {
        job.status = 'failed'
        job.error = msg
      }
      job.finishedAt = Date.now()
    } finally {
      if (sessionOpen && this.service.status === 'ready') await this.service.request({ type: 'renderCancel' }).catch(() => undefined)
      if (samplesUsed) await job.p.samples?.release().catch(() => undefined)
      this.changed()
    }
  }

  // ---- Jobs list controls (ExternalJobs) ----

  list(): JobSummary[] {
    return this.jobs.map((j) => this.summary(j))
  }

  private summary(j: RJob): JobSummary {
    const pct = j.total > 0 ? Math.min(100, Math.floor((j.done / j.total) * 100)) : 0
    const secs = j.startedAt && j.status === 'running' && j.done > 0 ? ((Date.now() - j.startedAt) / 1000) * ((j.total - j.done) / j.done) : null
    return {
      id: j.id,
      type: 'audio-render',
      title: j.p.title,
      status: j.status,
      createdAt: j.createdAt,
      startedAt: j.startedAt,
      finishedAt: j.finishedAt,
      error: j.error,
      total: 1,
      done: j.status === 'done' ? 1 : 0,
      failed: j.status === 'failed' ? 1 : 0,
      skipped: 0,
      running: j.status === 'running' ? 1 : 0,
      eta: secs,
      outputs: j.status === 'done' ? [j.p.file] : [],
      stages: j.status === 'running' ? `Rendering the mix: ${pct}%` : `${j.p.request.bitDepth === 32 ? '32-bit float' : `${j.p.request.bitDepth}-bit`} WAV`,
      warnings: j.warnings,
      archivedAt: j.archivedAt
    }
  }

  /** Pausing a render is not offered (it is quick; cancel and start again). */
  pause(_id: string): boolean {
    return false
  }
  resume(_id: string): boolean {
    return false
  }

  /** Stops promptly (the next pull), deletes the partial file, leaves the project untouched. */
  cancel(id: string): boolean {
    const j = this.jobs.find((x) => x.id === id)
    if (!j) return false
    if (j.status === 'queued' || j.status === 'running') {
      j.status = 'cancelled'
      j.finishedAt = Date.now()
      j.abort.abort()
      this.changed()
    }
    return true
  }

  /** A failed or cancelled render starts again from the beginning (clips are loaded again, a fresh file is written). */
  retry(id: string): boolean {
    const j = this.jobs.find((x) => x.id === id)
    if (!j) return false
    if (j.status === 'failed' || j.status === 'cancelled') {
      j.status = 'queued'
      j.error = undefined
      j.warnings = undefined
      j.done = 0
      j.finishedAt = undefined
      j.result = undefined
      delete j.archivedAt
      j.abort = new AbortController()
      this.changed()
      this.enqueue(j)
    }
    return true
  }

  remove(ids: string[]): number {
    const want = new Set(ids)
    const before = this.jobs.length
    this.jobs = this.jobs.filter((j) => !(want.has(j.id) && j.status !== 'queued' && j.status !== 'running'))
    const n = before - this.jobs.length
    if (n) this.changed()
    return n
  }

  archive(ids: string[], on: boolean): number {
    let n = 0
    for (const j of this.jobs)
      if (ids.includes(j.id) && (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled') && !!j.archivedAt !== on) {
        if (on) j.archivedAt = Date.now()
        else delete j.archivedAt
        n++
      }
    if (n) this.changed()
    return n
  }

  finishedIds(): string[] {
    return this.jobs.filter((j) => (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled') && !j.archivedAt).map((j) => j.id)
  }

  /** Library areas locking: a render writing a protected destination is not interrupted here; it only holds a key it already has. */
  lockDomains(_domains: Set<string>): void {}
  lockPaused(): number {
    return 0
  }

  /** Quit/logout: cancel everything still going. */
  cancelAll(): void {
    for (const j of this.jobs) if (j.status === 'queued' || j.status === 'running') this.cancel(j.id)
  }
}
