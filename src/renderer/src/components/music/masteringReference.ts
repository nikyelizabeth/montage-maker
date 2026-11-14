/**
 * Mastering reference A/B + loudness-match (R12b-master-ui). Session compare state only —
 * never written into the project or an export. Gain is for monitoring the reference path.
 */

export type MasteringListenSide = 'mix' | 'reference'

export interface MasteringReferenceState {
  side: MasteringListenSide
  /** When on, the reference path is gained so its integrated loudness matches the mix. */
  matchLoudness: boolean
  /** Mix integrated LUFS (live hold or typed). null = not measured yet. */
  mixLufs: number | null
  /** Reference integrated LUFS. null = not set yet. */
  referenceLufs: number | null
}

export const INITIAL_MASTERING_REFERENCE: MasteringReferenceState = {
  side: 'mix',
  matchLoudness: false,
  mixLufs: null,
  referenceLufs: null
}

const LUFS_LO = -200
const LUFS_HI = 50

/** Accepts a finite LUFS in the same range as the engine loudness reading; otherwise null. */
export function parseLufs(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null
  if (raw < LUFS_LO || raw > LUFS_HI) return null
  return raw
}

export function setListenSide(s: MasteringReferenceState, side: MasteringListenSide): MasteringReferenceState {
  return s.side === side ? s : { ...s, side }
}

export function toggleListenSide(s: MasteringReferenceState): MasteringReferenceState {
  return setListenSide(s, s.side === 'mix' ? 'reference' : 'mix')
}

export function setMatchLoudness(s: MasteringReferenceState, on: boolean): MasteringReferenceState {
  return s.matchLoudness === on ? s : { ...s, matchLoudness: on }
}

export function toggleMatchLoudness(s: MasteringReferenceState): MasteringReferenceState {
  return setMatchLoudness(s, !s.matchLoudness)
}

export function setMixLufs(s: MasteringReferenceState, lufs: number | null): MasteringReferenceState {
  return { ...s, mixLufs: parseLufs(lufs) }
}

export function setReferenceLufs(s: MasteringReferenceState, lufs: number | null): MasteringReferenceState {
  return { ...s, referenceLufs: parseLufs(lufs) }
}

/**
 * Monitoring gain (dB) applied to the reference path when matching is on.
 * 0 when match is off or the listen side is the mix.
 * null when match is on but either LUFS is unknown (UI stays honest / dark).
 */
export function referenceMatchGainDb(s: MasteringReferenceState): number | null {
  if (!s.matchLoudness) return 0
  if (s.side === 'mix') return 0
  if (s.mixLufs === null || s.referenceLufs === null) return null
  return s.mixLufs - s.referenceLufs
}

/** Short status line for the panel readout. */
export function matchStatusText(s: MasteringReferenceState): string {
  if (!s.matchLoudness) return 'Loudness match off — reference plays at its own level.'
  if (s.mixLufs === null || s.referenceLufs === null) {
    return 'Loudness match on — need mix and reference LUFS before a gain is applied.'
  }
  const g = referenceMatchGainDb({ ...s, side: 'reference' })
  if (g === null) return 'Loudness match on — need mix and reference LUFS before a gain is applied.'
  if (Math.abs(g) < 0.05) return 'Loudness match on — reference already matches the mix.'
  const abs = Math.abs(g).toFixed(1)
  return g > 0
    ? `Loudness match on — reference +${abs} dB while comparing.`
    : `Loudness match on — reference ${abs} dB quieter while comparing.`
}
