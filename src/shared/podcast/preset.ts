// CA-podcast: two-speaker interview preset. Pure logic; no capture, no IPC. Uses existing audio tracks (role 'narration'),
// the shared 'podcast' loudness preset and the mix normalization target.
import { loudnessPreset, predictLoudness, type LoudnessPrediction } from '../loudnessPresets'
import type { AudioTrack } from '../types'

export const PODCAST_LOUDNESS_ID = 'podcast'
export const SPEAKER_SLOTS = [1, 2] as const
export type SpeakerSlot = (typeof SPEAKER_SLOTS)[number]

/** Track gain the speaker balance buttons may set (dB); the mixer's own range is wider, this keeps interviews sane. */
export const SPEAKER_GAIN_MIN = -12
export const SPEAKER_GAIN_MAX = 12

export type SlotState = 'empty' | 'ready' | 'missing'

export interface SpeakerSlotInfo {
  slot: SpeakerSlot
  track: AudioTrack | null
  state: SlotState
  /** Truthful one-line status for the dialog. */
  status: string
}

type TrackLike = Pick<AudioTrack, 'id' | 'name' | 'title' | 'missing' | 'speaker'>

/** Which track each speaker slot holds (the first track marked with that slot wins). */
export function speakerSlots(tracks: readonly AudioTrack[]): SpeakerSlotInfo[] {
  return SPEAKER_SLOTS.map((slot) => {
    const track = tracks.find((t) => t.speaker === slot) ?? null
    if (!track) return { slot, track: null, state: 'empty' as const, status: 'No track yet. Record or add a file in the Mixer, then pick it here.' }
    if (track.missing) return { slot, track, state: 'missing' as const, status: 'The file is missing. Relink it in the Mixer; nothing else is affected.' }
    return { slot, track, state: 'ready' as const, status: 'Listed as narration in the Mixer.' }
  })
}

/** Tracks a speaker slot may take: anything not already held by the other slot. */
export function pickableTracks(tracks: readonly TrackLike[], slot: SpeakerSlot): TrackLike[] {
  return tracks.filter((t) => !t.speaker || t.speaker === slot)
}

export interface TrackPatch {
  id: string
  speaker?: SpeakerSlot
  role?: 'narration'
}

/**
 * Patches that put `trackId` into `slot` (or clear it with null): the previous holder of the slot is released, the chosen
 * track leaves the other slot, and a speaker track is listed as narration. Clearing keeps the narration role (the user may
 * still want it); only the speaker mapping goes.
 */
export function assignSpeaker(tracks: readonly AudioTrack[], slot: SpeakerSlot, trackId: string | null): TrackPatch[] {
  const out: TrackPatch[] = []
  for (const t of tracks) {
    if (t.speaker === slot && t.id !== trackId) out.push({ id: t.id, speaker: undefined })
  }
  if (trackId) {
    const t = tracks.find((x) => x.id === trackId)
    if (t && (t.speaker !== slot || t.role !== 'narration')) out.push({ id: t.id, speaker: slot, role: 'narration' })
  }
  return out
}

export interface LevelsPlan {
  presetLufs: number
  truePeakMax: number
  /** Mix normalization target to write; null when the project already has it (nothing to apply). */
  target: { target: number } | null
  prediction: LoudnessPrediction | null
  note: string
}

/** Levels step: the podcast loudness target, and what normalization will do to the measured mix (null = not measured yet). */
export function planLevels(currentTarget: number | null | undefined, measuredLufs: number | null | undefined): LevelsPlan {
  const p = loudnessPreset(PODCAST_LOUDNESS_ID)!
  return {
    presetLufs: p.lufs,
    truePeakMax: p.truePeakMax,
    target: currentTarget === p.lufs ? null : { target: p.lufs },
    prediction: predictLoudness(measuredLufs, p),
    note: p.note
  }
}

export const clampSpeakerGain = (db: number): number => Math.min(SPEAKER_GAIN_MAX, Math.max(SPEAKER_GAIN_MIN, Math.round(db * 2) / 2))
