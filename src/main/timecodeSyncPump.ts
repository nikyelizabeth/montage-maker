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
import { MtcLeader } from '../shared/music/mtcLeader'
import { MAX_MIDI_SYSTEM_PACKETS, parseMidiOutputSystemReply } from '../shared/audioProtocol'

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

export interface MtcLeaderConfig { on: boolean; outputId: string | null; rate: LtcRateId; startOffsetFrames: number }
export interface MtcLeaderStatus { running: boolean; outputId: string | null; sent: number; refused: number; error: string | null }
export interface MtcLeaderDeps {
  /** Raw service request; resolves to the AudioReply envelope ({type:'reply', ok, result, error}). */
  request(message: Record<string, unknown>): Promise<unknown>
  config(): MtcLeaderConfig
  transport(): TransportSnapshot | null
  /** Local monotonic milliseconds (performance.now); injectable for tests. */
  nowMs?(): number
}
/** How far ahead of the service host clock quarter frames are queued. The worker sends each at its due time (1 ms
 *  sleep granularity), so IPC timing never shows up as MTC jitter; a locate cancels at most this much. */
export const MTC_LOOKAHEAD_MS = 40
/** A playing transport whose position/host-time anchor moves by more than this between ticks was located. */
const MTC_LOCATE_JUMP_SEC = 0.05
/** A tick gap longer than this (busy main thread) re-locates instead of sending a burst of late quarter frames. */
const MTC_STALL_NS = 250e6

/**
 * MTC leader sender (main, control plane). Each tick turns the transport report into MtcLeader messages and queues them on
 * the chosen MIDI output (`midiOutputSystem`, due times on the service host clock). Play start, a locate or stop cancels
 * what is still queued and sends one full frame. Only an output already turned on in MIDI devices is used.
 */
export class MtcLeaderPump {
  private leader: MtcLeader | null = null
  private key = ''
  private outputId: string | null = null
  private playing = false
  /** Playing: timeline seconds minus host seconds (constant at speed 1). Stopped: the position. null = send a full frame. */
  private anchor: number | null = null
  private lastTickNs = 0
  private clock: { hostNs: number; localMs: number } | null = null
  private busy = false
  private sent = 0
  private refused = 0
  private error: string | null = null
  private readonly deps: MtcLeaderDeps
  constructor(deps: MtcLeaderDeps) { this.deps = deps }

  status(): MtcLeaderStatus {
    return { running: this.outputId !== null && this.error === null && this.playing, outputId: this.outputId, sent: this.sent, refused: this.refused, error: this.error }
  }

  /** One bounded round (timer, 20-50 ms). Overlapping calls are skipped. Never throws. */
  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const cfg = this.deps.config()
      if (!cfg.on || !cfg.outputId) { if (this.outputId) await this.halt(); return }
      const key = JSON.stringify([cfg.outputId, cfg.rate, cfg.startOffsetFrames])
      if (key !== this.key) {
        if (this.outputId && this.outputId !== cfg.outputId) await this.halt()
        this.key = key; this.outputId = cfg.outputId; this.leader = new MtcLeader(cfg.rate, cfg.startOffsetFrames)
        this.anchor = null; this.playing = false; this.clock = null
      }
      const leader = this.leader!
      if (!this.clock && !(await this.send(false, []))) return
      const tr = this.deps.transport()
      if (!tr || !(tr.sampleRate > 0)) return
      const now = this.hostNowNs()
      const base = tr.samplePosition / tr.sampleRate
      const posAt = (ns: number): number => (tr.playing ? base + (ns - tr.hostTimeNs) / 1e9 : base)
      const anchor = tr.playing ? base - tr.hostTimeNs / 1e9 : base
      const stalled = tr.playing && this.lastTickNs > 0 && now - this.lastTickNs > MTC_STALL_NS
      const located = this.anchor === null || tr.playing !== this.playing || stalled || Math.abs(anchor - this.anchor) > (tr.playing ? MTC_LOCATE_JUMP_SEC : 1e-6)
      this.lastTickNs = now
      const packets: Array<{ bytes: number[]; dueNs: number }> = []
      if (located) {
        packets.push({ bytes: leader.locate(posAt(now)).bytes, dueNs: Math.max(0, Math.round(now)) })
        if (!tr.playing) leader.stop()
      }
      this.playing = tr.playing; this.anchor = anchor
      if (tr.playing) for (const m of leader.advance(posAt(now + MTC_LOOKAHEAD_MS * 1e6))) {
        const due = tr.hostTimeNs + (m.atSec - leader.offsetSeconds - base) * 1e9
        packets.push({ bytes: m.bytes, dueNs: Math.max(0, Math.round(due)) })
      }
      if (packets.length === 0) return
      for (let i = 0; i < packets.length; i += MAX_MIDI_SYSTEM_PACKETS) {
        if (!(await this.send(located && i === 0, packets.slice(i, i + MAX_MIDI_SYSTEM_PACKETS)))) { this.anchor = null; return }
      }
    } finally { this.busy = false }
  }

  /** Cancels what is still queued and forgets the output (Off, output change, lock, quit). */
  async stop(): Promise<void> {
    await this.halt()
  }

  private async halt(): Promise<void> {
    const id = this.outputId
    this.outputId = null; this.key = ''; this.leader = null; this.anchor = null; this.playing = false; this.clock = null; this.lastTickNs = 0; this.error = null
    if (id) await this.send(true, [], id)
  }

  private hostNowNs(): number {
    const c = this.clock!
    return c.hostNs + (this.localMs() - c.localMs) * 1e6
  }

  private localMs(): number { return this.deps.nowMs ? this.deps.nowMs() : performance.now() }

  private async send(cancel: boolean, packets: Array<{ bytes: number[]; dueNs: number }>, deviceId = this.outputId): Promise<boolean> {
    if (!deviceId) return false
    let r: unknown
    try { r = await this.deps.request({ type: 'midiOutputSystem', deviceId, cancel, packets }) } catch { r = null }
    const env = (r && typeof r === 'object' ? r : {}) as { ok?: unknown; result?: unknown; error?: unknown }
    if (env.ok !== true) {
      const e = typeof env.error === 'string' ? env.error : ''
      if (deviceId === this.outputId) this.error = /not selected|not open/.test(e) ? 'Turn this output on in MIDI devices to send MTC.' : 'MTC could not be sent to this output.'
      return false
    }
    const p = parseMidiOutputSystemReply(env.result)
    if (!p) { this.error = 'MTC could not be sent to this output.'; return false }
    if (deviceId !== this.outputId) return true
    this.clock = { hostNs: p.nowHostNs, localMs: this.localMs() }
    this.sent = p.sent; this.refused = p.refused
    this.error = p.queued < packets.length ? 'Some MTC messages were refused (the output queue was full).' : null
    return true
  }
}
