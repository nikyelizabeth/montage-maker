/**
 * Stream health aggregator (BC-health / ST-8). Main-process, Electron-light: samples sink counters + host CPU
 * outside any real-time path. No network, no uploads, no secrets in snapshots.
 */
import os from 'node:os'
import {
  HEALTH_TRANSITION_CAP,
  appendTransition,
  clearOnAirHealth,
  idleHealthSnapshot,
  redactHealthText,
  sampleStreamHealth,
  transitionsBetween,
  type HealthTransition,
  type SinkHealthCounters,
  type StreamHealthSnapshot,
  type StreamHealthView
} from '../shared/live/streamHealth'
import { SINK_MAX_PENDING_WRITES, type SinkStatus } from './liveNetworkSink'

export interface LiveHealthHost {
  /** Optional GPU util 0..100 when measurable; omit/null when unknown (x264 path). */
  gpuPercent?: number | null
  nowMs?: () => number
}

function hostCpuSample(): { idle: number; total: number } {
  return os.cpus().reduce(
    (a, c) => {
      const t = c.times
      a.idle += t.idle
      a.total += t.user + t.nice + t.sys + t.idle + t.irq
      return a
    },
    { idle: 0, total: 0 }
  )
}

function cpuPercentBetween(prev: { idle: number; total: number } | null, next: { idle: number; total: number }): number | null {
  if (!prev || next.total <= prev.total) return null
  const total = next.total - prev.total
  const idle = next.idle - prev.idle
  if (!(total > 0) || idle < 0) return null
  return Math.max(0, Math.min(100, Math.round((1 - idle / total) * 100)))
}

export function sinkToCounters(s: SinkStatus): SinkHealthCounters {
  return {
    state: s.state,
    backup: s.backup,
    framesSent: s.framesSent,
    framesDropped: s.framesDropped,
    framesSkipped: s.framesSkipped,
    bytesSent: s.bytesSent,
    encoderPending: s.encoderPending,
    encoderPendingMax: SINK_MAX_PENDING_WRITES,
    targetKbps: s.targetKbps,
    lastError: s.lastError
  }
}

/** Holds the latest snapshot + bounded transition log for adaptive consumers. */
export class LiveStreamHealth {
  private snap: StreamHealthSnapshot = idleHealthSnapshot()
  private transitions: HealthTransition[] = []
  private prevBytes: { atMs: number; bytesSent: number } | null = null
  private prevCpu: { idle: number; total: number } | null = null
  private readonly host: LiveHealthHost

  constructor(host: LiveHealthHost = {}) {
    this.host = host
  }

  view(): StreamHealthView {
    return { snapshot: this.snap, transitions: this.transitions }
  }

  /** Sample from the current sink status. Secrets (if any) are redacted again for safety. */
  tick(status: SinkStatus, secrets: readonly string[] = []): StreamHealthView {
    const nowMs = this.host.nowMs?.() ?? Date.now()
    const cpuNow = hostCpuSample()
    const cpu = cpuPercentBetween(this.prevCpu, cpuNow)
    this.prevCpu = cpuNow
    const counters = sinkToCounters(status)
    const next = sampleStreamHealth(
      {
        nowMs,
        sink: counters,
        prev: this.prevBytes,
        cpuPercent: cpu,
        gpuPercent: this.host.gpuPercent ?? null,
      },
      secrets
    )
    for (const t of transitionsBetween(this.snap.onAir || this.snap.sinkState !== 'idle' ? this.snap : null, next)) {
      this.transitions = appendTransition(this.transitions, t, HEALTH_TRANSITION_CAP)
    }
    this.snap = next
    if (next.onAir) this.prevBytes = { atMs: nowMs, bytesSent: status.bytesSent }
    else this.prevBytes = null
    return this.view()
  }

  /** Stop / failed: clear on-air metrics safely; keep frame totals + transition log for the session. */
  clearOnAir(status: SinkStatus): StreamHealthView {
    const state = status.state === 'failed' ? 'failed' : status.state === 'idle' ? 'idle' : 'stopped'
    // Idempotent while already off-air with the same state (status polls must not spam the log).
    if (!this.snap.onAir && this.snap.sinkState === state && this.snap.level === (state === 'failed' ? 'critical' : 'idle')) {
      return this.view()
    }
    const nowMs = this.host.nowMs?.() ?? Date.now()
    const next = clearOnAirHealth(this.snap, nowMs, state)
    for (const t of transitionsBetween(this.snap, next)) {
      this.transitions = appendTransition(this.transitions, t, HEALTH_TRANSITION_CAP)
    }
    this.snap = next
    this.prevBytes = null
    return this.view()
  }

  /** Active → sample; otherwise clear once and reuse. */
  sample(status: SinkStatus, secrets: readonly string[] = []): StreamHealthView {
    const active = status.state === 'connecting' || status.state === 'live' || status.state === 'reconnecting'
    return active ? this.tick(status, secrets) : this.clearOnAir(status)
  }

  /** New Go Live session: reset transitions and counters view. */
  resetSession(): void {
    this.snap = idleHealthSnapshot(this.host.nowMs?.() ?? Date.now())
    this.transitions = []
    this.prevBytes = null
  }

  /** BC-adaptive: append one redacted adaptive transition (bitrate/resolution step). */
  recordAdaptive(from: string, to: string, note?: string, secrets: readonly string[] = []): StreamHealthView {
    const nowMs = this.host.nowMs?.() ?? Date.now()
    this.transitions = appendTransition(this.transitions, {
      atMs: nowMs,
      kind: 'adaptive',
      from: redactHealthText(from, secrets),
      to: redactHealthText(to, secrets),
      note: note ? redactHealthText(note, secrets) : undefined
    }, HEALTH_TRANSITION_CAP)
    return this.view()
  }
}
