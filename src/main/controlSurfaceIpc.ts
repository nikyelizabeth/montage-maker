/**
 * DAW-G1 cp3b: control-surface pump. Reads each configured surface input through the same audio-service lease commands the
 * E8b MIDI pump uses (midiInputCapture / midiInputLease / midiInputAck), decodes MCU or HUI (src/shared/controlSurface/protocol),
 * maps events to model actions with one SurfaceMapper per device (strip offset 8 x position), dispatches them, and hands feedback
 * bytes to `send`. Electron-free: every dependency is injected so a stub can drive it.
 * KNOWN GAP: the audio service has no "send MIDI bytes to output" command yet (only output select/state/test), so the real
 * `send` dep is a no-op until a native command exists; input control works, motor-fader/LED feedback does not reach hardware.
 */
import { parseMidiInputLease } from '../shared/midiInputCapture'
import { decodeMcu, HuiDecoder, type SurfaceEvent } from '../shared/controlSurface/protocol'
import { SurfaceMapper, type SurfaceAction, type SurfaceTrack } from '../shared/controlSurface/mapping'
import {
  addSurfaceDevice, emptySurfaceConfig, loadSurfaceConfig, midiLearnConflict, removeSurfaceDevice, saveSurfaceConfig, surfaceStripOffset,
  type SurfaceConfigStorage, type SurfaceDevice, type SurfaceDeviceConfig
} from '../shared/controlSurface/devices'
import type { MidiControlMap } from '../shared/midiControlMap'

export interface ControlSurfacePumpDeps {
  request(message: Record<string, unknown>): Promise<unknown>
  config(): SurfaceDeviceConfig
  tracks(): SurfaceTrack[]
  selectedId(): string | null
  /** True while a MIDI recording take holds the input leases. */
  recordingActive(): boolean
  dispatch(action: SurfaceAction): void
  /** Feedback bytes (one MIDI message per entry) for a device's output. */
  send(outputId: string, messages: number[][]): void
}

interface Live { mapper: SurfaceMapper; hui: HuiDecoder; signature: string }

export class ControlSurfacePump {
  private started = new Set<string>() // input ids
  private live = new Map<string, Live>() // device id -> state
  private busy = false
  private readonly deps: ControlSurfacePumpDeps
  constructor(deps: ControlSurfacePumpDeps) { this.deps = deps }

  private stateFor(config: SurfaceDeviceConfig, d: SurfaceDevice): Live {
    const offset = surfaceStripOffset(config, d.id) ?? 0
    const signature = `${d.protocol}:${offset}`
    const cur = this.live.get(d.id)
    if (cur && cur.signature === signature) return cur
    const next: Live = { mapper: new SurfaceMapper({ tracks: this.deps.tracks, selectedId: this.deps.selectedId }, offset), hui: new HuiDecoder(), signature }
    this.live.set(d.id, next)
    return next
  }

  /** One bounded read round per configured input. Overlapping calls are skipped. Never throws. */
  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const config = this.deps.config()
      if (config.devices.length === 0 || this.deps.recordingActive()) { await this.release(); return }
      const wanted = new Set(config.devices.map(d => d.inputId))
      for (const id of [...this.started]) if (!wanted.has(id)) await this.stop(id)
      for (const id of [...this.live.keys()]) if (!config.devices.some(d => d.id === id)) this.live.delete(id)
      for (const d of config.devices) {
        if (!this.started.has(d.inputId)) {
          const reply = await this.safe({ type: 'midiInputCapture', deviceId: d.inputId, on: true })
          if (!(reply as { ok?: boolean } | null)?.ok) continue
          this.started.add(d.inputId)
        }
        await this.drain(config, d)
      }
    } finally { this.busy = false }
  }

  async release(): Promise<void> {
    for (const id of [...this.started]) await this.stop(id)
    this.live.clear()
  }

  private async stop(inputId: string): Promise<void> {
    this.started.delete(inputId)
    await this.safe({ type: 'midiInputCapture', deviceId: inputId, on: false })
  }

  private async drain(config: SurfaceDeviceConfig, d: SurfaceDevice): Promise<void> {
    const lease = parseMidiInputLease(await this.safe({ type: 'midiInputLease', deviceId: d.inputId }))
    if (!lease || lease.packets.length === 0) return
    const st = this.stateFor(config, d)
    let changed = false
    for (const packet of lease.packets) {
      let event: SurfaceEvent | null = null
      try { event = d.protocol === 'mcu' ? decodeMcu(packet.data) : st.hui.decode(packet.data) } catch { event = null }
      if (!event) continue
      if (event.kind === 'ping') { try { this.deps.send(d.outputId, [[0x90, 0x00, 0x7f]]) } catch { /* ignore */ } continue }
      changed = true
      for (const action of st.mapper.handle(event)) { try { this.deps.dispatch(action) } catch { /* a failing consumer never blocks the lease */ } }
    }
    if (changed) { try { this.deps.send(d.outputId, st.mapper.feedback(d.protocol)) } catch { /* ignore */ } }
    await this.safe({ type: 'midiInputAck', deviceId: d.inputId, leaseId: lease.leaseId })
  }

  /** Re-sends full feedback for every device (call after a model change such as a UI fader move). */
  refreshFeedback(): void {
    const config = this.deps.config()
    for (const d of config.devices) {
      try { this.deps.send(d.outputId, this.stateFor(config, d).mapper.feedback(d.protocol)) } catch { /* ignore */ }
    }
  }

  private async safe(message: Record<string, unknown>): Promise<unknown> {
    try { return await this.deps.request(message) } catch { return null }
  }
}

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

export interface ControlSurfaceIpcDeps extends Omit<ControlSurfacePumpDeps, 'config'> {
  enabled(): boolean
  /** False while the profile is locked or in a decoy: the pump stops and the cached setup is forgotten. */
  unlocked(): boolean
  storage: SurfaceConfigStorage
  /** The E8b mapping table and its selected inputs, for conflict refusal. */
  midiLearn(): { map: MidiControlMap; inputs: readonly string[] }
  intervalMs?: number
}

/** get / add / remove / setup of the per-profile surface list and the polling pump. Returns a stop function (quit / sign-out). */
export function registerControlSurfaceIpc(handle: Handle, deps: ControlSurfaceIpcDeps): () => void {
  let config = emptySurfaceConfig()
  let notice: string | undefined
  let loaded = false
  let loading: Promise<void> | null = null
  const load = (): Promise<void> => (loading ??= loadSurfaceConfig(deps.storage).then(r => { config = r.config; notice = r.notice; loaded = true }).finally(() => { loading = null }))
  const forget = (): void => { config = emptySurfaceConfig(); notice = undefined; loaded = false }
  const ready = (): boolean => deps.enabled() && deps.unlocked()

  const pump = new ControlSurfacePump({ ...deps, config: () => (ready() ? config : emptySurfaceConfig()) })
  const timer = setInterval(() => {
    if (!deps.enabled()) return
    if (!deps.unlocked()) { if (loaded) forget(); void pump.release(); return }
    if (!loaded) { void load().then(() => pump.tick()); return }
    void pump.tick()
  }, deps.intervalMs ?? 20)
  timer.unref?.()

  handle('controlSurface:get', async () => {
    if (!ready()) return { config: emptySurfaceConfig() }
    if (!loaded) await load()
    return { config, notice }
  })
  handle('controlSurface:add', async (_e, device: unknown) => {
    if (!ready()) return { ok: false, error: 'Control surfaces are not available right now.' }
    if (!loaded) await load()
    const r = addSurfaceDevice(config, device as SurfaceDevice, deps.midiLearn())
    if (r.status === 'refused') return { ok: false, error: r.reason }
    const saved = await saveSurfaceConfig(deps.storage, r.config)
    if (saved.ok) { config = r.config; notice = undefined }
    return saved
  })
  handle('controlSurface:remove', async (_e, id: unknown) => {
    if (!ready()) return { ok: false, error: 'Control surfaces are not available right now.' }
    if (!loaded) await load()
    if (typeof id !== 'string') return { ok: false, error: 'Unknown control surface.' }
    const next = removeSurfaceDevice(config, id)
    const saved = await saveSurfaceConfig(deps.storage, next)
    if (saved.ok) config = next
    return saved
  })
  /** The E8b learn button asks first: a message means learn must not start. */
  handle('controlSurface:learnConflict', async () => {
    if (!ready()) return { message: null }
    if (!loaded) await load()
    return { message: midiLearnConflict(config, deps.midiLearn().inputs) }
  })
  return () => { clearInterval(timer); void pump.release() }
}
