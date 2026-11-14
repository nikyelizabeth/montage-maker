/**
 * Engine session (task DAW-B3): the control-side memory of what the native service should be playing.
 * The service owns the live graph and transport (they are not tied to a workspace, so switching workspaces never touches
 * them). Main keeps the LAST graph description, the last track/master levels, the loop and the last known position, so that
 * after the supervisor restarts a crashed service (task 3220) the graph is rebuilt and the position restored.
 * After a rebuild the transport is stopped at the saved position: audio never starts by itself after a crash.
 * Electron-free; works with any `AudioService`.
 */
import { validateRequest, type AudioReply, type TransportAction } from '../shared/audioProtocol'
import { insertRequest, type MusicInsert } from '../shared/audioInserts'
import { insertOnlyChanges, validateGraphDescription, type GraphDescription, type GraphInsert, type GraphTrack } from '../shared/audioGraph'
import { automationParts, wireKey, wireLanesProblem, type WireLane } from '../shared/music/automationWire'
import { MONITOR_PROTOCOL } from '../shared/monitorProtocol'
import type { AudioService } from './audioService'

/** DAW-E7c: automation snapshots go to the service at most this often (trailing edge, the newest wins). */
export const AUTOMATION_MIN_INTERVAL_MS = 100

export interface EngineSessionState {
  graph: GraphDescription | null
  position: number
  loop: { start: number; end: number; enabled: boolean } | null
  rebuilds: number
  lastRebuildError: string | null
}

const fail = (error: string): AudioReply => ({ type: 'reply', id: 0, ok: false, error })

export class AudioEngineSession {
  private graph: GraphDescription | null = null
  private position = 0
  private loop: { start: number; end: number; enabled: boolean } | null = null
  /** True from "service became ready" until the rebuild finished: events from the fresh service are not the truth yet. */
  private syncing = false
  private rebuilds = 0
  private lastRebuildError: string | null = null
  /** 3589a: true while `graph` is exactly what the running service has (insert-only updates may then use setInsert). */
  private graphLive = false
  /** setGraph calls run one after the other (the insert-only diff compares with the graph the previous call left). */
  private graphChain: Promise<unknown> = Promise.resolve()
  /** Graph swaps avoided by sending only the changed chain positions (diagnostics and tests). */
  insertOnlyUpdates = 0
  /** MX2j: AFL/PFL solo taps the playback wants (graph track id -> 1 AFL / 2 PFL); every other track is 0. */
  private tapsWanted = new Map<string, 1 | 2>()
  /** What the running service was told per track id (absent = never told: a fresh service's slots start at 0). */
  private tapsSent = new Map<string, 0 | 1 | 2>()
  /** A tapped track left the graph: the engine slot keeps its tap if reused, so tracks it was never told about get an explicit 0. */
  private tapStale = false

  private readonly service: AudioService

  constructor(service: AudioService) {
    this.service = service
    service.addReadyListener(() => {
      // A ready service is a fresh process: no track has a tap.
      this.tapsSent.clear()
      this.tapStale = false
      void this.rebuild()
    })
    service.addEventListener((e) => {
      if (this.syncing || e.name !== 'engineStats') return
      const p = e.data['position']
      if (typeof p === 'number' && Number.isFinite(p) && p >= 0) this.position = Math.floor(p)
    })
  }

  get state(): EngineSessionState {
    return { graph: this.graph, position: this.position, loop: this.loop, rebuilds: this.rebuilds, lastRebuildError: this.lastRebuildError }
  }

  private ready(): boolean {
    return this.service.status === 'ready'
  }

  /**
   * The graph is the truth for every built-in chain (3589a). When only chains changed against the graph the service is
   * playing, the changed positions go out as `setInsert` (no graph swap, no crossfade: a knob move never rebuilds the graph);
   * if any of them is refused the whole graph is sent instead.
   */
  setGraph(graph: unknown): Promise<AudioReply> {
    const run = this.graphChain.then(() => this.applyGraph(graph))
    this.graphChain = run.catch(() => undefined)
    return run
  }

  private async applyGraph(graph: unknown): Promise<AudioReply> {
    const g = validateGraphDescription(graph)
    if (!g.ok) return fail(g.error)
    const copy = structuredClone(g.value)
    if (!this.ready()) {
      this.graph = copy // sent when the service becomes ready
      this.graphLive = false
      return fail('engine not ready')
    }
    const changes = this.graph && this.graphLive ? insertOnlyChanges(this.graph, copy) : null
    if (changes && changes.length > 0) {
      let r: AudioReply = fail('nothing sent')
      for (const c of changes) {
        r = await this.service.request({ type: 'setInsert', track: c.track, pos: c.pos, ...(c.insert ? { kind: c.insert.kind, bypass: c.insert.bypass, mix: c.insert.mix, params: c.insert.params, ...(c.insert.ir ? { ir: c.insert.ir } : {}) } : { kind: 0, bypass: false, mix: 1, params: [] }) })
        if (!r.ok) break
      }
      if (r.ok) {
        this.graph = copy
        this.insertOnlyUpdates++
        return r
      }
    }
    const r = await this.service.request({ type: 'setGraph', graph: copy })
    if (r.ok) this.graph = copy
    this.graphLive = r.ok
    return r
  }

  async setTrack(track: string, change: { gain?: number; pan?: number; trim?: number; mute?: boolean; solo?: boolean }): Promise<AudioReply> {
    const r = this.ready() ? await this.service.request({ type: 'setTrack', track, ...change }) : fail('engine not ready')
    // The remembered graph follows the levels so a rebuild plays what the user last set, even if the service was down.
    const t = this.graph?.tracks.find((x: GraphTrack) => x.id === track)
    if (t && (r.ok || !this.ready())) Object.assign(t, change)
    return r
  }

  /**
   * MX2j: the AFL/PFL solo taps of the current graph (setTrack `tap`, protocol 22). Only differences go out, after any graph
   * swap queued before (same chain); a rebuilt service gets them again. The main mix never changes: a tap only copies a track
   * to the monitor solo bus. Below protocol 22 nothing is sent (an error only when a tap is wanted).
   */
  setSoloTaps(taps: ReadonlyMap<string, 1 | 2>): Promise<{ ok: boolean; error?: string }> {
    this.tapsWanted = new Map(taps)
    const run = this.graphChain.then(() => this.sendTaps())
    this.graphChain = run.catch(() => undefined)
    return run
  }

  private async sendTaps(): Promise<{ ok: boolean; error?: string }> {
    if (!this.graph || !this.ready()) return { ok: true } // sent by rebuild()
    if (this.service.protocolVersion < MONITOR_PROTOCOL) return this.tapsWanted.size > 0 ? { ok: false, error: 'This audio engine has no AFL/PFL solo bus.' } : { ok: true }
    const ids = new Set(this.graph.tracks.map((t: GraphTrack) => t.id))
    for (const [id, v] of [...this.tapsSent]) {
      if (ids.has(id)) continue
      this.tapsSent.delete(id)
      if (v !== 0) this.tapStale = true
    }
    let error: string | undefined
    for (const id of ids) {
      const want = this.tapsWanted.get(id) ?? 0
      const have = this.tapsSent.get(id)
      if (have === want || (have === undefined && want === 0 && !this.tapStale)) continue
      const r = await this.service.request({ type: 'setTrack', track: id, tap: want })
      if (r.ok) this.tapsSent.set(id, want)
      else { this.tapsSent.delete(id); error ??= r.error }
    }
    return error === undefined ? { ok: true } : { ok: false, error }
  }

  async setMaster(gain: number): Promise<AudioReply> {
    const r = this.ready() ? await this.service.request({ type: 'setMaster', gain }) : fail('engine not ready')
    if (this.graph && (r.ok || !this.ready())) this.graph.master = gain
    return r
  }

  /**
   * DAW-C8: sets one insert position (`track` = graph track id or "@master"; `ins` null empties it); the reply carries
   * `latencySamples` (chain total). 3589a: the position is written into the remembered graph, so a restarted service gets the
   * chain back with the graph (the graph is the only copy of the chains).
   */
  async setInsert(track: string, pos: number, ins: MusicInsert | null): Promise<AudioReply> {
    const req = insertRequest(track, pos, ins)
    const checked = validateRequest({ ...req, id: 0 })
    if (!checked.ok) return fail(checked.error)
    const remember = () => {
      if (!this.graph) return
      let chain: GraphInsert[]
      if (track === '@master') chain = this.graph.masterInserts ??= []
      else {
        const t = this.graph.tracks.find((x) => x.id === track)
        if (!t) return
        chain = t.inserts ??= []
      }
      while (chain.length <= pos) chain.push({ kind: 0, bypass: false, mix: 1, params: [] })
      chain[pos] = { kind: req.kind, bypass: req.bypass, mix: req.mix, params: req.params.slice() }
      while (chain.length > 0 && chain[chain.length - 1].kind === 0) chain.pop()
    }
    if (!this.ready()) {
      remember()
      return fail('engine not ready')
    }
    const { type, ...rest } = req
    const r = await this.service.request({ type, ...rest })
    if (r.ok) remember()
    return r
  }

  // ---- DAW-E7c automation snapshot (design docs/spec/2026-11-12-automation-native-apply.md section 2) ----
  private autoWanted: WireLane[] | null = null
  private autoSentKey: string | null = null
  private autoGen = 0
  private autoLast = 0
  private autoTimer: ReturnType<typeof setTimeout> | null = null
  private autoChain: Promise<unknown> = Promise.resolve()
  /** Last automation send problem (diagnostics), null after a successful send. */
  lastAutomationError: string | null = null

  /**
   * The automation the service should play (wire lanes, see shared/music/automationWire.ts). Sent at most every
   * AUTOMATION_MIN_INTERVAL_MS, skipped when equal to what the service already has, re-sent after a service restart. The service
   * keeps the lanes by track id across graph swaps, so a new graph needs no re-send.
   */
  queueAutomation(lanes: WireLane[]): void {
    const p = wireLanesProblem(lanes)
    if (p) { this.lastAutomationError = p; return }
    this.autoWanted = lanes
    if (this.autoTimer) return
    const wait = Math.max(0, this.autoLast + AUTOMATION_MIN_INTERVAL_MS - Date.now())
    this.autoTimer = setTimeout(() => { this.autoTimer = null; void this.flushAutomation() }, wait)
    this.autoTimer.unref?.()
  }

  /** Sends the wanted automation now (one stream at a time: parts of two snapshots never interleave). Null = nothing to send. */
  flushAutomation(): Promise<AudioReply | null> {
    const run = this.autoChain.then(() => this.sendAutomation())
    this.autoChain = run.catch(() => undefined)
    return run
  }

  private async sendAutomation(): Promise<AudioReply | null> {
    const lanes = this.autoWanted
    if (!lanes || !this.ready()) return null
    if (lanes.length === 0 && this.autoSentKey === null) return null // the service starts without automation: nothing to clear
    const key = wireKey(lanes)
    if (key === this.autoSentKey) return null
    this.autoLast = Date.now()
    const parts = automationParts(++this.autoGen, lanes)
    if (!parts) { this.lastAutomationError = 'too much automation to send'; return fail(this.lastAutomationError) }
    let r: AudioReply = fail('nothing sent')
    for (const p of parts) {
      r = await this.service.request({ type: 'setAutomation', ...p })
      if (!r.ok) break
    }
    if (r.ok) {
      this.autoSentKey = key
      this.lastAutomationError = null
    } else {
      this.lastAutomationError = r.error
      if (/busy/.test(r.error) && this.autoWanted === lanes) this.queueAutomation(lanes) // the service applies queued objects first
    }
    return r
  }

  /**
   * Main-owned transport pass authority (DAW-D3): bumps on every accepted transport action (play, stop, locate, loop)
   * and on every service restart/rebuild. A MIDI take records the value at start and fails closed if it ever differs.
   */
  private pass = 0
  get passId(): number {
    return this.pass
  }

  async transport(a: TransportAction): Promise<AudioReply> {
    if (!this.ready()) return fail('engine not ready')
    const r = await this.service.request({ type: 'transport', ...a })
    if (r.ok) {
      this.pass++
      if (a.action === 'locate') this.position = a.position
      if (a.action === 'loop') this.loop = { start: a.start, end: a.end, enabled: a.enabled }
      const p = r.result['position']
      if (a.action !== 'locate' && typeof p === 'number') this.position = Math.floor(p)
    }
    return r
  }

  /** Resends everything the service lost. Runs on each ready event (also the first one, if a graph was set earlier). */
  async rebuild(): Promise<void> {
    this.syncing = true
    this.pass++
    this.lastRebuildError = null
    try {
      if (this.graph) {
        // 3589a: the graph carries every built-in chain, so there is nothing else to replay for inserts.
        const r = await this.service.request({ type: 'setGraph', graph: this.graph })
        this.graphLive = r.ok
        if (!r.ok) {
          this.lastRebuildError = `graph: ${r.error}`
          return
        }
        this.autoSentKey = null // a fresh service has no automation
        if (this.autoWanted && this.autoWanted.length > 0) {
          const ar = await this.sendAutomation()
          if (ar && !ar.ok) this.lastRebuildError = `automation: ${ar.error}`
        }
        if (this.tapsWanted.size > 0) { // MX2j: an active AFL/PFL solo survives a service restart
          const tr = await this.sendTaps()
          if (!tr.ok) this.lastRebuildError = `solo tap: ${tr.error}`
        }
      }
      if (this.loop) {
        const r = await this.service.request({ type: 'transport', action: 'loop', ...this.loop })
        if (!r.ok) this.lastRebuildError = `loop: ${r.error}`
      }
      if (this.position > 0) {
        const r = await this.service.request({ type: 'transport', action: 'locate', position: this.position })
        if (!r.ok) this.lastRebuildError = `position: ${r.error}`
      }
      // Publish completion only after all remembered state is restored, never after just setGraph.
      if (this.graph && !this.lastRebuildError) this.rebuilds++
    } finally {
      this.syncing = false
    }
  }
}
