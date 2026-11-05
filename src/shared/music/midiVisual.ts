/**
 * MIDI-driven visual events (ARCH-2). Data model, validation and conversion only: no UI, no playback.
 *
 * MIDI events carry musical TICKS. Conversion goes ticks -> samples (the tempo map) -> video frames (`timebase.ts`,
 * using the sync offset), so an event lands on the frame that shows it. A mapping turns a note or CC value into a
 * property value in the same range keyframes use (`KF_PROPS`), so effects can read the result like a keyframe track.
 */
import { KF_PROPS, KF_PROP_NAMES, type KfProp } from '../montage/keyframes'
import { MAX_TICKS, defaultSync, samplesToFrames, type Fps, type SyncModel, type TempoMap } from './timebase'
import { isFiniteNum, isInt, isMusicId, isObj } from './check'

export const MIDI_CAPS = { mappings: 64, events: 100_000, visualEvents: 200_000 } as const

export type MidiEventType = 'noteOn' | 'noteOff' | 'cc'
/** One MIDI message. `number` is the note (noteOn/noteOff) or controller (cc); `value` is velocity or controller value (0..127). */
export interface MidiEvent { tick: number; type: MidiEventType; channel: number; number: number; value: number }

export interface MidiVisualMapping {
  id: string
  /** Which messages drive the mapping. `null` channel or number means any. */
  source: { type: 'noteOn' | 'cc'; channel: number | null; number: number | null }
  /** A keyframe property (`KF_PROP_NAMES`). */
  target: KfProp
  /** Property value for the lowest and highest source value (0 and 127). */
  low: number
  high: number
}

export interface MidiVisualSection {
  mappings: MidiVisualMapping[]
  /** Sorted by tick. */
  events: MidiEvent[]
}

/** A property value at a video frame, produced from one MIDI event. */
export interface VisualEvent { frame: number; target: KfProp; value: number; mapping: string }

function fail(m: string): never {
  throw new Error(m)
}
const isMidi7 = (v: unknown): v is number => isInt(v) && v >= 0 && v <= 127
const isChannel = (v: unknown): v is number => isInt(v) && v >= 0 && v <= 15

/** Throws with the reason when `raw` is not a valid MIDI visual section. Caps are checked before any element is read. */
export function validateMidiVisual(raw: unknown): MidiVisualSection {
  if (!isObj(raw)) fail('is not an object')
  const { mappings, events } = raw as Record<string, unknown>
  if (!Array.isArray(mappings) || mappings.length > MIDI_CAPS.mappings) fail(`mappings is missing or has more than ${MIDI_CAPS.mappings} entries`)
  const ids = new Set<string>()
  for (const m of mappings as unknown[]) {
    if (!isObj(m) || !isMusicId(m.id) || ids.has(m.id as string)) fail('a mapping id is missing, invalid or duplicated')
    ids.add(m.id as string)
    const src = m.source
    if (!isObj(src) || (src.type !== 'noteOn' && src.type !== 'cc')) fail(`mapping ${String(m.id)}: source type must be noteOn or cc`)
    if (src.channel !== null && !isChannel(src.channel)) fail(`mapping ${String(m.id)}: channel out of range`)
    if (src.number !== null && !isMidi7(src.number)) fail(`mapping ${String(m.id)}: number out of range`)
    if (!(KF_PROP_NAMES as string[]).includes(m.target as string)) fail(`mapping ${String(m.id)}: target is not a visual property`)
    const range = KF_PROPS[m.target as KfProp]
    if (!isFiniteNum(m.low, range.min, range.max) || !isFiniteNum(m.high, range.min, range.max)) fail(`mapping ${String(m.id)}: low/high out of the property range`)
  }
  if (!Array.isArray(events) || events.length > MIDI_CAPS.events) fail(`events is missing or has more than ${MIDI_CAPS.events} entries`)
  let prev = 0
  for (const e of events as unknown[]) {
    if (!isObj(e)) fail('an event is not an object')
    if (!isInt(e.tick) || e.tick < 0 || e.tick > MAX_TICKS || e.tick < prev) fail('event ticks must be whole, in range and sorted')
    prev = e.tick
    if (e.type !== 'noteOn' && e.type !== 'noteOff' && e.type !== 'cc') fail('event type is not noteOn, noteOff or cc')
    if (!isChannel(e.channel) || !isMidi7(e.number) || !isMidi7(e.value)) fail('event channel, number or value out of range')
  }
  return raw as unknown as MidiVisualSection
}

const matches = (m: MidiVisualMapping, e: MidiEvent): boolean => {
  const typeOk = m.source.type === 'cc' ? e.type === 'cc' : e.type !== 'cc'
  return typeOk && (m.source.channel === null || m.source.channel === e.channel) && (m.source.number === null || m.source.number === e.number)
}

/**
 * Converts MIDI events to visual events on the video timeline. A note-on maps its velocity, a note-off (or a note-on of
 * velocity 0) maps to `low`; a CC maps its value. Events before video frame 0 are dropped. Output is in frame order.
 */
export function midiToVisualEvents(section: MidiVisualSection, tempo: TempoMap, sr: number, fps: Fps, sync: SyncModel = defaultSync()): VisualEvent[] {
  const out: VisualEvent[] = []
  for (const e of section.events) {
    const sample = tempo.ticksToSamples(e.tick) - sync.videoOffsetSamples
    if (sample < 0) continue
    const frame = samplesToFrames(sample, sr, fps)
    for (const m of section.mappings) {
      if (!matches(m, e)) continue
      const level = m.source.type === 'cc' ? e.value / 127 : e.type === 'noteOn' && e.value > 0 ? e.value / 127 : 0
      out.push({ frame, target: m.target, value: m.low + (m.high - m.low) * level, mapping: m.id })
      if (out.length > MIDI_CAPS.visualEvents) fail(`more than ${MIDI_CAPS.visualEvents} visual events`)
    }
  }
  return out
}

/** The value of `target` at `frame`: the last event at or before it (held between events), or `fallback` before the first. `events` must be in frame order. */
export function visualValueAtFrame(events: readonly VisualEvent[], target: KfProp, frame: number, fallback: number): number {
  let lo = 0
  let hi = events.length - 1
  let last = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (events[mid].frame <= frame) {
      last = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  for (let i = last; i >= 0; i--) if (events[i].target === target) return events[i].value
  return fallback
}
