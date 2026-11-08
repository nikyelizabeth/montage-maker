/**
 * DAW-D15b: pure mapping between a Standard MIDI File (smf.ts) and the music project. No IO, no dialogs, no randomness:
 * the caller supplies a fresh-id source. An import is ONE undoable `batch` named "Import MIDI" (new MIDI tracks, one clip
 * per non-empty file track starting at tick 0, tempo and signature events merged into the project maps).
 * Export reads MIDI clips of midi/instrument/drum tracks and the tempo map; ids and unknown clip fields are not written
 * (SMF has no slot for them), which is reported as a warning.
 */
import { MIDI_DATA_CAPS, type MidiClip, type MidiControl, type MidiNote } from './midi'
import { commandLabel, type MusicCommand, type MusicSection } from './model'
import type { SmfControl, SmfData, SmfImport, SmfNote, SmfTrack } from './smf'
import { MAX_TICKS, TICKS_PER_QUARTER } from './timebase'

export const IMPORT_MIDI_LABEL = 'Import MIDI'
const MIDI_TRACK_TYPES: readonly string[] = ['midi', 'instrument', 'drum']

export interface SmfImportPlan { command: MusicCommand; label: string; warnings: string[]; tracksAdded: number }

/** Fresh ids come from `newId` (must return valid music ids, never repeating one in `usedIds`). */
export function planSmfImport(imp: SmfImport, newId: () => string): SmfImportPlan {
  const warnings = [...imp.warnings]
  const commands: MusicCommand[] = []
  let added = 0
  imp.tracks.forEach((t, i) => {
    if (t.notes.length === 0 && t.events.length === 0) return // carries nothing (typically the tempo/name track)
    let end = TICKS_PER_QUARTER
    for (const n of t.notes) end = Math.max(end, n.tick + n.duration)
    for (const e of t.events) end = Math.max(end, e.tick)
    const lengthTicks = Math.ceil(end / TICKS_PER_QUARTER) * TICKS_PER_QUARTER
    if (lengthTicks > MAX_TICKS) { warnings.push(`Track ${i + 1} is too long and was skipped`); return }
    const trackId = newId()
    const clip: MidiClip = {
      id: newId(), trackId, startTick: 0, lengthTicks,
      notes: t.notes.map((n): MidiNote => ({ id: newId(), ...n })),
      events: t.events.map((e): MidiControl => ({ id: newId(), ...e })),
    }
    commands.push({ op: 'addMidiTrack', id: trackId, name: t.name.trim() || `MIDI ${added + 1}` })
    commands.push({ op: 'midi', command: { op: 'putClip', clip } })
    added++
  })
  if (added === 0 && imp.tempo.length === 0 && imp.sig.length === 0) warnings.push('The file contains no notes or controller events')
  for (const e of imp.tempo) commands.push({ op: 'setTempo', tick: e.tick, bpm: e.bpm })
  for (const e of imp.sig) commands.push({ op: 'setTimeSig', bar: e.bar, num: e.num, den: e.den })
  const command: MusicCommand = { op: 'batch', label: IMPORT_MIDI_LABEL, commands }
  return { command, label: commandLabel(command), warnings, tracksAdded: added }
}

/** Project MIDI + tempo map -> SMF data. One SMF track per MIDI-capable project track that has clips. */
export function projectToSmf(section: Pick<MusicSection, 'tempoMap' | 'timeSigMap' | 'tracks' | 'midi'>): { data: SmfData; warnings: string[] } {
  const warnings: string[] = []
  const clips = section.midi?.clips ?? []
  const tracks: SmfTrack[] = []
  let notes = 0, events = 0
  for (const track of section.tracks) {
    if (!MIDI_TRACK_TYPES.includes(track.type)) continue
    const mine = clips.filter((c) => c.trackId === track.id)
    if (mine.length === 0) continue
    const smfNotes: SmfNote[] = []
    const smfEvents: SmfControl[] = []
    for (const c of mine) {
      for (const n of c.notes) {
        smfNotes.push({ tick: c.startTick + n.tick, duration: n.duration, channel: n.channel, pitch: n.pitch, velocity: n.velocity, ...(n.releaseVelocity !== undefined ? { releaseVelocity: n.releaseVelocity } : {}) })
      }
      for (const e of c.events) {
        smfEvents.push({ tick: c.startTick + e.tick, channel: e.channel, type: e.type, ...(e.number !== undefined ? { number: e.number } : {}), ...(e.value !== undefined ? { value: e.value } : {}), ...(e.data !== undefined ? { data: [...e.data] } : {}) })
      }
    }
    notes += smfNotes.length; events += smfEvents.length
    smfNotes.sort((a, b) => a.tick - b.tick)
    smfEvents.sort((a, b) => a.tick - b.tick)
    tracks.push({ name: track.name, notes: smfNotes, events: smfEvents })
  }
  if (tracks.length === 0) warnings.push('The project has no MIDI clips to export')
  if (notes > MIDI_DATA_CAPS.notes || events > MIDI_DATA_CAPS.events) warnings.push('The project exceeds the MIDI size limits')
  if (clips.some((c) => c.drumPatternId !== undefined)) warnings.push('Drum pattern links are not stored in MIDI files; the notes are exported')
  return { data: { tempo: section.tempoMap.map((e) => ({ ...e })), sig: section.timeSigMap.map((e) => ({ ...e })), tracks }, warnings }
}
