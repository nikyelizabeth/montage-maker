/**
 * ST6a cp2: follower-side MIDI sync pump. While sync is in Follower mode with a chosen input, main enables the native sync queue
 * (midiSyncSet), drains it (midiSyncPull), converts the native host timestamps to seconds and feeds MidiClockFollower /
 * MtcFollower. Electron-free: every dependency is injected. The audio thread is never involved (the queue is filled by the MIDI
 * callback; this pump only reads it). Sync is Off by default; Off or a different input stops the queue again.
 */
import { MidiClockFollower, MtcFollower, type Timecode } from '../shared/music/midiSync'
import { parseMidiSyncPull } from '../shared/midiSyncPull'

export interface MidiSyncFollowerConfig { mode: 'off' | 'follower'; inputId: string | null; mtc: boolean; clock: boolean }

export interface MidiSyncPumpDeps {
  request(message: Record<string, unknown>): Promise<unknown>
  config(): MidiSyncFollowerConfig
  /** ST6b: each completed MTC quarter-frame set (timecode valid at host time t, seconds) for the timecode chase. */
  onMtc?(tc: Timecode & { dir: 1 | -1 }, t: number): void
}

export interface MidiSyncStatus { active: boolean; inputId: string | null; accepted: number; dropped: number; lastPullNowSeconds: number }

export class MidiSyncPump {
  readonly clock = new MidiClockFollower()
  readonly mtc = new MtcFollower()
  private active: string | null = null
  private busy = false
  private accepted = 0
  private dropped = 0
  private nowSeconds = 0
  private readonly deps: MidiSyncPumpDeps
  constructor(deps: MidiSyncPumpDeps) { this.deps = deps }

  status(): MidiSyncStatus { return { active: this.active !== null, inputId: this.active, accepted: this.accepted, dropped: this.dropped, lastPullNowSeconds: this.nowSeconds } }

  /** One bounded read round. Safe from a timer: overlapping calls are skipped. Never throws. */
  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const cfg = this.deps.config()
      const want = cfg.mode === 'follower' && cfg.inputId ? cfg.inputId : null
      if (this.active && this.active !== want) await this.stop()
      this.clock.setEnabled(want !== null && cfg.clock)
      this.mtc.setEnabled(want !== null && cfg.mtc)
      if (!want) return
      if (!this.active) {
        const reply = await this.safe({ type: 'midiSyncSet', deviceId: want, on: true })
        if (!parseMidiSyncPull(reply)?.enabled) return
        this.active = want
      }
      const pull = parseMidiSyncPull(await this.safe({ type: 'midiSyncPull', deviceId: want }))
      if (!pull) return
      this.accepted = pull.accepted; this.dropped = pull.dropped; this.nowSeconds = pull.nowHostNs / 1e9
      for (const p of pull.packets) {
        const t = p.receivedHostNs / 1e9
        this.clock.onMessage(p.data, t)
        const sets = this.mtc.decoder.completed
        this.mtc.onMessage(p.data, t)
        const last = this.mtc.decoder.last
        if (this.deps.onMtc && last && this.mtc.decoder.completed !== sets) this.deps.onMtc(last, t)
      }
    } finally { this.busy = false }
  }

  /** Stops the native queue and the followers (mode Off, input change, sign-out, shutdown). */
  async stop(): Promise<void> {
    const id = this.active
    this.active = null
    this.clock.setEnabled(false); this.mtc.setEnabled(false)
    if (id) await this.safe({ type: 'midiSyncSet', deviceId: id, on: false })
  }

  private async safe(message: Record<string, unknown>): Promise<unknown> {
    try { return await this.deps.request(message) } catch { return null }
  }
}
