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
import { validateGraphDescription, type GraphDescription, type GraphTrack } from '../shared/audioGraph'
import type { AudioService } from './audioService'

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
  /** Insert positions last set (key "track#pos"), resent after a rebuild. */
  private readonly inserts = new Map<string, ReturnType<typeof insertRequest>>()

  private readonly service: AudioService

  constructor(service: AudioService) {
    this.service = service
    service.addReadyListener(() => void this.rebuild())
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

  async setGraph(graph: unknown): Promise<AudioReply> {
    const g = validateGraphDescription(graph)
    if (!g.ok) return fail(g.error)
    const copy = structuredClone(g.value)
    if (!this.ready()) {
      this.graph = copy // sent when the service becomes ready
      return fail('engine not ready')
    }
    const r = await this.service.request({ type: 'setGraph', graph: copy })
    if (r.ok) this.graph = copy
    return r
  }

  async setTrack(track: string, change: { gain?: number; pan?: number; trim?: number; mute?: boolean; solo?: boolean }): Promise<AudioReply> {
    const r = this.ready() ? await this.service.request({ type: 'setTrack', track, ...change }) : fail('engine not ready')
    // The remembered graph follows the levels so a rebuild plays what the user last set, even if the service was down.
    const t = this.graph?.tracks.find((x: GraphTrack) => x.id === track)
    if (t && (r.ok || !this.ready())) Object.assign(t, change)
    return r
  }

  async setMaster(gain: number): Promise<AudioReply> {
    const r = this.ready() ? await this.service.request({ type: 'setMaster', gain }) : fail('engine not ready')
    if (this.graph && (r.ok || !this.ready())) this.graph.master = gain
    return r
  }

  /**
   * DAW-C8: sets one insert position (`track` = graph track id or "@master"; `ins` null empties it). The session remembers
   * every position so a restarted service gets the chains back with the graph; the reply carries `latencySamples` (chain total).
   */
  async setInsert(track: string, pos: number, ins: MusicInsert | null): Promise<AudioReply> {
    const req = insertRequest(track, pos, ins)
    const checked = validateRequest({ ...req, id: 0 })
    if (!checked.ok) return fail(checked.error)
    const key = `${track}#${pos}`
    const remember = () => {
      if (req.kind === 0) this.inserts.delete(key)
      else this.inserts.set(key, req)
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
        const r = await this.service.request({ type: 'setGraph', graph: this.graph })
        if (!r.ok) {
          this.lastRebuildError = `graph: ${r.error}`
          return
        }
        for (const req of this.inserts.values()) {
          const { type, ...rest } = req
          const ir = await this.service.request({ type, ...rest })
          if (!ir.ok) this.lastRebuildError = `insert ${req.track}#${req.pos}: ${ir.error}`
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
