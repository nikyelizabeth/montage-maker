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

export interface LiveReply { ok: boolean; result?: Record<string, unknown>; error?: string }
export interface LiveService { request(req: Record<string, unknown>): Promise<LiveReply> }
type Section = Pick<MusicSection, 'tracks' | 'tempoMap' | 'timeSigMap' | 'sampleRate' | 'midi'>

/** Events are queued this far ahead of the service MIDI clock (seconds) and a window is topped up at this interval (ms). */
export const LIVE_LOOKAHEAD_SECONDS = 0.5
export const LIVE_PUMP_MS = 50
const LEAD_SECONDS = 0.02
const SONG_SECONDS = 4 * 3600

export const hasInstrumentClips = (section: Pick<MusicSection, 'midi'>): boolean => !!section.midi?.clips.length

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

  constructor(service: LiveService, onError: (message: string) => void = () => {}) {
    this.service = service
    this.onError = onError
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
    if (!this.hostUp) return
    this.hostUp = false
    await this.service.request({ type: 'instrumentRetire' }).catch(() => undefined)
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
