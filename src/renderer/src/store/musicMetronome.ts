import { useSyncExternalStore } from 'react'
import type { MusicSection } from '../../../shared/music/model'
import { countInClicks, planClicks, type BeatAccent, type MetronomeSettings, MAX_SUBDIVISION } from '../../../shared/music/metronome'
import { planRecording } from '../../../shared/music/punch'
import { TempoMap } from '../../../shared/music/timebase'

/**
 * Metronome and count-in settings of the Music Studio (MU-7b cp4b). View state of this window only: nothing is written to the project.
 * Clicks follow the project's tempo map (planClicks) and reach the audio service as integer timeline samples in the playback graph;
 * mix renders never get them. Off by default.
 */
export interface MetronomeState {
  enabled: boolean
  /** Clicks per beat, 1 to 8. */
  subdivision: number
  /** Accent the first beat of each bar (strong) or play every beat the same. */
  accentFirst: boolean
  /** Beats of count-in before a recording (0 = none). */
  countInBeats: number
  /** Click loudness 0..1. */
  volume: number
}

export const COUNT_IN_CHOICES = [0, 1, 2, 4, 8] as const
/** Clicks are planned this far from timeline 0 (10 minutes); beyond it the metronome is silent. */
const PLAN_SECONDS = 600

const initial: MetronomeState = { enabled: false, subdivision: 1, accentFirst: true, countInBeats: 0, volume: 0.6 }
let state: MetronomeState = initial
const listeners = new Set<() => void>()

export const getMetronome = (): MetronomeState => state
export const subscribeMetronome = (fn: () => void): (() => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export function setMetronome(patch: Partial<MetronomeState>): void {
  const next = { ...state, ...patch }
  next.subdivision = Math.max(1, Math.min(MAX_SUBDIVISION, Math.round(next.subdivision)))
  next.countInBeats = (COUNT_IN_CHOICES as readonly number[]).includes(next.countInBeats) ? next.countInBeats : 0
  next.volume = Math.max(0, Math.min(1, next.volume))
  state = next
  for (const l of [...listeners]) l()
}
export const useMetronome = (): MetronomeState => useSyncExternalStore(subscribeMetronome, getMetronome, getMetronome)
export const resetMetronomeForTest = (): void => { state = initial; for (const l of [...listeners]) l() }

function settingsOf(s: MetronomeState): MetronomeSettings {
  const accents: BeatAccent[] | undefined = s.accentFirst ? undefined : ['normal']
  return { subdivision: s.subdivision, ...(accents ? { accents } : {}) }
}

export interface MetronomeExtra { clicks: [number, number][]; clickGain: number }
const LEVEL = { accent: 0, beat: 1, sub: 2 } as const

function tempoOf(section: MusicSection): TempoMap | null {
  try { return new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch { return null }
}

/** The metronome part of a playback sync, or undefined when it is off (or the tempo map cannot be used). */
export function metronomeExtra(section: MusicSection, st: MetronomeState = state, countIn: readonly number[] = []): MetronomeExtra | undefined {
  const tm = tempoOf(section)
  if (!tm) return undefined
  const out: [number, number][] = countInClicks(countIn).map((c) => [c.sample, LEVEL[c.level]])
  if (st.enabled) {
    try {
      for (const c of planClicks(tm, settingsOf(st), 0, PLAN_SECONDS * section.sampleRate)) out.push([c.sample, LEVEL[c.level]])
    } catch { return undefined }
  }
  return out.length > 0 ? { clicks: out, clickGain: st.volume } : undefined
}

/** Count-in plan for a recording that starts at `start` (null when there is no count-in or the plan is refused). */
export function countInPlan(section: MusicSection | null, start: number, beats: number): { playFrom: number; clicks: number[] } | null {
  if (!section || beats <= 0) return null
  const tm = tempoOf(section)
  if (!tm) return null
  try {
    const plan = planRecording(tm, { start: { samples: start }, punchIn: { samples: start }, countInBeats: beats })
    return plan.countInClicks.length > 0 ? { playFrom: plan.window.origin, clicks: plan.countInClicks } : null
  } catch { return null }
}
