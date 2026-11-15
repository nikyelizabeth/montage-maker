/**
 * Clip stream pump and playback session (DAW-B7d2). Electron-free: works with any `AudioService` and any media resolver.
 *
 * `ClipPump` streams one decoded clip into the service: `loadClip`, binary chunks under a `CreditWindow` (the service's `clipAck`
 * events return the credit, so a slow service slows FFmpeg), then `endClip` with the real length. Decoded audio only ever lives in
 * memory here; for protected media the resolver hands back a decrypting Readable (no staging file).
 * `PlaybackSession` keeps the handle table for a music section, loads what the section uses, drops what it no longer uses and sets
 * the graph. After a service restart the clips are streamed again (the engine session resends the graph and transport).
 */
import type { AudioEvent } from '../shared/audioProtocol'
import { MAX_BINARY_BYTES } from '../shared/audioProtocol'
import { encodeClipChunk, CreditWindow } from '../shared/audioStream'
import { irClipKey, mediaKey, sectionToGraph } from '../shared/audioPlayback'
import type { StemKeyOnly } from '../shared/music/stemsKey'
import { convIrRefusal, sectionIrSources } from '../shared/music/convIr'
import type { GraphClick } from '../shared/audioGraph'
import type { MusicSection } from '../shared/music/model'
import { sectionAutomationWire } from '../shared/music/automationWire'
import { decodeToStereo, type DecodeInput } from './audioDecode'
import type { SrcQuality } from '../shared/srcQuality'
import type { AudioEngineSession } from './audioEngine'
import type { AudioService } from './audioService'

export interface ClipSpec {
  handle: number
  /** Opens the decode input when the stream starts (a path validated by the caller, or a decrypting stream). */
  input: () => Promise<DecodeInput>
  sampleRate: number
  sourceChannels: number
  /** Expected length in project frames (an upper bound is fine; the real length ends the stream). */
  frames: number
  /** Two source channels (0-based) to stream as L/R instead of the stereo downmix (a 4-channel true-stereo IR). */
  pick?: [number, number]
}

export interface PumpOptions {
  /** ffmpeg executable. */
  bin: string
  maxInFlightBytes?: number
  chunkFrames?: number
  decode?: typeof decodeToStereo
  /** Resampler quality for sources whose rate differs from the project's (ME-6). Default 'highest'. */
  srcQuality?: SrcQuality | (() => SrcQuality | undefined)
}

export type LoadResult = { ok: true; frames: number } | { ok: false; error: string }

/** The announced length may be a frame or two short of the decoder's real length (resampler flush). */
const ANNOUNCE_MARGIN = 64

export class ClipPump {
  private window: CreditWindow
  private sizes = new Map<string, number>()
  private ackErrors = new Map<number, string>()
  private specs = new Map<number, ClipSpec>()
  private running = new Map<number, AbortController>()
  private readonly decode: typeof decodeToStereo

  private readonly service: AudioService
  private readonly o: PumpOptions

  constructor(service: AudioService, o: PumpOptions) {
    this.service = service
    this.o = o
    this.decode = o.decode ?? decodeToStereo
    this.window = new CreditWindow(o.maxInFlightBytes ?? MAX_BINARY_BYTES)
    service.addEventListener((e) => this.onEvent(e))
    service.addReadyListener((restarted) => { if (restarted) this.onRestart() })
  }

  private onEvent(e: AudioEvent): void {
    if (e.name !== 'clipAck') return
    const handle = e.data['handle']
    const offset = e.data['offset']
    if (typeof handle !== 'number' || typeof offset !== 'number') return
    const key = `${handle}:${offset}`
    const bytes = this.sizes.get(key)
    if (bytes === undefined) return
    this.sizes.delete(key)
    if (e.data['ok'] === false) this.ackErrors.set(handle, typeof e.data['error'] === 'string' ? e.data['error'] : 'chunk refused')
    this.window.ack(bytes)
  }

  /** The service lost every clip: stop what is streaming, start a fresh window and stream the known clips again. */
  private onRestart(): void {
    for (const a of this.running.values()) a.abort()
    this.window.close()
    this.window = new CreditWindow(this.window.maxInFlight)
    this.sizes.clear()
    const again = [...this.specs.values()]
    void (async () => {
      for (const s of again) await this.stream(s)
      // The graph was rebuilt when the service came up, before these clips were back: the owner sends it again now so they play.
      this.onRestreamed?.()
    })()
  }

  /** Called after a service restart once every known clip has been streamed again (DAW-B10c). */
  onRestreamed: (() => void) | null = null

  get pendingBytes(): number {
    return this.window.pending
  }

  has(handle: number): boolean {
    return this.specs.has(handle)
  }

  /** Streams a clip and remembers it for a restart. Resolves when the service has the whole clip. */
  async load(spec: ClipSpec): Promise<LoadResult> {
    this.specs.set(spec.handle, spec)
    const r = await this.stream(spec)
    if (!r.ok) this.specs.delete(spec.handle)
    return r
  }

  private async stream(spec: ClipSpec): Promise<LoadResult> {
    const ac = new AbortController()
    this.running.set(spec.handle, ac)
    const window = this.window
    this.ackErrors.delete(spec.handle)
    let gen: ReturnType<typeof decodeToStereo> | null = null
    try {
      const a = await this.service.request({ type: 'loadClip', handle: spec.handle, sampleRate: spec.sampleRate, frames: spec.frames + ANNOUNCE_MARGIN })
      if (!a.ok) return { ok: false, error: a.error }
      const input = await spec.input()
      gen = this.decode({ bin: this.o.bin, input, sampleRate: spec.sampleRate, sourceChannels: spec.sourceChannels, chunkFrames: this.o.chunkFrames, signal: ac.signal, quality: typeof this.o.srcQuality === 'function' ? this.o.srcQuality() : this.o.srcQuality, ...(spec.pick ? { pick: spec.pick } : {}) })
      let total = 0
      for (;;) {
        const n = await gen.next()
        if (n.done) { total = n.value; break }
        if (ac.signal.aborted) throw new Error('cancelled')
        const payload = encodeClipChunk(spec.handle, n.value.offsetFrames, n.value.samples)
        if (!(await window.acquire(payload.byteLength)) || ac.signal.aborted) throw new Error('cancelled')
        const key = `${spec.handle}:${n.value.offsetFrames}`
        this.sizes.set(key, payload.byteLength)
        if (!this.service.sendBinary(payload)) {
          this.sizes.delete(key)
          window.ack(payload.byteLength)
          throw new Error('engine not ready')
        }
        const refused = this.ackErrors.get(spec.handle)
        if (refused) throw new Error(refused)
      }
      if (total < 1) throw new Error('the file has no audio')
      const e = await this.service.request({ type: 'endClip', handle: spec.handle, frames: total })
      if (!e.ok) throw new Error(e.error)
      const refused = this.ackErrors.get(spec.handle)
      if (refused) throw new Error(refused)
      return { ok: true, frames: total }
    } catch (err) {
      await gen?.return(0).catch(() => undefined)
      if (this.service.status === 'ready') await this.service.request({ type: 'unloadClip', handle: spec.handle })
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    } finally {
      if (this.running.get(spec.handle) === ac) this.running.delete(spec.handle)
    }
  }

  async unload(handle: number): Promise<void> {
    this.running.get(handle)?.abort()
    this.specs.delete(handle)
    if (this.service.status === 'ready') await this.service.request({ type: 'unloadClip', handle })
  }

  /** Stops every stream (lock, quit). Clips stay known so a later restart streams them again. */
  dispose(): void {
    for (const a of this.running.values()) a.abort()
    this.window.close()
  }
}

// ---------------------------------------------------------------- playback session

export type ResolvedMedia = { ok: true; input: () => Promise<DecodeInput>; sourceChannels: number; frames: number } | { ok: false; error: string }
export type MediaResolver = (ref: string, sampleRate: number) => Promise<ResolvedMedia>

export interface SyncResult {
  ok: boolean
  error?: string
  /** Media keys with no reference supplied (the clip plays silence). */
  missing: string[]
  /** Media keys that could not be loaded, with the reason. */
  failed: { key: string; error: string }[]
  loaded: string[]
}

export class PlaybackSession {
  private handles = new Map<string, { handle: number; ref: string; sampleRate: number }>()
  private next = 1
  private chain: Promise<unknown> = Promise.resolve()

  readonly service: AudioService
  readonly engine: AudioEngineSession
  readonly pump: ClipPump
  private readonly resolve: MediaResolver

  constructor(service: AudioService, engine: AudioEngineSession, pump: ClipPump, resolve: MediaResolver) {
    this.service = service
    this.engine = engine
    this.pump = pump
    this.resolve = resolve
    pump.onRestreamed = () => { void engine.rebuild() }
  }

  /** DAW-E7c: service insert position of a running hosted plugin slot (set by the IPC layer from the plugin slot relay). */
  automationPos: (chain: string, slotId: string) => number | null = () => null

  /** Loaded media keys and their handles (tests and diagnostics). */
  get loadedKeys(): string[] {
    return [...this.handles.keys()]
  }

  /** Brings the service in line with the section. Calls run one after the other. */
  /** `keyOnly`: a stem render's key-only tracks (stemsKey.ts); absent for playback and the full mix. */
  sync(section: MusicSection, refs: Readonly<Record<string, string>>, metronome?: { clicks: GraphClick[]; clickGain?: number }, keyOnly?: StemKeyOnly | null): Promise<SyncResult> {
    const run = this.chain.then(() => this.doSync(section, refs, metronome, keyOnly))
    this.chain = run.catch(() => undefined)
    return run
  }

  private async doSync(section: MusicSection, refs: Readonly<Record<string, string>>, metronome?: { clicks: GraphClick[]; clickGain?: number }, keyOnly?: StemKeyOnly | null): Promise<SyncResult> {
    const res: SyncResult = { ok: true, missing: [], failed: [], loaded: [] }
    if (!(await this.service.ensureStarted())) return { ...res, ok: false, error: 'The audio engine is not available.' }
    const used = new Set<string>()
    for (const t of section.tracks) if (t.type === 'audio') for (const c of t.clips ?? []) used.add(mediaKey(c.media))
    // Convolution reverb impulse responses (FEATURE-convolution-reverb-user-ir): same pump and resolver as clips (protected media
    // decrypts in memory). A 4-channel true-stereo IR streams as two stereo clips (channels 0/1 and 2/3).
    const irLoads = new Map<string, { ref: string; pick?: [number, number]; source: string }>()
    for (const id of sectionIrSources(section)) {
      const st = section.sources?.find((x) => x.id === id)
      if (!st || convIrRefusal({ channels: st.channels, seconds: st.duration })) continue
      const ref = refs[id]
      if (ref === undefined) { res.missing.push(id); continue }
      if (st.channels === 4) {
        irLoads.set(irClipKey(id), { ref, pick: [0, 1], source: id })
        irLoads.set(irClipKey(id, true), { ref, pick: [2, 3], source: id })
      } else irLoads.set(irClipKey(id), { ref, source: id })
    }
    for (const key of irLoads.keys()) used.add(key)

    // Free what the section no longer uses, or whose reference changed.
    for (const [key, h] of [...this.handles]) {
      const want = irLoads.get(key)?.ref ?? refs[key]
      if (!used.has(key) || (want !== undefined && want !== h.ref) || h.sampleRate !== section.sampleRate) {
        this.handles.delete(key)
        await this.pump.unload(h.handle)
      }
    }
    const graphNow = async (): Promise<string | null> => {
      const g = sectionToGraph(section, (k) => this.handles.get(k)?.handle, metronome, keyOnly)
      if (!g.ok) return g.error
      const r = await this.engine.setGraph(g.value)
      if (r.ok) {
        // DAW-E7c: the section's automation follows every graph (throttled and deduplicated by the engine session).
        const w = sectionAutomationWire(section, this.automationPos)
        if ('lanes' in w) this.engine.queueAutomation(w.lanes)
      }
      return r.ok ? null : r.error
    }
    // Clips that are already loaded play at once; new ones join as they finish.
    let gerr = await graphNow()
    let changed = false
    for (const key of used) {
      if (this.handles.has(key)) { res.loaded.push(key); continue }
      const ir = irLoads.get(key)
      const ref = ir ? ir.ref : refs[key]
      if (ref === undefined) { res.missing.push(key); continue }
      const media = await this.resolve(ref, section.sampleRate)
      if (!media.ok) { res.failed.push({ key: ir?.source ?? key, error: media.error }); continue }
      if (ir) {
        // The file itself decides (the stored source entry may be stale): refuse before streaming anything.
        const refused = convIrRefusal({ channels: media.sourceChannels, seconds: media.frames / section.sampleRate })
        if (refused) { res.failed.push({ key: ir.source, error: refused }); continue }
      }
      const handle = this.next++
      const r = await this.pump.load({ handle, input: media.input, sampleRate: section.sampleRate, sourceChannels: media.sourceChannels, frames: media.frames, ...(ir?.pick ? { pick: ir.pick } : {}) })
      if (!r.ok) { res.failed.push({ key, error: r.error }); continue }
      this.handles.set(key, { handle, ref, sampleRate: section.sampleRate })
      res.loaded.push(key)
      changed = true
    }
    if (changed || gerr !== null) gerr = await graphNow()
    if (gerr !== null) return { ...res, ok: false, error: gerr }
    return res
  }
}
