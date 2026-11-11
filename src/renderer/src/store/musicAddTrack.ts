/**
 * Shared add-track choices for Music and Music Video (Combined): Audio, MIDI-Instrument, Group, Return.
 * Calls existing model ops via musicCommand — does not change the edit model.
 */
import type { MusicSection } from '../../../shared/music/model'
import { INSTRUMENT_TEMPLATES } from '../../../shared/music/instrumentPresets'
import { musicCommand } from './musicEdits'
import { addRoutingTrack } from './musicTrackCommands'

export type DawAddTrackKind = 'audio' | 'midiInstrument' | 'group' | 'return'

export type DawAddTrackChoice = {
  id: DawAddTrackKind
  /** Menu / button label. */
  label: string
  title: string
}

/** Same choices on Music and Music Video. */
export const DAW_ADD_TRACK_CHOICES: readonly DawAddTrackChoice[] = Object.freeze([
  { id: 'audio', label: 'Audio', title: 'Add an empty audio track' },
  { id: 'midiInstrument', label: 'MIDI-Instrument', title: 'Add a MIDI track with the default Keys instrument' },
  { id: 'group', label: 'Group', title: 'Add a group (bus) track' },
  { id: 'return', label: 'Return', title: 'Add a return (aux) track' }
])

export function nextAudioTrackName(section: MusicSection): string {
  const n = section.tracks.filter((t) => t.type === 'audio').length + 1
  return `Audio ${n}`
}

export function nextMidiInstrumentName(section: MusicSection): string {
  const n = section.tracks.filter((t) => t.type === 'midi' || t.type === 'instrument').length + 1
  return `MIDI ${n}`
}

/** Builds the model command for a choice (for tests); does not run it. */
export function dawAddTrackCommand(
  section: MusicSection,
  kind: DawAddTrackKind,
  ids: { trackId: string } = { trackId: crypto.randomUUID() }
): { op: string; id?: string; type?: string; name?: string; label?: string; commands?: unknown[] } {
  if (kind === 'audio') {
    return { op: 'addTrack', id: ids.trackId, name: nextAudioTrackName(section), type: 'audio' }
  }
  if (kind === 'midiInstrument') {
    const template = INSTRUMENT_TEMPLATES.find((t) => t.id === 'builtin.template.keys') ?? INSTRUMENT_TEMPLATES[0]
    const preset = template?.presetId ?? 'builtin.keys'
    return {
      op: 'batch',
      label: 'Add MIDI-Instrument track',
      commands: [
        { op: 'addMidiTrack', id: ids.trackId, name: nextMidiInstrumentName(section) },
        { op: 'setInstrument', id: ids.trackId, instrument: { preset } }
      ]
    }
  }
  if (kind === 'group') return { op: 'addTrack', id: ids.trackId, name: `Group ${section.tracks.filter((t) => t.type === 'bus').length + 1}`, type: 'bus' }
  return { op: 'addTrack', id: ids.trackId, name: `Return ${section.tracks.filter((t) => t.type === 'aux').length + 1}`, type: 'aux' }
}

/** Runs the existing add-track model ops. Returns null on success or the refusal reason. */
export function runDawAddTrack(section: MusicSection, kind: DawAddTrackKind): string | null {
  if (kind === 'group') return addRoutingTrack(section, 'bus')
  if (kind === 'return') return addRoutingTrack(section, 'aux')
  const cmd = dawAddTrackCommand(section, kind)
  return musicCommand(cmd as Parameters<typeof musicCommand>[0])
}
