// Punch in/out, loop recording, pre-roll and count-in planning (DAW-C3). Pure and Electron-free: every musical position goes
// through the DAW-B4 timebase (`TempoMap`), so the audio service only ever receives integer timeline samples
// (native/audio-service/src/RecEngine.h `Window`). The service keeps exactly [punchIn, punchOut) of each pass; this module
// decides those numbers and predicts the takes so tests and the UI agree with the engine.
//
// Contract with the engine
//  - `origin` is the timeline sample of the first frame processed after start. It may be negative (count-in runs on the record
//    clock only; the transport itself never goes before 0).
//  - Frames outside [punchIn, punchOut) are never written. Without an explicit punch-in the record start is the punch-in, so
//    pre-roll and count-in are never recorded.
//  - With a loop, every pass through the loop is one take (the engine caps this at MAX_TAKES; further passes join the last take).
//  - Recording never edits or deletes earlier audio: every pass is a new take on its own storage (DAW-C5 capture path), so
//    overdubbing over an existing clip adds a take beside it. `destroysExisting` is therefore always false.
import { TICKS_PER_QUARTER, type Bbt, type TempoMap } from './timebase'

/** Same limits as the native side (RecEngine.h). */
export const MAX_TAKES = 256
export const MIN_LOOP_FRAMES = 64
export const MAX_PRE_ROLL_BARS = 16
export const MAX_COUNT_IN_BEATS = 64
const MAX_POS = 2 ** 53 - 1

export type Pos = { samples: number } | { bbt: Bbt }

export interface RecordPlanInput {
  /** Where the user pressed record (playhead). */
  start: Pos
  punchIn?: Pos
  punchOut?: Pos
  loop?: { start: Pos; end: Pos }
  /** Whole bars to play before `start` (needs no count-in; clamped at timeline 0). */
  preRollBars?: number
  /** Click beats before the first played frame, taken from the tempo at that point. */
  countInBeats?: number
}

export interface RecWindow { origin: number; punchIn: number; punchOut: number | null; loopStart: number; loopEnd: number }

export interface ExistingClip { id: string; start: number; end: number }

export interface RecordPlan {
  window: RecWindow
  /** Timeline sample where the transport starts playing (after the count-in, before the punch-in when pre-rolling). */
  playFrom: number
  /** Timeline samples of the count-in clicks (all before `playFrom`; may be negative). */
  countInClicks: number[]
  /** Existing clips the first pass lands over: they are left untouched, the take is added beside them. */
  overdubs: { clipId: string; from: number; to: number }[]
  destroysExisting: false
}

export class RecPlanError extends Error {}
const fail = (m: string): never => { throw new RecPlanError(m) }

function toSamples(tm: TempoMap, p: Pos, what: string): number {
  const s = 'samples' in p ? p.samples : tm.bbtToSamples(p.bbt)
  if (!Number.isSafeInteger(s) || s < 0 || s > MAX_POS) fail(`${what} is out of range`)
  return s
}

/** Beat length in samples at a musical position (quarter notes; the signature's beat unit is not used for the click). */
function beatSamplesAt(tm: TempoMap, tick: number): number {
  return Math.max(1, tm.ticksToSamples(tick + TICKS_PER_QUARTER) - tm.ticksToSamples(tick))
}

export function planRecording(tm: TempoMap, input: RecordPlanInput, existing: readonly ExistingClip[] = []): RecordPlan {
  const start = toSamples(tm, input.start, 'record start')
  const preBars = input.preRollBars ?? 0
  const countBeats = input.countInBeats ?? 0
  if (!Number.isInteger(preBars) || preBars < 0 || preBars > MAX_PRE_ROLL_BARS) fail('pre-roll must be 0 to 16 whole bars')
  if (!Number.isInteger(countBeats) || countBeats < 0 || countBeats > MAX_COUNT_IN_BEATS) fail('count-in must be 0 to 64 beats')

  const punchIn = input.punchIn ? toSamples(tm, input.punchIn, 'punch-in') : start
  const punchOut = input.punchOut ? toSamples(tm, input.punchOut, 'punch-out') : null
  if (punchOut !== null && punchOut <= punchIn) fail('punch-out must be after punch-in')

  let loopStart = 0, loopEnd = 0
  if (input.loop) {
    loopStart = toSamples(tm, input.loop.start, 'loop start')
    loopEnd = toSamples(tm, input.loop.end, 'loop end')
    if (loopEnd - loopStart < MIN_LOOP_FRAMES) fail('loop is too short')
  }

  // Pre-roll: whole bars before the earlier of record start and punch-in, never before timeline 0.
  let playFrom = Math.min(start, punchIn)
  if (preBars > 0) {
    const b = tm.samplesToBbt(playFrom)
    const bar = Math.max(1, b.bar - preBars)
    playFrom = Math.min(playFrom, tm.bbtToSamples({ bar, beat: 1, tick: 0, subTick: 0 }))
  }
  if (loopEnd > 0 && playFrom >= loopEnd) fail('recording must start before the loop end')

  // Count-in: clicks one beat apart ending at playFrom; the engine clock starts at the first click.
  const clicks: number[] = []
  if (countBeats > 0) {
    const tick = tm.samplesToTicks(playFrom)
    const beat = beatSamplesAt(tm, tick)
    for (let k = countBeats; k >= 1; k--) clicks.push(playFrom - k * beat)
  }
  const origin = clicks.length > 0 ? clicks[0] : playFrom

  const overdubs: RecordPlan['overdubs'] = []
  const rangeEnd = punchOut ?? Infinity
  for (const c of existing) {
    const from = Math.max(c.start, punchIn), to = Math.min(c.end, rangeEnd)
    if (to > from) overdubs.push({ clipId: c.id, from, to: Number.isFinite(to) ? to : c.end })
  }

  return {
    window: { origin, punchIn, punchOut, loopStart, loopEnd },
    playFrom, countInClicks: clicks, overdubs, destroysExisting: false
  }
}

/** The engine window as the service wants it (no null; "no punch-out" is the native sentinel). */
export function toNativeWindow(w: RecWindow): { origin: number; punchIn: number; punchOut: number; loopStart: number; loopEnd: number } {
  return { ...w, punchOut: w.punchOut ?? 2 ** 60 }
}

export interface TakeRange { cycle: number; start: number; end: number }

/**
 * The takes the engine will produce for `cycles` loop passes (the last may be cut short by `stopAt`, the timeline sample at which
 * recording stops in the final pass). Reference model for tests and for the take list shown while recording.
 */
export function expectedTakes(w: RecWindow, cycles: number, stopAt?: number): TakeRange[] {
  const out: TakeRange[] = []
  const looping = w.loopEnd > w.loopStart
  const hi = w.punchOut ?? Infinity
  for (let c = 0; c < cycles; c++) {
    const passStart = looping ? (c === 0 ? w.origin : w.loopStart) : w.origin
    const passEnd = looping ? w.loopEnd : Infinity
    const last = c === cycles - 1
    const end = last && stopAt !== undefined ? Math.min(passEnd, stopAt) : passEnd
    const s = Math.max(passStart, w.punchIn), e = Math.min(end, hi)
    if (e > s) out.push({ cycle: c, start: s, end: e })
    if (!looping) break
  }
  return out.slice(0, MAX_TAKES)
}
