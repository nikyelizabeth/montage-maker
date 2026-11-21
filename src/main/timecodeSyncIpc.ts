/**
 * ST6c cp1: registration of timecode sync in main. Settings are per profile (app storage, never a project). The pumps
 * (TimecodeSyncPump for LTC + chase, MidiSyncPump for MTC input with onMtc -> the chase: one consumer of the MIDI sync
 * queue) run on a 25 ms timer only while sync is active (source not Off, or a leader on) AND an audio service is already
 * running: this module never starts the service (video-only projects stay service-free). Going inactive, locking or
 * signing out sends `ltcSet {reader:false, leader:false}`, stops the MIDI sync queue and cancels queued MTC (MtcLeaderPump
 * sends MTC to the chosen MIDI output while "Send MTC" is on). Electron-free: every dependency
 * is injected so a fake service can drive it.
 */
import { MidiSyncPump } from './midiSyncPump'
import { MidiClockChase } from '../shared/music/clockChase'
import { MidiClockLeaderPump, type MidiClockLeaderStatus } from './midiClockLeaderPump'
import type { TempoMap } from '../shared/music/timebase'
import { MtcLeaderPump, TimecodeSyncPump, type MtcLeaderStatus, type TimecodeSyncStatus, type TimecodeSyncStep, type TransportSnapshot } from './timecodeSyncPump'
import { loadTimecodeSyncSettings, timecodeSyncActive, validateTimecodeSyncSettings, DEFAULT_TIMECODE_SYNC_SETTINGS, type TimecodeSyncSettings } from '../shared/timecodeSyncSettings'
import type { ChaseTransportView } from '../shared/pictureOutputChase'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

export interface TimecodeSyncService { request(message: Record<string, unknown>): Promise<unknown> }

export interface TimecodeSyncIpcDeps {
  enabled(): boolean
  /** False while the profile is locked or in a decoy: pumps stop, the cached settings are forgotten. */
  unlocked(): boolean
  storage: { read(): Promise<unknown>; write(v: unknown): Promise<void> }
  /** The running audio service or null. Status only: never creates it. */
  service(): TimecodeSyncService | null
  transport(): TransportSnapshot | null
  /** The project tempo map for the MIDI Clock leader (null without a music section). Optional: absent = no clock output. */
  tempoMap?(): TempoMap | null
  /** One chase step for the window that owns the transport (cp2), with the transport sample rate for locate. */
  apply(step: TimecodeSyncStep & { sampleRate: number }): void
  intervalMs?: number
}

export interface TimecodeSyncPublicStatus extends TimecodeSyncStatus { running: boolean; serviceRunning: boolean; mtcActive: boolean; loopback: boolean; mtcSend: MtcLeaderStatus; clockSend: MidiClockLeaderStatus }

const OFF_STATUS: TimecodeSyncPublicStatus = {
  source: 'off', state: 'idle', timecode: null, driftPpm: 0, decoded: 0, errors: 0, dropouts: 0, dropped: 0, leaderRunning: false, leaderTimecode: null,
  running: false, serviceRunning: false, mtcActive: false, loopback: false, mtcSend: { running: false, outputId: null, sent: 0, refused: 0, error: null },
  clockSend: { running: false, outputId: null, sent: 0, refused: 0, error: null },
}

type Pumps = { timecode: TimecodeSyncPump; midi: MidiSyncPump; mtc: MtcLeaderPump; clock: MidiClockLeaderPump }

export interface TimecodeSyncHandle {
  stop(): Promise<void>
  /** Test/diagnostics hook: the current pumps (null while no service). */
  pumps(): Pumps | null
  /**
   * Chase view for picture output (consumer only). Null when sync is off, unlocked, or Follow source is Off
   * (leader-only: picture stays on local audio-master transport).
   */
  chaseView(): ChaseTransportView | null
}

export function registerTimecodeSyncIpc(handle: Handle, deps: TimecodeSyncIpcDeps): TimecodeSyncHandle {
  const defaults = (): TimecodeSyncSettings => ({ ...DEFAULT_TIMECODE_SYNC_SETTINGS, chase: { ...DEFAULT_TIMECODE_SYNC_SETTINGS.chase } })
  let settings = defaults()
  let notice: string | undefined
  let loaded = false
  let loading: Promise<void> | null = null
  const load = (): Promise<void> => (loading ??= deps.storage.read().catch(() => null).then(v => { const r = loadTimecodeSyncSettings(v); settings = r.settings; notice = r.notice; loaded = true }).finally(() => { loading = null }))

  let svc: TimecodeSyncService | null = null
  let pumps: Pumps | null = null
  let running = false
  let stopping: Promise<void> | null = null
  /** Diagnostics loopback self-test; ends whenever sync stops (inactive, lock, quit). */
  let loopback = false
  /** Last chase step applied to the transport owner (picture output reads this; never a second policy). */
  let lastChase: ChaseTransportView | null = null

  const makePumps = (s: TimecodeSyncService) => {
    // The audio service answers with an AudioReply envelope ({type:'reply', ok, result}); the pumps parse the result.
    const request = async (m: Record<string, unknown>): Promise<unknown> => {
      const r = await s.request(m)
      if (r && typeof r === 'object' && (r as { type?: unknown }).type === 'reply') return (r as { ok?: boolean }).ok === true ? (r as { result?: unknown }).result : null
      return r
    }
    const timecode = new TimecodeSyncPump({
      request,
      config: () => settings,
      transport: () => deps.transport(),
      loopback: () => loopback,
      apply: (step) => {
        lastChase = step.state === 'idle' ? null : { state: step.state, targetSec: step.targetSec }
        try {
          deps.apply({ ...step, sampleRate: deps.transport()?.sampleRate ?? 0 })
        } catch {
          /* a failing window never blocks the pump */
        }
      }
    })
    const midi = new MidiSyncPump({
      request,
      config: () => {
        // One MIDI input per pump: MTC wins when both are on; MIDI Clock rides the same port only if it is the same device.
        const mtcOn = settings.source === 'mtc' && !!settings.mtcInputId
        const clockOn = settings.clockFollower && !!settings.clockInputId
        if (mtcOn) return { mode: 'follower' as const, inputId: settings.mtcInputId, mtc: true, clock: clockOn && settings.clockInputId === settings.mtcInputId }
        if (clockOn) return { mode: 'follower' as const, inputId: settings.clockInputId, mtc: false, clock: true }
        return { mode: 'off' as const, inputId: null, mtc: true, clock: false }
      },
      onMtc: (tc, t) => timecode.observeMtc(tc, t),
    })
    // The MTC sender reads the raw reply envelope itself (it reports the service's refusal reason).
    const mtc = new MtcLeaderPump({
      request: m => s.request(m),
      config: () => ({ on: settings.mtcLeader, outputId: settings.mtcOutputId, rate: settings.chase.rate, startOffsetFrames: settings.chase.startOffsetFrames }),
      transport: () => deps.transport(),
    })
    // ST6a: MIDI Clock leader, same output path as MTC (midiOutputSystem on the service host clock).
    const clock = new MidiClockLeaderPump({
      request: m => s.request(m),
      config: () => ({ on: settings.clockLeader, outputId: settings.clockOutputId }),
      transport: () => deps.transport(),
      tempoMap: () => deps.tempoMap?.() ?? null,
    })
    return { timecode, midi, mtc, clock }
  }

  /** ST6a (c): MIDI Clock follower -> transport, through the same apply path as the timecode chase. MTC/LTC win when chosen. */
  const clockChase = new MidiClockChase()
  const chaseClock = (p: Pumps): void => {
    if (settings.source !== 'off' || !settings.clockFollower || !settings.clockInputId) { clockChase.reset(); return }
    const tr = deps.transport()
    if (!tr || !(tr.sampleRate > 0)) return
    const now = p.midi.status().lastPullNowSeconds
    if (!(now > 0)) return
    const positionSec = tr.samplePosition / tr.sampleRate + (tr.playing ? Math.max(0, now - tr.hostTimeNs / 1e9) : 0)
    const step = clockChase.update(now, { enabled: p.midi.status().active, running: p.midi.clock.isRunning, beatAt: t => p.midi.clock.beatAt(t) }, { playing: tr.playing, positionSec }, deps.tempoMap?.() ?? null)
    lastChase = step.state === 'idle' ? null : { state: step.state, targetSec: step.targetSec }
    if (step.command.kind === 'none') return
    try { deps.apply({ ...step, timecode: null, sampleRate: tr.sampleRate }) } catch { /* a failing window never blocks the pump */ }
  }

  /** Reader + leader off and the MIDI sync queue stopped (inactive, lock, sign-out, quit). */
  const halt = (): Promise<void> => {
    loopback = false
    lastChase = null
    clockChase.reset()
    if (!running || !pumps) { running = false; return stopping ?? Promise.resolve() }
    running = false
    const p = pumps
    stopping = Promise.all([p.timecode.stop(), p.midi.stop(), p.mtc.stop(), p.clock.stop()]).then(() => undefined, () => undefined).finally(() => { stopping = null })
    return stopping
  }

  const tick = (): void => {
    if (!deps.enabled()) return
    if (!deps.unlocked()) {
      if (loaded) { settings = defaults(); notice = undefined; loaded = false }
      void halt()
      return
    }
    if (!loaded) { void load(); return }
    const s = deps.service()
    if (s !== svc) { running = false; svc = s; pumps = s ? makePumps(s) : null } // a new service starts clean (nothing applied yet)
    if (!pumps) return
    if (!timecodeSyncActive(settings)) { void halt(); return }
    if (stopping) return
    running = true
    void pumps.midi.tick().then(() => { if (pumps) chaseClock(pumps) })
    void pumps.timecode.tick()
    void pumps.mtc.tick()
    void pumps.clock.tick()
  }
  const timer = setInterval(tick, deps.intervalMs ?? 25)
  timer.unref?.()

  const available = (): boolean => deps.enabled() && deps.unlocked()

  handle('timecodeSync:get', async () => {
    if (!available()) return { settings: defaults() }
    if (!loaded) await load()
    return { settings, notice }
  })
  handle('timecodeSync:set', async (_e, value: unknown) => {
    if (!available()) return { ok: false, error: 'Timecode sync is not available right now.' }
    const clean = validateTimecodeSyncSettings(value)
    if (!clean) return { ok: false, error: 'The timecode sync settings are not valid.' }
    try { await deps.storage.write(clean) } catch { return { ok: false, error: 'The timecode sync settings could not be saved.' } }
    settings = clean; notice = undefined; loaded = true
    return { ok: true, settings }
  })
  handle('timecodeSync:status', (): TimecodeSyncPublicStatus => {
    if (!available() || !pumps) return { ...OFF_STATUS, source: available() ? settings.source : 'off' }
    return { ...pumps.timecode.status(), running, serviceRunning: svc !== null, mtcActive: pumps.midi.status().active, loopback, mtcSend: pumps.mtc.status(), clockSend: pumps.clock.status() }
  })
  // Diagnostics: "Test loopback" (the reader decodes the leader's own signal inside the service; needs source LTC + leader on).
  handle('timecodeSync:loopback', (_e, on: unknown) => {
    if (!available()) return { ok: false, error: 'Timecode sync is not available right now.' }
    if (on === true && !(settings.source === 'ltc' && settings.leader)) return { ok: false, error: 'Turn on the leader and choose LTC as the source to test the loopback.' }
    if (on === true && !svc) return { ok: false, error: 'Start the audio engine first (open Music and press Play once).' }
    loopback = on === true
    return { ok: true, loopback }
  })

  return {
    stop: async () => { clearInterval(timer); await halt() },
    pumps: () => pumps,
    chaseView: () => {
      if (!available() || !running || settings.source === 'off') return null
      return lastChase
    }
  }
}
