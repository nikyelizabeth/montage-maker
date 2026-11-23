/**
 * Live soundboard MIDI subscription (LP-soundboard-padsd). Electron-free. The renderer subscribes while the Live soundboard
 * is mounted; main then lets the existing MIDI control pump (the same audio-service lease commands, never a second reader)
 * forward each usable note-on/CC packet as raw bytes. Pad rules (debounce, lock, toggle) stay in the renderer controller.
 * Off unless the `liveStudio` flag is on and the profile is unlocked; nothing here starts the audio service.
 */
import { parseMidiControlMessage } from '../shared/midiControlMap'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

export interface LiveSoundboardMidiDeps {
  enabled(): boolean
  unlocked(): boolean
  /** Delivers validated raw bytes to the renderer(s). */
  send(bytes: number[]): void
}

export interface LiveSoundboardMidi {
  tap: { active(): boolean; packet(bytes: readonly number[]): void }
  /** For tests / quit: turns the subscription off. */
  reset(): void
}

export function registerLiveSoundboardMidi(handle: Handle, deps: LiveSoundboardMidiDeps): LiveSoundboardMidi {
  let subscribed = false
  const allowed = (): boolean => deps.enabled() && deps.unlocked()
  handle('liveSoundboard:midi:subscribe', (_e, on: unknown) => {
    subscribed = on === true && allowed()
    return { ok: true, subscribed }
  })
  return {
    tap: {
      active: () => subscribed && allowed(),
      packet: (bytes) => {
        if (!subscribed || !allowed()) return
        if (!parseMidiControlMessage(bytes)) return
        deps.send([...bytes])
      }
    },
    reset: () => { subscribed = false }
  }
}
