/**
 * DAW-E8b cp2: live MIDI controller input pump. While the mapping table is non-empty and no MIDI recording take is running,
 * main reads the selected inputs through the existing audio-service lease commands (midiInputCapture / midiInputLease /
 * midiInputAck, the same ones midiRecordingCapture uses) and routes each mapped packet through `midiControlAction`.
 * No native change and nothing in the renderer polls. Electron-free: every dependency is injected so a stub can drive it.
 * A recording take owns the input leases, so the pump releases its capture and stays idle while one is active.
 */
import { clearMidiControls, midiControlAction, parseMidiControlMessage, validateMidiControlMap, type MidiControlAction, type MidiControlMap } from '../shared/midiControlMap'
import { parseMidiInputLease } from '../shared/midiInputCapture'
import { loadMidiControlMap, saveMidiControlMap, type MidiControlStorage } from '../shared/midiControlStore'

export interface MidiControlPumpDeps {
  /** Audio-service request; resolves to the parsed reply (`{ok:false}` on refusal). */
  request(message: Record<string, unknown>): Promise<unknown>
  map(): MidiControlMap
  inputs(): readonly string[]
  /** True while a MIDI recording take holds the input leases. */
  recordingActive(): boolean
  dispatch(action: MidiControlAction): void
  /** Learn mode (optional): while true the pump runs even with an empty map and hands the next usable packet to `learned` instead of dispatching. */
  learning?(): boolean
  learned?(bytes: readonly number[]): void
  /** Live soundboard tap (LP-soundboard-padsd): while `active()` the pump runs even with an empty map and hands every packet to `packet` (after learn/map handling). */
  tap?: { active(): boolean; packet(bytes: readonly number[]): void }
}

export class MidiControlPump {
  private started = new Set<string>()
  /** Last CC value per input+channel+controller, for the transport rising-edge rule. Lives in main so a pop-out can never double-fire. */
  private lastCc = new Map<string, number>()
  private busy = false
  private readonly deps: MidiControlPumpDeps
  constructor(deps: MidiControlPumpDeps) { this.deps = deps }

  /** One bounded read round per input. Safe to call from a timer; overlapping calls are skipped. Never throws. */
  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      if ((this.deps.map().bindings.length === 0 && !this.deps.learning?.() && !this.deps.tap?.active()) || this.deps.recordingActive()) { await this.release(); return }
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
    for (const key of [...this.lastCc.keys()]) if (key.startsWith(`${id}:`)) this.lastCc.delete(key)
    await this.safe({ type: 'midiInputCapture', deviceId: id, on: false })
  }

  private async drain(id: string): Promise<void> {
    const lease = parseMidiInputLease(await this.safe({ type: 'midiInputLease', deviceId: id }))
    if (!lease || lease.packets.length === 0) return
    for (const packet of lease.packets) {
      if (this.deps.learning?.()) {
        // Learn mode: the first usable message is reported (and learn ends); nothing is dispatched meanwhile.
        if (parseMidiControlMessage(packet.data)) { try { this.deps.learned?.(packet.data) } catch { /* ignore */ } }
        continue
      }
      if (this.deps.tap?.active()) { try { this.deps.tap.packet(packet.data) } catch { /* ignore */ } }
      const action = midiControlAction(this.deps.map(), packet.data)
      // A CC drives a transport action only on a rising edge (below 64 -> 64 or more); a held or sweeping knob fires once.
      const message = parseMidiControlMessage(packet.data)
      let rising = true
      if (message?.source.kind === 'cc') {
        const key = `${id}:${message.source.channel}:${message.source.number}`
        rising = (this.lastCc.get(key) ?? 0) < 64
        this.lastCc.set(key, message.value)
      }
      if (action?.kind === 'transport' && message?.source.kind === 'cc' && !rising) continue
      if (action) { try { this.deps.dispatch(action) } catch { /* a failing consumer never blocks the lease */ } }
    }
    await this.safe({ type: 'midiInputAck', deviceId: id, leaseId: lease.leaseId })
  }

  private async safe(message: Record<string, unknown>): Promise<unknown> {
    try { return await this.deps.request(message) } catch { return null }
  }
}

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

export interface MidiControlIpcDeps {
  enabled(): boolean
  /** False while the profile is locked or in a decoy: the pump stops and the cached table is forgotten. */
  unlocked(): boolean
  storage: MidiControlStorage
  request(message: Record<string, unknown>): Promise<unknown>
  inputs(): readonly string[]
  recordingActive(): boolean
  dispatch(action: MidiControlAction): void
  /** Reports the next usable message while learn mode is on (learn then turns itself off). */
  learned(bytes: readonly number[]): void
  intervalMs?: number
  /** Live soundboard subscription (optional). */
  tap?: MidiControlPumpDeps['tap']
}

/** DAW-E8b cp2: registration. get/set of the per-profile table and the polling pump. Returns a stop function (quit / sign-out). */
export function registerMidiControlIpc(handle: Handle, deps: MidiControlIpcDeps): () => void {
  const EMPTY = clearMidiControls()
  let map: MidiControlMap = EMPTY
  let notice: string | undefined
  let loaded = false
  let loading: Promise<void> | null = null
  const load = (): Promise<void> => (loading ??= loadMidiControlMap(deps.storage).then(r => { map = r.map; notice = r.notice; loaded = true }).finally(() => { loading = null }))
  let learning = false
  const forget = (): void => { map = EMPTY; notice = undefined; loaded = false; learning = false }

  const pump = new MidiControlPump({
    request: deps.request,
    map: () => (deps.enabled() && deps.unlocked() ? map : EMPTY),
    inputs: deps.inputs,
    recordingActive: deps.recordingActive,
    dispatch: deps.dispatch,
    learning: () => learning && deps.enabled() && deps.unlocked(),
    learned: bytes => { learning = false; deps.learned(bytes) },
    tap: deps.tap
  })
  const timer = setInterval(() => {
    if (!deps.enabled()) return
    if (!deps.unlocked()) { if (loaded) forget(); void pump.release(); return }
    if (!loaded) { void load().then(() => pump.tick()); return }
    void pump.tick()
  }, deps.intervalMs ?? 20)
  timer.unref?.()

  handle('midiControl:get', async () => {
    if (!deps.enabled() || !deps.unlocked()) return { map: EMPTY }
    if (!loaded) await load()
    return { map, notice }
  })
  handle('midiControl:set', async (_e, value: unknown) => {
    if (!deps.enabled() || !deps.unlocked()) return { ok: false, error: 'Controller mapping is not available right now.' }
    const clean = validateMidiControlMap(value)
    if (!clean) return { ok: false, error: 'The controller mapping is not valid.' }
    const saved = await saveMidiControlMap(deps.storage, clean)
    if (saved.ok) { map = clean; notice = undefined; loaded = true }
    return saved
  })
  handle('midiControl:learn', (_e, on: unknown) => {
    learning = on === true && deps.enabled() && deps.unlocked()
    return { ok: true, learning }
  })
  return () => { clearInterval(timer); learning = false; void pump.release() }
}
