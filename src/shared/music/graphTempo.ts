// Project tempo map -> the engine graph's `tempo` field (protocol 24), read by tempo-synced delay / chorus / flanger inserts.
// Pure and Electron-free. Sample positions come from the same TempoMap.ticksToSamples the metronome click planner uses, so a
// synced echo and the click of a tempo change land on the same sample.
import { MAX_GRAPH_BPM, MAX_GRAPH_TEMPO_SEGS, MIN_GRAPH_BPM, type GraphTempoSeg } from '../audioGraph'
import { TICKS_PER_QUARTER, TempoMap, type SigEvent, type TempoEvent } from './timebase'

/** Ticks per step of a tempo ramp (a 1/16 note): the engine map is stepwise, so a ramp is sent as constant-tempo steps. */
export const RAMP_STEP_TICKS = TICKS_PER_QUARTER / 4

const clampBpm = (b: number): number => Math.min(MAX_GRAPH_BPM, Math.max(MIN_GRAPH_BPM, b))

/**
 * The section's tempo map as graph segments [timeline sample, BPM], or undefined when the map is invalid (synced inserts then
 * use their manual time / rate; never a guessed tempo). Step tempo: one segment per event. Ramps: one segment per
 * RAMP_STEP_TICKS (coarser if the map would pass MAX_GRAPH_TEMPO_SEGS) with the step's average tempo, so beat positions
 * match the ramp exactly at every step edge. BPM is clamped into the engine's 20..999 (the project allows 1..1000).
 */
export function graphTempoMap(section: { tempoMap: TempoEvent[]; timeSigMap: SigEvent[]; sampleRate: number }): GraphTempoSeg[] | undefined {
  let map: TempoMap
  try { map = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch { return undefined }
  const ev = map.data.tempo
  const rampTicks = ev.reduce((n, e, i) => (e.ramp && ev[i + 1] && ev[i + 1].bpm !== e.bpm ? n + (ev[i + 1].tick - e.tick) : n), 0)
  const spare = MAX_GRAPH_TEMPO_SEGS - ev.length
  const step = rampTicks > 0 ? Math.max(RAMP_STEP_TICKS, Math.ceil(rampTicks / Math.max(1, spare))) : RAMP_STEP_TICKS
  const k = (section.sampleRate * 60) / TICKS_PER_QUARTER // samples * BPM per tick
  const out: GraphTempoSeg[] = []
  const push = (sample: number, bpm: number): void => {
    const b = clampBpm(bpm)
    const last = out[out.length - 1]
    if (last && sample <= last[0]) { last[1] = b; return } // a step shorter than one sample: the later tempo wins
    if (last && last[1] === b) return
    out.push([sample, b])
  }
  ev.forEach((e, i) => {
    const next = ev[i + 1]
    if (!(e.ramp && next && next.bpm !== e.bpm)) { push(map.ticksToSamples(e.tick), e.bpm); return }
    for (let t = e.tick; t < next.tick; t += step) {
      const t1 = Math.min(next.tick, t + step)
      const s0 = map.ticksToSamplesExact(t), s1 = map.ticksToSamplesExact(t1)
      push(Math.round(s0), (k * (t1 - t)) / (s1 - s0))
    }
  })
  return out.slice(0, MAX_GRAPH_TEMPO_SEGS)
}
