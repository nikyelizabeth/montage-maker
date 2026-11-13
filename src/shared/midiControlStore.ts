/**
 * DAW-E8b cp1: per-profile storage of the MIDI control mapping table. The table is controller setup, never project content,
 * so it lives in the profile's own app file ('midi-control') and is never written into a project. I/O is injected (the main
 * process passes readAppJson/writeAppJson), so this module stays pure and testable.
 */
import { clearMidiControls, MIDI_CONTROL_CAPS, validateMidiControlMap, type MidiControlMap } from './midiControlMap'

export interface MidiControlStorage {
  read(): Promise<unknown | null>
  write(value: MidiControlMap): Promise<void>
}

export interface MidiControlLoad { map: MidiControlMap; notice?: string }

/** Hostile or oversized stored data (more than ~1 MB of JSON, wrong shape, duplicate sources or targets) is dropped whole, never partially applied. */
const MAX_STORED_JSON = 1_048_576
export const MIDI_CONTROL_DROPPED_NOTICE = 'The saved controller mapping was damaged and has been cleared. Map your controls again.'

export async function loadMidiControlMap(storage: MidiControlStorage): Promise<MidiControlLoad> {
  let raw: unknown
  try { raw = await storage.read() } catch { return { map: clearMidiControls(), notice: MIDI_CONTROL_DROPPED_NOTICE } }
  if (raw == null) return { map: clearMidiControls() }
  let size = Infinity
  try { size = JSON.stringify(raw).length } catch { /* cyclic: dropped below */ }
  const map = size <= MAX_STORED_JSON ? validateMidiControlMap(raw) : null
  return map ? { map } : { map: clearMidiControls(), notice: MIDI_CONTROL_DROPPED_NOTICE }
}

/** Saves a normalised copy; a table that does not validate is refused and nothing is written. */
export async function saveMidiControlMap(storage: MidiControlStorage, map: MidiControlMap): Promise<{ ok: true } | { ok: false; error: string }> {
  if (map.bindings.length > MIDI_CONTROL_CAPS.bindings) return { ok: false, error: 'The controller mapping table is full.' }
  const clean = validateMidiControlMap(map)
  if (!clean) return { ok: false, error: 'The controller mapping is not valid.' }
  await storage.write(clean)
  return { ok: true }
}
