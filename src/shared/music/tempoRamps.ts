// MX-tempo-ramps: pure editor helpers over the EXISTING TempoEvent.ramp / TempoMap math (timebase.ts). No second tempo
// integrator: everything that needs a sample position asks TempoMap; the native graph steps come from graphTempoMap.
import { MAX_GRAPH_TEMPO_SEGS } from '../audioGraph'
import { RAMP_STEP_TICKS, graphTempoMap } from './graphTempo'
import { TICKS_PER_QUARTER, type SigEvent, type TempoEvent } from './timebase'

export interface RampSpan { fromTick: number; toTick: number; fromBpm: number; toBpm: number }

/** True when event `i` really ramps (flag set, a next event exists and its bpm differs); mirrors TempoMap / graphTempoMap. */
export function isActiveRamp(events: readonly TempoEvent[], i: number): boolean {
  const e = events[i]
  const next = events[i + 1]
  return !!e && !!e.ramp && !!next && next.bpm !== e.bpm
}

/** The ramp spans of a tempo map, in tick order. */
export function rampSpans(events: readonly TempoEvent[]): RampSpan[] {
  const out: RampSpan[] = []
  events.forEach((e, i) => { if (isActiveRamp(events, i)) out.push({ fromTick: e.tick, toTick: events[i + 1].tick, fromBpm: e.bpm, toBpm: events[i + 1].bpm }) })
  return out
}

/** Whether the editor may offer "ramp to next" on event `i` (the last event has nothing to ramp to). */
export const canRamp = (events: readonly TempoEvent[], i: number): boolean => i >= 0 && i < events.length - 1

/**
 * The tick step of the stepwise graph tempo map the engine receives for this map: RAMP_STEP_TICKS (a 1/16 note), coarser only
 * when the whole map would pass MAX_GRAPH_TEMPO_SEGS. This is the documented ramp tolerance of audio/MIDI follow: the step's
 * average tempo keeps beat positions exact at every step edge; between edges the engine tempo is constant.
 */
export function rampFollowStepTicks(events: readonly TempoEvent[]): number {
  const rampTicks = rampSpans(events).reduce((n, r) => n + (r.toTick - r.fromTick), 0)
  if (rampTicks === 0) return RAMP_STEP_TICKS
  const spare = MAX_GRAPH_TEMPO_SEGS - events.length
  return Math.max(RAMP_STEP_TICKS, Math.ceil(rampTicks / Math.max(1, spare)))
}

/** Same step expressed in quarter notes, for the editor's tolerance note. */
export const rampFollowStepQuarters = (events: readonly TempoEvent[]): number => rampFollowStepTicks(events) / TICKS_PER_QUARTER

/** Number of engine tempo segments the map produces (undefined when the map is invalid). Convenience for the editor's "complexity" note. */
export function followSegmentCount(section: { tempoMap: TempoEvent[]; timeSigMap: SigEvent[]; sampleRate: number }): number | undefined {
  return graphTempoMap(section)?.length
}
