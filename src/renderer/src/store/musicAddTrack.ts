/**
 * Shared add-track choices for Music and Music Video (Combined): Audio, MIDI-Instrument, Drum, Bus, Return.
 * Calls existing model ops via musicCommand — does not change the edit model.
 */
import type { MusicCommand, MusicSection } from '../../../shared/music/model'
import { INSTRUMENT_TEMPLATES } from '../../../shared/music/instrumentPresets'
import { musicCommand } from './musicEdits'

export type DawAddTrackKind = 'audio' | 'midiInstrument' | 'drum' | 'group' | 'return'

export type DawAddTrackChoice = {
  id: DawAddTrackKind
  /** Menu / button label. */
  label: string
  title: string
}

/** Same choices on Music and Music Video (owner right-click wording; Bus = group bus). */
export const DAW_ADD_TRACK_CHOICES: readonly DawAddTrackChoice[] = Object.freeze([
  { id: 'audio', label: 'Audio track', title: 'Add an empty audio track' },
  { id: 'midiInstrument', label: 'MIDI / Instrument track', title: 'Add a MIDI track with the default Keys instrument' },
  { id: 'drum', label: 'Drum / Pads track', title: 'Add a drum / pads track' },
  { id: 'group', label: 'Bus', title: 'Add a group (bus) track' },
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

export function nextDrumTrackName(section: MusicSection): string {
  const n = section.tracks.filter((t) => t.type === 'drum').length + 1
  return n === 1 ? 'Drums' : `Drums ${n}`
}

/** Builds the model command(s) for a choice (for tests); does not run them. */
export function dawAddTrackCommand(
  section: MusicSection,
  kind: DawAddTrackKind,
  ids: { trackId: string } = { trackId: crypto.randomUUID() }
): MusicCommand {
  if (kind === 'audio') {
    return { op: 'addTrack', id: ids.trackId, name: nextAudioTrackName(section), type: 'audio' }
  }
  if (kind === 'midiInstrument') {
    const template = INSTRUMENT_TEMPLATES.find((t) => t.id === 'builtin.template.keys') ?? INSTRUMENT_TEMPLATES[0]
    const preset = template?.presetId ?? 'builtin.keys'
    return {
      op: 'batch',
      label: 'Add MIDI / Instrument track',
      commands: [
        { op: 'addMidiTrack', id: ids.trackId, name: nextMidiInstrumentName(section) },
        { op: 'setInstrument', id: ids.trackId, instrument: { preset } }
      ]
    }
  }
  if (kind === 'drum') {
    return { op: 'addDrumTrack', id: ids.trackId, name: nextDrumTrackName(section) }
  }
  if (kind === 'group') {
    return { op: 'addTrack', id: ids.trackId, name: `Group ${section.tracks.filter((t) => t.type === 'bus').length + 1}`, type: 'bus' }
  }
  return { op: 'addTrack', id: ids.trackId, name: `Return ${section.tracks.filter((t) => t.type === 'aux').length + 1}`, type: 'aux' }
}

/** Index to place a new track after `afterTrackId` (or append when omitted / unknown). */
export function insertIndexAfter(section: MusicSection, afterTrackId?: string | null): number {
  if (!afterTrackId) return section.tracks.length
  const i = section.tracks.findIndex((t) => t.id === afterTrackId)
  return i < 0 ? section.tracks.length : i + 1
}

/** Flatten a choice into ordered MusicCommands (batch unwrapped) so reorder can follow in one undo step. */
function expandAddCommands(section: MusicSection, kind: DawAddTrackKind, trackId: string): MusicCommand[] {
  const cmd = dawAddTrackCommand(section, kind, { trackId })
  if (cmd.op === 'batch') return cmd.commands
  return [cmd]
}

/**
 * Runs existing add-track model ops, optionally inserting directly below `afterTrackId`
 * via reorderTrack (append when omitted). One undo step.
 */
export function runDawAddTrack(
  section: MusicSection,
  kind: DawAddTrackKind,
  opts?: { afterTrackId?: string | null }
): string | null {
  const trackId = crypto.randomUUID()
  const insertAt = insertIndexAfter(section, opts?.afterTrackId)
  const commands = expandAddCommands(section, kind, trackId)
  const appendAt = section.tracks.length
  if (insertAt < appendAt) {
    commands.push({ op: 'reorderTrack', id: trackId, to: insertAt })
  }
  const label = DAW_ADD_TRACK_CHOICES.find((c) => c.id === kind)?.label ?? 'Add track'
  if (commands.length === 1) return musicCommand(commands[0]!)
  return musicCommand({ op: 'batch', label: `Add ${label}`, commands })
}
