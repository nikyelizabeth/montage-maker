import { readMusic } from '../../../shared/music/model'
import type { SmfImport } from '../../../shared/music/smf'
import { planSmfImport } from '../../../shared/music/smfProject'
import { musicCommand, newClipId } from './musicEdits'
import { getState } from './project'

/**
 * DAW-D15b cp3: File > Import MIDI… / Export MIDI…. Main shows the file dialog and reads or writes the file (see
 * `midiFileIpc.ts`); the import becomes ONE undoable "Import MIDI" step through the normal music command path.
 * `null` = cancelled. Every warning is returned so the caller can list it (nothing is dropped silently).
 */
export interface MidiFileOutcome { ok: boolean; message: string; warnings: string[] }
type ImportReply = { ok?: boolean; error?: string; cancelled?: boolean; imp?: SmfImport; name?: string }
type ExportReply = { ok?: boolean; error?: string; cancelled?: boolean; warnings?: string[] }

export async function importMidiFile(): Promise<MidiFileOutcome | null> {
  const r = (await window.api.audio.midiFile.import()) as ImportReply | undefined
  if (r?.cancelled) return null
  if (!r?.ok || !r.imp) return { ok: false, message: r?.error ?? "The MIDI file couldn't be imported.", warnings: [] }
  const plan = planSmfImport(r.imp, newClipId)
  const refused = musicCommand(plan.command)
  if (refused) return { ok: false, message: `The MIDI file couldn't be added: ${refused}`, warnings: plan.warnings }
  const n = plan.tracksAdded
  return { ok: true, message: `Imported ${r.name ?? 'MIDI file'}: ${n} MIDI track${n === 1 ? '' : 's'} added. Undo removes ${n === 1 ? 'it' : 'them'}.`, warnings: plan.warnings }
}

export async function exportMidiFile(): Promise<MidiFileOutcome | null> {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return { ok: false, message: 'This project has no music to export.', warnings: [] }
  const r = (await window.api.audio.midiFile.export(read.section)) as ExportReply | undefined
  if (r?.cancelled) return null
  if (!r?.ok) return { ok: false, message: r?.error ?? "The MIDI file couldn't be saved.", warnings: [] }
  return { ok: true, message: 'MIDI file saved.', warnings: r.warnings ?? [] }
}
