/**
 * Note repeat and 16-levels pads (1.6.14). Pure TypeScript, Electron-free, never on the RT thread.
 *
 * Note repeat: while a pad/key is held, emit timed note-on/note-off events at a musical rate with
 * swing, gate and optional velocity follow. Scheduling uses host time (ms) derived from project BPM;
 * the audio engine is fed via a NoteSink from the UI/control plane (not from the audio callback).
 *
 * 16 levels: one base sound mapped across 16 pads by velocity, pitch offset or filter amount.
 *
 * Neutral names only. Patent-safe form: held-note retrigger at musical divisions + velocity/pitch
 * pad banks (pre-2010 hardware sampler conventions). No copied algorithms.
 */
import { TICKS_PER_QUARTER } from './timebase'
import type { NoteEvent, NoteSink } from './onScreenKeyboard'

/** Labs gate id (LABS_FLAGS row; default off). */
export const NOTE_REPEAT_LABS_ID = 'labs.noteRepeat' as const

/** Musical rate labels (neutral). */
export const NOTE_REPEAT_RATES = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'] as const
export type NoteRepeatRate = (typeof NOTE_REPEAT_RATES)[number]

export type SixteenLevelsMode = 'off' | 'velocity' | 'pitch' | 'filter'

export interface NoteRepeatSettings {
  enabled: boolean
  rate: NoteRepeatRate
  /** 0..100; delays every odd hit by this share of the step. */
  swing: number
  /** 1..100; note length as a share of the step. */
  gate: number
  /** When true, repeats use the held pad's velocity; otherwise a fixed velocity. */
  velocityFollow: boolean
  /** Fixed velocity when velocityFollow is false (1..127). */
  fixedVelocity: number
  /** 16-levels bank mode. */
  levels: SixteenLevelsMode
}

export const DEFAULT_NOTE_REPEAT: NoteRepeatSettings = {
  enabled: false,
  rate: '1/16',
  swing: 0,
  gate: 50,
  velocityFollow: true,
  fixedVelocity: 100,
  levels: 'off'
}

export const NOTE_REPEAT_PAD_COUNT = 16

/** Ticks per repeat step for a rate (relative to TICKS_PER_QUARTER). */
export function noteRepeatStepTicks(rate: NoteRepeatRate): number {
  switch (rate) {
    case '1/4':
      return TICKS_PER_QUARTER
    case '1/8':
      return TICKS_PER_QUARTER / 2
    case '1/8T':
      return TICKS_PER_QUARTER / 3
    case '1/16':
      return TICKS_PER_QUARTER / 4
    case '1/16T':
      return TICKS_PER_QUARTER / 6
    case '1/32':
      return TICKS_PER_QUARTER / 8
    default:
      return TICKS_PER_QUARTER / 4
  }
}

/** Step duration in milliseconds at `bpm`. */
export function noteRepeatStepMs(rate: NoteRepeatRate, bpm: number): number {
  const b = Number.isFinite(bpm) && bpm > 0 ? bpm : 120
  const ticks = noteRepeatStepTicks(rate)
  return (ticks / TICKS_PER_QUARTER) * (60_000 / b)
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n)

/** Sanitize settings from UI / JSON. Never throws. */
export function sanitizeNoteRepeat(raw: unknown): NoteRepeatSettings {
  const d = DEFAULT_NOTE_REPEAT
  if (typeof raw !== 'object' || raw === null) return { ...d }
  const o = raw as Record<string, unknown>
  const rate = (NOTE_REPEAT_RATES as readonly string[]).includes(String(o.rate)) ? (o.rate as NoteRepeatRate) : d.rate
  const swing = typeof o.swing === 'number' && Number.isFinite(o.swing) ? Math.min(100, Math.max(0, Math.round(o.swing))) : d.swing
  const gate = typeof o.gate === 'number' && Number.isFinite(o.gate) ? Math.min(100, Math.max(1, Math.round(o.gate))) : d.gate
  const fixedVelocity =
    isInt(o.fixedVelocity) && o.fixedVelocity >= 1 && o.fixedVelocity <= 127 ? o.fixedVelocity : d.fixedVelocity
  const levelsOk = o.levels === 'off' || o.levels === 'velocity' || o.levels === 'pitch' || o.levels === 'filter'
  return {
    enabled: o.enabled === true,
    rate,
    swing,
    gate,
    velocityFollow: o.velocityFollow !== false,
    fixedVelocity,
    levels: levelsOk ? (o.levels as SixteenLevelsMode) : d.levels
  }
}

/** Reason why stored settings are invalid, or null. */
export function noteRepeatProblem(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) return 'note repeat must be an object'
  const o = raw as Record<string, unknown>
  if (typeof o.enabled !== 'boolean') return 'note repeat enabled must be true or false'
  if (!(NOTE_REPEAT_RATES as readonly string[]).includes(String(o.rate))) return 'note repeat rate is unknown'
  if (typeof o.swing !== 'number' || !Number.isFinite(o.swing) || o.swing < 0 || o.swing > 100) return 'note repeat swing must be 0..100'
  if (typeof o.gate !== 'number' || !Number.isFinite(o.gate) || o.gate < 1 || o.gate > 100) return 'note repeat gate must be 1..100'
  if (typeof o.velocityFollow !== 'boolean') return 'note repeat velocity follow must be true or false'
  if (!isInt(o.fixedVelocity) || o.fixedVelocity < 1 || o.fixedVelocity > 127) return 'note repeat fixed velocity must be 1..127'
  if (o.levels !== 'off' && o.levels !== 'velocity' && o.levels !== 'pitch' && o.levels !== 'filter') {
    return 'note repeat 16-levels mode is unknown'
  }
  return null
}

export interface SixteenLevelsPad {
  index: number
  /** MIDI pitch to trigger (base ± offset when mode is pitch). */
  pitch: number
  /** Velocity 1..127. */
  velocity: number
  /** Filter amount 0..1 when mode is filter; else 0. */
  filter: number
}

/**
 * Map one base pitch across 16 pads.
 * - velocity: same pitch, velocities from ~8 to 127
 * - pitch: chromatic from base-0 up 15 semitones, fixed velocity
 * - filter: same pitch/velocity, filter 0..1 across pads
 */
export function sixteenLevelsPads(
  basePitch: number,
  mode: SixteenLevelsMode,
  fixedVelocity = 100
): SixteenLevelsPad[] {
  const pitch = Math.min(127, Math.max(0, Math.trunc(basePitch)))
  const vel = Math.min(127, Math.max(1, Math.trunc(fixedVelocity)))
  if (mode === 'off') {
    return Array.from({ length: NOTE_REPEAT_PAD_COUNT }, (_, i) => ({
      index: i,
      pitch,
      velocity: vel,
      filter: 0
    }))
  }
  return Array.from({ length: NOTE_REPEAT_PAD_COUNT }, (_, i) => {
    if (mode === 'velocity') {
      const v = Math.min(127, Math.max(1, Math.round(8 + (i * (127 - 8)) / (NOTE_REPEAT_PAD_COUNT - 1))))
      return { index: i, pitch, velocity: v, filter: 0 }
    }
    if (mode === 'pitch') {
      return { index: i, pitch: Math.min(127, pitch + i), velocity: vel, filter: 0 }
    }
    // filter
    return { index: i, pitch, velocity: vel, filter: i / (NOTE_REPEAT_PAD_COUNT - 1) }
  })
}

export interface NoteRepeatHit {
  /** Host time offset from hold start (ms). */
  atMs: number
  /** Gate length (ms). */
  durMs: number
  pitch: number
  velocity: number
}

/**
 * Plan hits while a note is held from 0..holdMs.
 * Odd hits (1-based index 1,3,5…) are delayed by swing% of the step.
 * Pure: no timers.
 */
export function planNoteRepeatHits(
  settings: NoteRepeatSettings,
  opts: { pitch: number; velocity: number; bpm: number; holdMs: number }
): NoteRepeatHit[] {
  const s = sanitizeNoteRepeat(settings)
  if (!s.enabled) return []
  const hold = Math.max(0, opts.holdMs)
  if (hold <= 0) return []
  const step = noteRepeatStepMs(s.rate, opts.bpm)
  if (!(step > 0)) return []
  const gateMs = Math.max(1, Math.floor((step * s.gate) / 100))
  const swingDelay = (step * s.swing) / 100
  const velocity = s.velocityFollow
    ? Math.min(127, Math.max(1, Math.trunc(opts.velocity)))
    : s.fixedVelocity
  const pitch = Math.min(127, Math.max(0, Math.trunc(opts.pitch)))
  const out: NoteRepeatHit[] = []
  let i = 0
  while (true) {
    const base = i * step
    const odd = i % 2 === 1
    const at = base + (odd ? swingDelay : 0)
    if (at >= hold) break
    const dur = Math.min(gateMs, Math.max(1, Math.floor(hold - at)))
    out.push({ atMs: at, durMs: dur, pitch, velocity })
    i++
    if (i > 10_000) break
  }
  return out
}

/**
 * Control-plane repeater: schedules note events on the host clock via setTimeout.
 * Never call from the audio thread. Cancel on note-off / dispose.
 */
export class NoteRepeatScheduler {
  private timers: ReturnType<typeof setTimeout>[] = []
  private active = false
  private heldPitch: number | null = null
  private readonly sink: NoteSink

  constructor(sink: NoteSink) {
    this.sink = sink
  }

  /** Start repeating while held. Cancels any previous run. */
  start(settings: NoteRepeatSettings, pitch: number, velocity: number, bpm: number): void {
    this.stop()
    const s = sanitizeNoteRepeat(settings)
    const p = Math.min(127, Math.max(0, Math.trunc(pitch)))
    const vel = s.velocityFollow
      ? Math.min(127, Math.max(1, Math.trunc(velocity)))
      : s.fixedVelocity
    this.heldPitch = p
    this.active = true
    if (!s.enabled) {
      this.sink({ kind: 'noteOn', pitch: p, velocity: vel })
      return
    }
    const step = noteRepeatStepMs(s.rate, bpm)
    const gateMs = Math.max(1, Math.floor((step * s.gate) / 100))
    const swingDelay = (step * s.swing) / 100
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
    let i = 0
    const schedule = (): void => {
      if (!this.active) return
      const at = i * step + (i % 2 === 1 ? swingDelay : 0)
      const wait = Math.max(0, t0 + at - (typeof performance !== 'undefined' ? performance.now() : Date.now()))
      const onTimer = setTimeout(() => {
        if (!this.active) return
        this.sink({ kind: 'noteOn', pitch: p, velocity: vel })
        const offTimer = setTimeout(() => {
          if (this.active) this.sink({ kind: 'noteOff', pitch: p, velocity: 0 })
        }, gateMs)
        this.timers.push(offTimer)
        i++
        schedule()
      }, wait)
      this.timers.push(onTimer)
    }
    schedule()
  }

  /** Release: stop scheduling and send note-off for the held pitch. */
  stop(): void {
    const p = this.heldPitch
    this.active = false
    for (const t of this.timers) clearTimeout(t)
    this.timers = []
    if (p !== null) {
      this.sink({ kind: 'noteOff', pitch: p, velocity: 0 })
      this.heldPitch = null
    }
  }

  dispose(): void {
    this.stop()
  }
}

/** Apply 16-levels mapping to a pad press (index 0..15). */
export function mapPadThroughLevels(
  padIndex: number,
  basePitch: number,
  settings: NoteRepeatSettings
): { pitch: number; velocity: number; filter: number } {
  const s = sanitizeNoteRepeat(settings)
  const pads = sixteenLevelsPads(basePitch, s.levels, s.fixedVelocity)
  const i = Math.min(NOTE_REPEAT_PAD_COUNT - 1, Math.max(0, Math.trunc(padIndex)))
  const pad = pads[i]!
  return { pitch: pad.pitch, velocity: pad.velocity, filter: pad.filter }
}

/**
 * Which path emits repeats for a held pad (R14xbb). Exactly one of engine / host-timer while repeat is on;
 * passthrough when repeat is off (single note-on / note-off).
 */
export type NoteRepeatEmitPath = 'engine' | 'host-timer' | 'passthrough'

export function noteRepeatEmitPath(settings: NoteRepeatSettings, enginePathActive: boolean): NoteRepeatEmitPath {
  const s = sanitizeNoteRepeat(settings)
  if (!s.enabled) return 'passthrough'
  return enginePathActive ? 'engine' : 'host-timer'
}

/**
 * Renderer → main body of `audio:noteRepeat:set`. The renderer names the selected track by id only; main maps it to the
 * running instrument host's own wire track (`resolveNoteRepeatBody`), because only the host knows which tracks it plays
 * (tracks with MIDI clips that are not muted). Labs off or no selected track forces enabled false.
 */
export interface NoteRepeatSetBody {
  enabled: boolean
  /** Project track id of the selected MIDI/instrument/drum track; '' when none. */
  trackId: string
  rate: NoteRepeatRate
  /** Percent 0..100. */
  swing: number
  /** Percent of a step 1..100. */
  gate: number
  velocityFollow: boolean
  /** MIDI velocity 1..127. */
  fixedVelocity: number
  /** Beats per minute 1..999. */
  bpm: number
}

export function noteRepeatSetPayload(
  settings: NoteRepeatSettings,
  opts: { labsOn: boolean; trackId: string | null | undefined; bpm: number }
): NoteRepeatSetBody {
  const s = sanitizeNoteRepeat(settings)
  const bpm = Number.isFinite(opts.bpm) && opts.bpm >= 1 && opts.bpm <= 999 ? opts.bpm : 120
  const trackId = typeof opts.trackId === 'string' ? opts.trackId : ''
  const enabled = opts.labsOn && s.enabled && trackId !== ''
  return {
    enabled,
    trackId: enabled ? trackId : '',
    rate: s.rate,
    swing: s.swing,
    gate: s.gate,
    velocityFollow: s.velocityFollow,
    fixedVelocity: s.fixedVelocity,
    bpm
  }
}

/**
 * Main side: turn a renderer `NoteRepeatSetBody` into the `noteRepeatSet` wire fields (without type/id, which the caller
 * sets LAST so a body can never pick the validator). `wireOf` is the running host's own track lookup (0 = not hosted);
 * a track the host does not play turns repeat off, so the renderer falls back to its own timer. The result still goes
 * through `validateRequest` before it is sent.
 */
export function noteRepeatWireFields(
  body: Record<string, unknown>,
  wireOf: (trackId: string) => number
): { ok: true; fields: Record<string, unknown> } | { ok: false; error: string } {
  const trackId = body['trackId']
  if (typeof trackId !== 'string' || trackId.length > 256 || typeof body['enabled'] !== 'boolean') {
    return { ok: false, error: 'invalid note repeat settings' }
  }
  const rest: Record<string, unknown> = { ...body }
  delete rest['trackId']
  delete rest['type']
  delete rest['id']
  const wire = trackId ? wireOf(trackId) : 0
  const on = body['enabled'] === true && Number.isSafeInteger(wire) && wire > 0
  return { ok: true, fields: { ...rest, enabled: on, track: on ? wire : 0 } }
}

/** Re-export NoteEvent type for store consumers. */
export type { NoteEvent }
