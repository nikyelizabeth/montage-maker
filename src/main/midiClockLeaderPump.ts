/**
 * ST6a cp3: MIDI Clock leader sender (main, control plane). Each tick turns the transport report into Start/Continue/Stop,
 * Song Position Pointer and 24 ppqn clock messages queued on the chosen MIDI output (`midiOutputSystem`, due times on the
 * service host clock, so IPC timing never becomes clock jitter). Clock times come from the project tempo map (a tempo change
 * moves later pulses exactly; phase stays continuous). Electron-free: every dependency is injected. The audio thread is not
 * involved; only an output already turned on in MIDI devices is used. Off by default.
 */
import { MIDI_CLOCK, MIDI_CONTINUE, MIDI_SPP, MIDI_START, MIDI_STOP, PPQN, TICKS_PER_SPP } from '../shared/music/midiSync'
import { TICKS_PER_QUARTER, type TempoMap } from '../shared/music/timebase'
import { MAX_MIDI_SYSTEM_PACKETS, parseMidiOutputSystemReply } from '../shared/audioProtocol'
import type { TransportSnapshot } from './timecodeSyncPump'

export const CLOCK_LOOKAHEAD_MS = 40
const CLOCK_LOCATE_JUMP_SEC = 0.05
const CLOCK_STALL_NS = 250e6
/** Timeline ticks per MIDI clock pulse (480 / 24) and per Song Position Pointer unit (a 16th note). */
const TICKS_PER_PULSE = TICKS_PER_QUARTER / PPQN
const TICKS_PER_SIXTEENTH = TICKS_PER_PULSE * TICKS_PER_SPP

export interface MidiClockLeaderConfig { on: boolean; outputId: string | null }
export interface MidiClockLeaderStatus { running: boolean; outputId: string | null; sent: number; refused: number; error: string | null }
export interface MidiClockLeaderDeps {
  request(message: Record<string, unknown>): Promise<unknown>
  config(): MidiClockLeaderConfig
  transport(): TransportSnapshot | null
  /** The project tempo map (main's copy); null while there is no music section. */
  tempoMap(): TempoMap | null
  nowMs?(): number
}

type Packet = { bytes: number[]; dueNs: number }

/** Pure: the Start/Continue preamble for a play start or locate at `sample`. SPP is the 16th at or before the position; Continue
 *  (or Start at 0) is due at the next 16th boundary so the follower and the pulses agree on where the beat grid is. */
export function clockPreamble(tempo: TempoMap, sample: number): { spp: number[]; startTick: number; first: number } {
  const ticks = tempo.samplesToTicks(Math.max(0, sample))
  const sixteenth = Math.floor(ticks / TICKS_PER_SIXTEENTH + 1e-9)
  const exact = Math.abs(ticks - sixteenth * TICKS_PER_SIXTEENTH) < 1e-6
  const at = exact ? sixteenth : sixteenth + 1
  const s = Math.min(0x3fff, at)
  return { spp: [MIDI_SPP, s & 0x7f, (s >> 7) & 0x7f], startTick: at * TICKS_PER_SIXTEENTH, first: at * TICKS_PER_SPP }
}

export class MidiClockLeaderPump {
  private outputId: string | null = null
  private playing = false
  private anchor: number | null = null
  private nextPulse = 0
  private lastTickNs = 0
  private clock: { hostNs: number; localMs: number } | null = null
  private busy = false
  private sent = 0
  private refused = 0
  private error: string | null = null
  private readonly deps: MidiClockLeaderDeps
  constructor(deps: MidiClockLeaderDeps) { this.deps = deps }

  status(): MidiClockLeaderStatus {
    return { running: this.outputId !== null && this.error === null && this.playing, outputId: this.outputId, sent: this.sent, refused: this.refused, error: this.error }
  }

  async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const cfg = this.deps.config()
      if (!cfg.on || !cfg.outputId) { if (this.outputId) await this.halt(); return }
      if (cfg.outputId !== this.outputId) {
        if (this.outputId) await this.halt()
        this.outputId = cfg.outputId; this.anchor = null; this.playing = false; this.clock = null
      }
      if (!this.clock && !(await this.send(false, []))) return
      const tr = this.deps.transport()
      const tempo = this.deps.tempoMap()
      if (!tr || !tempo || !(tr.sampleRate > 0)) return
      const sr = tr.sampleRate
      const now = this.hostNowNs()
      const sampleAt = (ns: number): number => (tr.playing ? tr.samplePosition + ((ns - tr.hostTimeNs) / 1e9) * sr : tr.samplePosition)
      const dueOf = (sample: number): number => Math.max(0, Math.round(tr.hostTimeNs + ((sample - tr.samplePosition) / sr) * 1e9))
      const anchor = tr.playing ? tr.samplePosition / sr - tr.hostTimeNs / 1e9 : tr.samplePosition / sr
      const stalled = tr.playing && this.lastTickNs > 0 && now - this.lastTickNs > CLOCK_STALL_NS
      const wasPlaying = this.playing
      const located = this.anchor === null || tr.playing !== wasPlaying || stalled || Math.abs(anchor - this.anchor) > (tr.playing ? CLOCK_LOCATE_JUMP_SEC : 1e-6)
      this.lastTickNs = now
      this.playing = tr.playing; this.anchor = anchor
      const packets: Packet[] = []
      let cancel = false
      if (located) {
        cancel = true
        if (!tr.playing) {
          if (wasPlaying) packets.push({ bytes: [MIDI_STOP], dueNs: Math.round(now) })
          this.nextPulse = 0
        } else {
          const p = clockPreamble(tempo, sampleAt(now))
          const startSample = tempo.ticksToSamplesExact(p.startTick)
          if (p.first === 0) packets.push({ bytes: [MIDI_START], dueNs: dueOf(startSample) })
          else {
            packets.push({ bytes: p.spp, dueNs: Math.round(now) })
            packets.push({ bytes: [MIDI_CONTINUE], dueNs: dueOf(startSample) })
          }
          this.nextPulse = p.first
        }
      }
      if (tr.playing) {
        const until = sampleAt(now + CLOCK_LOOKAHEAD_MS * 1e6)
        for (let guard = 0; guard < 4096; guard++) {
          const s = tempo.ticksToSamplesExact(this.nextPulse * TICKS_PER_PULSE)
          if (s > until) break
          packets.push({ bytes: [MIDI_CLOCK], dueNs: dueOf(s) })
          this.nextPulse++
        }
      }
      if (packets.length === 0 && !cancel) return
      if (packets.length === 0) { await this.send(true, []); return }
      for (let i = 0; i < packets.length; i += MAX_MIDI_SYSTEM_PACKETS) {
        if (!(await this.send(cancel && i === 0, packets.slice(i, i + MAX_MIDI_SYSTEM_PACKETS)))) { this.anchor = null; return }
      }
    } finally { this.busy = false }
  }

  async stop(): Promise<void> { await this.halt() }

  private async halt(): Promise<void> {
    const id = this.outputId
    const wasPlaying = this.playing
    this.outputId = null; this.anchor = null; this.playing = false; this.clock = null; this.lastTickNs = 0; this.error = null; this.nextPulse = 0
    // Cancel what is queued; a follower that was running gets a Stop so it does not run on without clock.
    if (id) await this.send(true, wasPlaying ? [{ bytes: [MIDI_STOP], dueNs: 0 }] : [], id)
  }

  private hostNowNs(): number {
    const c = this.clock!
    return c.hostNs + (this.localMs() - c.localMs) * 1e6
  }
  private localMs(): number { return this.deps.nowMs ? this.deps.nowMs() : performance.now() }

  private async send(cancel: boolean, packets: Packet[], deviceId = this.outputId): Promise<boolean> {
    if (!deviceId) return false
    let r: unknown
    try { r = await this.deps.request({ type: 'midiOutputSystem', deviceId, cancel, packets }) } catch { r = null }
    const env = (r && typeof r === 'object' ? r : {}) as { ok?: unknown; result?: unknown; error?: unknown }
    if (env.ok !== true) {
      const e = typeof env.error === 'string' ? env.error : ''
      if (deviceId === this.outputId) this.error = /not selected|not open/.test(e) ? 'Turn this output on in MIDI devices to send MIDI clock.' : 'MIDI clock could not be sent to this output.'
      return false
    }
    const p = parseMidiOutputSystemReply(env.result)
    if (!p) { this.error = 'MIDI clock could not be sent to this output.'; return false }
    if (deviceId !== this.outputId) return true
    this.clock = { hostNs: p.nowHostNs, localMs: this.localMs() }
    this.sent = p.sent; this.refused = p.refused
    this.error = p.queued < packets.length ? 'Some MIDI clock messages were refused (the output queue was full).' : null
    return true
  }
}
