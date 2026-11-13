/**
 * DAW-E6c (EP-4): the performance panel and its dropout log. Main polls the service's `getPerf` (protocol 18) only while the
 * panel is open and forwards the reply as an `audio:perf` notice (graph track ids and numbers only). This module checks the
 * notice again, builds the panel rows (tracks, buses, master, hosted plugins; sortable by cost) and attributes each new
 * dropout to its likely culprit with suggestions. Pure; no Electron, no React.
 */
import { CPU_OVERLOAD, cpuPercent, latencyMs, type SlotLoad } from './pdcDisplay'

/** One getPerf reply. Loads are fractions of the device time in the window (1 = a whole core for the whole window). */
export interface PerfReport {
  windowMs: number
  sampleRate: number
  bufferFrames: number
  workers: number
  cpuLoad: number
  xruns: number
  callbackOverruns: number
  lateCommands: number
  missingFrames: number
  playing: boolean
  position: number
  /** Per graph track id: average load in the window and the worst single block (fraction of that block's time). */
  nodes: Array<{ track: string; load: number; peak: number }>
  master: { load: number; peak: number }
  /** [0] = the audio thread's whole callback, then one entry per graph worker (its node render time). */
  cores: number[]
  /** False on the first reply after a pause: per-node figures start with the next reply. */
  timing: boolean
}

const MAX_NODES = 64
const MAX_CORES = 16
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const frac = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1000
const count = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= Number.MAX_SAFE_INTEGER
const pos = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0

/** Checks a getPerf reply or an `audio:perf` notice (untrusted shape; extra keys ignored). Null when anything is off. */
export function validPerfReport(v: unknown): PerfReport | null {
  if (!isObj(v)) return null
  const o = v
  if (!pos(o['windowMs']) || !pos(o['sampleRate']) || !count(o['bufferFrames']) || !count(o['workers']) || (o['workers'] as number) > 15) return null
  if (!frac(o['cpuLoad']) || !count(o['xruns']) || !count(o['callbackOverruns']) || !count(o['lateCommands']) || !count(o['missingFrames'])) return null
  if (typeof o['playing'] !== 'boolean' || typeof o['position'] !== 'number' || !Number.isInteger(o['position'])) return null
  if (!Array.isArray(o['nodes']) || o['nodes'].length > MAX_NODES || !Array.isArray(o['cores']) || o['cores'].length < 1 || o['cores'].length > MAX_CORES) return null
  if (!isObj(o['master']) || !frac(o['master']['load']) || !frac(o['master']['peak'])) return null
  const nodes: PerfReport['nodes'] = []
  for (const n of o['nodes'] as unknown[]) {
    if (!isObj(n) || typeof n['track'] !== 'string' || n['track'].length < 1 || n['track'].length > 128 || !frac(n['load']) || !frac(n['peak'])) return null
    nodes.push({ track: n['track'], load: n['load'], peak: n['peak'] })
  }
  if (!(o['cores'] as unknown[]).every(frac)) return null
  return {
    windowMs: o['windowMs'], sampleRate: o['sampleRate'], bufferFrames: o['bufferFrames'], workers: o['workers'], cpuLoad: o['cpuLoad'],
    xruns: o['xruns'], callbackOverruns: o['callbackOverruns'], lateCommands: o['lateCommands'], missingFrames: o['missingFrames'],
    playing: o['playing'], position: o['position'], nodes, master: { load: o['master']['load'], peak: o['master']['peak'] },
    cores: [...(o['cores'] as number[])], timing: o['timing'] !== false,
  }
}

// ---- panel rows ----

export type PerfRowKind = 'track' | 'bus' | 'master' | 'plugin'

export interface PerfRow {
  key: string
  kind: PerfRowKind
  name: string
  /** Track id the row belongs to ("@master" for the master and its plugins). */
  track: string
  /** Plugin rows: the strip they sit on. */
  parent: string | null
  /** Average share of the audio block (engine node time; a hosted plugin's own processing time). */
  load: number | null
  peak: number | null
  latencySamples: number | null
  overload: boolean
}

/** What the panel knows about a graph track from the project (names never come from the service). */
export interface PerfTrackInfo { id: string; name: string; bus: boolean }
/** One hosted plugin slot as the renderer store reports it. */
export interface PerfPlugin { track: string; slotId: string; name: string; load: SlotLoad | null; latencySamples: number }

export const MASTER_ID = '@master'

/** Rows for the panel: every project track/bus with a figure (or no figure yet), the master, and every hosted plugin. */
export function buildPerfRows(report: PerfReport | null, tracks: readonly PerfTrackInfo[], plugins: readonly PerfPlugin[],
  latencies: Readonly<Record<string, number>> = {}): PerfRow[] {
  const byId = new Map(report?.nodes.map((n) => [n.track, n]) ?? [])
  const names = new Map(tracks.map((t) => [t.id, t.name]))
  const timed = report !== null && report.timing
  const rows: PerfRow[] = tracks.map((t) => {
    const n = timed ? byId.get(t.id) : undefined
    return {
      key: `t:${t.id}`, kind: t.bus ? 'bus' : 'track', name: t.name, track: t.id, parent: null,
      load: n ? n.load : null, peak: n ? n.peak : null, latencySamples: latencies[t.id] ?? null, overload: n ? n.peak > CPU_OVERLOAD : false,
    }
  })
  rows.push({
    key: 'master', kind: 'master', name: 'Master', track: MASTER_ID, parent: null,
    load: timed ? report!.master.load : null, peak: timed ? report!.master.peak : null, latencySamples: latencies[MASTER_ID] ?? null,
    overload: timed ? report!.master.peak > CPU_OVERLOAD : false,
  })
  for (const p of plugins) {
    rows.push({
      key: `p:${p.track}#${p.slotId}`, kind: 'plugin', name: p.name || 'Plugin', track: p.track,
      parent: p.track === MASTER_ID ? 'Master' : names.get(p.track) ?? p.track,
      load: p.load ? p.load.cpu : null, peak: p.load ? p.load.peakCpu : null, latencySamples: p.latencySamples,
      overload: p.load !== null && p.load.cpu > CPU_OVERLOAD,
    })
  }
  return rows
}

export type PerfSortKey = 'load' | 'peak' | 'name' | 'latency'

/** Sorted copy: by cost (highest first; rows without a figure last) or by name (A-Z). Stable on ties (name, then key). */
export function sortPerfRows(rows: readonly PerfRow[], key: PerfSortKey): PerfRow[] {
  const val = (r: PerfRow): number | null => key === 'load' ? r.load : key === 'peak' ? r.peak : key === 'latency' ? r.latencySamples : null
  return [...rows].sort((a, b) => {
    if (key !== 'name') {
      const va = val(a), vb = val(b)
      if (va === null && vb !== null) return 1
      if (vb === null && va !== null) return -1
      if (va !== null && vb !== null && va !== vb) return vb - va
    }
    return a.name.localeCompare(b.name) || a.key.localeCompare(b.key)
  })
}

/** "12 %" for a row figure, "–" when the engine has not reported it yet. */
export const rowPercent = (v: number | null): string => (v === null ? '–' : cpuPercent(v))
export const rowLatency = (samples: number | null, sampleRate: number): string => (samples === null || samples === 0 ? '–' : latencyMs(samples, sampleRate))

// ---- dropout log ----

export type DropoutCulprit = 'plugin-host' | 'disk' | 'node' | 'buffer' | 'system'
export type SuggestionKind = 'raise-buffer' | 'freeze-track' | 'isolation' | 'disk' | 'close-apps'
export interface Suggestion { kind: SuggestionKind; text: string; track?: string; bufferFrames?: number }

export interface DropoutEntry {
  /** Wall clock (ms since epoch) of the report that showed the dropout. */
  at: number
  /** Transport position in samples (and whether it was playing). */
  position: number
  playing: boolean
  sampleRate: number
  /** New device xruns + engine callback overruns since the previous report. */
  count: number
  culprit: DropoutCulprit
  /** Track id (node / plugin-host culprits), else null. */
  track: string | null
  /** Short sentence naming the culprit ("Plugin "Comp" on Vocals was late"). */
  text: string
  suggestions: Suggestion[]
}

/** Above this single-block share a node alone can cause a dropout. */
export const NODE_OVER_BUDGET = 0.5
/** Above this whole-callback load the buffer is too small for the project. */
export const BUSY_LOAD = 0.7
/** Buffers at or below this are "small" even when the load looks fine. */
export const SMALL_BUFFER = 128
const BUFFER_STEPS = [64, 128, 256, 512, 1024, 2048]

export const nextBuffer = (frames: number): number => BUFFER_STEPS.find((b) => b > frames) ?? 2048

/** The plugin figures the classifier needs, per slot key ("track#slot"). */
export interface PluginLate { track: string; slotId: string; name: string; hostLate: number; cpu: number }

/**
 * Compares two consecutive reports. Returns a log entry when new xruns or callback overruns happened, attributed to the most
 * likely culprit, in this order: a hosted plugin that missed its block (hostLate rose), audio that was not loaded in time
 * (missing frames rose = disk), a node over budget (one track's worst block took >= half the block), a busy engine on a small
 * buffer, otherwise the system (driver / other software). Null when nothing dropped out.
 */
export function classifyDropout(prev: PerfReport, cur: PerfReport, pluginsPrev: readonly PluginLate[], pluginsCur: readonly PluginLate[],
  names: ReadonlyMap<string, string>, now: number): DropoutEntry | null {
  const xr = Math.max(0, cur.xruns - prev.xruns), ov = Math.max(0, cur.callbackOverruns - prev.callbackOverruns)
  if (xr + ov === 0) return null
  const nameOf = (id: string): string => (id === MASTER_ID ? 'Master' : names.get(id) ?? id)
  const base = { at: now, position: cur.position, playing: cur.playing, sampleRate: cur.sampleRate, count: xr + ov }
  const bigger = nextBuffer(cur.bufferFrames)
  const raise: Suggestion = { kind: 'raise-buffer', text: `Raise the buffer to ${bigger} samples`, bufferFrames: bigger }

  const before = new Map(pluginsPrev.map((p) => [`${p.track}#${p.slotId}`, p.hostLate]))
  const late = pluginsCur
    .map((p) => ({ p, d: p.hostLate - (before.get(`${p.track}#${p.slotId}`) ?? p.hostLate) }))
    .filter((x) => x.d > 0)
    .sort((a, b) => b.d - a.d || b.p.cpu - a.p.cpu)[0]
  if (late) {
    const where = nameOf(late.p.track)
    return {
      ...base, culprit: 'plugin-host', track: late.p.track,
      text: `Plugin "${late.p.name || 'Plugin'}" on ${where} was late for its block`,
      suggestions: [
        { kind: 'isolation', text: `Run "${late.p.name || 'Plugin'}" in its own process (isolation mode)`, track: late.p.track },
        { kind: 'freeze-track', text: `Freeze ${where}`, track: late.p.track },
        raise,
      ],
    }
  }
  if (cur.missingFrames > prev.missingFrames) {
    return {
      ...base, culprit: 'disk', track: null, text: 'Audio was not loaded in time (disk)',
      suggestions: [
        { kind: 'disk', text: 'Keep project media on a fast local drive and wait for loading to finish' },
        raise,
      ],
    }
  }
  const worst = [...cur.nodes, { track: MASTER_ID, load: cur.master.load, peak: cur.master.peak }]
    .filter((n) => cur.timing && n.peak >= NODE_OVER_BUDGET)
    .sort((a, b) => b.peak - a.peak)[0]
  if (worst) {
    const where = nameOf(worst.track)
    const heavy = pluginsCur.filter((p) => p.track === worst.track).sort((a, b) => b.cpu - a.cpu)[0]
    const s: Suggestion[] = []
    if (worst.track !== MASTER_ID) s.push({ kind: 'freeze-track', text: `Freeze ${where}`, track: worst.track })
    s.push(raise)
    if (heavy) s.push({ kind: 'isolation', text: `Run "${heavy.name || 'Plugin'}" in its own process (isolation mode)`, track: worst.track })
    return { ...base, culprit: 'node', track: worst.track, text: `${where} took ${cpuPercent(worst.peak)} of a block`, suggestions: s }
  }
  if (cur.cpuLoad >= BUSY_LOAD || cur.bufferFrames <= SMALL_BUFFER) {
    return {
      ...base, culprit: 'buffer', track: null,
      text: `Buffer too small for this project (${cur.bufferFrames} samples, engine ${cpuPercent(cur.cpuLoad)} busy)`,
      suggestions: [raise, { kind: 'freeze-track', text: 'Freeze the heaviest tracks' }],
    }
  }
  return {
    ...base, culprit: 'system', track: null, text: 'The engine had time to spare: the driver or other software interrupted audio',
    suggestions: [{ kind: 'close-apps', text: 'Close other busy programs and use a high-performance power plan' }, raise],
  }
}

/** Newest first, at most `max` entries (the log never grows without bound). */
export function pushDropout(log: readonly DropoutEntry[], e: DropoutEntry, max = 200): DropoutEntry[] {
  return [e, ...log].slice(0, max)
}

/** "1:02.345" transport time of an entry ("–" when stopped). */
export function dropoutTime(e: DropoutEntry): string {
  if (!e.playing || !(e.sampleRate > 0)) return '–'
  const s = e.position / e.sampleRate
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(3).padStart(6, '0')}`
}

export const CULPRIT_LABEL: Record<DropoutCulprit, string> = {
  'plugin-host': 'Plugin late',
  disk: 'Disk',
  node: 'Track over budget',
  buffer: 'Buffer too small',
  system: 'System',
}
