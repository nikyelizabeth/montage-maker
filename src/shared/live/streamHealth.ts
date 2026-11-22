/**
 * Stream health model (ST-8 / BC-health). Pure shared types + helpers — no I/O, no Electron.
 *
 * Fed by BC-stream-core sink counters (frames, bytes, state) plus optional host CPU/GPU samples from main.
 * Missing measurements stay `null` (shown as "—"), never zero-filled. Secrets never enter snapshots:
 * callers must pass already-redacted warning/error strings (see `safeSinkText` / `redactHealthText`).
 * Adaptive bitrate (BC-adaptive) reads the bounded transition log.
 */
import { redactText } from '../logRedact'

/** Mirror of LiveNetworkSink states (shared must not import main). */
export type HealthSinkState = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'failed' | 'stopped'

export type HealthLevel = 'idle' | 'ok' | 'warn' | 'critical'

/** One on-air (or just-stopped) reading. Numbers are null when unknown — never invent zeros. */
export interface StreamHealthSnapshot {
  atMs: number
  level: HealthLevel
  sinkState: HealthSinkState
  onAir: boolean
  backup: boolean
  /** Estimated send bitrate over the last sample window (kbps), or null. */
  bitrateKbps: number | null
  /** Profile target video bitrate (kbps), or null when off-air / unknown. */
  targetKbps: number | null
  framesSent: number
  /** Dropped while live because the encoder backlog was full. */
  framesDropped: number
  /** Skipped while connecting/reconnecting (not live yet / mid-retry). */
  framesSkipped: number
  /** Encoder backlog pressure 0..1 from pending writes, or null when unknown. */
  encoderLoad: number | null
  /** Host CPU 0..100, or null. */
  cpuPercent: number | null
  /** GPU util 0..100 when measurable, else null (software x264 → usually null). */
  gpuPercent: number | null
  /** Short, redacted, UI-safe network / congestion notes. */
  networkWarnings: readonly string[]
  lastError: string | null
}

export type HealthTransitionKind = 'level' | 'state' | 'warning' | 'bitrate' | 'adaptive'

/** Bounded log entry for adaptive consumers and the health panel history. */
export interface HealthTransition {
  atMs: number
  kind: HealthTransitionKind
  from: string
  to: string
  /** Optional redacted note. */
  note?: string
}

export interface StreamHealthView {
  snapshot: StreamHealthSnapshot
  transitions: readonly HealthTransition[]
}

/** Most snapshots kept in memory for the panel history strip (≈2 min at 1 Hz). */
export const HEALTH_HISTORY_CAP = 120
/** Most transitions retained for adaptive bitrate consumers. */
export const HEALTH_TRANSITION_CAP = 64

export const idleHealthSnapshot = (atMs = 0): StreamHealthSnapshot => ({
  atMs,
  level: 'idle',
  sinkState: 'idle',
  onAir: false,
  backup: false,
  bitrateKbps: null,
  targetKbps: null,
  framesSent: 0,
  framesDropped: 0,
  framesSkipped: 0,
  encoderLoad: null,
  cpuPercent: null,
  gpuPercent: null,
  networkWarnings: [],
  lastError: null
})

/** Raw counters the sink exposes for health (mirrors SinkStatus fields used here). */
export interface SinkHealthCounters {
  state: HealthSinkState
  backup: boolean
  framesSent: number
  framesDropped: number
  framesSkipped: number
  bytesSent: number
  encoderPending: number
  encoderPendingMax: number
  targetKbps: number | null
  lastError: string | null
}

export interface SampleHealthInput {
  nowMs: number
  sink: SinkHealthCounters
  /** Previous sample used for bitrate delta; null on first tick / after clear. */
  prev: { atMs: number; bytesSent: number } | null
  cpuPercent: number | null
  gpuPercent: number | null
  /** Already-redacted extra warnings from the host (e.g. queue-full). */
  extraWarnings?: readonly string[]
}

/** kbps from byte and time deltas; null when the window is too short or empty. */
export function estimateBitrateKbps(bytesDelta: number, msDelta: number): number | null {
  if (!(bytesDelta >= 0) || !(msDelta >= 200)) return null
  return Math.round((bytesDelta * 8) / msDelta)
}

export function encoderLoadFromPending(pending: number, max: number): number | null {
  if (!(max > 0) || !(pending >= 0)) return null
  return Math.max(0, Math.min(1, pending / max))
}

/** Derive UI-safe network warnings from sink state + rates. `secrets` are stripped. */
export function deriveNetworkWarnings(
  sink: SinkHealthCounters,
  bitrateKbps: number | null,
  secrets: readonly string[] = []
): string[] {
  const out: string[] = []
  if (sink.state === 'reconnecting') {
    out.push(sink.backup ? 'Reconnecting on the backup server.' : 'Reconnecting…')
  }
  if (sink.state === 'failed' && sink.lastError) out.push(redactHealthText(sink.lastError, secrets))
  if (sink.state === 'live' && sink.framesDropped > 0 && sink.framesSent > 0) {
    const rate = sink.framesDropped / (sink.framesSent + sink.framesDropped)
    if (rate >= 0.05) out.push('Frames are being dropped to keep the stream current.')
  }
  if (sink.state === 'live' && bitrateKbps !== null && sink.targetKbps !== null && sink.targetKbps > 0) {
    if (bitrateKbps < sink.targetKbps * 0.5) out.push('Send bitrate is well below the target — the network may be congested.')
  }
  if (sink.state === 'live' && sink.encoderPending >= sink.encoderPendingMax && sink.encoderPendingMax > 0) {
    out.push('The encoder is behind; new frames are being dropped.')
  }
  return out.map((w) => redactHealthText(w, secrets)).filter(Boolean)
}

export function deriveHealthLevel(
  state: HealthSinkState,
  warnings: readonly string[],
  encoderLoad: number | null
): HealthLevel {
  if (state === 'idle' || state === 'stopped') return 'idle'
  if (state === 'failed') return 'critical'
  if (state === 'reconnecting' || state === 'connecting') return 'warn'
  if (warnings.length > 0) return 'warn'
  if (encoderLoad !== null && encoderLoad >= 0.75) return 'warn'
  if (state === 'live') return 'ok'
  return 'idle'
}

export function sampleStreamHealth(input: SampleHealthInput, secrets: readonly string[] = []): StreamHealthSnapshot {
  const { sink, nowMs, prev, cpuPercent, gpuPercent } = input
  const onAir = sink.state === 'connecting' || sink.state === 'live' || sink.state === 'reconnecting'
  let bitrateKbps: number | null = null
  if (onAir && prev && sink.state === 'live') {
    bitrateKbps = estimateBitrateKbps(Math.max(0, sink.bytesSent - prev.bytesSent), nowMs - prev.atMs)
  }
  const encoderLoad = onAir ? encoderLoadFromPending(sink.encoderPending, sink.encoderPendingMax) : null
  const networkWarnings = onAir || sink.state === 'failed'
    ? [...deriveNetworkWarnings(sink, bitrateKbps, secrets), ...(input.extraWarnings ?? []).map((w) => redactHealthText(w, secrets))]
    : []
  const lastError = sink.lastError ? redactHealthText(sink.lastError, secrets) : null
  return {
    atMs: nowMs,
    level: deriveHealthLevel(sink.state, networkWarnings, encoderLoad),
    sinkState: sink.state,
    onAir,
    backup: sink.backup,
    bitrateKbps: onAir ? bitrateKbps : null,
    targetKbps: onAir ? sink.targetKbps : null,
    framesSent: sink.framesSent,
    framesDropped: sink.framesDropped,
    framesSkipped: sink.framesSkipped,
    encoderLoad: onAir ? encoderLoad : null,
    cpuPercent: onAir ? cpuPercent : null,
    gpuPercent: onAir ? gpuPercent : null,
    networkWarnings,
    lastError: onAir || sink.state === 'failed' ? lastError : null
  }
}

/** After Stop: clear on-air readings; keep lastError only if failed. */
export function clearOnAirHealth(prev: StreamHealthSnapshot, atMs: number, state: HealthSinkState = 'stopped'): StreamHealthSnapshot {
  return {
    ...idleHealthSnapshot(atMs),
    sinkState: state,
    level: state === 'failed' ? 'critical' : 'idle',
    lastError: state === 'failed' ? prev.lastError : null,
    framesSent: prev.framesSent,
    framesDropped: prev.framesDropped,
    framesSkipped: prev.framesSkipped
  }
}

export function appendTransition(
  log: readonly HealthTransition[],
  next: HealthTransition,
  cap = HEALTH_TRANSITION_CAP
): HealthTransition[] {
  if (log.length && log[log.length - 1]!.kind === next.kind && log[log.length - 1]!.from === next.from && log[log.length - 1]!.to === next.to) {
    return [...log]
  }
  const out = [...log, next]
  return out.length > cap ? out.slice(out.length - cap) : out
}

/** Diff two snapshots into zero or more transitions (level/state/warning/bitrate). */
export function transitionsBetween(
  prev: StreamHealthSnapshot | null,
  next: StreamHealthSnapshot
): HealthTransition[] {
  if (!prev) {
    if (next.sinkState === 'idle') return []
    return [{ atMs: next.atMs, kind: 'state', from: 'idle', to: next.sinkState }]
  }
  const out: HealthTransition[] = []
  if (prev.sinkState !== next.sinkState) {
    out.push({ atMs: next.atMs, kind: 'state', from: prev.sinkState, to: next.sinkState })
  }
  if (prev.level !== next.level) {
    out.push({ atMs: next.atMs, kind: 'level', from: prev.level, to: next.level })
  }
  const pw = prev.networkWarnings.join('|')
  const nw = next.networkWarnings.join('|')
  if (pw !== nw && nw) {
    out.push({ atMs: next.atMs, kind: 'warning', from: pw || '(none)', to: nw })
  }
  if (
    prev.bitrateKbps !== null &&
    next.bitrateKbps !== null &&
    next.targetKbps !== null &&
    Math.abs(prev.bitrateKbps - next.bitrateKbps) >= Math.max(200, (next.targetKbps || 1) * 0.25)
  ) {
    out.push({
      atMs: next.atMs,
      kind: 'bitrate',
      from: String(prev.bitrateKbps),
      to: String(next.bitrateKbps),
      note: 'Send bitrate changed'
    })
  }
  return out
}

/** Strip URLs / credentials / passed secrets from any health string. */
export function redactHealthText(text: string, secrets: readonly string[] = []): string {
  let t = text
  for (const s of secrets) if (s) t = t.split(s).join('[hidden]')
  return redactText(t).slice(0, 240)
}

/** Format a metric for the panel: unknown → em dash. */
export function formatHealthMetric(value: number | null, suffix = ''): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${Math.round(value)}${suffix}`
}

export function healthLevelLabel(level: HealthLevel): string {
  switch (level) {
    case 'ok': return 'Healthy'
    case 'warn': return 'Needs attention'
    case 'critical': return 'Not connected'
    default: return 'Off air'
  }
}
