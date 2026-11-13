/**
 * MX-2e cp1: joins the playback session's PDC notices (audioPdc.ts, one PdcPoller per music playback session) to the recording
 * session's MonitorClient (audioIpc.ts) without the two modules knowing each other. Electron-free. The last PDC figures are kept so
 * a client registered after the first notice still gets them; a client for a replaced service is simply swapped out.
 */
import type { MonitorClient } from './monitorClient'

type PdcFigures = Parameters<MonitorClient['applyPdc']>[0]
type Sink = Pick<MonitorClient, 'applyPdc' | 'setPathTracks'>

let client: Sink | null = null
let lastPdc: PdcFigures | null = null
let lastPaths: ReadonlyMap<number, string> = new Map()

/** The recording session created (or replaced) its monitor client: it gets the current path map and PDC figures at once. */
export function registerMonitorClient(c: Sink | null): void {
  client = c
  if (!c) return
  c.setPathTracks(lastPaths)
  if (lastPdc) c.applyPdc(lastPdc)
}

/** PdcPoller emit hook: every getPdc report / pdcChanged notice (ids and numbers only). */
export function monitorPdcNotice(n: PdcFigures): void {
  lastPdc = { tracks: n.tracks.map((t) => ({ track: t.track, latencySamples: t.latencySamples })) }
  client?.applyPdc(lastPdc)
}

/** Which graph track each monitor source (= recording track index) stands for; re-applies the latest PDC figures. */
export function setMonitorPathTracks(map: ReadonlyMap<number, string>): void {
  lastPaths = new Map(map)
  client?.setPathTracks(lastPaths)
  if (client && lastPdc) client.applyPdc(lastPdc)
}

/** MX-2f cp0: validates the renderer's per-recording-track graph track ids (null/missing = not mapped) into a source -> track map. */
export function pathTracksFromRecording(graphTracks: unknown, trackCount: number): Map<number, string> {
  const out = new Map<number, string>()
  if (!Array.isArray(graphTracks)) return out
  for (let i = 0; i < Math.min(graphTracks.length, trackCount); i++) {
    const g: unknown = graphTracks[i]
    if (typeof g === 'string' && g.length > 0 && g.length <= 200) out.set(i, g)
  }
  return out
}

/** MX-2i cp3a: the monitor section control (speaker source follows an active AFL/PFL solo). */
type SoloSink = { setSoloActive(on: boolean): Promise<void> }
let control: SoloSink | null = null
let lastSoloActive = false

export function registerMonitorControl(c: SoloSink | null): void {
  control = c
  if (c) void c.setSoloActive(lastSoloActive)
}

/** The playback side: whether any track currently feeds the AFL/PFL solo bus. */
export function setMonitorSoloActive(on: boolean): void {
  lastSoloActive = on
  void control?.setSoloActive(on)
}

/** Test seam. */
export function resetMonitorBridge(): void {
  client = null
  lastPdc = null
  lastPaths = new Map()
  control = null
  lastSoloActive = false
}
