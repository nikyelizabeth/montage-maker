/**
 * DAW-D8c checkpoint 7a: the LIVE route for instrument tracks (test hooks only until 7d). Main owns project / track / origin /
 * tempo authority: it builds the wire score from the project MIDI (`buildInstrumentScore`), asks the service to prepare and activate
 * ONE instrument host (`instrumentPrepare` / `instrumentActivate`), then feeds `midiBatch` windows ahead of the service's MIDI
 * output clock. The service has one Handoff consumer per device span; nothing here calls it per track.
 *
 * Lifecycle: start -> prepare -> activate -> feed. stop (transport stop, locate, loop change, graph change, lock, quit) ->
 * `instrumentRetire` (unpublish, wait, reclaim; pending notes are cancelled by the service funnel). No auto-resume after a
 * failure: the controller stays stopped and reports the error. With no instrument tracks nothing is sent, so a video-only or audio
 * only project never touches this path.
 */
import type { MidiWireEvent } from '../shared/audioMidi'
import { MAX_MIDI_BATCH } from '../shared/audioMidi'
import { buildInstrumentScore, type InstrumentScore } from '../shared/music/instrumentScore'
import type { MusicSection } from '../shared/music/model'
import { validWireSampler, type WireInstrumentTrack, type WireRack, type WireRackSnapshot, type WireSamplerZone } from '../shared/audioProtocol'
import { dbToGain } from '../shared/montage/audio'
import { rackSnapshotOf } from '../shared/music/rackWire'

export interface LiveReply { ok: boolean; result?: Record<string, unknown>; error?: string }
export interface LiveService { request(req: Record<string, unknown>): Promise<LiveReply> }
type Section = Pick<MusicSection, 'tracks' | 'tempoMap' | 'timeSigMap' | 'sampleRate' | 'midi'>

/** Events are queued this far ahead of the service MIDI clock (seconds) and a window is topped up at this interval (ms). */
export const LIVE_LOOKAHEAD_SECONDS = 0.5
export const LIVE_PUMP_MS = 50
const LEAD_SECONDS = 0.02
const SONG_SECONDS = 4 * 3600

/**
 * DAW-D10 cp4d-2: sampler tracks. Main resolves a track to a plan (media refs + zone fields); `SampleLoader` streams each distinct
 * media once through the existing clip pump (protected media decrypts in memory, nothing is staged) and returns an opaque handle.
 * Handles are unloaded after `instrumentRetire` (or when preparing fails). No plan for a track = the synth path, unchanged.
 */
export type SamplerZonePlan = Omit<WireSamplerZone, 'clip'> & { media: string; slices?: number[] }
export interface SamplerPlan { voices?: number; zones: SamplerZonePlan[] }
export interface SampleLoader {
  load(media: string): Promise<{ ok: true; handle: number } | { ok: false; error: string }>
  unload(handle: number): Promise<void>
}
/**
 * DAW-E3b: `plugin(trackId)` true = the track's hosted instrument plugin runs in the service (slot -1): the wire track is
 * `{ id, track, plugin: true }` (no synth voice, no sampler) and the plugin is the track's source, live and in renders.
 */
export interface SamplerSources {
  plan(trackId: string): SamplerPlan | null; loader: SampleLoader; plugin?(trackId: string): boolean
  /** MX-racksd2: the track's rack (checked before `plugin`): the track is a fan-out source over its hosted rack slots. Null/absent = no rack. */
  rack?(trackId: string): WireRack | null
  /** DAW-G2: the linked aux channels playing the plugin instrument's extra output buses (protocol 21 `outputs`), if any. */
  outputs?(trackId: string): Array<{ id: string; bus: number }> | undefined
}

/**
 * Streams each distinct sample medium once (shared by live playback and the offline render) and returns the wire tracks with
 * `sampler` zones holding clip handles. Every handle loaded successfully is pushed on `loaded` so the caller can unload it; a loader unloads its own failed handle.
 */
export async function attachSamplers(tracks: WireInstrumentTrack[], src: SamplerSources, loaded: number[]): Promise<{ ok: true; tracks: WireInstrumentTrack[] } | { ok: false; error: string }> {
  const handles = new Map<string, number>()
  const out: WireInstrumentTrack[] = []
  for (const t of tracks) {
    const rack = src.rack?.(t.id) ?? null
    if (rack) { out.push({ id: t.id, track: t.track, rack }); continue } // MX-racksd2 (exclusive with voice / sampler / plugin / outputs)
    if (src.plugin?.(t.id)) { // DAW-E3b hosted instrument; DAW-G2 its linked output channels
      const outputs = src.outputs?.(t.id)
      out.push({ id: t.id, track: t.track, plugin: true, ...(outputs ? { outputs } : {}) })
      continue
    }
    const plan = src.plan(t.id)
    if (!plan) { out.push(t); continue }
    const zones: WireSamplerZone[] = []
    for (const z of plan.zones) {
      let handle = handles.get(z.media)
      if (handle === undefined) {
        const r = await src.loader.load(z.media)
        if (!r.ok) return { ok: false, error: `A sample could not be loaded: ${r.error}` }
        handle = r.handle
        handles.set(z.media, handle)
        loaded.push(handle)
      }
      // DAW-D13b: slice markers are editor data; they are not part of the audio wire zone.
      const { media: _media, slices: _slices, ...rest } = z
      void _media; void _slices
      zones.push({ ...rest, clip: handle })
    }
    const sampler = { ...(plan.voices !== undefined ? { voices: plan.voices } : {}), zones }
    if (!validWireSampler(sampler)) return { ok: false, error: 'The sampler settings are not valid.' }
    const { voice: _voice, ...base } = t
    void _voice
    out.push({ ...base, sampler })
  }
  return { ok: true, tracks: out }
}

/**
 * MX-racksd2: when the only difference between two synced sections is the `rack` of instrument tracks that run a rack both before
 * and after (a macro move, a layer gain, a key range), the new snapshot is sent as `rackSet` (no re-prepare: voices keep sounding).
 * Anything else (a rack added/removed/unreadable, slots or plugins changed, other track fields) returns null and takes the full sync.
 */
export function rackOnlyChanges(prev: MusicSection, next: MusicSection, running: (trackId: string) => ReadonlySet<number>): { track: string; snapshot: WireRackSnapshot }[] | null {
  if (prev.tracks.length !== next.tracks.length) return null
  const strip = (s: MusicSection): string => JSON.stringify({ ...s, tracks: s.tracks.map((t) => { const { rack: _rack, ...rest } = t as typeof t & { rack?: unknown }; void _rack; return rest }) })
  if (strip(prev) !== strip(next)) return null
  const out: { track: string; snapshot: WireRackSnapshot }[] = []
  for (let i = 0; i < next.tracks.length; i++) {
    const a = prev.tracks[i]!, b = next.tracks[i]!
    if (JSON.stringify((a as { rack?: unknown }).rack) === JSON.stringify((b as { rack?: unknown }).rack)) continue
    const was = rackSnapshotOf(a as never, running(a.id)), now = rackSnapshotOf(b as never, running(b.id))
    if (!was || !now) return null
    out.push({ track: b.id, snapshot: now })
  }
  return out.length ? out : null
}

/**
 * DAW-D18b: when the only difference between two synced sections is the fader (`gainDb`) or pan of non-folder tracks, the change is
 * sent as `setTrack` levels instead of a new graph, so a playing instrument host is not retired by a mixer move. Anything else
 * (structure, clips, MIDI, mute/solo, folder or master levels, sends, inserts) returns null and takes the full sync.
 */
export function faderOnlyChanges(prev: MusicSection, next: MusicSection): { track: string; gain: number; pan: number }[] | null {
  if (prev.tracks.length !== next.tracks.length) return null
  const strip = (s: MusicSection): string => JSON.stringify({ ...s, tracks: s.tracks.map((t) => (t.type === 'folder' ? t : { ...t, gainDb: 0, pan: 0 })) })
  if (strip(prev) !== strip(next)) return null
  const out: { track: string; gain: number; pan: number }[] = []
  for (let i = 0; i < next.tracks.length; i++) {
    const a = prev.tracks[i]!, b = next.tracks[i]!
    if (a.gainDb !== b.gainDb || a.pan !== b.pan) out.push({ track: b.id, gain: dbToGain(b.gainDb), pan: b.pan })
  }
  return out
}

export const hasInstrumentClips =(section: Pick<MusicSection, 'midi'>): boolean => !!section.midi?.clips.length

/**
 * The started host's own track numbering (track id -> 1-based wire track), so note repeat targets exactly the track the host
 * plays. Only the instance that set it clears it. Main process only; null while no host is running.
 */
let publishedWire: { owner: LiveInstruments; map: ReadonlyMap<string, number> } | null = null

/** Wire track (1-based) of `trackId` in the running live instrument host, or 0 when it is not hosted (no clips, muted, no host). */
export function liveInstrumentWire(trackId: string): number {
  return publishedWire?.map.get(trackId) ?? 0
}

export class LiveInstruments {
  private score: InstrumentScore | null = null
  private next = 0
  private base = 0
  private sampleRate = 48000
  private timer: ReturnType<typeof setInterval> | null = null
  private busy = false
  private generation = 0 // each start/stop bumps it; an old pump never feeds a newer host
  private lastError: string | null = null
  private hostUp = false // a host may exist in the service (set before prepare, cleared on retire)
  private chain: Promise<void> = Promise.resolve()

  private readonly service: LiveService
  private readonly onError: (message: string) => void

  private readonly samplers: SamplerSources | undefined
  private loaded: number[] = [] // sample handles streamed for the current host

  constructor(service: LiveService, onError: (message: string) => void = () => {}, samplers?: SamplerSources) {
    this.service = service
    this.onError = onError
    this.samplers = samplers
  }

  /** Streams the samples of every sampler track and returns the wire tracks (a sampler replaces the synth voice). */
  private async withSamplers(tracks: WireInstrumentTrack[]): Promise<{ ok: true; tracks: WireInstrumentTrack[] } | { ok: false; error: string }> {
    const src = this.samplers
    if (!src) return { ok: true, tracks }
    const r = await attachSamplers(tracks, src, this.loaded)
    return r.ok ? { ok: true, tracks: r.tracks } : r
  }

  private async unloadSamples(): Promise<void> {
    const handles = this.loaded
    this.loaded = []
    for (const h of handles) await this.samplers?.loader.unload(h).catch(() => undefined)
  }

  /** MX-racksd2: swaps a running rack's snapshot (macro / layer edit) without re-preparing the host. */
  async rackSet(track: string, snapshot: WireRackSnapshot): Promise<{ ok: boolean; error?: string }> {
    const r = await this.service.request({ type: 'rackSet', track, snapshot } as never)
    return r.ok ? { ok: true } : { ok: false, error: r.error ?? 'The rack could not be updated.' }
  }

  get active(): boolean { return this.score !== null }
  /** Absolute output sample of the seeded score origin; transport must start at the same sample. */
  get startClock(): number | null { return this.score ? this.base : null }
  get error(): string | null { return this.lastError }
  /** Events sent so far (test and status use). */
  get sent(): number { return this.next }

  /** Builds the score from `startSample`, brings the host up and starts feeding. Replaces a running host (retired first). */
  start(section: Section, startSample: number, timer = true): Promise<{ ok: true; tracks: number } | { ok: false; error: string }> {
    const run = this.chain.then(() => this.doStart(section, startSample, timer))
    this.chain = run.then(() => undefined, () => undefined)
    return run
  }

  private async doStart(section: Section, startSample: number, timer: boolean): Promise<{ ok: true; tracks: number } | { ok: false; error: string }> {
    await this.stopNow()
    const my = ++this.generation
    this.lastError = null
    try {
      const built = buildInstrumentScore(section, startSample, SONG_SECONDS * section.sampleRate)
      if (!built.ok) return this.fail(my, `MIDI cannot be played: ${built.reason}.`)
      if (built.value.tracks.length === 0) return { ok: true, tracks: 0 } // all instrument tracks muted: nothing to host
      const wired = await this.withSamplers(built.value.tracks)
      if (!wired.ok) { await this.unloadSamples(); return this.fail(my, wired.error) }
      built.value = { ...built.value, tracks: wired.tracks }
      if (my !== this.generation) { await this.unloadSamples(); return { ok: false, error: 'superseded' } }
      this.hostUp = true // from here on every failure path must retire, even a rejected reply
      const prepared = await this.service.request({ type: 'instrumentPrepare', tracks: built.value.tracks })
      if (!prepared.ok) { await this.retire(); return this.fail(my, prepared.error ?? 'The instrument could not be prepared.') }
      if (my !== this.generation) { await this.retire(); return { ok: false, error: 'superseded' } }
      const activated = await this.service.request({ type: 'instrumentActivate' })
      if (!activated.ok) { await this.retire(); return this.fail(my, activated.error ?? 'The instrument could not be activated.') }
      const status = await this.service.request({ type: 'midiStatus' })
      const clock = status.ok ? Number(status.result?.['clock']) : NaN
      if (!Number.isSafeInteger(clock) || clock < 0) { await this.retire(); return this.fail(my, 'The MIDI clock is not available.') }
      if (my !== this.generation) { await this.retire(); return { ok: false, error: 'superseded' } }
      this.score = built.value
      publishedWire = { owner: this, map: new Map(built.value.tracks.map((t) => [t.id, t.track])) }
      this.next = 0
      this.sampleRate = section.sampleRate
      this.base = clock + Math.round(LEAD_SECONDS * section.sampleRate)
      await this.pump(my, clock)
      if (!this.score || my !== this.generation) return { ok: false, error: this.lastError ?? 'superseded' }
      if (timer) this.timer = setInterval(() => void this.tick(my), LIVE_PUMP_MS)
      return { ok: true, tracks: built.value.tracks.length }
    } catch (e) {
      await this.stopNow()
      const message = e instanceof Error ? e.message : 'The instrument failed.'
      this.lastError = message
      return { ok: false, error: message }
    }
  }

  /** Stops feeding and retires the host (also on lock, quit, device change). Safe to call when nothing is running. */
  async stop(): Promise<void> {
    this.generation++ // supersede an in-flight start immediately
    const run = this.chain.then(() => this.stopNow())
    this.chain = run.then(() => undefined, () => undefined)
    await run
  }

  private async stopNow(): Promise<void> {
    this.generation++
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.score = null
    if (publishedWire?.owner === this) publishedWire = null
    await this.retire()
  }

  /** One feed step (the timer calls it; tests call it directly). */
  async tick(my = this.generation): Promise<void> {
    if (!this.score || my !== this.generation || this.busy) return
    this.busy = true
    try {
      const status = await this.service.request({ type: 'midiStatus' })
      const clock = status.ok ? Number(status.result?.['clock']) : NaN
      if (!Number.isSafeInteger(clock)) { await this.failRunning(my, 'The MIDI clock is not available.'); return }
      await this.pump(my, clock)
    } finally { this.busy = false }
  }

  private async pump(my: number, clock: number): Promise<void> {
    const score = this.score
    if (!score || my !== this.generation) return
    const horizon = clock + Math.round(LIVE_LOOKAHEAD_SECONDS * this.sampleRate)
    while (this.next < score.score.length && this.base + score.score[this.next]!.sample < horizon) {
      const batch: MidiWireEvent[] = []
      while (batch.length < MAX_MIDI_BATCH && this.next + batch.length < score.score.length) {
        const e = score.score[this.next + batch.length]!
        if (this.base + e.sample >= horizon) break
        batch.push({ ...e, sample: this.base + e.sample })
      }
      const r = await this.service.request({ type: 'midiBatch', events: batch })
      if (my !== this.generation) return
      if (!r.ok) { await this.failRunning(my, r.error ?? 'The MIDI events were refused.'); return }
      this.next += batch.length
    }
  }

  private async retire(): Promise<void> {
    if (this.hostUp) {
      this.hostUp = false
      await this.service.request({ type: 'instrumentRetire' }).catch(() => undefined)
    }
    await this.unloadSamples() // after retire: the host no longer reads the clips
  }

  private fail(my: number, error: string): { ok: false; error: string } {
    if (my === this.generation) this.lastError = error
    return { ok: false, error }
  }

  private async failRunning(my: number, error: string): Promise<void> {
    if (my !== this.generation) return
    this.lastError = error
    await this.stopNow()
    this.onError(error)
  }
}
