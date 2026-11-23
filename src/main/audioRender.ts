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
import { createHash, randomUUID } from 'node:crypto'
import { DITHER_SEED, RENDER_CHANNELS, aiffHeader, containerLabel, containerOf, renderOutput, swapPcm, validateRenderRequest, wavHeader, wavInfoChunk, wavSizeProblem, type RenderBitDepth, type RenderRequest } from '../shared/audioRender'
import { ExportConverter } from './exportResample'
import { exportWavHeader, exportWavSizeProblem, reorderInterleaved, wavChannelPlanFor } from '../shared/channelMask'
import type { BusFormatId } from '../shared/music/busFormat'
import { MAX_RENDER_PULL_FRAMES } from '../shared/audioProtocol'
import type { JobStatus, JobSummary } from '../shared/jobs'
import { ChunkedWriter, type DomainKey } from './chunked'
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
export async function encryptedSink(file: string, domainKey: DomainKey, domain: Buffer): Promise<RenderSink> {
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
  /**
   * DAW-E3a2 cp4: names of a hosted plugin slot for the export report and failure text (`track` = graph track id or
   * "@master", `slot` = the service slot index). Null = unknown (the text then names the track id and slot number).
   */
  describeSlot?: (track: string, slot: number) => { plugin: string; track: string } | null
  /** Loads the clips and sets the graph in the service (the same code path as playback); runs at the start of each attempt. */
  prepare: () => Promise<MediaPrep>
  /** Opens the sink at the start of each attempt. */
  openSink: () => Promise<RenderSink>
  /**
   * FIX-REVIEW-1.6.16 L3: the job renders into memory for a caller that reads it once (exchange stems): it lists no
   * output file and cannot be retried from the Jobs list (a retry would render into a buffer nobody reads).
   */
  memoryOnly?: boolean
  /** Optional free-space check for the target volume; a message when there is not enough. */
  spaceProblem?: (bytes: number) => Promise<string | null>
  /**
   * DAW-D16b: bounce in REAL TIME instead of offline. After `prepare`, `start` arms the engine's capture (`bounceArm`) and plays
   * the transport over the range; the job drains `bounceRead` until the range is complete. `stop` stops the transport and disarms;
   * it runs once at the end of every attempt (done, failed or cancelled). 32-bit float only (derived audio).
   */
  realtime?: RealtimeCapture
  /**
   * R12b: the section's master format. A WAV render whose engine channel count matches it is written with that layout's channel
   * mask and order (`wavChannelPlanFor`); absent or another count = mono/stereo, else discrete channels.
   */
  masterFormat?: BusFormatId
}

export interface RealtimeCapture {
  start: () => Promise<{ ok: true } | { ok: false; error: string }>
  stop: () => Promise<void>
  /** Waiting between empty reads (ms); tests shorten it. Default 20. */
  pollMs?: number
  /** Fails the bounce when no audio arrives for this long (ms). Default 10000. */
  stallMs?: number
}

const REALTIME_BROKEN = 'The real-time bounce was interrupted (the transport moved or the computer could not keep up). Nothing was saved. Try again.'
const REALTIME_STALLED = 'The transport stopped before the real-time bounce finished. Nothing was saved. Try again.'

const wait = (ms: number, signal: AbortSignal): Promise<void> => new Promise((resolve) => {
  if (signal.aborted) return resolve()
  const t = setTimeout(done, ms)
  function done(): void { clearTimeout(t); signal.removeEventListener('abort', done); resolve() }
  signal.addEventListener('abort', done)
})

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
  /** DAW-D17b: jobs of one stem export share a batch id. */
  batch?: string
}

const ENGINE_STOPPED = 'The audio engine stopped during the render. Nothing was saved. Try again.'
/** How long a render waits for its plugin hosts to start (the service refuses a host after 15 s itself). */
const PLUGIN_PREPARE_MS = 30000

type SlotNames = RenderJobParams['describeSlot']
const slotLabel = (describe: SlotNames, track: string, slot: number): string => {
  const d = describe?.(track, slot)
  return d ? `${d.plugin} on ${d.track}` : `The plugin in slot ${slot + 1} of ${track === '@master' ? 'Master' : `track ${track}`}`
}

/**
 * DAW-E3a2 cp4 (design section 14): the service's `plugin failed: <track> slot <n> (<reason>)` as user text naming the plugin
 * and the track; any other error is returned unchanged.
 */
export function pluginRenderError(error: string, describe: SlotNames): string {
  const m = /^plugin failed: (\S{1,128}) slot ([0-9]) \(([^)]{0,200})\)$/.exec(error)
  if (!m) return error
  const what = slotLabel(describe, m[1]!, Number(m[2]))
  const why = m[3] === 'no answer' ? 'stopped responding' : 'could not start'
  return `${what} ${why}, so the render failed. Nothing was saved. Bypass or remove the plugin and try again.`
}

/** The export report lines for the render reply's `bypassedPlugins` (untrusted shape: bad entries are skipped). */
export function bypassedPluginWarnings(raw: unknown, describe: SlotNames): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const x of raw.slice(0, 64)) {
    if (typeof x !== 'object' || x === null) continue
    const { track, slot } = x as { track?: unknown; slot?: unknown }
    if (typeof track !== 'string' || track.length > 128 || typeof slot !== 'number' || !Number.isInteger(slot) || slot < 0 || slot > 15) continue
    out.push(`${slotLabel(describe, track, slot)} was bypassed, so this render does not include it.`)
  }
  return out
}

/** Files other render jobs are writing: two renders never target the same file. */
const samePath = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

export class AudioRenderJobs {
  private jobs: RJob[] = []
  private chain: Promise<unknown> = Promise.resolve()
  /** Settles when batch-cancel stem deletes finish (cancelBatch still starts them without awaiting). */
  private cleanup: Promise<unknown> = Promise.resolve()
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
  add(p: RenderJobParams, batch?: string): { ok: true; id: string } | { ok: false; error: string } {
    const v = validateRenderRequest(p.request)
    if (!v.ok) return v
    if (!Number.isInteger(p.lengthSamples) || p.lengthSamples < 1 || !Number.isInteger(p.startSample) || p.startSample < 0) return { ok: false, error: 'There is nothing to render.' }
    const shape = renderOutput(p.request, p.sampleRate, p.lengthSamples)
    if (shape.convert && p.realtime) return { ok: false, error: 'Real-time bounces are written at the project rate in stereo.' }
    // An offline WAV render may pass 4 GB (RF64); real-time bounces, AIFF and the FLAC/MP3 encoder stream keep the RIFF limit.
    const size = (containerOf(p.request) === 'wav' && !p.realtime ? exportWavSizeProblem : wavSizeProblem)(shape.frames, shape.channels, p.request.bitDepth)
    if (size) return { ok: false, error: size }
    if (this.jobs.some((j) => (j.status === 'queued' || j.status === 'running') && samePath(j.p.file, p.file))) return { ok: false, error: 'Another render is already writing that file.' }
    const job: RJob = { id: randomUUID(), p, status: 'queued', createdAt: Date.now(), done: 0, total: p.lengthSamples, abort: new AbortController(), ...(batch ? { batch } : {}) }
    this.jobs.push(job)
    this.changed()
    this.enqueue(job)
    return { ok: true, id: job.id }
  }

  /**
   * DAW-D17b: stems. One render per item, run one after the other (the service holds one render session). The batch stands or falls
   * together: cancelling any one cancels the rest and deletes the stems already finished; a failing one cancels the stems still queued
   * (finished files stay, the Jobs list shows which one failed). Nothing is queued when one item is refused.
   */
  addBatch(items: RenderJobParams[], onAllDone?: () => Promise<void>): { ok: true; ids: string[] } | { ok: false; error: string } {
    const batch = randomUUID()
    const ids: string[] = []
    for (const p of items) {
      const r = this.add(p, batch)
      if (!r.ok) {
        this.cancelBatch(batch)
        return r
      }
      ids.push(r.id)
    }
    if (onAllDone) this.afterBatch(batch, ids, onAllDone)
    return { ok: true, ids }
  }

  /**
   * POST-delivery-wiring (manifest hook only): runs `fn` after the last job of the batch, and only when every job finished. A cancelled
   * or failed batch never calls it. A failing hook never fails the stems: it adds a warning to the last job instead.
   */
  private afterBatch(batch: string, ids: string[], fn: () => Promise<void>): void {
    this.chain = this.chain.then(async () => {
      const mine = this.jobs.filter((j) => j.batch === batch)
      if (!mine.length || !mine.every((j) => j.status === 'done')) return
      try {
        await fn()
      } catch (err) {
        const last = mine.find((j) => j.id === ids[ids.length - 1]) ?? mine[mine.length - 1]!
        last.warnings = [...(last.warnings ?? []), `The delivery manifest could not be written: ${err instanceof Error ? err.message : String(err)}`]
        this.changed()
      }
    }).catch(() => undefined)
  }

  private cancelBatch(batch: string): void {
    const removals: Promise<unknown>[] = []
    for (const j of this.jobs) {
      if (j.batch !== batch) continue
      if (j.status === 'queued' || j.status === 'running') {
        j.status = 'cancelled'
        j.finishedAt = Date.now()
        j.abort.abort()
      } else if (j.status === 'done') {
        j.status = 'cancelled'
        j.result = undefined
        // Keep delete async for callers; chain into cleanup so idle() can await it.
        removals.push(rm(j.p.file, { force: true }).catch(() => {}))
      }
    }
    if (removals.length) this.cleanup = this.cleanup.then(() => Promise.all(removals))
    this.changed()
  }

  private enqueue(job: RJob): void {
    // One render at a time (the service holds one render session); renders never wait for video exports.
    this.chain = this.chain.then(() => this.run(job)).catch(() => undefined)
  }

  result(id: string): RenderResult | undefined {
    return this.jobs.find((j) => j.id === id)?.result
  }

  /** Resolves when no render is queued or running and batch-cancel stem deletes have settled (tests and quit). */
  idle(): Promise<void> {
    return Promise.all([this.chain, this.cleanup]).then(() => undefined)
  }

  private async pullOfflinePcm(
    job: RJob,
    signal: AbortSignal,
    sink: RenderSink,
    aiff: boolean,
    bitDepth: number,
    frameBytes: number,
    conv?: ExportConverter,
    order?: readonly number[],
  ): Promise<{ result: RenderResult; warnings?: string[] }> {
    let bytes = 0
    // With a converter the engine sends float frames; the file gets the converted, quantised bytes (byte counts are the file's).
    // `order`: WAV file channel order (whole frames per chunk; identity for mono, stereo, LCR and 5.1 returns the chunk as is).
    const put = async (pcm: Uint8Array): Promise<void> => {
      if (pcm.length > 0) await sink.write(aiff ? swapPcm(pcm, bitDepth === 16 ? 2 : 3) : order ? reorderInterleaved(pcm, order, bitDepth / 8) : pcm)
      bytes += pcm.length
    }
    const prepareUntil = Date.now() + PLUGIN_PREPARE_MS
    for (;;) {
      if (signal.aborted) throw new Error('cancelled')
      const r = await this.service.request({ type: 'renderPull', frames: MAX_RENDER_PULL_FRAMES })
      if (!r.ok) throw new Error(r.error === 'timeout' || r.error === 'engine stopped' || r.error === 'engine not ready' ? ENGINE_STOPPED : pluginRenderError(r.error, job.p.describeSlot))
      // DAW-E3a2 cp4: the render's plugin hosts are still starting (no audio yet); ask again shortly.
      if (r.result['preparing'] === true && r.result['frames'] === 0) {
        if (Date.now() > prepareUntil) throw new Error('A plugin took too long to start, so the render failed. Nothing was saved. Try again.')
        await wait(25, signal)
        continue
      }
      const frames = r.result['frames']
      const data = r.result['data']
      if (typeof frames !== 'number' || typeof data !== 'string') throw new Error('The audio engine answered with an unexpected render.')
      const buf = Buffer.from(data, 'base64')
      if (buf.length !== frames * frameBytes) throw new Error('The audio engine sent a damaged piece of audio.')
      await put(conv ? conv.push(buf) : buf)
      job.done += frames
      this.changed()
      if (r.result['done'] === true) {
        if (job.done !== job.total) throw new Error('The render ended early.')
        if (conv) await put(conv.finish())
        // Converted renders report the peak of what was quantised (resampling can raise inter-sample peaks above the mix's).
        const peak = conv ? conv.peak : Number(r.result['peak'])
        const result: RenderResult = { frames: job.done, floatHash: String(r.result['floatHash']), peak, bytes }
        const warnings = peak > 1 && bitDepth !== 32 ? ['The mix is louder than full scale; the loudest parts were clipped. Lower the master or track levels.'] : undefined
        return { result, warnings }
      }
      if (frames < 1) throw new Error('The render stopped making progress.')
    }
  }

  /**
   * Offline render body. Mutates `hold` as resources are acquired so `run`'s catch/finally still abort the .part
   * and release sampler handles when this throws mid-attempt (cancel during attach/pull used to leak both).
   */
  private async runOfflineAttempt(
    job: RJob,
    signal: AbortSignal,
    hold: { sink: RenderSink | null; sessionOpen: boolean; samplesUsed: boolean },
  ): Promise<void> {
    let instruments = job.p.instruments?.tracks.length ? job.p.instruments : undefined
    if (instruments && job.p.samples) {
      hold.samplesUsed = true
      const wired = await job.p.samples.attach(instruments.tracks)
      if (!wired.ok) throw new Error(wired.error)
      if (signal.aborted) throw new Error('cancelled')
      instruments = { ...instruments, tracks: wired.tracks }
    }
    // Another file rate or mono: the engine renders exact float and the app converts, so dither stays the last step (R12b).
    const shape = renderOutput(job.p.request, job.p.sampleRate, job.total)
    const engineDepth = shape.convert ? 32 : job.p.request.bitDepth
    const start = await this.service.request({
      type: 'renderOffline',
      sampleRate: job.p.sampleRate,
      startSample: job.p.startSample,
      lengthSamples: job.p.lengthSamples,
      format: 'wav',
      bitDepth: engineDepth,
      dither: shape.convert ? 'none' : job.p.request.dither,
      seed: DITHER_SEED,
      ...(instruments ? { instruments } : {})
    })
    if (!start.ok) throw new Error(start.error === 'timeout' || start.error === 'engine stopped' ? ENGINE_STOPPED : pluginRenderError(start.error, job.p.describeSlot))
    hold.sessionOpen = true
    const bypassed = bypassedPluginWarnings(start.result['bypassedPlugins'], job.p.describeSlot)
    const engineChannels = start.result['channels']
    const total = start.result['totalFrames']
    if (typeof engineChannels !== 'number' || !Number.isInteger(engineChannels) || engineChannels < 1 || engineChannels > 8 || start.result['bitDepth'] !== engineDepth || total !== job.total) throw new Error('The audio engine answered with an unexpected render.')
    const bitDepth = job.p.request.bitDepth
    const conv = shape.convert
      ? new ExportConverter({ inChannels: engineChannels, mono: job.p.request.channels === 'mono', fromRate: job.p.sampleRate, toRate: shape.rate, bitDepth, tpdf: job.p.request.dither === 'tpdf', seed: DITHER_SEED })
      : undefined
    const channels = conv ? conv.outChannels : engineChannels
    const frames = shape.convert ? shape.frames : total
    hold.sink = await job.p.openSink()
    const kind = containerOf(job.p.request)
    const aiff = kind === 'aiff'
    const { title, tags } = job.p.request
    // FLAC/MP3 get their tags from the encoder arguments; the WAV stream piped to it stays bare. A WAV file gets its channel
    // mask, file channel order and layout chunk (and RF64 past 4 GB); mono/stereo headers are unchanged (channelMask.ts).
    const plan = kind === 'wav' ? wavChannelPlanFor(channels, job.p.masterFormat) : undefined
    await hold.sink.write(aiff ? aiffHeader(channels, shape.rate, bitDepth as 16 | 24, frames, title, tags) : plan ? exportWavHeader(plan, shape.rate, bitDepth, frames, wavInfoChunk(title, tags)) : wavHeader(channels, shape.rate, bitDepth, frames, null))
    const frameBytes = engineChannels * (engineDepth / 8)
    const { result, warnings } = await this.pullOfflinePcm(job, signal, hold.sink, aiff, bitDepth, frameBytes, conv, plan?.order)
    if (conv && result.bytes !== frames * channels * (bitDepth / 8)) throw new Error('The converted render has the wrong length.')
    if (conv) result.frames = frames
    hold.sessionOpen = false
    job.result = result
    const all = [...bypassed, ...(warnings ?? [])]
    if (all.length) job.warnings = all
  }

  /** After a successful commit, a late cancel must still leave no file once the job settles. */
  private async discardCommittedIfCancelled(job: RJob, signal: AbortSignal): Promise<void> {
    if (!signal.aborted) return
    await rm(job.p.file, { force: true }).catch(() => {})
    await rm(partName(job.p.file), { force: true }).catch(() => {})
    throw new Error('cancelled')
  }

  private async run(job: RJob): Promise<void> {
    if (job.status !== 'queued' || job.abort.signal.aborted) return
    job.status = 'running'
    job.startedAt = Date.now()
    job.error = undefined
    this.changed()
    // Shared with runOfflineAttempt so cancel/fail mid-attempt still reaches abort + sampler release in catch/finally.
    const hold = { sink: null as RenderSink | null, sessionOpen: false, samplesUsed: false }
    const signal = job.abort.signal
    try {
      if (!(await this.service.ensureStarted())) throw new Error('The audio engine is not available.')
      const shape = renderOutput(job.p.request, job.p.sampleRate, job.total)
      const space = await job.p.spaceProblem?.(shape.frames * shape.channels * (job.p.request.bitDepth / 8))
      if (space) throw new Error(space)
      const prep = await job.p.prepare()
      if (signal.aborted) throw new Error('cancelled')
      if (!prep.ok) throw new Error(prep.error ?? 'The music could not be prepared.')
      if (prep.failed.length || prep.missing.length) {
        const n = prep.failed.length + prep.missing.length
        const why = prep.failed[0]?.error
        throw new Error(`${n} audio ${n === 1 ? 'file' : 'files'} could not be loaded, so the mix would have gaps${why ? ` (${why})` : ''}. Fix or relink ${n === 1 ? 'it' : 'them'} and render again.`)
      }
      if (job.p.realtime) {
        // DAW-D16b: live instruments and samplers are played by the live path that `start` sets up, not by an offline session.
        hold.sink = await this.captureRealtime(job, job.p.realtime, signal)
        if (signal.aborted) throw new Error('cancelled')
        await hold.sink.commit()
        hold.sink = null
        await this.discardCommittedIfCancelled(job, signal)
        job.status = 'done'
        job.finishedAt = Date.now()
        return
      }
      // DAW-D18: a score whose instrument tracks are all silenced (an audio-track stem, a soloed audio track, every MIDI track muted)
      // has no tracks; the service refuses an empty instrument list, and there is nothing to play, so render the audio only.
      await this.runOfflineAttempt(job, signal, hold)
      if (signal.aborted) throw new Error('cancelled')
      await hold.sink!.commit()
      hold.sink = null
      await this.discardCommittedIfCancelled(job, signal)
      job.status = 'done'
      job.finishedAt = Date.now()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      await hold.sink?.abort().catch(() => {})
      hold.sink = null
      if (signal.aborted) {
        job.status = 'cancelled'
        job.error = undefined
      } else {
        job.status = 'failed'
        job.error = msg
        for (const o of this.jobs) if (job.batch && o.batch === job.batch && o.status === 'queued') { o.status = 'cancelled'; o.finishedAt = Date.now(); o.abort.abort() }
      }
      job.finishedAt = Date.now()
    } finally {
      if (hold.sessionOpen && this.service.status === 'ready') await this.service.request({ type: 'renderCancel' }).catch(() => undefined)
      if (hold.samplesUsed) await job.p.samples?.release().catch(() => undefined)
      this.changed()
    }
  }

  /**
   * DAW-D16b: records the range from the engine while the transport plays it. Returns the filled sink (not yet committed); on any
   * failure or cancel the sink is aborted (no partial file) and the error rethrown. The transport is always stopped and the capture
   * disarmed before this returns.
   */
  private async captureRealtime(job: RJob, rt: RealtimeCapture, signal: AbortSignal): Promise<RenderSink> {
    if (job.p.request.bitDepth !== 32 || job.p.request.dither !== 'none') throw new Error('Real-time bounces are written as 32-bit float.')
    const pollMs = rt.pollMs ?? 20
    const stallMs = rt.stallMs ?? 10_000
    let sink: RenderSink | null = null
    try {
      const started = await rt.start()
      if (!started.ok) throw new Error(started.error)
      if (signal.aborted) throw new Error('cancelled')
      sink = await job.p.openSink()
      await sink.write(wavHeader(RENDER_CHANNELS, job.p.sampleRate, 32, job.total))
      const hash = createHash('sha256')
      let peak = 0
      let bytes = 0
      let lastProgress = Date.now()
      while (job.done < job.total) {
        if (signal.aborted) throw new Error('cancelled')
        const r = await this.service.request({ type: 'bounceRead', frames: MAX_RENDER_PULL_FRAMES })
        if (!r.ok) throw new Error(r.error === 'timeout' || r.error === 'engine stopped' || r.error === 'engine not ready' ? ENGINE_STOPPED : r.error)
        const frames = r.result['frames']
        const data = r.result['data']
        if (typeof frames !== 'number' || !Number.isInteger(frames) || frames < 0 || typeof data !== 'string') throw new Error('The audio engine answered with an unexpected render.')
        if (r.result['broken'] === true || r.result['armed'] !== true) throw new Error(REALTIME_BROKEN)
        const buf = Buffer.from(data, 'base64')
        if (buf.length !== frames * RENDER_CHANNELS * 4 || job.done + frames > job.total) throw new Error('The audio engine sent a damaged piece of audio.')
        if (frames === 0) {
          if (Date.now() - lastProgress > stallMs) throw new Error(REALTIME_STALLED)
          await wait(pollMs, signal)
          continue
        }
        for (let o = 0; o < buf.length; o += 4) peak = Math.max(peak, Math.abs(buf.readFloatLE(o)))
        await sink.write(buf)
        hash.update(buf)
        bytes += buf.length
        job.done += frames
        lastProgress = Date.now()
        this.changed()
      }
      job.result = { frames: job.done, floatHash: `sha256:${hash.digest('hex')}`, peak, bytes }
      return sink
    } catch (err) {
      await sink?.abort().catch(() => {})
      throw err
    } finally {
      await rt.stop().catch(() => undefined)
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
      outputs: j.status === 'done' && !j.p.memoryOnly ? [j.p.file] : [],
      stages: j.status === 'running' ? `Rendering the mix: ${pct}%` : containerOf(j.p.request) === 'mp3' ? `MP3, ${j.p.request.kbps ?? 192} kbps` : `${j.p.request.bitDepth === 32 ? '32-bit float' : `${j.p.request.bitDepth}-bit`} ${containerLabel(containerOf(j.p.request))}`,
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
    if (j.batch && (j.status === 'queued' || j.status === 'running')) {
      this.cancelBatch(j.batch)
      return true
    }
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
    if (!j || j.p.memoryOnly) return false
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
