/**
 * DAW-E3a2 plugin slot relay (design section 14): keeps the audio service's hosted plugin slots in line with the music
 * section's `pluginSlots` (E4 model). Main resolves every plugin from the profile's scan cache (never a renderer path),
 * applies the load policy and bus negotiation (shared/plugins/slotPlan.ts), sends protocol 13 requests, and turns the
 * service's `pluginSlot` events into slot notices for the renderer (only ids, plugin names and fixed texts; no paths).
 * Electron-free; works with any AudioService. One instance per playback session (the main window's music session).
 */
import { INSTRUMENT_SLOT, validatePluginSlotEvent, type PluginSlotState } from '../shared/plugins/pluginSlotProtocol'
import { hostedSlots, installedPlugins, planSlot, slotStateText, type HostedSlot, type SlotPlanContext } from '../shared/plugins/slotPlan'
import type { ScanCache } from '../shared/plugins/scan'
import type { AudioService } from './audioService'

/** What the renderer gets for one project slot (event channel `plugins:slot`). */
export interface PluginSlotNotice {
  /** Graph track id or "@master". */
  chain: string
  slotId: string
  pluginName: string
  /** Service state, or 'refused' when main refused before starting anything, or 'not-running' (overflow). */
  state: PluginSlotState | 'not-running'
  /** User text for the slot (refusal, crash, adaptation); null = nothing to show. */
  message: string | null
  forcedBypass: boolean
  latency: number
  /** True only for the event that reports a crash (the renderer shows one toast for it). */
  crashed: boolean
}

export interface RelayDeps {
  service: Pick<AudioService, 'request' | 'addEventListener' | 'addReadyListener'>
  /** Scan cache + load context, or null when no plugin may run (decoy, guest, locked, Music Studio off). */
  hostContext: () => Promise<{ cache: ScanCache; ctx: SlotPlanContext } | null>
  emit: (n: PluginSlotNotice) => void
}

interface Running { slotId: string; uid: string; name: string; trusted: boolean; bypass: boolean; mix: number; epoch: number }

interface SectionLike { tracks?: unknown; master?: unknown }

export class PluginSlotRelay {
  private readonly running = new Map<string, Running>()
  private last: SectionLike | null = null
  private chain: Promise<unknown> = Promise.resolve()
  private readonly deps: RelayDeps

  constructor(deps: RelayDeps) {
    this.deps = deps
    // A restarted service has no slots: forget them and add the section's slots again.
    deps.service.addReadyListener((restarted) => {
      if (!restarted) return
      this.running.clear()
      if (this.last) void this.sync(this.last)
    })
    deps.service.addEventListener((e) => { if (e.name === 'pluginSlot') this.onEvent(e.data) })
  }

  /** Plugin name of a slot the service runs (export report and render failure text, cp4); null when not running. */
  nameOf(chain: string, slot: number): string | null {
    return this.running.get(keyOf(chain, slot))?.name ?? null
  }

  /** Slots the service runs now (tests, diagnostics). */
  get runningKeys(): string[] { return [...this.running.keys()].sort() }

  /**
   * DAW-E3b: graph track ids whose hosted instrument (slot -1) the service runs. The live instrument route and the render
   * job send those tracks as `plugin: true` (the plugin is the track's source instead of the built-in synth).
   */
  instrumentTracks(): Set<string> {
    const out = new Set<string>()
    for (const k of this.running.keys()) { const [chain, slot] = splitKey(k); if (slot === INSTRUMENT_SLOT) out.add(chain) }
    return out
  }

  /** Brings the service's slots in line with `section`. Calls run one after the other. */
  sync(section: SectionLike): Promise<void> {
    this.last = section
    const run = this.chain.then(() => this.doSync(section))
    this.chain = run.catch(() => undefined)
    return run
  }

  /** Session end (lock, project close): every slot removed; nothing is re-added until the next sync. */
  async clear(): Promise<void> {
    this.last = null
    const keys = [...this.running.keys()]
    this.running.clear()
    for (const k of keys) {
      const [chain, slot] = splitKey(k)
      await this.deps.service.request({ type: 'pluginSlotRemove', track: chain, slot })
    }
  }

  private async doSync(section: SectionLike): Promise<void> {
    const host = await this.deps.hostContext()
    const wanted = host ? hostedSlots(section, installedPlugins(host.cache)) : { slots: [], skipped: [] }
    const want = new Map<string, HostedSlot>(wanted.slots.map((s) => [keyOf(s.chain, s.slot), s]))
    for (const [k, r] of [...this.running]) {
      const w = want.get(k)
      if (w && w.plugin.uid === r.uid && w.slotId === r.slotId) continue
      this.running.delete(k)
      const [chain, slot] = splitKey(k)
      await this.deps.service.request({ type: 'pluginSlotRemove', track: chain, slot })
    }
    for (const s of wanted.skipped) this.deps.emit({ chain: s.chain, slotId: s.slotId, pluginName: '', state: 'not-running', message: s.message, forcedBypass: false, latency: 0, crashed: false })
    if (!host) return
    for (const [k, w] of want) {
      const r = this.running.get(k)
      if (r) {
        if (r.bypass !== w.bypass || r.mix !== w.mix) {
          const reply = await this.deps.service.request({ type: 'pluginSlotSet', track: w.chain, slot: w.slot, bypass: w.bypass, mix: w.mix })
          if (reply.ok) { r.bypass = w.bypass; r.mix = w.mix }
        }
        continue
      }
      const plan = planSlot(w.plugin, host.cache, host.ctx)
      if (!plan.ok) { this.refused(w, plan.message); continue }
      const reply = await this.deps.service.request({ type: 'pluginSlotAdd', track: w.chain, slot: w.slot, ...plan.launch, bypass: w.bypass, mix: w.mix })
      if (!reply.ok) { this.refused(w, `${w.plugin.name} could not start: ${reply.error}.`); continue }
      const epoch = typeof reply.result['epoch'] === 'number' ? reply.result['epoch'] : 0
      this.running.set(k, { slotId: w.slotId, uid: w.plugin.uid, name: w.plugin.name, trusted: plan.launch.trusted, bypass: w.bypass, mix: w.mix, epoch })
      if (plan.notice) this.deps.emit({ chain: w.chain, slotId: w.slotId, pluginName: w.plugin.name, state: 'starting', message: plan.notice, forcedBypass: false, latency: 0, crashed: false })
    }
  }

  /**
   * The user's "Re-enable" after a crash: clears the forced bypass (the slot's own bypass setting stays as saved).
   * Returns false when the slot does not run in the service.
   */
  async reenable(chain: string, slotId: string): Promise<boolean> {
    for (const [k, r] of this.running) {
      if (r.slotId !== slotId || splitKey(k)[0] !== chain) continue
      // A slot the user bypassed stays dry anyway; its forced bypass is cleared when the user turns bypass off (sync).
      if (r.bypass) return true
      const [, slot] = splitKey(k)
      const reply = await this.deps.service.request({ type: 'pluginSlotSet', track: chain, slot, bypass: false })
      return reply.ok
    }
    return false
  }

  /** Test hooks only (the caller checks): kills a running slot's host (crash injection for the in-app check). */
  async testKill(chain: string, slotId: string): Promise<boolean> {
    for (const [k, r] of this.running) {
      if (r.slotId !== slotId || splitKey(k)[0] !== chain) continue
      const reply = await this.deps.service.request({ type: 'pluginSlotKill', track: chain, slot: splitKey(k)[1] })
      return reply.ok
    }
    return false
  }

  private refused(w: HostedSlot, message: string): void {
    this.deps.emit({ chain: w.chain, slotId: w.slotId, pluginName: w.plugin.name, state: 'refused', message, forcedBypass: false, latency: 0, crashed: false })
  }

  private onEvent(data: unknown): void {
    const v = validatePluginSlotEvent(data)
    if (!v.ok) return
    const e = v.value
    const r = this.running.get(keyOf(e.track, e.slot))
    if (!r || e.epoch !== r.epoch) return // an older slot's late event (replaced or removed): ignored
    if (e.state === 'removed') return
    this.deps.emit({
      chain: e.track, slotId: r.slotId, pluginName: r.name, state: e.state,
      message: slotStateText(r.name, e.state, e.reason, r.trusted, e.slot === INSTRUMENT_SLOT), forcedBypass: e.forcedBypass, latency: e.latency, crashed: e.state === 'crashed',
    })
  }
}

const keyOf = (chain: string, slot: number): string => `${chain}#${slot}`
function splitKey(k: string): [string, number] {
  const i = k.lastIndexOf('#')
  return [k.slice(0, i), Number(k.slice(i + 1))]
}
