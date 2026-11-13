/**
 * ST6b cp4: main-side timecode sync pump. Electron-free: every dependency is injected (like midiSyncPump.ts).
 * - LTC: applies the reader / leader settings to the service (ltcSet, only when they change), drains decoded frames
 *   (ltcPull) and feeds them to the chase engine as observations on the service host clock.
 * - MTC: completed quarter-frame sets arrive through observeMtc() (MidiSyncPump owns the MIDI sync queue; one consumer).
 * Each tick compares the chase target with the latest transport report (same host clock) and hands the resulting step
 * to `apply` (main forwards it to the window that owns the transport, which uses its normal transport path).
 * The audio thread is never involved: the native side only fills fixed queues. Source Off clears reader and leader.
 */
import { LTC_RATES, parseLtcState, type LtcRateId, type LtcState } from '../shared/ltcProtocol'
import { DEFAULT_CHASE, TimecodeChase, formatTc, frameCountSeconds, frameCountToTc, tcToFrameCount, type ChaseSettings, type ChaseStep } from '../shared/music/timecodeChase'
import { timecodeSeconds, type MtcRate, type Timecode } from '../shared/music/midiSync'

export type TimecodeSource = 'off' | 'ltc' | 'mtc'
export interface TimecodeSyncConfig {
  source: TimecodeSource
  ltcInputChannel: number
  leader: boolean
  leaderChannel: number
  userBits: number
  /** Leader level, linear peak 0..1 (0.25 ~ -12 dBFS). */
  level: number
  chase: ChaseSettings
}
export const DEFAULT_TIMECODE_SYNC: TimecodeSyncConfig = { source: 'off', ltcInputChannel: 0, leader: false, leaderChannel: 1, userBits: 0, level: 0.25, chase: { ...DEFAULT_CHASE } }

export interface TransportSnapshot { playing: boolean; samplePosition: number; sampleRate: number; hostTimeNs: number }
export interface TimecodeSyncStep extends ChaseStep { timecode: string | null }

export interface TimecodeSyncDeps {
  request(message: Record<string, unknown>): Promise<unknown>
  config(): TimecodeSyncConfig
  transport(): TransportSnapshot | null
  apply(step: TimecodeSyncStep): void
  /** ST6c: diagnostics loopback self-test (the reader decodes the leader inside the service). Not a sync mode. */
  loopback?(): boolean
}

export interface TimecodeSyncStatus {
  source: TimecodeSource; state: ChaseStep['state']; timecode: string | null; driftPpm: number
  decoded: number; errors: number; dropouts: number; dropped: number; leaderRunning: boolean; leaderTimecode: string | null
}

const MTC_TO_LTC: Record<MtcRate, LtcRateId> = { 24: 1, 25: 2, 29.97: 3, 30: 5 }

export class TimecodeSyncPump {
  readonly chase = new TimecodeChase()
  private applied = ''
  private busy = false
  private last: LtcState | null = null
  private lastTc: string | null = null
  private state: ChaseStep['state'] = 'idle'
  private readonly deps: TimecodeSyncDeps
  constructor(deps: TimecodeSyncDeps) { this.deps = deps }

  status(): TimecodeSyncStatus {
    const l = this.last
    const rate = (l?.rate ?? 5) as LtcRateId
    return {
      source: this.deps.config().source, state: this.state, timecode: this.lastTc, driftPpm: this.chase.state() === 'locked' ? this.chase.driftPpm() : 0,
      decoded: l?.decoded ?? 0, errors: l?.errors ?? 0, dropouts: l?.dropouts ?? 0, dropped: l?.dropped ?? 0,
      leaderRunning: l?.leaderRunning ?? false, leaderTimecode: l?.leaderRunning ? formatTc(frameCountToTc(l.leaderFrame, rate), LTC_RATES[rate].drop) : null,
    }
  }

  /** MTC: one completed quarter-frame set (MidiSyncPump hook), host time in seconds. Ignored unless the source is MTC. */
  observeMtc(tc: Timecode & { dir: 1 | -1 }, t: number): void {
    const cfg = this.deps.config()
    if (cfg.source !== 'mtc') return
    const rate = MTC_TO_LTC[tc.rate]
    if (rate !== cfg.chase.rate) this.chase.configure({ rate })
    this.chase.observe({ sec: timecodeSeconds(tc), t, dir: tc.dir })
    this.lastTc = formatTc([tc.hours, tc.minutes, tc.seconds, tc.frames], tc.rate === 29.97)
  }

  /** One bounded round (timer, 20-50 ms). Overlapping calls are skipped. Never throws. */
  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const cfg = this.deps.config()
      this.chase.configure(cfg.source === 'mtc' ? { ...cfg.chase, rate: this.chase.settings().rate } : cfg.chase)
      const want = {
        reader: cfg.source === 'ltc', readerChannel: cfg.ltcInputChannel, leader: cfg.leader, leaderChannel: cfg.leaderChannel,
        rate: cfg.chase.rate, userBits: cfg.userBits >>> 0, level: cfg.level, offsetFrames: cfg.chase.startOffsetFrames, loopback: this.deps.loopback?.() === true,
      }
      const key = JSON.stringify(want)
      if (key !== this.applied) {
        const set = parseLtcState(await this.safe({ type: 'ltcSet', ...want }))
        if (!set) return
        this.applied = key
        this.last = set
        if (!want.reader) this.chase.reset()
      }
      if (cfg.source === 'off' && !cfg.leader) { this.state = 'idle'; return }
      const pull = parseLtcState(await this.safe({ type: 'ltcPull' }))
      if (!pull) return
      this.last = pull
      if (cfg.source === 'ltc') for (const f of pull.frames) {
        const frames = tcToFrameCount(f.tc, cfg.chase.rate)
        this.chase.observe({ sec: frameCountSeconds(frames, cfg.chase.rate), t: f.hostNs / 1e9, dir: f.dir })
        this.lastTc = formatTc(f.tc, f.drop)
      }
      if (cfg.source === 'off') { this.state = 'idle'; return }
      const tr = this.deps.transport()
      if (!tr || !(tr.sampleRate > 0)) return
      const now = pull.nowHostNs / 1e9
      const positionSec = tr.samplePosition / tr.sampleRate + (tr.playing ? Math.max(0, now - tr.hostTimeNs / 1e9) : 0)
      const step = this.chase.update(now, { playing: tr.playing, positionSec })
      this.state = step.state
      if (step.command.kind !== 'none' || step.state !== 'idle') this.deps.apply({ ...step, timecode: this.lastTc })
    } finally { this.busy = false }
  }

  /** Reader and leader off (source Off, sign-out, shutdown). */
  async stop(): Promise<void> {
    this.chase.reset()
    this.state = 'idle'
    this.applied = ''
    await this.safe({ type: 'ltcSet', reader: false, leader: false })
  }

  private async safe(message: Record<string, unknown>): Promise<unknown> {
    try { return await this.deps.request(message) } catch { return null }
  }
}
