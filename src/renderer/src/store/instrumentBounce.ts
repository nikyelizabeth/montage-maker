/**
 * Model-side IPC for Freeze / Bounce of an instrument track (DAW-D9 cp7b, DAW-D16b real-time mode). The view (InstrumentFreeze)
 * calls these instead of `window.api` directly (docs/ARCHITECTURE-UI.md layer rules).
 */
import type { MusicSection } from '../../../shared/music/model'
import type { BounceMode } from '../../../shared/music/realtimeBounce'

/** Makes the new audio in main. Reply `{ ok, made, bytes }` or `{ ok: false, error }`; main forces real time for real-time-only inserts. */
export const bounceInstrumentTrack = (section: MusicSection, trackId: string, freeze: boolean, mode: BounceMode): Promise<unknown> =>
  window.api.audio.derive.instrumentBounce(section, trackId, freeze, mode)

/** Cancels the bounce being made (nothing is saved or applied). */
export const cancelInstrumentBounce = (): Promise<unknown> => window.api.audio.derive.cancel()
