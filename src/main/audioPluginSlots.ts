/**
 * DAW-E3a2 plugin slot relay (design section 14): keeps the audio service's hosted plugin slots in line with the music
 * section's `pluginSlots` (E4 model). Main resolves every plugin from the profile's scan cache (never a renderer path),
 * applies the load policy and bus negotiation (shared/plugins/slotPlan.ts), sends protocol 13 requests, and turns the
 * service's `pluginSlot` events into slot notices for the renderer (only ids, plugin names and fixed texts; no paths).
 * Electron-free; works with any AudioService. One instance per playback session (the main window's music session).
 */
import { INSTRUMENT_SLOT, isInstrumentSlot, validatePluginSlotEvent, type PluginSlotState } from '../shared/plugins/pluginSlotProtocol'
import { STATE_NOT_RESTORED_NOTICE, decodeBase64 } from '../shared/plugins/pluginState'
import { StateAssembler, stateChunks, validatePluginStateEvent, type PluginStateEvent } from '../shared/plugins/pluginStateProtocol'
import { validatePluginEditorEvent, type PluginEditorEvent, type PluginEditorOp } from '../shared/plugins/pluginEditorProtocol'
import { hostedSlots, installedPlugins, planSlot, slotStateText, type HostedSlot, type SlotPlanContext } from '../shared/plugins/slotPlan'
import type { ScanCache } from '../shared/plugins/scan'
import type { PluginParamInfo } from '../shared/music/automationControl'
import type { AudioService } from './audioService'
import { parsePluginParamList } from './pluginParams'
import { prepareStagingRoot, removeStage, stagePlugin, sweepStages, type Staged } from './pluginScanner'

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
  /**
   * DAW-E4a: this notice is about the slot's saved settings (restore failed / could not be saved / restored again), not its
   * running state: the renderer shows `message` as the slot's settings notice (null clears it) and keeps the slot state.
   */
  stateNotice?: boolean
  /**
   * DAW-E6-3: the slot's load figures from the service's 1/s counters (numbers only): `cpu`/`peakCpu` = share of the block
   * budget (1 = the whole budget), `memoryMb` = host private memory, `underruns` = device xruns since the slot became ready,
   * `hostLate` = blocks this plugin's host delivered late. Absent from older services.
   */
  metrics?: { cpu: number; peakCpu: number; memoryMb: number; underruns: number; hostLate: number }
  /** DAW-G2: instrument slot: output buses the plugin offers / really enabled (absent from older services). */
  outputBuses?: number
  outputs?: number
}

export interface RelayDeps {
  service: Pick<AudioService, 'request' | 'addEventListener' | 'addReadyListener'>
  /** Scan cache + load context, or null when no plugin may run (decoy, guest, locked, Music Studio off). */
  hostContext: () => Promise<{ cache: ScanCache; ctx: SlotPlanContext } | null>
  emit: (n: PluginSlotNotice) => void
  /** DAW-E3d: stages sandboxed slots (host + plugin copy the LPAC can read). Missing = sandboxed slots are refused. */
  stager?: SlotStager
  /** DAW-E5a: a validated `pluginEditor` event of a slot this relay runs (current epoch only), by project slot id. */
  editorEvent?: (chain: string, slotId: string, e: PluginEditorEvent) => void
  /** DAW-E5a: the service restarted: every editor window went with its host. */
  editorsLost?: () => void
  /**
   * DAW-E6b hosting modes: the `hostGroup` token for a slot (hostGroups.ts), or undefined = do not send the field (older
   * service, protocol < 19). A running slot whose token changes is moved (its live settings read first; kept where it is
   * when they cannot be read).
   */
  hostGroup?: (s: { chain: string; slot: number; uid: string }) => string | undefined
  /** DAW-G2: the service takes `outputs` on an instrument slot (protocol 21). False/absent = the main bus only is requested. */
  multiOutput?: () => boolean
  /** DAW-E6b: a running plugin crashed or hung (blamed by the service): recorded in the profile's history. */
  pluginFailed?: (uid: string, kind: 'crashed' | 'hung') => void
}

/**
 * DAW-E3d (threat model "Hosted slots: staging"): a sandboxed slot runs from a Mirage-owned copy. Main copies the plugin
 * host and the plugin file/bundle into a new random folder under the slot stage root (same caps and link rules as the
 * scanner's stage); the service grants that container read+execute on the folder only, checks the staged host's hash and
 * pins the staged binary. Once the service accepted the add it owns the folder and deletes it when the slot and every
 * render using it are gone.
 */
export interface SlotStager {
  /** Removes every stage left by an earlier service (call only while the service runs no slot). Locked leftovers stay for the next sweep. */
  sweep(): Promise<void>
  stage(pluginPath: string): Promise<{ ok: true; dir: string; plugin: string } | { ok: false; why: 'too-large' | 'unsafe-bundle' | 'copy-failed' | 'host-missing' | 'budget' }>
  /** Deletes a stage the service explicitly refused (never after a timeout or a lost reply: the service may own it). */
  discard(dir: string): Promise<void>
  /** The service took the stage and the slot is gone again (disk budget accounting only; the service deletes it). */
  released(dir: string): void
}

/** All slot stages of one service together (a 512 MB plugin copy per slot otherwise adds up to many GB). */
export const MAX_SLOT_STAGE_TOTAL = 4 * 1024 * 1024 * 1024
export const HOST_EXE = 'mm-plugin-host.exe'

/** The real stager: `root` = <userData>\plugin-slots (also passed to the service as --plugin-stage-root), `hostExe` = installed host. */
export function fileSlotStager(root: string, hostExe: string, total = MAX_SLOT_STAGE_TOTAL): SlotStager {
  const used = new Map<string, number>()
  const sum = (): number => [...used.values()].reduce((a, b) => a + b, 0)
  return {
    async sweep() {
      await prepareStagingRoot(root)
      await sweepStages(root)
      used.clear()
    },
    async stage(pluginPath) {
      let s: Staged
      try {
        await prepareStagingRoot(root)
        s = await stagePlugin(root, hostExe, pluginPath, undefined, HOST_EXE)
      } catch {
        return { ok: false, why: 'host-missing' }
      }
      if (!s.ok) return { ok: false, why: s.outcome.kind === 'too-large' ? 'too-large' : s.outcome.kind === 'unsafe-bundle' ? 'unsafe-bundle' : 'copy-failed' }
      if (sum() + s.bytes > total) { await removeStage(s.dir); return { ok: false, why: 'budget' } }
      used.set(s.dir, s.bytes)
      return { ok: true, dir: s.dir, plugin: s.plugin }
    },
    async discard(dir) { used.delete(dir); await removeStage(dir) },
    released(dir) { used.delete(dir) },
  }
}

const STAGE_TEXT: Record<string, string> = {
  'too-large': 'It is too large to copy into the plugin sandbox.',
  'unsafe-bundle': 'Its folder contains links, which the plugin sandbox does not accept.',
  'copy-failed': 'It could not be copied into the plugin sandbox.',
  'host-missing': 'The plugin host is not installed in this build.',
  'budget': 'Too many sandboxed plugins are open; remove one first.',
  'no-stager': 'The plugin sandbox is not available in this build.',
}

interface Running {
  slotId: string; uid: string; name: string; trusted: boolean; bypass: boolean; mix: number; epoch: number; stage: string | null
  /** DAW-E4a: CRC of the state the service holds for this slot (sent or read back); null = plugin defaults. */
  stateCrc: string | null
  keepBlob: boolean
  pluginVersion: string
  /** DAW-E6b: the hostGroup token it was added with (undefined = field not sent). */
  hostGroup?: string
  /** DAW-G2: instrument output buses it was added with (undefined = main only). */
  outputs?: number
  /** DAW-E6b: the saved state's CRC when this slot was moved with its live settings (that saved state is not re-sent). */
  carriedPast?: string
  /** The plugin's parameter list read for `paramsEpoch` (asked once per load; [] when the read failed). */
  params?: PluginParamInfo[]
  paramsEpoch?: number
}

/** DAW-E4a: one slot's state read from the running plugin for a save (bytes are opaque; main never parses them). */
export type CapturedState =
  | { chain: string; slotId: string; ok: true; bytes: Uint8Array; pluginVersion: string }
  | { chain: string; slotId: string; ok: false; message: string }

/** Save-time read of one slot: event wait + pull, bounded. */
export const STATE_CAPTURE_TIMEOUT_MS = 15000
export const STATE_SAVE_FAILED = (name: string): string => `${name}: its current settings could not be read, so the settings saved before are kept.`
export const STATE_TOO_LARGE = (name: string): string => `${name}: its settings are larger than 16 MB and were not saved; the settings saved before are kept.`

interface SectionLike { tracks?: unknown; master?: unknown }

export class PluginSlotRelay {
  private readonly running = new Map<string, Running>()
  private last: SectionLike | null = null
  private chain: Promise<unknown> = Promise.resolve()
  private readonly deps: RelayDeps
  /** DAW-E3d: sweep the slot stage root before the first add of each service (none of its slots exist yet). */
  private needSweep = true

  constructor(deps: RelayDeps) {
    this.deps = deps
    // A restarted service has no slots: forget them and add the section's slots again.
    deps.service.addReadyListener((restarted) => {
      if (!restarted) return
      this.needSweep = true // the old service's stages (its hosts died with its job objects)
      this.running.clear()
      this.deps.editorsLost?.() // DAW-E5a
      if (this.last) void this.sync(this.last)
    })
    deps.service.addEventListener((e) => {
      if (e.name === 'pluginSlot') this.onEvent(e.data)
      else if (e.name === 'pluginState') this.onStateEvent(e.data)
      else if (e.name === 'pluginEditor') this.onEditorEvent(e.data)
    })
  }

  // ---- DAW-E5a plugin editor (protocol 16, design section 15) ----
  /** The service runs this project slot (an editor can only be shown for a running slot). */
  hosts(chain: string, slotId: string): boolean {
    for (const [k, r] of this.running) if (r.slotId === slotId && splitKey(k)[0] === chain) return true
    return false
  }

  /** DAW-E7c: service insert position (0..3) of a running EFFECT slot, or null (not running, or the instrument slot). */
  positionOf(chain: string, slotId: string): number | null {
    for (const [k, r] of this.running) {
      if (r.slotId !== slotId || splitKey(k)[0] !== chain) continue
      const pos = splitKey(k)[1]
      return pos >= 0 ? pos : null
    }
    return null
  }

  /** Plugin name of a running project slot (editor window title), or null. */
  pluginName(chain: string, slotId: string): string | null {
    for (const [k, r] of this.running) if (r.slotId === slotId && splitKey(k)[0] === chain) return r.name
    return null
  }

  /** Sends an editor request for a running slot (ids only; bounds in physical pixels). False when not running / refused. */
  async editor(chain: string, slotId: string, msg: { op: PluginEditorOp; x?: number; y?: number; w?: number; h?: number; title?: string; activate?: boolean }): Promise<boolean> {
    for (const [k, r] of this.running) {
      if (r.slotId !== slotId || splitKey(k)[0] !== chain) continue
      const reply = await this.deps.service.request({ type: 'pluginEditor', track: chain, slot: splitKey(k)[1], epoch: r.epoch, ...msg } as never)
      return reply.ok
    }
    return false
  }

  private onEditorEvent(data: unknown): void {
    const v = validatePluginEditorEvent(data)
    if (!v.ok) return
    const r = this.running.get(keyOf(v.value.track, v.value.slot))
    if (!r || v.value.epoch !== r.epoch) return // a replaced or removed slot's late event
    this.deps.editorEvent?.(v.value.track, r.slotId, v.value)
  }

  /**
   * DAW-E4a "do not refresh on save" (review): slots whose saved state is not what the plugin runs with (restore refused or
   * timed out). Keyed by chain + slot id, so it survives host restarts; cleared by a successful apply or when the slot goes.
   */
  private readonly noRefresh = new Set<string>()
  private readonly getWaiters = new Map<string, (e: PluginStateEvent) => void>()
  private readonly paramsWaiters = new Map<string, (e: PluginStateEvent) => void>()

  /**
   * The parameters of a running slot (id + bounded name, parsePluginParamList), read from its plugin once per load and
   * cached; [] when the slot is not running or the read failed (not retried for that load). Serialised with state reads.
   */
  paramList(chain: string, slotId: string): Promise<PluginParamInfo[]> {
    const run = this.chain.then(() => this.doParamList(chain, slotId))
    this.chain = run.catch(() => undefined)
    return run
  }

  private async doParamList(chain: string, slotId: string): Promise<PluginParamInfo[]> {
    const found = [...this.running].find(([k, x]) => x.slotId === slotId && splitKey(k)[0] === chain)
    if (!found) return []
    const [k, r] = found
    if (r.params && r.paramsEpoch === r.epoch) return r.params
    const epoch = r.epoch
    const slot = splitKey(k)[1]
    const ev = await new Promise<PluginStateEvent | null>((resolve) => {
      const timer = setTimeout(() => { this.paramsWaiters.delete(k); resolve(null) }, STATE_CAPTURE_TIMEOUT_MS)
      this.paramsWaiters.set(k, (e) => { clearTimeout(timer); this.paramsWaiters.delete(k); resolve(e) })
      void this.deps.service.request({ type: 'pluginStateParams', track: chain, slot, epoch }).then((reply) => {
        if (!reply.ok) { clearTimeout(timer); this.paramsWaiters.delete(k); resolve(null) }
      })
    })
    let list: PluginParamInfo[] = []
    if (ev && ev.result === 'ready' && ev.bytes !== undefined && ev.crc32 !== undefined) {
      const asm = new StateAssembler(ev.bytes, ev.crc32)
      let problem: string | null = null
      while (!asm.done && problem === null) {
        const p = await this.deps.service.request({ type: 'pluginStatePull', track: chain, slot, epoch, offset: asm.nextOffset, params: true })
        problem = p.ok ? asm.add(p.result) : p.error
      }
      await this.deps.service.request({ type: 'pluginStateRelease', track: chain, slot, epoch, params: true })
      const bytes = problem === null ? asm.finish() : null
      list = (bytes && parsePluginParamList(bytes)) ?? []
    }
    const now = this.running.get(k)
    if (now && now.epoch === epoch) { now.params = list; now.paramsEpoch = epoch }
    return list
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

  /** MX-racksd2: the rack slots k (service slot -1 - k) the service runs for `chain` now. */
  rackSlots(chain: string): Set<number> {
    const out = new Set<number>()
    for (const k of this.running.keys()) { const [c, slot] = splitKey(k); if (c === chain && slot < 0) out.add(-1 - slot) }
    return out
  }

  /** Brings the service's slots in line with `section`. Calls run one after the other. */
  sync(section: SectionLike): Promise<void> {
    this.last = section
    const run = this.chain.then(() => this.doSync(section))
    this.chain = run.catch(() => undefined)
    return run
  }

  /** DAW-E6b: the hosting settings changed: the last section again (slots whose host group changed are moved). */
  resync(): Promise<void> {
    return this.last ? this.sync(this.last) : Promise.resolve()
  }

  /** Session end (lock, project close): every slot removed; nothing is re-added until the next sync. */
  async clear(): Promise<void> {
    this.last = null
    const all = [...this.running]
    this.running.clear()
    for (const [k, r] of all) {
      const [chain, slot] = splitKey(k)
      await this.deps.service.request({ type: 'pluginSlotRemove', track: chain, slot })
      if (r.stage) this.deps.stager?.released(r.stage)
    }
  }

  private async doSync(section: SectionLike): Promise<void> {
    const host = await this.deps.hostContext()
    const wanted = host ? hostedSlots(section, installedPlugins(host.cache)) : { slots: [], skipped: [] }
    const want = new Map<string, HostedSlot>(wanted.slots.map((s) => [keyOf(s.chain, s.slot), s]))
    const groupOf = (w: HostedSlot): string | undefined => this.deps.hostGroup?.({ chain: w.chain, slot: w.slot, uid: w.plugin.uid })
    /** DAW-G2: the outputs to request (only from a protocol 21 service; more than 1 only). */
    const outputsOf = (w: HostedSlot): number | undefined => (w.outputs !== undefined && w.outputs > 1 && this.deps.multiOutput?.() === true ? w.outputs : undefined)
    /** DAW-E6b: live settings of slots moving to another host group, re-applied after the re-add. */
    const carry = new Map<string, Uint8Array>()
    for (const [k, r] of [...this.running]) {
      const w = want.get(k)
      if (w && w.plugin.uid === r.uid && w.slotId === r.slotId) {
        const g = groupOf(w)
        // not sent and '' both mean alone; DAW-G2: a changed output count re-adds the instrument (its settings carried)
        if ((g ?? '') === (r.hostGroup ?? '') && (outputsOf(w) ?? 1) === (r.outputs ?? 1)) continue
        // a move restarts the plugin: only when its current settings could be read (safest: otherwise it stays put)
        if (r.keepBlob || this.noRefresh.has(refreshKey(w.chain, r.slotId))) continue
        const st = await this.readState(k, r)
        if (!st.ok) continue
        carry.set(k, st.bytes)
      }
      this.running.delete(k)
      const [chain, slot] = splitKey(k)
      await this.deps.service.request({ type: 'pluginSlotRemove', track: chain, slot })
      if (r.stage) this.deps.stager?.released(r.stage)
    }
    for (const s of wanted.skipped) this.deps.emit({ chain: s.chain, slotId: s.slotId, pluginName: '', state: 'not-running', message: s.message, forcedBypass: false, latency: 0, crashed: false })
    if (!host) return
    for (const k of [...this.noRefresh]) if (![...want.values()].some((w) => refreshKey(w.chain, w.slotId) === k)) this.noRefresh.delete(k)
    for (const [k, w] of want) {
      const r = this.running.get(k)
      if (r) {
        await this.updateRunning(w, r)
        continue
      }
      const plan = planSlot(w.plugin, host.cache, host.ctx)
      if (!plan.ok) { this.refused(w, plan.message); continue }
      const staged = await this.stagedLaunch(w, plan.launch)
      if (!staged) continue
      const { stage, launch } = staged
      const hostGroup = groupOf(w)
      const outputs = outputsOf(w)
      const reply = await this.deps.service.request({ type: 'pluginSlotAdd', track: w.chain, slot: w.slot, ...launch, bypass: w.bypass, mix: w.mix, ...(hostGroup !== undefined ? { hostGroup } : {}), ...(outputs !== undefined ? { outputs } : {}) })
      if (!reply.ok) {
        // Explicit refusal: the service never took the stage. A timeout or lost connection may have left it with the
        // service (it owns and deletes it); the next sweep removes it otherwise.
        if (stage && !UNKNOWN_OUTCOME.has(reply.error)) await this.deps.stager!.discard(stage)
        this.refused(w, `${w.plugin.name} could not start: ${reply.error}.`)
        continue
      }
      const epoch = typeof reply.result['epoch'] === 'number' ? reply.result['epoch'] : 0
      const run: Running = { slotId: w.slotId, uid: w.plugin.uid, name: w.plugin.name, trusted: launch.trusted, bypass: w.bypass, mix: w.mix, epoch, stage, stateCrc: null, keepBlob: w.keepBlob, pluginVersion: w.pluginVersion, hostGroup, ...(outputs !== undefined ? { outputs } : {}) }
      this.running.set(k, run)
      if (plan.notice) this.deps.emit({ chain: w.chain, slotId: w.slotId, pluginName: w.plugin.name, state: 'starting', message: plan.notice, forcedBypass: false, latency: 0, crashed: false })
      // DAW-E4a: the saved state goes to the service right away; it is applied before the plugin's first audible block.
      // DAW-E6b: a moved slot gets the settings it had a moment ago instead (unsaved edits are kept).
      const moved = carry.get(k)
      if (moved) { run.carriedPast = w.restore?.crc32; await this.sendBytes(w, run, moved) }
      else if (w.restore) await this.sendState(w, run)
    }
  }

  /** A slot the service already runs: bypass/mix changes, then the saved state it does not hold yet. */
  private async updateRunning(w: HostedSlot, r: Running): Promise<void> {
    if (r.bypass !== w.bypass || r.mix !== w.mix) {
      const reply = await this.deps.service.request({ type: 'pluginSlotSet', track: w.chain, slot: w.slot, bypass: w.bypass, mix: w.mix })
      if (reply.ok) { r.bypass = w.bypass; r.mix = w.mix }
    }
    r.keepBlob = w.keepBlob
    r.pluginVersion = w.pluginVersion
    // DAW-E4a: a saved state the service does not hold yet ("Apply saved settings", undo of a state change)
    // (DAW-E6b: not the saved state a moved slot was running past: its live settings were carried over)
    if (w.restore && w.restore.crc32 !== r.stateCrc && w.restore.crc32 !== r.carriedPast) await this.sendState(w, r)
  }

  /**
   * DAW-E3d: a sandboxed slot launches from a staged copy (the LPAC cannot read the plugin's own folder or the install).
   * Returns the launch to use and the stage directory (null when trusted), or null after reporting why the slot cannot start.
   */
  private async stagedLaunch<L extends { trusted: boolean; path: string }>(w: HostedSlot, planned: L): Promise<{ stage: string | null; launch: L } | null> {
    if (planned.trusted) return { stage: null, launch: planned }
    const after = isInstrumentSlot(w.slot) ? 'The track is silent.' : 'Audio passes through.'
    const stager = this.deps.stager
    if (!stager) { this.refused(w, `${w.plugin.name} could not start. ${STAGE_TEXT['no-stager']} ${after}`); return null }
    if (this.needSweep) { this.needSweep = false; await stager.sweep().catch(() => undefined) }
    const s = await stager.stage(planned.path)
    if (!s.ok) { this.refused(w, `${w.plugin.name} could not start. ${STAGE_TEXT[s.why]} ${after}`); return null }
    return { stage: s.dir, launch: { ...planned, path: s.plugin } }
  }

  /** DAW-E4a: moves a slot's saved state to the service (put chunks + apply). The outcome arrives as a `pluginState` event. */
  private async sendState(w: HostedSlot, r: Running): Promise<void> {
    const blob = w.restore
    if (!blob) return
    let bytes: Uint8Array
    try { bytes = decodeBase64(blob.data) } catch { this.notRestored(w.chain, r); return }
    if (bytes.length === 0) { r.stateCrc = blob.crc32; return }
    await this.sendBytes(w, r, bytes)
  }

  private async sendBytes(w: HostedSlot, r: Running, bytes: Uint8Array): Promise<void> {
    if (bytes.length === 0) return
    const { puts, apply } = stateChunks(bytes)
    for (const p of puts) {
      const reply = await this.deps.service.request({ type: 'pluginStatePut', track: w.chain, slot: w.slot, epoch: r.epoch, ...p })
      if (!reply.ok) { this.notRestored(w.chain, r); return }
    }
    const reply = await this.deps.service.request({ type: 'pluginStateApply', track: w.chain, slot: w.slot, epoch: r.epoch, ...apply })
    if (!reply.ok) { this.notRestored(w.chain, r); return }
    r.stateCrc = apply.crc32
  }

  private notRestored(chain: string, r: Running): void {
    this.noRefresh.add(refreshKey(chain, r.slotId))
    this.deps.emit({ chain, slotId: r.slotId, pluginName: r.name, state: 'ready', message: `${r.name}: ${STATE_NOT_RESTORED_NOTICE}`, forcedBypass: false, latency: 0, crashed: false, stateNotice: true })
  }

  private onStateEvent(data: unknown): void {
    const v = validatePluginStateEvent(data)
    if (!v.ok) return
    const e = v.value
    const k = keyOf(e.track, e.slot)
    const r = this.running.get(k)
    if (!r || e.epoch !== r.epoch) return
    if (e.op === 'params') { this.paramsWaiters.get(k)?.(e); return }
    if (e.op === 'get') { this.getWaiters.get(k)?.(e); return }
    if (e.result === 'applied') {
      if (this.noRefresh.delete(refreshKey(e.track, r.slotId))) this.deps.emit({ chain: e.track, slotId: r.slotId, pluginName: r.name, state: 'ready', message: null, forcedBypass: false, latency: 0, crashed: false, stateNotice: true })
      return
    }
    this.notRestored(e.track, r)
  }

  /**
   * DAW-E4a save refresh: reads the current state of every running slot whose saved state may be replaced (not a kept
   * version-differs blob, not a slot whose restore failed). One slot after the other; a slot that fails keeps its old blob
   * (the caller does not touch it) and gets a notice. Main never parses the bytes.
   */
  captureStates(): Promise<CapturedState[]> {
    const run = this.chain.then(() => this.doCapture())
    this.chain = run.catch(() => undefined)
    return run
  }

  private async doCapture(): Promise<CapturedState[]> {
    const out: CapturedState[] = []
    for (const [k, r] of [...this.running]) {
      const [chain, slot] = splitKey(k)
      if (r.keepBlob || this.noRefresh.has(refreshKey(chain, r.slotId))) continue
      const fail = (message: string): void => {
        out.push({ chain, slotId: r.slotId, ok: false, message })
        this.deps.emit({ chain, slotId: r.slotId, pluginName: r.name, state: 'ready', message, forcedBypass: false, latency: 0, crashed: false, stateNotice: true })
      }
      const st = await this.readState(k, r)
      if (!st.ok) { fail(st.message); continue }
      out.push({ chain, slotId: r.slotId, ok: true, bytes: st.bytes, pluginVersion: r.pluginVersion })
    }
    return out
  }

  /** Reads one running slot's current state from its plugin (event wait + pull, bounded). Caller is inside the chain. */
  private async readState(k: string, r: Running): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; message: string }> {
    const [chain, slot] = splitKey(k)
    const ev = await new Promise<PluginStateEvent | null>((resolve) => {
      const timer = setTimeout(() => { this.getWaiters.delete(k); resolve(null) }, STATE_CAPTURE_TIMEOUT_MS)
      this.getWaiters.set(k, (e) => { clearTimeout(timer); this.getWaiters.delete(k); resolve(e) })
      void this.deps.service.request({ type: 'pluginStateGet', track: chain, slot, epoch: r.epoch }).then((reply) => {
        if (!reply.ok) { clearTimeout(timer); this.getWaiters.delete(k); resolve(null) }
      })
    })
    if (!ev || ev.result !== 'ready' || ev.bytes === undefined || ev.crc32 === undefined) {
      return { ok: false, message: ev?.result === 'too-large' ? STATE_TOO_LARGE(r.name) : STATE_SAVE_FAILED(r.name) }
    }
    const asm = new StateAssembler(ev.bytes, ev.crc32)
    let problem: string | null = null
    while (!asm.done && problem === null) {
      const p = await this.deps.service.request({ type: 'pluginStatePull', track: chain, slot, epoch: r.epoch, offset: asm.nextOffset })
      problem = p.ok ? asm.add(p.result) : p.error
    }
    await this.deps.service.request({ type: 'pluginStateRelease', track: chain, slot, epoch: r.epoch })
    const bytes = problem === null ? asm.finish() : null
    if (!bytes) return { ok: false, message: STATE_SAVE_FAILED(r.name) }
    r.stateCrc = ev.crc32
    return { ok: true, bytes }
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
    // DAW-E6b: the service blames this plugin (a group mate's restart is reason 'host-shared', never 'crashed')
    if (e.state === 'crashed' && (e.reason === 'crashed' || e.reason === 'hung')) this.deps.pluginFailed?.(r.uid, e.reason)
    this.deps.emit({
      chain: e.track, slotId: r.slotId, pluginName: r.name, state: e.state,
      message: slotStateText(r.name, e.state, e.reason, r.trusted, isInstrumentSlot(e.slot), e.detail), forcedBypass: e.forcedBypass, latency: e.latency, crashed: e.state === 'crashed',
      ...(e.cpu !== undefined ? { metrics: { cpu: e.cpu, peakCpu: e.peakCpu ?? e.cpu, memoryMb: e.memoryMb ?? 0, underruns: e.underruns ?? 0, hostLate: e.hostLate } } : {}),
      ...(e.outputBuses !== undefined ? { outputBuses: e.outputBuses } : {}), ...(e.outputs !== undefined ? { outputs: e.outputs } : {}), // DAW-G2
    })
  }
}

/** AudioService errors after which the service may have received (and taken) the add. */
const UNKNOWN_OUTCOME = new Set(['timeout', 'engine stopped', 'write failed'])

const keyOf = (chain: string, slot: number): string => `${chain}#${slot}`
const refreshKey = (chain: string, slotId: string): string => `${chain}|${slotId}`
function splitKey(k: string): [string, number] {
  const i = k.lastIndexOf('#')
  return [k.slice(0, i), Number(k.slice(i + 1))]
}
