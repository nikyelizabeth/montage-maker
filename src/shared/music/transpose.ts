/**
 * Transpose / key change (R14-transpose). Pure and Electron-free; control plane only (never touches the audio thread).
 *
 *  - MIDI: every note of the chosen clips moves by whole semitones as ONE undo batch; a clip's stored key moves with it.
 *    Drum clips are refused (on a drum track a pitch is a drum sound, not a note).
 *  - Audio: a WHOLE-clip pitch change. It only adds the interval to the clip's DAW-E9 stretch settings and returns the normal
 *    stretch plan, so rendering, caching and undo stay the one existing stretch path (`planStretch` / `stretchCommand`).
 *  - Per-note pitch editing of audio stays monophonic only (`pitchCorrect.ts`). Editing single notes inside a chord of
 *    recorded audio is deliberately not provided (patent checklist section A); `POLYPHONIC_NOTE_EDIT` records that.
 */
import { validateMidiData, type MidiClip } from './midi'
import type { MusicClip, MusicCommand, MusicSection } from './model'
import { PITCH_CLASS_NAMES, validateMusicalKey, type MusicalKey } from './scales'
import { MAX_SEMITONES } from './stretchDsp'
import { planStretch, settingsOf, type StretchPlanResult } from './clipStretch'

/** Polyphonic note editing inside chords of audio is not built (deferred; patent checklist A). Tests pin this. */
export const POLYPHONIC_NOTE_EDIT = false as const

/** Largest MIDI transpose in one step, in semitones (four octaves either way). */
export const MIDI_TRANSPOSE_MAX = 48
/** Largest audio pitch change, in semitones: the stretch engine's own limit. */
export const AUDIO_TRANSPOSE_MAX = MAX_SEMITONES

/** What happens to a MIDI note that would leave 0..127: refuse the whole edit (default) or move it by octaves back into range. */
export type OutOfRange = 'refuse' | 'fold'

const wholeSemis = (semis: number, max: number): number => {
  if (!Number.isSafeInteger(semis) || Math.abs(semis) > max) throw new Error(`Transpose must be a whole number of semitones within ±${max}.`)
  return semis
}

/** One pitch moved by `semis`; null when it leaves 0..127 and `mode` is refuse. Fold keeps the pitch class. */
export function transposePitch(pitch: number, semis: number, mode: OutOfRange = 'refuse'): number | null {
  let p = pitch + semis
  if (p >= 0 && p <= 127) return p
  if (mode === 'refuse') return null
  while (p > 127) p -= 12
  while (p < 0) p += 12
  return p
}

/** Key root moved by `semis` (scale unchanged). */
export function transposeMusicalKey(key: MusicalKey, semis: number): MusicalKey {
  const k = validateMusicalKey(key)
  return { root: (((k.root + semis) % 12) + 12) % 12, scale: k.scale }
}

const KEY_TEXT = /^(\s*)(c#|db|d#|eb|f#|gb|g#|ab|a#|bb|[a-g])(?=$|\s|m$)/i
const NOTE_TO_PC: Record<string, number> = { c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, f: 5, 'f#': 6, gb: 6, g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11 }

/** Project key text ("Am", "F# dorian") with its root moved; the rest of the text is kept. Null when the text has no readable root. */
export function transposeKeySigText(text: string | null | undefined, semis: number): string | null {
  if (typeof text !== 'string') return null
  const m = KEY_TEXT.exec(text)
  if (!m) return null
  const pc = NOTE_TO_PC[m[2].toLowerCase()]
  const name = PITCH_CLASS_NAMES[(((pc + semis) % 12) + 12) % 12]
  return m[1] + name + text.slice(m[0].length)
}

export const isDrumClip = (clip: MidiClip): boolean => clip.drumPatternId !== undefined && clip.drumPatternId !== null

/**
 * One undo batch that moves every note of the given MIDI clips by `semis`. Throws with a user-facing reason when a clip is
 * missing or a drum clip, or (mode refuse) when any note would leave 0..127; nothing is changed in that case.
 */
export function transposeMidiCommand(clips: readonly MidiClip[], clipIds: readonly string[], semis: number, mode: OutOfRange = 'refuse'): MusicCommand {
  wholeSemis(semis, MIDI_TRANSPOSE_MAX)
  if (!clipIds.length || new Set(clipIds).size !== clipIds.length) throw new Error('Select MIDI clips to transpose.')
  const commands: MusicCommand[] = []
  for (const id of clipIds) {
    const clip = clips.find(c => c.id === id)
    if (!clip) throw new Error('The MIDI clip selection changed.')
    if (isDrumClip(clip)) throw new Error('Drum clips cannot be transposed (each pitch is a different drum sound).')
    const notes = clip.notes.map(n => {
      const pitch = transposePitch(n.pitch, semis, mode)
      if (pitch === null) throw new Error('Some notes would go outside the MIDI range (0 to 127). Choose a smaller interval or fold by octaves.')
      return pitch === n.pitch ? n : { ...n, pitch }
    })
    const next: MidiClip = { ...clip, notes }
    if (clip.musicalKey != null) {
      try { next.musicalKey = transposeMusicalKey(clip.musicalKey as MusicalKey, semis) } catch { /* unreadable stored key: kept as is */ }
    }
    validateMidiData({ formatVersion: 1, clips: [next] })
    commands.push({ op: 'midi', command: { op: 'putClip', clip: next } })
  }
  return { op: 'batch', label: commands.length === 1 ? 'Transpose MIDI clip' : 'Transpose MIDI clips', commands }
}

function findAudioClip(section: MusicSection, clipId: string): MusicClip | undefined {
  for (const t of section.tracks) {
    if (t.type !== 'audio') continue
    const c = (t.clips ?? []).find(x => x.id === clipId)
    if (c) return c
  }
  return undefined
}

/**
 * Whole-clip audio pitch change by `semis`, added to the clip's current stretch pitch. Returns the normal DAW-E9 stretch
 * plan (render with the existing stretch job, then `stretchCommand`), so timing, warp markers and pitch correction are kept.
 */
export function planAudioTranspose(section: MusicSection, clipId: string, semis: number): StretchPlanResult {
  try { wholeSemis(semis, AUDIO_TRANSPOSE_MAX) } catch (e) { return { ok: false, reason: (e as Error).message } }
  const clip = findAudioClip(section, clipId)
  if (!clip) return { ok: false, reason: 'Select an audio clip first.' }
  const cur = settingsOf(clip)
  const semitones = Math.round((cur.semitones + semis) * 100) / 100
  if (Math.abs(semitones) > AUDIO_TRANSPOSE_MAX) return { ok: false, reason: `The clip would be pitched ${semitones > 0 ? 'up' : 'down'} more than ${AUDIO_TRANSPOSE_MAX} semitones.` }
  return planStretch(section, clipId, { ...cur, semitones })
}
