// Tempo-map metronome planning (MU-7). Pure and Electron-free: every click position comes from the DAW-B4 timebase (`TempoMap`),
// so tempo changes, ramps and signature changes are followed exactly and the audio service only receives integer timeline samples.
// Count-in clicks reuse planRecording (DAW-C3 / CARRY-1) so the click positions and the recorder origin always agree.
import { TICKS_PER_QUARTER, type TempoMap } from './timebase'

export type ClickLevel = 'accent' | 'beat' | 'sub'
export type BeatAccent = 'strong' | 'normal' | 'off'

export const MAX_SUBDIVISION = 8
export const MAX_CLICKS = 100_000

export interface MetronomeSettings {
  /** Clicks per beat (1 = beats only, 2 = eighths, 3 = triplets, 4 = sixteenths ...). The beat unit is the signature's denominator. */
  subdivision: number
  /** Per-beat accent for one bar (index 0 = beat 1). Missing entries: beat 1 strong, the others normal. Shorter or longer bars reuse it cyclically. */
  accents?: BeatAccent[]
}

export interface Click { sample: number; tick: number; level: ClickLevel; bar: number; beat: number; sub: number }

export class MetronomeError extends Error {}

export const defaultMetronome = (): MetronomeSettings => ({ subdivision: 1 })

export function validateMetronome(s: MetronomeSettings): MetronomeSettings {
  if (!Number.isInteger(s.subdivision) || s.subdivision < 1 || s.subdivision > MAX_SUBDIVISION) throw new MetronomeError(`subdivision must be 1 to ${MAX_SUBDIVISION}`)
  if (s.accents !== undefined) {
    if (!Array.isArray(s.accents) || s.accents.length < 1 || s.accents.length > 64 || s.accents.some(a => a !== 'strong' && a !== 'normal' && a !== 'off')) {
      throw new MetronomeError('accent pattern must hold 1 to 64 of strong, normal, off')
    }
  }
  return { subdivision: s.subdivision, ...(s.accents ? { accents: [...s.accents] } : {}) }
}

function beatAccent(s: MetronomeSettings, beatIndex: number): BeatAccent {
  if (s.accents && s.accents.length > 0) return s.accents[beatIndex % s.accents.length]
  return beatIndex === 0 ? 'strong' : 'normal'
}

/**
 * Clicks in [from, to) (timeline samples) following the tempo map. A beat whose accent is `off` is silent (its subdivisions still sound
 * when subdivision > 1 so a pattern like "1 and 3 only" can keep its pulse). Output is sorted and capped at MAX_CLICKS.
 */
export function planClicks(tm: TempoMap, settingsIn: MetronomeSettings, from: number, to: number): Click[] {
  const s = validateMetronome(settingsIn)
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from) throw new MetronomeError('click range is invalid')
  const out: Click[] = []
  if (to === from) return out
  const sigs = tm.data.sig
  let bar = tm.samplesToBbt(from).bar
  for (;;) {
    let si = 0
    for (let i = sigs.length - 1; i >= 0; i--) if (sigs[i].bar <= bar) { si = i; break }
    const { num, den } = sigs[si]
    const beatTicks = (4 * TICKS_PER_QUARTER) / den
    const barTick = tm.bbtToTicks({ bar, beat: 1, tick: 0, subTick: 0 })
    if (tm.ticksToSamples(barTick) >= to) break
    for (let b = 0; b < num; b++) {
      const accent = beatAccent(s, b)
      for (let j = 0; j < s.subdivision; j++) {
        const tick = barTick + b * beatTicks + (j * beatTicks) / s.subdivision
        const sample = tm.ticksToSamples(tick)
        if (sample < from) continue
        if (sample >= to) return out
        const level: ClickLevel = j === 0 ? (accent === 'strong' ? 'accent' : 'beat') : 'sub'
        if (j === 0 && accent === 'off') continue
        out.push({ sample, tick, level, bar, beat: b + 1, sub: j })
        if (out.length >= MAX_CLICKS) return out
      }
    }
    bar++
  }
  return out
}

/** Count-in clicks (timeline samples, from planRecording().countInClicks): the first is the accent, the rest are beats. */
export function countInClicks(samples: readonly number[]): { sample: number; level: ClickLevel }[] {
  return samples.map((sample, i) => ({ sample, level: i === 0 ? 'accent' : 'beat' }))
}
