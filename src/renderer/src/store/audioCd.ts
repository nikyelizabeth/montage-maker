/**
 * Audio CD dialog services (R12b-burn-audio-cd): thin wrappers over `window.api.audio.audioCd` so the view never calls IPC.
 * Main (`burnAudioCdIpc.ts`) runs every file dialog and hands back opaque tokens; replies are `{ ok, ... }`.
 */
const cd = (): typeof window.api.audio.audioCd => window.api.audio.audioCd

export const audioCd = {
  addTracks: (): Promise<unknown> => cd().addTracks(),
  writeImage: (req: unknown): Promise<unknown> => cd().writeImage(req),
  openImage: (): Promise<unknown> => cd().openImage(),
  drives: (): Promise<unknown> => cd().drives(),
  burn: (req: unknown): Promise<unknown> => cd().burn(req),
  cancel: (): Promise<unknown> => cd().cancel(),
  onBurnEvent: (cb: (e: unknown) => void): (() => void) => cd().onBurnEvent(cb)
}
