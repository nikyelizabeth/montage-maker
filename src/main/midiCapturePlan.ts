/** DAW-D3 cp1c2 (part 1): pure resolution of a MIDI take plan in main from the synced music section, the saved MIDI input
 * selection and the armed track ids. Electron-free. The renderer never supplies routes or tempo.
 * Routing rule (safest): exactly ONE armed MIDI/instrument track and at least one selected input; every selected input
 * feeds that track. Several armed tracks are refused (the model has no per-track input assignment yet, and duplicating
 * events across tracks would be silent data surprise): the caller shows "Arm one track".
 */
import { INSTRUMENT_HOST_TRACK_TYPES, type MusicSection } from '../shared/music/model'
import { validMidiDeviceId } from '../shared/midiDevices'
import type { MidiStartPlan } from './midiCaptureHost'

const isMidiTrackType = (t: string): boolean => INSTRUMENT_HOST_TRACK_TYPES.includes(t)

export const sectionHasMidiTrack = (s: MusicSection | null): boolean => !!s && s.tracks.some(t => isMidiTrackType(t.type))

export function planMidiTake(section: MusicSection | null, selectedInputs: readonly unknown[], armed: readonly string[], startSample: number): MidiStartPlan | null {
  if (!section || armed.length !== 1 || !Number.isSafeInteger(startSample) || startSample < 0) return null
  const track = section.tracks.find(t => t.id === armed[0])
  if (!track || !isMidiTrackType(track.type)) return null
  const inputs = [...new Set(selectedInputs.filter(validMidiDeviceId))]
  if (!inputs.length) return null
  const punch = section.punch
  const punchWindow = punch && punch.enabled && Number.isSafeInteger(punch.start) && Number.isSafeInteger(punch.end) && punch.end > punch.start
    ? { startSample: punch.start, endSample: punch.end } : undefined
  return {
    sampleRate: section.sampleRate,
    tempo: structuredClone({ tempo: section.tempoMap, sig: section.timeSigMap }),
    projectStartSample: startSample,
    routes: inputs.map(inputId => ({ inputId, trackId: track.id })),
    ...(punchWindow ? { punchWindow } : {})
  }
}
