/**
 * Manual beat / bar correction for the beat overlay (R14-beats). Pure: each edit takes the effective result and returns the
 * whole `MusicCorrection` to store (so the UI sends one correction = one undo step, and tempo/key/chord corrections are kept).
 * The detection itself is never changed; "Reset to detected" clears the correction.
 */
import { correctionOf, type EffectiveMusic, type MusicCorrection } from './musicAnalysisStore'
import { addBeat, moveBeat, removeBeat } from './beatSnap'

/** The correction for `beats`, keeping the current bar phase (first bar start) when it is still a beat. */
function withBeats(m: EffectiveMusic, beats: number[], barStart: number | undefined): MusicCorrection {
  const c: MusicCorrection = { ...correctionOf(m), beats, beatsPerBar: m.beatsPerBar }
  if (barStart !== undefined && beats.includes(barStart)) c.downbeatSample = barStart
  else delete c.downbeatSample
  return c
}

const barStartOf = (m: EffectiveMusic): number | undefined => m.downbeats[0]

/** Adds a beat at `sample` (a click on the overlay). Null when it would change nothing. */
export function editAddBeat(m: EffectiveMusic, sample: number): MusicCorrection | null {
  const beats = addBeat(m.beats, sample)
  return beats.length === m.beats.length ? null : withBeats(m, beats, barStartOf(m))
}

/** Moves beat `index` to `sample` (kept between its neighbours). Null when it does not move. */
export function editMoveBeat(m: EffectiveMusic, index: number, sample: number): MusicCorrection | null {
  if (!(index >= 0 && index < m.beats.length)) return null
  const beats = moveBeat(m.beats, index, sample)
  if (beats[index] === m.beats[index]) return null
  const old = m.beats[index]
  return withBeats(m, beats, barStartOf(m) === old ? beats[index] : barStartOf(m))
}

/** Deletes beat `index`. Null when there is no such beat. */
export function editRemoveBeat(m: EffectiveMusic, index: number): MusicCorrection | null {
  if (!(index >= 0 && index < m.beats.length)) return null
  const beats = removeBeat(m.beats, index)
  // L14: removing the bar-start beat moves the bar start to the next beat (the previous one at the end), not to beat 0.
  const bar = barStartOf(m)
  return withBeats(m, beats, bar === m.beats[index] ? (beats[index] ?? beats[index - 1]) : bar)
}

/** Makes beat `index` a bar start: bars are `beatsPerBar` beats from it, both ways. */
export function editSetDownbeat(m: EffectiveMusic, index: number): MusicCorrection | null {
  if (!(index >= 0 && index < m.beats.length)) return null
  return withBeats(m, [...m.beats], m.beats[index])
}

/** Most onset ticks the beat overlay draws (L15): a dense file's onsets are evenly thinned for display only. */
export const ONSETS_SHOWN = 800

/** At most `max` of `list`, evenly spread and in order (display only; snapping still uses every onset). */
export function shownOnsets(list: readonly number[], max = ONSETS_SHOWN): number[] {
  if (list.length <= max) return [...list]
  return Array.from({ length: max }, (_, k) => list[Math.round((k * (list.length - 1)) / (max - 1))]!)
}

/** Changes the beats per bar (1..16), keeping the current bar phase. */
export function editBeatsPerBar(m: EffectiveMusic, beatsPerBar: number): MusicCorrection | null {
  const n = Math.floor(beatsPerBar)
  if (!(n >= 1 && n <= 16) || n === m.beatsPerBar) return null
  return { ...withBeats(m, [...m.beats], barStartOf(m)), beatsPerBar: n }
}
