/**
 * MX-2c cp1: main-process client for the audio service's input monitoring (protocol 22, shared/monitorProtocol.ts).
 * Mirrors the recording track setup (device input channels, arm, software monitor) into monitor sources: recording track i
 * is monitor source i. Requests go out only when the service is running with protocol >= 22, so a video-only project (no
 * service) never sends anything and never starts it. Sends are serialised and only for changed fields; after a service
 * restart the whole mirror is sent again. Electron-free. Monitoring never enters the track graph.
 */
import { MONITOR_MAX_SOURCES, MONITOR_PROTOCOL, validateMonitorRequest, type MonitorModeWire, type MonitorRequest } from '../../shared/monitorProtocol'
import type { AudioService } from '../audioService'

type Svc = Pick<AudioService, 'request' | 'addReadyListener' | 'protocolVersion'>
type SourceReq = Extract<MonitorRequest, { type: 'monitorSource' }>
type Want = { inL: number; inR: number; mode: MonitorModeWire; armed: boolean; extra: number }

export interface MonitorTrackState {
  armed: boolean
  /** 'software' = the track monitors its input (follows arm); anything else = off. */
  monitor: string
}

export class MonitorClient {
  private readonly svc: Svc
  private sent = new Map<number, Want>()
  private want = new Map<number, Want>()
  private chain: Promise<void> = Promise.resolve()
  /** MX-2d cp1: source -> the graph track whose plugin chain the monitored signal stands for. */
  private pathTrack = new Map<number, string>()
  private extra = new Map<number, number>()

  constructor(svc: Svc) {
    this.svc = svc
    svc.addReadyListener((restarted) => {
      if (restarted) this.sent.clear() // a first start also flushes what was wanted before the service ran
      this.flush()
    })
  }

  /** Mirrors the recording setup: channel lists per track (1..2 channels used) and each track's arm / monitor state. */
  syncRecording(tracks: readonly (readonly number[])[], setup: readonly MonitorTrackState[]): void {
    const next = new Map<number, Want>()
    for (let i = 0; i < Math.min(tracks.length, MONITOR_MAX_SOURCES); i++) {
      const ch = tracks[i] ?? []
      if (ch.length === 0) continue
      const s = setup[i]
      next.set(i, { inL: ch[0]!, inR: ch.length > 1 ? ch[1]! : -1, mode: s?.monitor === 'software' ? 'auto' : 'off', armed: s?.armed === true, extra: this.extra.get(i) ?? 0 })
    }
    for (const i of this.want.keys()) if (!next.has(i)) next.set(i, { inL: -1, inR: -1, mode: 'off', armed: false, extra: 0 }) // dropped track: silence it
    this.want = next
    this.flush()
  }

  /** Declares which graph track's plugin latency each monitor source stands for (no entry = no extra latency). */
  setPathTracks(map: ReadonlyMap<number, string>): void {
    this.pathTrack = new Map(map)
  }

  /** A getPdc report / pdcChanged notice: each mapped source gets that track's latency as extraFrames (the engine reports extraMs). */
  applyPdc(report: { tracks: readonly { track: string; latencySamples: number }[] }): void {
    for (const [source, track] of this.pathTrack) {
      const frames = Math.max(0, Math.min(192000, Math.round(report.tracks.find((t) => t.track === track)?.latencySamples ?? 0)))
      this.extra.set(source, frames)
      const w = this.want.get(source)
      if (w) w.extra = frames
    }
    this.flush()
  }

  private flush(): void {
    if (this.svc.protocolVersion < MONITOR_PROTOCOL) return
    const reqs: SourceReq[] = []
    for (const [source, w] of this.want) {
      const old = this.sent.get(source)
      if (old && old.inL === w.inL && old.inR === w.inR && old.mode === w.mode && old.armed === w.armed && old.extra === w.extra) continue
      const r: SourceReq = { type: 'monitorSource', id: 0, source, mode: w.mode, armed: w.armed }
      if (w.inL >= 0 && (!old || old.inL !== w.inL || old.inR !== w.inR)) { r.inL = w.inL; r.inR = w.inR }
      if (w.extra > 0 || (old && old.extra !== w.extra)) r.extraFrames = w.extra
      if (validateMonitorRequest(r as unknown as Record<string, unknown>)) continue
      reqs.push(r)
      this.sent.set(source, { ...w })
    }
    for (const { id: _id, ...req } of reqs) {
      this.chain = this.chain.then(async () => {
        const reply = await this.svc.request(req as never).catch(() => null)
        if (!reply || !reply.ok) this.sent.delete(req.source) // retry on the next change or restart
      })
    }
  }
}
