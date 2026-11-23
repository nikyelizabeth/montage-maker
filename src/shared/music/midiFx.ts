/**
 * MX-midi-fx: MIDI FX device chain (note echo, chord generator, randomizer, velocity curve, note length) kept on
 * `track.midiFx` beside (never inside) `instrument`. Pure TypeScript, Electron-free.
 *
 * `planMidiFx` is control / test / export ONLY. It never runs on the audio callback: a live path reads a POD snapshot
 * (see `compileMidiFxSnapshot`) and writes the existing MidiQueue. Note repeat / arp stays in `noteRepeat.ts`; the
 * chain only REFERENCES it (`noteRepeat` device), it never forks a second arp. Groove/quantize stay in `noteTransforms`.
 * MIDI FX are playback transforms: never baked into clip notes or protected media. Unknown device kinds round-trip
 * and bypass. Random uses the shared Mulberry32 (`seededRandom`); same seed = same result.
 */
import { seededRandom } from './noteTransforms'

/** Hard caps: chord x echo x repeat can never overrun a block or a hostile project. */
export const MIDI_FX_CAPS = { devices: 8, chordNotes: 8, echoRepeats: 16, outputNotes: 4096 } as const

export const CHORD_QUALITIES = ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4', 'maj7', 'min7', 'dom7'] as const
export type ChordQuality = (typeof CHORD_QUALITIES)[number]
/** Semitone offsets above the played note (the played note itself is always kept). */
export const CHORD_INTERVALS: Record<ChordQuality, readonly number[]> = {
  major: [4, 7],
  minor: [3, 7],
  dim: [3, 6],
  aug: [4, 8],
  sus2: [2, 7],
  sus4: [5, 7],
  maj7: [4, 7, 11],
  min7: [3, 7, 10],
  dom7: [4, 7, 10]
}

export const VELOCITY_CURVES = ['linear', 'soft', 'hard', 'fixed'] as const
export type VelocityCurveKind = (typeof VELOCITY_CURVES)[number]

interface DeviceBase {
  id: string
  /** true = bypassed (kept in the chain, does nothing). */
  bypass?: boolean
}
export interface NoteEchoDevice extends DeviceBase {
  kind: 'noteEcho'
  /** 1..16 repeats after the original. */
  repeats: number
  /** Ticks between repeats (1..TICKS). */
  spacingTicks: number
  /** 0..100: each repeat's velocity is the previous one times this percent. */
  feedback: number
}
export interface ChordGenDevice extends DeviceBase {
  kind: 'chordGen'
  quality: ChordQuality
  /** Extra octave-doubled root (-1 below, 0 none, 1 above). */
  octave: -1 | 0 | 1
}
export interface RandomizerDevice extends DeviceBase {
  kind: 'randomizer'
  seed: number
  /** 0..100 percent of notes affected. */
  chance: number
  /** Max +/- semitones (0..24), velocity (0..64) and tick (0..480) variation. */
  pitchRange: number
  velocityRange: number
  timingTicks: number
}
export interface VelocityCurveDevice extends DeviceBase {
  kind: 'velocityCurve'
  curve: VelocityCurveKind
  /** Used by `fixed` (1..127). */
  fixed: number
}
export interface NoteLengthDevice extends DeviceBase {
  kind: 'noteLength'
  /** 'scale' multiplies duration by percent/100; 'set' sets a fixed tick length. */
  mode: 'scale' | 'set'
  /** scale: 10..400 percent. set: 1..tick length. */
  value: number
}
/** Reference to the existing note-repeat/arp path: not planned here (it is emitted by noteRepeat.ts / engine). */
export interface NoteRepeatRefDevice extends DeviceBase {
  kind: 'noteRepeat'
}
export type MidiFxDevice = NoteEchoDevice | ChordGenDevice | RandomizerDevice | VelocityCurveDevice | NoteLengthDevice | NoteRepeatRefDevice
export const MIDI_FX_KINDS = ['noteEcho', 'chordGen', 'randomizer', 'velocityCurve', 'noteLength', 'noteRepeat'] as const

export interface MidiFxChain {
  devices: Array<MidiFxDevice | (DeviceBase & { kind: string; [k: string]: unknown })>
  [k: string]: unknown
}

export interface FxNote {
  tick: number
  durTicks: number
  pitch: number
  velocity: number
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
const inRange = (v: unknown, lo: number, hi: number): v is number => isInt(v) && v >= lo && v <= hi
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

/** Why a device is invalid, or null. Unknown kinds are VALID (kept, bypassed). */
export function midiFxDeviceProblem(d: unknown): string | null {
  if (!isObj(d)) return 'midi fx device must be an object'
  if (typeof d.id !== 'string' || d.id === '' || d.id.length > 64) return 'midi fx device id missing'
  if (d.bypass !== undefined && typeof d.bypass !== 'boolean') return 'midi fx bypass must be true or false'
  switch (d.kind) {
    case 'noteEcho':
      if (!inRange(d.repeats, 1, MIDI_FX_CAPS.echoRepeats)) return `note echo repeats must be 1..${MIDI_FX_CAPS.echoRepeats}`
      if (!inRange(d.spacingTicks, 1, 7680)) return 'note echo spacing must be 1..7680 ticks'
      if (!inRange(d.feedback, 0, 100)) return 'note echo feedback must be 0..100'
      return null
    case 'chordGen':
      if (!(CHORD_QUALITIES as readonly unknown[]).includes(d.quality)) return 'chord quality is unknown'
      if (d.octave !== -1 && d.octave !== 0 && d.octave !== 1) return 'chord octave must be -1, 0 or 1'
      return null
    case 'randomizer':
      if (!inRange(d.seed, 0, 0xffffffff)) return 'randomizer seed must be 0..4294967295'
      if (!inRange(d.chance, 0, 100)) return 'randomizer chance must be 0..100'
      if (!inRange(d.pitchRange, 0, 24)) return 'randomizer pitch range must be 0..24'
      if (!inRange(d.velocityRange, 0, 64)) return 'randomizer velocity range must be 0..64'
      if (!inRange(d.timingTicks, 0, 480)) return 'randomizer timing must be 0..480 ticks'
      return null
    case 'velocityCurve':
      if (!(VELOCITY_CURVES as readonly unknown[]).includes(d.curve)) return 'velocity curve is unknown'
      if (!inRange(d.fixed, 1, 127)) return 'velocity curve fixed value must be 1..127'
      return null
    case 'noteLength':
      if (d.mode !== 'scale' && d.mode !== 'set') return 'note length mode must be scale or set'
      if (d.mode === 'scale' ? !inRange(d.value, 10, 400) : !inRange(d.value, 1, 76800)) return 'note length value out of range'
      return null
    case 'noteRepeat':
      return null
    default:
      return typeof d.kind === 'string' && d.kind !== '' ? null : 'midi fx device kind missing'
  }
}

/** Why a stored chain is invalid, or null. */
export function midiFxProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'midi fx must be an object'
  if (!Array.isArray(raw.devices)) return 'midi fx devices must be a list'
  if (raw.devices.length > MIDI_FX_CAPS.devices) return `at most ${MIDI_FX_CAPS.devices} midi fx devices`
  const ids = new Set<string>()
  for (const d of raw.devices) {
    const p = midiFxDeviceProblem(d)
    if (p) return p
    const id = (d as { id: string }).id
    if (ids.has(id)) return 'midi fx device ids must be unique'
    ids.add(id)
  }
  return null
}

/** The chain as stored (or null when absent/invalid). Unknown fields and kinds are kept. */
export function readMidiFx(raw: unknown): MidiFxChain | null {
  return raw !== undefined && midiFxProblem(raw) === null ? (raw as MidiFxChain) : null
}

const curveVelocity = (curve: VelocityCurveKind, v: number, fixed: number): number => {
  const x = clamp(v, 1, 127) / 127
  const y = curve === 'soft' ? Math.sqrt(x) : curve === 'hard' ? x * x : curve === 'fixed' ? fixed / 127 : x
  return clamp(Math.round(y * 127), 1, 127)
}

/** Apply one device to a note list. Pure. `rng` is the chain's shared seeded stream per randomizer device. */
function applyDevice(notes: FxNote[], d: MidiFxChain['devices'][number]): FxNote[] {
  if (d.bypass === true || midiFxDeviceProblem(d) !== null) return notes
  switch (d.kind) {
    case 'velocityCurve': {
      const v = d as VelocityCurveDevice
      return notes.map((n) => ({ ...n, velocity: curveVelocity(v.curve, n.velocity, v.fixed) }))
    }
    case 'noteLength': {
      const v = d as NoteLengthDevice
      return notes.map((n) => ({ ...n, durTicks: Math.max(1, v.mode === 'set' ? v.value : Math.round((n.durTicks * v.value) / 100)) }))
    }
    case 'chordGen': {
      const v = d as ChordGenDevice
      const out: FxNote[] = []
      for (const n of notes) {
        out.push(n)
        const extra = [...CHORD_INTERVALS[v.quality].map((i) => n.pitch + i), ...(v.octave !== 0 ? [n.pitch + 12 * v.octave] : [])]
        for (const p of extra.slice(0, MIDI_FX_CAPS.chordNotes)) if (p >= 0 && p <= 127) out.push({ ...n, pitch: p })
      }
      return out
    }
    case 'noteEcho': {
      const v = d as NoteEchoDevice
      const out: FxNote[] = []
      for (const n of notes) {
        out.push(n)
        let vel = n.velocity
        for (let i = 1; i <= v.repeats; i++) {
          vel = Math.floor((vel * v.feedback) / 100)
          if (vel < 1) break
          out.push({ ...n, tick: n.tick + i * v.spacingTicks, velocity: vel })
        }
      }
      return out
    }
    case 'randomizer': {
      const v = d as RandomizerDevice
      const rnd = seededRandom(v.seed)
      return notes.map((n) => {
        // Draw a fixed number of values per note so one note's outcome never shifts the next note's stream.
        const hit = rnd() * 100 < v.chance
        const rp = rnd()
        const rv = rnd()
        const rt = rnd()
        if (!hit) return n
        return {
          tick: Math.max(0, n.tick + Math.round((rt * 2 - 1) * v.timingTicks)),
          durTicks: n.durTicks,
          pitch: clamp(n.pitch + Math.round((rp * 2 - 1) * v.pitchRange), 0, 127),
          velocity: clamp(n.velocity + Math.round((rv * 2 - 1) * v.velocityRange), 1, 127)
        }
      })
    }
    default:
      return notes // noteRepeat reference and unknown kinds: bypass
  }
}

/**
 * Plan the chain over `notes` (control / test / export ONLY). Deterministic; output sorted by tick, pitch, velocity
 * and capped at `MIDI_FX_CAPS.outputNotes` (earliest kept). An absent or invalid chain is a pass-through.
 */
export function planMidiFx(notes: readonly FxNote[], chain: unknown): FxNote[] {
  const c = readMidiFx(chain)
  let cur: FxNote[] = notes.map((n) => ({ ...n }))
  if (c) {
    for (const d of c.devices) {
      cur = applyDevice(cur, d)
      if (cur.length > MIDI_FX_CAPS.outputNotes * 4) cur = cur.slice(0, MIDI_FX_CAPS.outputNotes * 4)
    }
  }
  cur.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch || a.velocity - b.velocity)
  return cur.slice(0, MIDI_FX_CAPS.outputNotes)
}

/** True when the chain has an enabled `noteRepeat` reference: the existing note-repeat path stays authoritative. */
export function midiFxUsesNoteRepeat(chain: unknown): boolean {
  const c = readMidiFx(chain)
  return !!c && c.devices.some((d) => d.kind === 'noteRepeat' && d.bypass !== true)
}

/** POD snapshot for a native/live reader: the enabled, known devices in order. No functions, no closures. */
export interface MidiFxSnapshot {
  devices: Array<Record<string, number | string>>
}
export function compileMidiFxSnapshot(chain: unknown): MidiFxSnapshot {
  const c = readMidiFx(chain)
  const devices: MidiFxSnapshot['devices'] = []
  if (c) {
    for (const d of c.devices) {
      if (d.bypass === true || !(MIDI_FX_KINDS as readonly string[]).includes(d.kind) || d.kind === 'noteRepeat') continue
      const pod: Record<string, number | string> = {}
      for (const [k, val] of Object.entries(d)) if (typeof val === 'number' || typeof val === 'string') pod[k] = val
      devices.push(pod)
    }
  }
  return { devices }
}
