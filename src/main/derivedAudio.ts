/**
 * Derived audio (DAW-C12), main side. Electron-free. Renders a `DerivedPlan` (reverse, consolidate, bounce) through the DAW-B8
 * offline render jobs and saves the result as a NEW music source file; the originals are never opened for writing.
 *
 * Where the bytes go (the DAW-C9 rule): the caller supplies a `DerivedDest`. An unprotected profile gets a plain WAV
 * (`plainDest`); a protected profile gets an MMENC2 file through `encryptedDest`, and nothing in between is written in plain
 * form: reverse holds the rendered audio IN MEMORY only (limited by `MAX_REVERSE_SECONDS`), the other operations stream
 * straight into the destination sink.
 */
import { createHash } from 'node:crypto'
import path from 'node:path'
import { RENDER_CHANNELS, type RenderRequest } from '../shared/audioRender'
import { reverseWav, type DerivedPlan, type MadeAudio } from '../shared/music/derivedAudio'
import type { MusicSource } from '../shared/music/sources'
import type { DomainKey } from './chunked'
import { encryptedSink, plainSink, type AudioRenderJobs, type MediaPrep, type RealtimeCapture, type RenderSink } from './audioRender'

/** Where a new derived file is created. `open` returns the sink and the `ref` the music source will carry. */
export interface DerivedDest {
  open(id: string): Promise<{ sink: RenderSink; ref: string }>
}

export function plainDest(dir: string): DerivedDest {
  return {
    open: async (id) => {
      const file = path.join(dir, `${id}.wav`)
      return { sink: await plainSink(file), ref: file }
    }
  }
}

/** Protected profile: the file is MMENC2 under the area key. The key is asked for at open time, never kept. */
export function encryptedDest(dir: string, domain: Buffer, key: () => DomainKey | null, register?: (file: string) => Promise<void>): DerivedDest {
  return {
    open: async (id) => {
      const k = key()
      if (!k) throw new Error('The profile is locked; unlock it to make new audio.')
      const file = path.join(dir, `${id}.wav.mmenc`)
      // Registered BEFORE the sink exists (covers reverse's late open): a crash can never leave an unknown encrypted file.
      if (register) await register(file)
      return { sink: await encryptedSink(file, k, domain), ref: file }
    }
  }
}

/** Passes bytes on and keeps a SHA-256 of them (the content hash that names peaks and identifies identical audio). */
class HashingSink implements RenderSink {
  private readonly h = createHash('sha256')
  bytes = 0
  private readonly inner: RenderSink
  constructor(inner: RenderSink) {
    this.inner = inner
  }
  async write(data: Uint8Array): Promise<void> {
    this.h.update(data)
    this.bytes += data.length
    await this.inner.write(data)
  }
  commit(): Promise<void> {
    return this.inner.commit()
  }
  abort(): Promise<void> {
    return this.inner.abort()
  }
  digest(): string {
    return this.h.copy().digest('hex')
  }
}

/** Collects the rendered WAV in memory; on commit hands the whole file to `then` (reverse writes it onward in reversed order). */
function memorySink(then: (wav: Uint8Array) => Promise<void>): RenderSink {
  const parts: Uint8Array[] = []
  let done = false
  return {
    write: async (d) => {
      if (!done) parts.push(Uint8Array.from(d))
    },
    commit: async () => {
      done = true
      await then(Buffer.concat(parts))
      parts.length = 0
    },
    abort: async () => {
      done = true
      parts.length = 0
    }
  }
}

/** What `deriveAudio` needs from a plan (a `DerivedPlan`, or a DAW-E9 `StretchPlan`). */
export type DerivablePlan = Pick<DerivedPlan, 'renderSection' | 'startSample' | 'lengthSamples' | 'name' | 'instruments'> & { op: DerivedPlan['op'] | 'stretch' | 'offline' }

/** DAW-E9: turns the whole rendered float WAV (in memory) into the new file's bytes; `frames` is its length. */
export type DeriveTransform = (wav: Uint8Array) => Promise<{ wav: Uint8Array; frames: number }>

export interface DeriveParams {
  plan: DerivablePlan
  /** Applied in memory to the whole render before anything is written (reverse uses `reverseWav`). Required for 'stretch'. */
  transform?: DeriveTransform
  jobs: AudioRenderJobs
  dest: DerivedDest
  newId: () => string
  /** Loads the plan's `renderSection` clips and sets the graph in the service. */
  prepare: () => Promise<MediaPrep>
  spaceProblem?: (bytes: number) => Promise<string | null>
  /** DAW-D16b: record in real time instead of rendering offline (see `RenderJobParams.realtime`). */
  realtime?: RealtimeCapture
  /** Called with the render job id once it is queued (so it can be cancelled). */
  onQueued?: (jobId: string) => void
}

export type DeriveResult = { ok: true; made: MadeAudio; bytes: number } | { ok: false; error: string }

/** Makes the new audio and waits for it. Resolves `ok: false` on failure, cancel or a refused start; no partial file is left. */
export async function deriveAudio(p: DeriveParams): Promise<DeriveResult> {
  const { plan } = p
  const transform: DeriveTransform | null = p.transform ?? (plan.op === 'reverse' ? async (wav) => ({ wav: reverseWav(wav), frames: plan.lengthSamples }) : null)
  if (plan.op === 'stretch' && !p.transform) return { ok: false, error: 'Nothing to stretch with.' }
  if (plan.op === 'offline' && !p.transform) return { ok: false, error: 'Nothing to process with.' }
  let frames = plan.lengthSamples
  const sourceId = p.newId()
  const sampleRate = plan.renderSection.sampleRate
  const request: RenderRequest = { range: { kind: 'selection', start: plan.startSample, end: plan.startSample + plan.lengthSamples }, bitDepth: 32, dither: 'none' }
  let hashed: HashingSink | null = null
  let ref = ''
  const openDest = async (): Promise<HashingSink> => {
    const d = await p.dest.open(sourceId)
    ref = d.ref
    hashed = new HashingSink(d.sink)
    return hashed
  }
  const added = p.jobs.add({
    title: plan.op === 'reverse' ? 'Reverse clip' : plan.op === 'stretch' ? 'Stretch clip' : plan.op === 'offline' ? 'Process clip' : plan.op === 'consolidate' ? 'Consolidate clips' : 'Bounce clips',
    // Only the name the job is listed and reserved under; the real file is chosen by `dest`.
    file: `${sourceId}.wav`,
    request,
    ...(plan.instruments ? { instruments: plan.instruments } : {}),
    sampleRate,
    startSample: plan.startSample,
    lengthSamples: plan.lengthSamples,
    prepare: p.prepare,
    openSink: async () => {
      if (!transform) return openDest()
      // The reversed / stretched file is opened only once the whole render has arrived and been transformed in memory, so a failed
      // render leaves nothing on disk and nothing is ever written in plain form.
      return memorySink(async (wav) => {
        const t = await transform(wav)
        frames = t.frames
        const sink = await openDest()
        try {
          await sink.write(t.wav)
          await sink.commit()
        } catch (err) {
          await sink.abort().catch(() => {})
          throw err
        }
      })
    },
    ...(p.spaceProblem ? { spaceProblem: p.spaceProblem } : {}),
    ...(p.realtime ? { realtime: p.realtime } : {})
  })
  if (!added.ok) return { ok: false, error: added.error }
  p.onQueued?.(added.id)
  await p.jobs.idle()
  const job = p.jobs.list().find((j) => j.id === added.id)
  const res = p.jobs.result(added.id)
  if (!job || job.status !== 'done' || !res || !hashed) return { ok: false, error: job?.error ?? (job?.status === 'cancelled' ? 'Cancelled.' : 'The new audio could not be made.') }
  const h: HashingSink = hashed
  const source: MusicSource = { id: sourceId, ref, name: plan.name, duration: frames / sampleRate, channels: RENDER_CHANNELS, sampleRate, contentHash: h.digest() }
  return { ok: true, made: { source, clipId: p.newId(), ...(plan.op === 'bounce' ? { newTrackId: p.newId() } : {}) }, bytes: h.bytes }
}
