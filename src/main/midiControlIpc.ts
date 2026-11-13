/**
 * DAW-E8b cp2: live MIDI controller input pump. While the mapping table is non-empty and no MIDI recording take is running,
 * main reads the selected inputs through the existing audio-service lease commands (midiInputCapture / midiInputLease /
 * midiInputAck, the same ones midiRecordingCapture uses) and routes each mapped packet through `midiControlAction`.
 * No native change and nothing in the renderer polls. Electron-free: every dependency is injected so a stub can drive it.
 * A recording take owns the input leases, so the pump releases its capture and stays idle while one is active.
 */
import { midiControlAction, type MidiControlAction, type MidiControlMap } from '../shared/midiControlMap'
import { parseMidiInputLease } from '../shared/midiInputCapture'

export interface MidiControlPumpDeps {
  /** Audio-service request; resolves to the parsed reply (`{ok:false}` on refusal). */
  request(message: Record<string, unknown>): Promise<unknown>
  map(): MidiControlMap
  inputs(): readonly string[]
  /** True while a MIDI recording take holds the input leases. */
  recordingActive(): boolean
  dispatch(action: MidiControlAction): void
}

export class MidiControlPump {
  private started = new Set<string>()
  private busy = false
  private readonly deps: MidiControlPumpDeps
  constructor(deps: MidiControlPumpDeps) { this.deps = deps }

  /** One bounded read round per input. Safe to call from a timer; overlapping calls are skipped. Never throws. */
  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      if (this.deps.map().bindings.length === 0 || this.deps.recordingActive()) { await this.release(); return }
      const wanted = new Set(this.deps.inputs())
      for (const id of [...this.started]) if (!wanted.has(id)) await this.stop(id)
      for (const id of wanted) {
        if (!this.started.has(id)) {
          const reply = await this.safe({ type: 'midiInputCapture', deviceId: id, on: true })
          if (!(reply as { ok?: boolean } | null)?.ok) continue
          this.started.add(id)
        }
        await this.drain(id)
      }
    } finally { this.busy = false }
  }

  /** Stops every capture the pump started (empty map, recording take, shutdown, sign-out). */
  async release(): Promise<void> {
    for (const id of [...this.started]) await this.stop(id)
  }

  private async stop(id: string): Promise<void> {
    this.started.delete(id)
    await this.safe({ type: 'midiInputCapture', deviceId: id, on: false })
  }

  private async drain(id: string): Promise<void> {
    const lease = parseMidiInputLease(await this.safe({ type: 'midiInputLease', deviceId: id }))
    if (!lease || lease.packets.length === 0) return
    for (const packet of lease.packets) {
      const action = midiControlAction(this.deps.map(), packet.data)
      if (action) { try { this.deps.dispatch(action) } catch { /* a failing consumer never blocks the lease */ } }
    }
    await this.safe({ type: 'midiInputAck', deviceId: id, leaseId: lease.leaseId })
  }

  private async safe(message: Record<string, unknown>): Promise<unknown> {
    try { return await this.deps.request(message) } catch { return null }
  }
}
