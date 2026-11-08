/** DAW-D3 cp1b: main-owned MIDI capture host. Electron-free, dependencies injected.
 * The renderer (later, over IPC) may only ask for intents on track ids; routes, tempo, project identity, generation,
 * lock epoch, transport pass and protection are all resolved here in main and frozen into an immutable grant.
 * One take at a time. The lock flusher is registered BEFORE capture.start() and unregistered after dispose().
 * The host never writes project state: placement of a finished take is a separate step (cp1d).
 */
import { MidiRecordingCapture, type MidiCaptureGrant, type MidiCaptureState } from './midiRecordingCapture'
import { MidiRecordingJournal, recoverMidiJournal, type MidiJournalContext, type MidiJournalProtection } from './midiRecordingStore'
import type { ScaleFold } from '../shared/music/midiRecording'
import { planMidiTakePlacement, scanUnplacedMidiJournals, type MidiPlacement, type UnplacedMidiTake, markMidiTakePlaced, isMidiTakePlaced } from './midiTakePlacement'
import { registerMidiFlusher } from './midiLockFlush'

type CaptureService = ConstructorParameters<typeof MidiRecordingCapture>[0]
export type MidiTransportState = 'stopped' | 'playing' | 'recording'
export interface MidiStartPlan {
  sampleRate: number; tempo: MidiJournalContext['tempo']; projectStartSample: number
  routes: { inputId: string; trackId: string }[]
  punchWindow?: { startSample: number; endSample: number }
}
export interface MidiCaptureHostDeps {
  /** Status-only access: the host never starts the audio service (video-only projects stay service-free). */
  service: () => CaptureService | null
  engine: { readonly passId: number }
  transport: () => MidiTransportState
  projectGeneration: () => number
  /** Identity of the open project, or null when none/untitled. Never exposed to the renderer. */
  projectToken: () => string | null
  /** True while the profile is unlocked; lockEpoch changes on every lock/unlock/sign-in so a stale take fails closed. */
  unlocked: () => boolean
  lockEpoch: () => number
  /** Lazy protection scope for the current project/profile (the key getter returns null once revoked). */
  scope: () => MidiJournalProtection
  /** True when the open project has a MIDI/instrument track; checked before the service is touched. */
  hasMidiTrack: () => boolean
  /** Resolves routes/tempo/clock for the armed tracks in main. Null when nothing can be recorded. */
  plan: (armedTrackIds: readonly string[]) => MidiStartPlan | null
  journalRoot: string
  newId: () => string
}
export interface MidiCaptureHostState { armed: string[]; capture: MidiCaptureState }
const MAX_ARMED = 32
const IDLE: MidiCaptureState = { phase: 'idle', journalId: null, durablePackets: 0, interrupted: false, problem: null, nativePending: false }
const ID = /^[A-Za-z0-9_-]{1,64}$/

export class MidiCaptureHost {
  private readonly deps: MidiCaptureHostDeps
  private armed = new Set<string>()
  private capture: MidiRecordingCapture | null = null
  private unregister: (() => void) | null = null
  private last: MidiCaptureState = IDLE
  private disposed = false
  private readonly placed = new Set<string>()
  constructor(deps: MidiCaptureHostDeps) { this.deps = deps }

  get state(): MidiCaptureHostState {
    return { armed: [...this.armed], capture: this.capture ? this.capture.state : { ...this.last } }
  }

  arm(trackIds: readonly string[]): MidiCaptureHostState {
    if (this.disposed) throw new Error('MIDI capture host is closed')
    if (!Array.isArray(trackIds) || trackIds.length > MAX_ARMED || !trackIds.every(id => typeof id === 'string' && ID.test(id))) throw new Error('Invalid MIDI arm request')
    if (this.capture && this.capture.state.phase !== 'finished' && this.capture.state.phase !== 'retained') throw new Error('Cannot change armed tracks during a take')
    if (trackIds.length && !this.deps.hasMidiTrack()) throw new Error('This project has no MIDI track to record')
    this.armed = new Set(trackIds)
    return this.state
  }

  disarm(trackIds: readonly string[]): MidiCaptureHostState {
    if (!Array.isArray(trackIds) || trackIds.length > MAX_ARMED) throw new Error('Invalid MIDI disarm request')
    for (const id of trackIds) this.armed.delete(id)
    return this.state
  }

  /** Releases a settled (finished/retained) capture: dispose first, then unregister the lock flusher. */
  private async settle(): Promise<void> {
    const capture = this.capture
    if (!capture) return
    const phase = capture.state.phase
    if (phase !== 'finished' && phase !== 'retained' && phase !== 'idle') return
    this.last = capture.state
    this.capture = null
    try { await capture.dispose() } finally { this.unregister?.(); this.unregister = null }
  }

  async start(): Promise<MidiCaptureHostState> {
    if (this.disposed) throw new Error('MIDI capture host is closed')
    await this.settle()
    if (this.capture) throw new Error('A MIDI take is already in progress')
    const d = this.deps
    if (!this.armed.size || !d.hasMidiTrack()) throw new Error('Arm a MIDI track first')
    const service = d.service()
    if (!service || service.status !== 'ready') throw new Error('The audio engine is not ready')
    if (!d.unlocked()) throw new Error('The profile is locked')
    if (d.transport() === 'stopped') throw new Error('Start playback before recording MIDI')
    const plan = d.plan([...this.armed]), token = d.projectToken()
    if (!plan || !token) throw new Error('Nothing to record')
    const scope0 = d.scope()
    const epoch = d.lockEpoch(), generation = d.projectGeneration(), pass = d.engine.passId
    const routes = plan.routes.map(r => ({ ...r })), routeTracks = new Set(routes.map(r => r.trackId))
    const grant: MidiCaptureGrant = {
      current: () => {
        if (this.disposed || !d.unlocked() || d.lockEpoch() !== epoch) return false
        if (d.projectGeneration() !== generation || d.projectToken() !== token) return false
        if (d.engine.passId !== pass || d.transport() === 'stopped') return false // loop/locate/stop/restart bump or end the pass
        for (const t of routeTracks) if (!this.armed.has(t)) return false
        return d.scope().protected === scope0.protected
      },
      context: structuredClone({ formatVersion: 1 as const, projectToken: token, sampleRate: plan.sampleRate, tempo: plan.tempo, projectStartSample: plan.projectStartSample, routes, projectGeneration: generation, ...(plan.punchWindow ? { punchWindow: plan.punchWindow } : {}) }),
      open: (context: MidiJournalContext) => MidiRecordingJournal.create(d.journalRoot, d.newId(), { ...d.scope() }, context)
    }
    const capture = new MidiRecordingCapture(service)
    this.capture = capture
    this.unregister = registerMidiFlusher(capture.lockFlusher()) // BEFORE start(): a lock during startup still revokes
    try { await capture.start(grant) }
    catch (error) { await this.settle(); throw error }
    return this.state
  }

  async stop(): Promise<MidiCaptureHostState> {
    const capture = this.capture
    if (!capture) throw new Error('No MIDI take in progress')
    try { await capture.stop() } finally { await this.settle() }
    return this.state
  }

  /** Plans the one undoable edit for the last settled take. Returns a command for the renderer's single edit(); the host
   * never writes project state and keeps the journal. A take is handed out once (a second call is refused, so one take = one undo). */
  async placeLastTake(midiTracks: ReadonlySet<string>, fold?: { scaleFold?: ScaleFold; drumTracks?: ReadonlySet<string> }): Promise<MidiPlacement> {
    if (this.disposed) return { ok: false, error: 'MIDI capture host is closed' }
    await this.settle()
    const id = this.last.journalId, token = this.deps.projectToken()
    if (this.capture || !id || !token || this.last.phase !== 'finished') return { ok: false, error: 'There is no finished MIDI take to place.' }
    if (this.placed.has(id)) return { ok: false, error: 'This MIDI take was already placed.' }
    let rec
    try { rec = await recoverMidiJournal(this.deps.journalRoot, id, { ...this.deps.scope() }) }
    catch { return { ok: false, error: 'The MIDI take could not be read; it was kept for recovery.' } }
    const plan = planMidiTakePlacement(rec, { generation: this.deps.projectGeneration(), token, midiTracks, newClipId: () => this.deps.newId(), ...fold })
    if (plan.ok) { this.placed.add(id); await markMidiTakePlaced(this.deps.journalRoot, id) }
    return plan
  }

  /** Finished-but-unplaced takes of the open project left by an earlier session (crash/restart). Lists only; places nothing. */
  async listUnplaced(): Promise<UnplacedMidiTake[]> {
    const token = this.deps.projectToken()
    if (this.disposed || !token) return []
    const live = this.last.journalId
    const skip = new Set(this.placed)
    if (live) skip.add(live) // the take from this session is handled by the normal place step
    return scanUnplacedMidiJournals(this.deps.journalRoot, { ...this.deps.scope() }, token, skip)
  }

  /** Plans placement of one listed journal (earlier session). Same one-edit command as a fresh take; the journal is kept. */
  async placeRecovered(id: string, midiTracks: ReadonlySet<string>, fold?: { scaleFold?: ScaleFold; drumTracks?: ReadonlySet<string> }): Promise<MidiPlacement> {
    if (this.disposed) return { ok: false, error: 'MIDI capture host is closed' }
    const token = this.deps.projectToken()
    if (!/^[0-9a-f]{32}$/.test(id) || !token) return { ok: false, error: 'There is no such MIDI recording to place.' }
    if (this.capture) return { ok: false, error: 'Finish the current MIDI take first.' }
    if (this.placed.has(id) || await isMidiTakePlaced(this.deps.journalRoot, id)) return { ok: false, error: 'This MIDI take was already placed.' }
    let rec
    try { rec = await recoverMidiJournal(this.deps.journalRoot, id, { ...this.deps.scope() }) }
    catch { return { ok: false, error: 'The MIDI take could not be read; it was kept for recovery.' } }
    const plan = planMidiTakePlacement(rec, { generation: this.deps.projectGeneration(), token, midiTracks, newClipId: () => this.deps.newId(), recovered: true, ...fold })
    if (plan.ok) { this.placed.add(id); await markMidiTakePlaced(this.deps.journalRoot, id) }
    return plan
  }

  /** Project switch/close: fail-closed reset. Revokes and releases any take (flusher unregistered), forgets armed tracks and
   * the placed set, but keeps the host usable for the next project. The finished journal stays on disk for recovery. */
  async resetForProjectChange(): Promise<void> {
    const capture = this.capture
    this.armed = new Set()
    this.placed.clear()
    this.last = IDLE
    if (!capture) return
    this.capture = null
    try { await capture.dispose() } finally { this.last = capture.state; this.unregister?.(); this.unregister = null }
  }

  /** Revokes and releases any take; safe to call repeatedly (shutdown, sign-out, project close). */
  async dispose(): Promise<void> {
    this.disposed = true
    const capture = this.capture
    if (!capture) return
    this.last = capture.state
    this.capture = null
    try { await capture.dispose() } finally { this.unregister?.(); this.unregister = null }
  }
}
