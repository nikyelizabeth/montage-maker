/**
 * Model-side IPC for Freeze / Bounce of an instrument track (DAW-D9 cp7b, DAW-D16b real-time mode). The view (InstrumentFreeze)
 * calls these instead of `window.api` directly (docs/ARCHITECTURE-UI.md layer rules).
 *
 * Also the small UI state the command registry needs (music.freezeTrack / bounceTrack / cancelBounce): whether an unfrozen instrument
 * track is open in the piano roll and whether a (real-time) bounce is running. InstrumentFreeze publishes it; App reads it into
 * the command context.
 */
import type { MusicSection } from '../../../shared/music/model'
import type { BounceMode } from '../../../shared/music/realtimeBounce'

/** Makes the new audio in main. Reply `{ ok, made, bytes }` or `{ ok: false, error }`; main forces real time for real-time-only inserts. */
export const bounceInstrumentTrack = (section: MusicSection, trackId: string, freeze: boolean, mode: BounceMode): Promise<unknown> =>
  window.api.audio.derive.instrumentBounce(section, trackId, freeze, mode)

/** Cancels the bounce being made (nothing is saved or applied). */
export const cancelInstrumentBounce = (): Promise<unknown> => window.api.audio.derive.cancel()

export interface BounceUi {
  trackOpen: boolean
  busy: boolean
  realtime: boolean
}

const IDLE: BounceUi = { trackOpen: false, busy: false, realtime: false }
let current: BounceUi = IDLE
const listeners = new Set<() => void>()

export function getBounceUi(): BounceUi {
  return current
}

export function subscribeBounceUi(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Replaces the state (same object kept when nothing changed, for useSyncExternalStore). */
export function setBounceUi(next: BounceUi): void {
  if (next.trackOpen === current.trackOpen && next.busy === current.busy && next.realtime === current.realtime) return
  current = { ...next }
  for (const fn of listeners) fn()
}
