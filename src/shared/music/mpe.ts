/** MU2 cp1: pure MPE (MIDI Polyphonic Expression) model. No devices, scheduler, UI or persistence change.
 * Zones follow the MPE spec: lower zone = master channel 1 (index 0) with members from index 1 upward,
 * upper zone = master channel 16 (index 15) with members from index 14 downward. Per-note expression is
 * read from the existing MidiControl events on a member channel (pitch bend, channel pressure, CC74 slide),
 * so recorded takes need no format change and non-MPE data is never reinterpreted (no zone = no lanes).
 */
import type { MidiClip, MidiControl, MidiNote } from './midi'

export interface MpeZone { members: number }
export interface MpeConfig { lower?: MpeZone; upper?: MpeZone }
export type MpeRole = 'lowerMaster' | 'upperMaster' | 'lowerMember' | 'upperMember' | 'none'
export const MPE_SLIDE_CC = 74
/** Spec defaults: member bend range 48 semitones, master 2. */
export const MPE_MEMBER_BEND_SEMITONES = 48
export const MPE_MASTER_BEND_SEMITONES = 2

const MAX_MEMBERS = 15
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** MPE Configuration Message (RPN 6 on a master channel). Members 0 switches the zone off. The newer zone keeps its
 * channels and the other zone shrinks so the two never overlap. Non-master channels and bad counts leave `cfg` unchanged. */
export function applyMpeConfigurationMessage(cfg: MpeConfig, channel: number, members: number): MpeConfig {
  if ((channel !== 0 && channel !== 15) || !Number.isInteger(members) || members < 0 || members > MAX_MEMBERS) return cfg
  const key = channel === 0 ? 'lower' : 'upper', other = channel === 0 ? 'upper' : 'lower'
  const next: MpeConfig = { ...cfg }
  if (members === 0) delete next[key]
  else next[key] = { members }
  const mine = next[key]?.members ?? 0
  const theirs = next[other]?.members ?? 0
  if (mine + theirs > MAX_MEMBERS) {
    const left = MAX_MEMBERS - mine
    if (left <= 0) delete next[other]; else next[other] = { members: left }
  }
  return next
}

export function mpeChannelRole(cfg: MpeConfig, channel: number): MpeRole {
  if (!Number.isInteger(channel) || channel < 0 || channel > 15) return 'none'
  const lower = cfg.lower?.members ?? 0, upper = cfg.upper?.members ?? 0
  if (lower > 0 && channel === 0) return 'lowerMaster'
  if (upper > 0 && channel === 15) return 'upperMaster'
  if (lower > 0 && channel >= 1 && channel <= lower) return 'lowerMember'
  if (upper > 0 && channel <= 14 && channel >= 15 - upper) return 'upperMember'
  return 'none'
}
export const mpeActive = (cfg: MpeConfig | undefined): boolean => !!cfg && ((cfg.lower?.members ?? 0) > 0 || (cfg.upper?.members ?? 0) > 0)
export const isMpeMemberRole = (r: MpeRole): boolean => r === 'lowerMember' || r === 'upperMember'

export interface MpeLanePoint { tick: number; value: number }
/** Ticks are relative to the note start. Pitch bend -1..1 (full range = MPE_MEMBER_BEND_SEMITONES), pressure and slide 0..1. */
export interface MpeNoteExpression { noteId: string; pitchBend: MpeLanePoint[]; pressure: MpeLanePoint[]; slide: MpeLanePoint[] }

const bend = (value: number): number => clamp((value - 8192) / 8192, -1, 1)
const unit = (value: number): number => clamp(value / 127, 0, 1)

function laneOf(event: MidiControl): 'pitchBend' | 'pressure' | 'slide' | undefined {
  if (event.type === 'pitchBend') return 'pitchBend'
  if (event.type === 'channelPressure') return 'pressure'
  if (event.type === 'cc' && event.number === MPE_SLIDE_CC) return 'slide'
  return undefined
}

/** Reads each member-channel note's expression from its channel's events. Events at or before the note start collapse into one
 * starting value at tick 0 (MPE devices send bend/pressure/slide just before the note-on); events inside the note stay as points;
 * events after the note end are not part of it. Two notes overlapping on one member channel are not MPE-addressable, so both get
 * the lanes of their shared channel unchanged (nothing is dropped or invented). Output is ordered by note start then id. */
export function mpeExpressionLanes(clip: Pick<MidiClip, 'notes' | 'events'>, cfg: MpeConfig | undefined): MpeNoteExpression[] {
  if (!mpeActive(cfg)) return []
  const byChannel = new Map<number, MidiControl[]>()
  for (const e of clip.events) {
    if (laneOf(e) === undefined || !isMpeMemberRole(mpeChannelRole(cfg!, e.channel))) continue
    const list = byChannel.get(e.channel); if (list) list.push(e); else byChannel.set(e.channel, [e])
  }
  for (const list of byChannel.values()) list.sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id))
  const notes = clip.notes.filter((n: MidiNote) => isMpeMemberRole(mpeChannelRole(cfg!, n.channel)))
    .sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id))
  return notes.map((n) => {
    const out: MpeNoteExpression = { noteId: n.id, pitchBend: [], pressure: [], slide: [] }
    const before: Partial<Record<keyof Omit<MpeNoteExpression, 'noteId'>, number>> = {}
    for (const e of byChannel.get(n.channel) ?? []) {
      const lane = laneOf(e)!
      const value = lane === 'pitchBend' ? bend(e.value ?? 8192) : unit(e.value ?? 0)
      if (e.tick <= n.tick) before[lane] = value
      else if (e.tick < n.tick + n.duration) out[lane].push({ tick: e.tick - n.tick, value })
    }
    for (const lane of ['pitchBend', 'pressure', 'slide'] as const) {
      const start = before[lane]
      if (start !== undefined) out[lane].unshift({ tick: 0, value: start })
    }
    return out
  })
}

/** MU2 cp2: reads the MPE zone layout from recorded controller events. A configuration message is RPN 6 on a master channel:
 * CC101=0, CC100=6, CC6=<member count> (CC38 is ignored). Events apply in order (tick, then id) per master channel; selecting
 * any other RPN cancels a pending 6, so ordinary RPNs never change zones. `initial` is the layout already known; with no
 * messages it is returned unchanged. */
export function mpeConfigFromEvents(events: readonly MidiControl[], initial: MpeConfig = {}): MpeConfig {
  let cfg = initial
  const rpn = new Map<number, { msb?: number; lsb?: number }>()
  const ordered = events.filter(e => e.type === 'cc' && (e.channel === 0 || e.channel === 15)).sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id))
  for (const e of ordered) {
    const sel = rpn.get(e.channel) ?? {}
    if (e.number === 101) { sel.msb = e.value; sel.lsb = undefined }
    else if (e.number === 100) sel.lsb = e.value
    else if (e.number === 6 && sel.msb === 0 && sel.lsb === 6 && typeof e.value === 'number') cfg = applyMpeConfigurationMessage(cfg, e.channel, e.value)
    rpn.set(e.channel, sel)
  }
  return cfg
}

/** Encodes one lane value back to MIDI controller data (inverse of the read above), used when editing lanes. */
export function mpeBendValue(v: number): number { return clamp(Math.round(8192 + clamp(v, -1, 1) * 8192), 0, 16383) }
export function mpeSevenBit(v: number): number { return clamp(Math.round(clamp(v, 0, 1) * 127), 0, 127) }
/** Pitch offset in semitones of a normalised member bend; `range` defaults to the spec's 48. */
export const mpeBendSemitones = (v: number, range: number = MPE_MEMBER_BEND_SEMITONES): number => clamp(v, -1, 1) * range

export type MpeLaneKind = 'pitchBend' | 'pressure' | 'slide'
/** Vertical position (0 = top, `height` = bottom) of a lane value for drawing: bend is centred, pressure and slide rise from the bottom. */
export function mpeLaneY(kind: MpeLaneKind, value: number, height: number): number {
  const unitValue = kind === 'pitchBend' ? (clamp(value, -1, 1) + 1) / 2 : clamp(value, 0, 1)
  return height - unitValue * height
}
