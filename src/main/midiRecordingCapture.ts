/** D3c single-pass capture integration, deliberately unexposed.
 * Main must supply an authorized immutable grant; never accept this contract through IPC.
 * No service start, device selection, project mutation, key pinning or automatic reconnect here.
 */
import type { AudioService } from './audioService'
import type { MidiJournalContext, MidiRecordingJournal } from './midiRecordingStore'
import { midiFlushInProgress } from './midiLockFlush'
import { parseMidiInputState } from '../shared/midiDevices'
import { parseMidiInputLease } from '../shared/midiInputCapture'
import { midiInputSample, parseMidiClockAnchor } from '../shared/midiClock'

export interface MidiCaptureGrant {
  /** Host validates profile, project generation, armed routes, protection and current transport/pass. */
  current: () => boolean
  context: Pick<MidiJournalContext, 'formatVersion' | 'projectToken' | 'sampleRate' | 'tempo' | 'projectStartSample' | 'routes' | 'projectGeneration' | 'punchWindow'>
  /** Authorized main host chooses root/protection; the capture controller never receives paths or keys. */
  open: (context: MidiJournalContext) => Promise<MidiRecordingJournal>
}
export interface MidiCaptureState {
  phase: 'idle' | 'starting' | 'capturing' | 'stopping' | 'retained' | 'finished'
  journalId: string | null; durablePackets: number; interrupted: boolean
  /** Generic diagnostics only; never packets, routes, paths, keys or project context. */
  problem: string | null; nativePending: boolean
}
type CaptureService = Pick<AudioService, 'request' | 'status' | 'protocolVersion' | 'pid' | 'addReadyListener'>
const failure = (message: string): never => { throw new Error(message) }
const check = (condition: unknown, message: string): void => { if (!condition) failure(message) }

export class MidiRecordingCapture {
  private readonly service: CaptureService
  private readonly removeReadyListener: () => void
  private authorized: (() => boolean) | null = null
  private context: MidiJournalContext | null = null
  private journal: MidiRecordingJournal | null = null
  private processId: number | undefined
  private engineGeneration = 0
  private takeGeneration = 0
  private revoked = false
  private tail: Promise<void> = Promise.resolve()
  private timer: ReturnType<typeof setTimeout> | null = null
  private readonly awaitingAck = new Map<string, number>()
  private lastSample = 0
  private value: MidiCaptureState = { phase: 'idle', journalId: null, durablePackets: 0, interrupted: false, problem: null, nativePending: false }
  constructor(service: CaptureService) {
    this.service = service
    this.removeReadyListener = service.addReadyListener(() => { this.engineGeneration++ })
  }
  get state(): MidiCaptureState { return { ...this.value } }
  private current(): boolean {
    return !this.revoked && !!this.authorized?.() && this.service.status === 'ready' && this.service.pid === this.processId && this.takeGeneration === this.engineGeneration
  }
  private requireCurrent(): void { check(this.current(), 'MIDI capture authority or engine changed; retained take requires recovery') }
  private serialize<T>(run: () => Promise<T>): Promise<T> {
    const work = this.tail.then(run); this.tail = work.then(() => {}, () => {}); return work
  }
  private cancelTimer(): void { if (this.timer) clearTimeout(this.timer); this.timer = null }
  private schedule(): void {
    if (this.value.phase !== 'capturing') return
    this.timer = setTimeout(() => {
      this.timer = null
      void this.poll().then(() => this.schedule(), () => {})
    }, 40)
  }
  private async request(req: Parameters<AudioService['request']>[0]) {
    this.requireCurrent()
    const reply = await this.service.request(req)
    this.requireCurrent()
    if (!reply.ok) throw new Error('MIDI native request failed; retained take requires recovery')
    return reply.result
  }
  /** Call only after host freezes an authorized single-pass origin. No loop/locate claims. */
  start(grant: MidiCaptureGrant): Promise<MidiCaptureState> {
    return this.serialize(async () => {
      check(!midiFlushInProgress(), 'MIDI capture cannot start during a lock flush')
      check(this.value.phase === 'idle', 'MIDI capture controller already owns a take')
      check(this.service.status === 'ready' && this.service.protocolVersion >= 7 && this.service.pid !== undefined, 'MIDI capture needs a ready protocol7 engine')
      const snapshot = structuredClone(grant.context)
      this.authorized = grant.current
      this.processId = this.service.pid; this.takeGeneration = this.engineGeneration; this.value.phase = 'starting'
      try {
        this.requireCurrent()
        const inputs = parseMidiInputState(await this.request({ type: 'midiInputState' }))
        check(inputs, 'Invalid MIDI input state')
        const routes = snapshot.routes
        check(Array.isArray(routes) && routes.length > 0 && routes.length <= 32 && new Set(routes.map(r => r.inputId)).size === routes.length, 'Invalid MIDI capture routes')
        for (const route of routes) {
          const stream = inputs!.streams.find(s => s.id === route.inputId)
          check(stream?.selected && stream.open && !stream.capturing && !stream.pending && !stream.interrupted && stream.unsupported === 0 && stream.refused === 0, 'MIDI input is unavailable or retains an interrupted take')
        }
        const clock = parseMidiClockAnchor(await this.request({ type: 'midiClock' }))
        check(clock?.valid && clock.nowHostNs - clock.hostTimeNs <= 10e9 && clock.sampleRate === snapshot.sampleRate, 'MIDI capture clock is invalid')
        this.context = { ...snapshot, outputStartSample: clock!.sample } as MidiJournalContext
        this.lastSample = clock!.sample
        this.requireCurrent()
        this.journal = await grant.open(structuredClone(this.context))
        this.value.journalId = this.journal.id
        this.requireCurrent()
        // The journal header/context is durable before accepting the first input packet.
        for (const route of routes) await this.request({ type: 'midiInputCapture', deviceId: route.inputId, on: true })
        this.value.phase = 'capturing'; this.schedule(); return this.state
      } catch (error) { await this.retain(); throw error }
    })
  }
  /** An explicit poll is useful for bounded deterministic native fixtures; normal capture polls at40ms. */
  poll(): Promise<MidiCaptureState> {
    return this.serialize(async () => {
      check(this.value.phase === 'capturing', 'MIDI capture is not running')
      try {
        const interrupted = await this.drainRound()
        if (interrupted) await this.finish('overflow')
        return this.state
      } catch (error) { await this.retain(); throw error }
    })
  }
  /** Synchronously prevents any new sealing/output after revocation, then stops native producers. */
  revoke(): Promise<MidiCaptureState> {
    this.revoked = true; this.cancelTimer()
    return this.serialize(async () => {
      if (this.value.phase !== 'idle' && this.value.phase !== 'finished' && this.value.phase !== 'retained') await this.retain()
      return this.state
    })
  }
  /** Option A: bounded pre-revocation flush while authority is still current. Resolves when the take is durable
   * (finished) or has nothing to flush; rejects (take retained, interrupted) on any failure. */
  async flushForLock(): Promise<void> {
    switch (this.value.phase) {
      case 'capturing': await this.stop(); return
      case 'starting': await this.revoke(); return
      case 'stopping':
        await this.tail
        check((this.value.phase as string) === 'finished','MIDI take did not finish before lock')
        return
      default: return
    }
  }
  /** Registry adapter for src/main/midiLockFlush.ts. */
  lockFlusher(): { flush: () => Promise<void>; revoke: () => void } {
    return { flush: () => this.flushForLock(), revoke: () => { void this.revoke().catch(() => {}) } }
  }
  async dispose(): Promise<void> {
    try { await this.revoke() } finally { this.removeReadyListener() }
  }
  stop(): Promise<MidiCaptureState> {
    this.cancelTimer()
    return this.serialize(async () => {
      check(this.value.phase === 'capturing', 'MIDI capture is not running')
      try { await this.finish('stop'); return this.state }
      catch (error) { await this.retain(); throw error }
    })
  }
  /** Explicit acknowledgement retry after a failed response; never reopens the writer or restarts capture. */
  retryAcknowledgements(): Promise<MidiCaptureState> {
    return this.serialize(async () => {
      check(this.value.phase === 'retained', 'No retained MIDI take to acknowledge')
      this.requireCurrent()
      for (const [deviceId, leaseId] of this.awaitingAck) {
        await this.request({ type: 'midiInputAck', deviceId, leaseId })
        this.awaitingAck.delete(deviceId)
      }
      return this.state // Unread native packets may still remain; completion is never inferred.
    })
  }
  private async stopInputs(): Promise<boolean> {
    // Stop is allowed after authority revocation, but never address a replacement service process.
    if (this.service.status !== 'ready' || this.service.pid !== this.processId || this.takeGeneration !== this.engineGeneration) return false
    let stopped = true
    for (const route of this.context?.routes ?? []) {
      try { if (!(await this.service.request({ type: 'midiInputCapture', deviceId: route.inputId, on: false })).ok) stopped = false }
      catch { stopped = false }
    }
    return stopped
  }
  private async retain(): Promise<void> {
    this.cancelTimer(); this.value.phase = 'retained'; this.value.interrupted = true
    this.value.problem = 'MIDI capture stopped. Keep the journal and native input; recovery is required.'
    this.value.nativePending = true // Conservative: no claim that an unread or unacknowledged batch is empty.
    await this.stopInputs()
    await this.journal?.close().catch(() => {})
    this.context = null // Retain no detached project/route snapshot after lock/failure.
  }
  private async drainRound(): Promise<boolean> {
    let interrupted = false, pending = false
    for (const route of this.context!.routes) {
      // A lost acknowledgement retries only the already-durable token; never append twice.
      const ack = this.awaitingAck.get(route.inputId)
      if (ack !== undefined) {
        await this.request({ type: 'midiInputAck', deviceId: route.inputId, leaseId: ack })
        this.awaitingAck.delete(route.inputId)
      }
      const lease = parseMidiInputLease(await this.request({ type: 'midiInputLease', deviceId: route.inputId }))
      check(lease, 'Invalid MIDI retained batch')
      interrupted ||= lease!.interrupted || lease!.unsupported > 0 || lease!.refused > 0 || lease!.timing > 0
      if (!lease!.packets.length) { pending ||= lease!.pending; continue }
      const clock = parseMidiClockAnchor(await this.request({ type: 'midiClock' }))
      check(clock?.valid && clock.sampleRate === this.context!.sampleRate, 'MIDI capture clock changed')
      const packets = lease!.packets.map(packet => {
        const sample = midiInputSample(packet, clock!)
        check(sample !== null && sample >= this.context!.outputStartSample, 'MIDI packet timestamp cannot be placed safely')
        return { sample: sample!, inputId: route.inputId, bytes: [...packet.data] }
      })
      this.requireCurrent()
      await this.journal!.append({ type: 'packets', packets, lease: { inputId: route.inputId, id: lease!.leaseId } })
      this.awaitingAck.set(route.inputId, lease!.leaseId)
      this.value.durablePackets += packets.length
      this.lastSample = Math.max(this.lastSample, ...packets.map(p => p.sample))
      this.requireCurrent() // A lock during fsync must not expose/ack a plaintext result.
      await this.request({ type: 'midiInputAck', deviceId: route.inputId, leaseId: lease!.leaseId })
      this.awaitingAck.delete(route.inputId)
      pending = true // One bounded round; prove empty on a later read after stopping producers.
    }
    this.value.nativePending = pending
    return interrupted
  }
  private async finish(reason: 'stop' | 'overflow'): Promise<void> {
    this.cancelTimer(); this.value.phase = 'stopping'
    check(await this.stopInputs(), 'MIDI input did not stop safely')
    let interrupted = reason !== 'stop'
    // Ring1024 + retained128 per input;16 rounds exceed that bound once producers have stopped.
    for (let round = 0; round < 16; round++) {
      interrupted = await this.drainRound() || interrupted
      if (!this.value.nativePending) break
    }
    check(!this.value.nativePending, 'MIDI input did not drain within its bounded capacity')
    const clock = parseMidiClockAnchor(await this.request({ type: 'midiClock' }))
    check(clock?.valid && clock.sampleRate === this.context!.sampleRate, 'MIDI stop clock is invalid')
    this.requireCurrent()
    await this.journal!.append({ type: 'end', outputSample: Math.max(this.lastSample, clock!.sample), reason: interrupted ? 'overflow' : 'stop' })
    await this.journal!.close()
    this.requireCurrent()
    this.value.phase = 'finished'; this.value.interrupted = interrupted
    this.value.problem = interrupted ? 'MIDI input reported unsupported, refused or interrupted capture; keep this take for recovery.' : null
    this.context = null
  }
}
