/** Capture MIDI (R12b) model: the renderer side of the `midi:retro` channel. Main owns the history, routes and clip
 * building; this module only names the selected track ids and the playhead, and never throws (a failed call becomes
 * `{ ok: false, error }`). */
import type { MusicCommand } from '../../../shared/music/model'

export type RetroMidiState = { ready: boolean; track: string | null; notes: boolean; reason?: string }
export type RetroMidiReply = { ok: boolean; error?: string; state?: RetroMidiState; capture?: { command: MusicCommand; notes: number; trackId: string } }

const call = (request: unknown): Promise<RetroMidiReply> =>
  Promise.resolve()
    .then(() => window.api.audio.midiRetro(request) as Promise<RetroMidiReply>)
    .catch(() => ({ ok: false, error: 'Capture MIDI is not available.' }))

/** Button state; also keeps main's history read (main polls on every ask). */
export const retroMidiState = (trackIds: string[]): Promise<RetroMidiReply> => call({ action: 'state', trackIds })
/** Builds the clip in main; the caller applies `capture.command` as one undo step. `atSample` is used only while stopped. */
export const retroMidiCapture = (trackIds: string[], atSample: number): Promise<RetroMidiReply> =>
  call({ action: 'capture', trackIds, atSample: Math.max(0, Math.round(atSample)) })
