/** Retrospective MIDI ("Capture MIDI"), main side: owns one RetroMidiFeed per running audio service and turns the newest
 * phrase of a track's history into ONE project command for the renderer's single edit().
 * Threads: Electron main (control side). Electron-free; every dependency is injected. Never starts the audio service
 * (`service()` is status-only), so video-only projects never get a service or a history. History is on only while a
 * MIDI/instrument track of the synced section is armed or selected and a MIDI input is selected; it lives in RAM only
 * (native ring + RetrospectiveMidiRings) and `disposeNow()` clears the RAM rings synchronously (lock, project change, quit).
 */
import { RetroMidiFeed, type RetroRequester, type RetroRoute } from '../shared/music/retrospectiveMidiWire'
import { captureRetrospectiveMidi, RETRO_CAPTURE_UNDO_LABEL } from '../shared/music/retrospectiveMidi'
import { RETRO_MIDI_PROTOCOL } from '../shared/audioProtocol'
import { parseMidiClockAnchor, type MidiClockAnchor } from '../shared/midiClock'
import { INSTRUMENT_HOST_TRACK_TYPES, type MusicCommand, type MusicSection } from '../shared/music/model'
import { validMidiDeviceId } from '../shared/midiDevices'
import { TempoMap } from '../shared/music/timebase'

/** Poll period of the native history while routed (milliseconds). */
export const RETRO_POLL_MS = 250
/** Most track ids the window may name as selected. */
export const RETRO_MAX_SELECTED = 8
const ID = /^[A-Za-z0-9_-]{1,64}$/

type Reply = { ok: true; result: unknown } | { ok: false; error: string }
/** Status-only view of the audio service. `pid` changes on every (re)start: a new process has an empty, switched-off history. */
export interface RetroServiceLike {
  readonly status: string
  readonly protocolVersion: number
  readonly pid?: number
  request(req: never): Promise<Reply>
}
/** Main's last transport report: `samplePosition` (timeline samples) was current at `hostTimeNs` (service monotonic clock). */
export interface RetroTransport { playing: boolean; samplePosition: number; hostTimeNs: number; sampleRate: number }
export interface RetroMidiHostDeps {
  /** musicStudio flag (and a window that may use it). Off = no history, nothing routed. */
  enabled: () => boolean
  service: () => RetroServiceLike | null
  /** Main's transport pass (bumps on play, stop, locate, loop change and service rebuild). */
  passId: () => number
  transport: () => RetroTransport | null
  /** The music section last synced to the engine (main's copy; the window never supplies routes or tempo). */
  section: () => MusicSection | null
  /** The saved MIDI input selection. */
  inputs: () => readonly unknown[]
  /** Track ids armed in the MIDI capture host. */
  armed: () => readonly string[]
  unlocked: () => boolean
  newId: () => string
  timer?: { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void }
}

/** What the Capture MIDI button shows. `reason` is set whenever `ready` is false. */
export interface RetroMidiState { ready: boolean; track: string | null; notes: boolean; reason?: string }
export type RetroCaptureResult = { ok: true; command: MusicCommand; trackId: string; mark: number; notes: number } | { ok: false; error: string }

const isMidiType = (t: string): boolean => INSTRUMENT_HOST_TRACK_TYPES.includes(t)

export class RetrospectiveMidiHost {
  private readonly deps: RetroMidiHostDeps
  private selected: string[] = []
  private feed: RetroMidiFeed | null = null
  /** The feed's own service call (bound to one service process). */
  private request: RetroRequester | null = null
  /** Process id of the service the feed talks to; a different pid means a restarted service. */
  private feedPid: number | undefined
  private routeKey = ''
  private lastPass: number | null = null
  private lastPlaying = false
  private lastOffset: number | null = null
  /** Per track: the newest note sample already placed by a capture (acknowledged by the window). */
  private marks = new Map<string, number>()
  private handle: unknown = null
  private tail: Promise<unknown> = Promise.resolve()
  private generation = 0

  constructor(deps: RetroMidiHostDeps) { this.deps = deps }

  private serialize<T>(run: () => Promise<T>): Promise<T> {
    const work = this.tail.then(run); this.tail = work.then(() => {}, () => {}); return work
  }

  /** For tests and diagnostics: the live feed (null when nothing is routed). */
  get liveFeed(): RetroMidiFeed | null { return this.feed }

  /** The window names its selected tracks (ids only). Routing itself is resolved here from main's own section. */
  select(trackIds: readonly string[]): void {
    this.selected = trackIds.filter(id => ID.test(id)).slice(0, RETRO_MAX_SELECTED)
  }

  /** Routes wanted now: every selected MIDI input -> every armed or selected MIDI/instrument track. Empty = history off. */
  private wantedRoutes(): RetroRoute[] {
    const d = this.deps
    if (!d.enabled() || !d.unlocked()) return []
    const section = d.section()
    if (!section) return []
    const midi = new Set(section.tracks.filter(t => isMidiType(t.type)).map(t => t.id))
    const tracks = [...new Set([...d.armed(), ...this.selected])].filter(id => midi.has(id))
    const inputs = [...new Set(d.inputs().filter(validMidiDeviceId))]
    return tracks.flatMap(trackId => inputs.map(inputId => ({ inputId, trackId })))
  }

  /** Capture target: the first selected MIDI track, else the armed one. */
  private target(): string | null {
    const section = this.deps.section()
    const midi = new Set((section?.tracks ?? []).filter(t => isMidiType(t.type)).map(t => t.id))
    return this.selected.find(id => midi.has(id)) ?? this.deps.armed().find(id => midi.has(id)) ?? null
  }

  /** Drops the feed. `native` = also switch the native history off (only when the same service process is still there). */
  private async drop(native: boolean): Promise<void> {
    const feed = this.feed
    this.feed = null; this.request = null; this.routeKey = ''; this.lastPass = null; this.lastOffset = null
    this.stopTimer()
    if (!feed) return
    if (native) await feed.dispose()
    else feed.rings.clearAll()
  }

  private startTimer(): void {
    if (this.handle !== null) return
    const t = this.deps.timer ?? { set: (fn: () => void, ms: number) => setInterval(fn, ms), clear: (h: unknown) => clearInterval(h as ReturnType<typeof setInterval>) }
    this.handle = t.set(() => { void this.tick().catch(() => undefined) }, RETRO_POLL_MS)
  }
  private stopTimer(): void {
    if (this.handle === null) return
    const t = this.deps.timer ?? { set: () => null, clear: (h: unknown) => clearInterval(h as ReturnType<typeof setInterval>) }
    t.clear(this.handle); this.handle = null
  }

  /** Bring the feed in line with the wanted routes and the current service process. */
  private async syncInner(): Promise<void> {
    const routes = this.wantedRoutes()
    const svc = this.deps.service()
    const live = !!svc && svc.status === 'ready' && svc.protocolVersion >= RETRO_MIDI_PROTOCOL
    if (this.feed && (!live || svc!.pid !== this.feedPid)) await this.drop(false) // service gone or restarted: its history went with it
    if (!routes.length || !live) { await this.drop(true); return }
    const section = this.deps.section()!
    const key = JSON.stringify(routes.map(r => [r.inputId, r.trackId]).sort())
    if (!this.feed) {
      const service = svc!, pid = service.pid
      const request: RetroRequester = async (req) => {
        if (service.status !== 'ready' || service.pid !== pid) throw new Error('The audio engine restarted')
        const r = await service.request(req as never)
        if (!r.ok) throw new Error(r.error)
        return r.result
      }
      this.feed = new RetroMidiFeed(request, section.sampleRate)
      this.request = request
      this.feedPid = pid
      this.routeKey = ''
    }
    const gen = this.generation, feed = this.feed
    if (key !== this.routeKey) {
      try { await feed.setRoutes(routes) }
      catch { if (this.feed === feed) await this.drop(true); return }
      if (gen !== this.generation || this.feed !== feed) return // disposed (lock/project change) meanwhile
      this.routeKey = key
    }
    this.startTimer()
  }

  /** Output sample at a host time, from a fresh clock anchor (same rounding as the input mapping). */
  private static outputAt(anchor: MidiClockAnchor, hostNs: number): number {
    return anchor.sample + Math.round(((hostNs - anchor.hostTimeNs) * anchor.sampleRate) / 1e9)
  }

  /** Read the native history into the track rings. Clears on every transport jump so a phrase never straddles one. */
  private async pollInner(): Promise<{ playing: boolean; nowSample: number | null } | null> {
    const feed = this.feed
    if (!feed) return null
    const pass = this.deps.passId()
    const t = this.deps.transport()
    const playing = t?.playing === true
    const jumped = this.lastPass !== null && (pass !== this.lastPass || playing !== this.lastPlaying)
    this.lastPass = pass; this.lastPlaying = playing
    const clear = async (): Promise<boolean> => {
      this.lastOffset = null
      try { await feed.clear(); return true } catch { if (this.feed === feed) await this.drop(true); return false }
    }
    if (jumped && !(await clear())) return null
    let offset: number | null = null, nowSample: number | null = null
    if (playing && t) {
      let anchor: MidiClockAnchor | null = null
      try { anchor = this.request ? parseMidiClockAnchor(await this.request({ type: 'midiClock' })) : null } catch { anchor = null }
      if (!anchor || !anchor.valid || anchor.sampleRate !== t.sampleRate) return { playing, nowSample: null } // no safe mapping yet: read on the next poll
      offset = t.samplePosition - RetrospectiveMidiHost.outputAt(anchor, t.hostTimeNs)
      nowSample = RetrospectiveMidiHost.outputAt(anchor, anchor.nowHostNs) + offset
    }
    // Loop wrap (no pass bump): the timeline-vs-output offset moves by more than a few buffers.
    const wrapped = offset !== null && this.lastOffset !== null && Math.abs(offset - this.lastOffset) > Math.max(2048, Math.round((t?.sampleRate ?? 48000) * 0.05))
    if (wrapped && !(await clear())) return null
    this.lastOffset = offset
    const shift = offset
    await feed.poll(shift === null ? (s) => s : (s) => (s + shift >= 0 ? s + shift : null))
    return { playing, nowSample }
  }

  /** Periodic pump (also run by `state()`): sync routes, then read. */
  tick(): Promise<void> {
    return this.serialize(async () => { await this.syncInner(); await this.pollInner() })
  }

  /** State for the button; also re-routes and reads, so the window's periodic ask keeps the history fresh. */
  state(trackIds?: readonly string[]): Promise<RetroMidiState> {
    if (trackIds) this.select(trackIds)
    return this.serialize(async () => {
      await this.syncInner(); await this.pollInner()
      return this.describe()
    })
  }

  private describe(): RetroMidiState {
    const d = this.deps
    if (!d.enabled()) return { ready: false, track: null, notes: false, reason: 'Capture MIDI is not available' }
    if (!d.unlocked()) return { ready: false, track: null, notes: false, reason: 'The profile is locked' }
    const track = this.target()
    if (!track) return { ready: false, track: null, notes: false, reason: 'Select a MIDI or instrument track' }
    if (!d.inputs().some(validMidiDeviceId)) return { ready: false, track, notes: false, reason: 'Choose a MIDI input in Settings' }
    if (!this.feed) return { ready: false, track, notes: false, reason: 'The audio engine is not ready' }
    const ring = this.feed.rings.ring(track)
    const mark = this.marks.get(track) ?? -1
    const notes = !!ring && ring.snapshot().some(p => (p.bytes[0] & 0xf0) === 0x90 && p.bytes[2] > 0 && p.sample > mark)
    return notes ? { ready: true, track, notes } : { ready: false, track, notes, reason: 'Nothing to capture: play some notes first' }
  }

  /** Builds the clip from the newest phrase. Rolling: notes keep the timeline position they were played at. Stopped: the
   * phrase starts at `atSample` (the window's playhead). The host never writes project state; the window applies the
   * returned batch as one undo step and then calls `captured()` so the same phrase is not offered again. */
  capture(atSample: number | null): Promise<RetroCaptureResult> {
    return this.serialize(async (): Promise<RetroCaptureResult> => {
      const d = this.deps
      if (!d.enabled()) return { ok: false, error: 'Capture MIDI is not available.' }
      if (!d.unlocked()) return { ok: false, error: 'The profile is locked.' }
      await this.syncInner()
      const read = await this.pollInner()
      const track = this.target(), section = d.section()
      if (!track || !section) return { ok: false, error: 'Select a MIDI or instrument track first.' }
      if (!this.feed || !read) return { ok: false, error: 'Nothing to capture: MIDI history is not running.' }
      const ring = this.feed.rings.ring(track)
      if (!ring) return { ok: false, error: 'Nothing to capture: no recent notes' }
      const mark = this.marks.get(track) ?? -1
      if (!ring.snapshot().some(p => (p.bytes[0] & 0xf0) === 0x90 && p.bytes[2] > 0 && p.sample > mark)) return { ok: false, error: 'Nothing to capture: no new notes since the last capture' }
      let tempo: TempoMap
      try { tempo = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) }
      catch { return { ok: false, error: 'The project tempo is invalid.' } }
      let placement: 'performed' | { atSample: number }
      let nowSample: number | undefined
      if (read.playing) {
        placement = 'performed'
        const newest = ring.snapshot().at(-1)?.sample ?? 0
        if (read.nowSample !== null && read.nowSample >= newest) nowSample = read.nowSample
      } else {
        if (atSample === null || !Number.isSafeInteger(atSample) || atSample < 0) return { ok: false, error: 'Invalid playhead position.' }
        placement = { atSample }
      }
      const r = captureRetrospectiveMidi(ring, tempo, { clipId: d.newId(), trackId: track, placement, ...(nowSample !== undefined ? { nowSample } : {}) })
      if (!r.ok) return { ok: false, error: r.error }
      const newestNote = ring.snapshot().filter(p => (p.bytes[0] & 0xf0) === 0x90 && p.bytes[2] > 0).at(-1)!.sample
      const command: MusicCommand = { op: 'batch', label: RETRO_CAPTURE_UNDO_LABEL, commands: [{ op: 'midi', command: { op: 'putClip', clip: r.take.clip } }] }
      return { ok: true, command, trackId: track, mark: newestNote, notes: r.take.clip.notes.length }
    })
  }

  /** The window applied a capture: notes up to `mark` on that track are not offered again (they stay in the history). */
  captured(trackId: string, mark: number): void {
    if (ID.test(trackId) && Number.isSafeInteger(mark) && mark >= 0) this.marks.set(trackId, Math.max(mark, this.marks.get(trackId) ?? -1))
  }

  /** Lock, project change/close, quit: the RAM rings are empty when this returns (synchronous); the native history is then
   * switched off in the background. Selection and marks are forgotten; the host stays usable after unlock. */
  disposeNow(): Promise<void> {
    this.generation++
    const feed = this.feed
    this.feed = null; this.request = null; this.routeKey = ''; this.lastPass = null; this.lastOffset = null
    this.selected = []; this.marks.clear()
    this.stopTimer()
    if (!feed) return Promise.resolve()
    const off = feed.dispose() // clears RetrospectiveMidiRings synchronously before its first await
    return off.catch(() => undefined)
  }
}
