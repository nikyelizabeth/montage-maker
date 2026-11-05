/** The Music Studio playhead (project samples) as the transport bar last showed it, so "Add audio" can place a clip there. */
let playhead = 0

export const setMusicPlayhead = (samples: number): void => {
  playhead = Number.isFinite(samples) && samples > 0 ? Math.round(samples) : 0
}
export const musicPlayhead = (): number => playhead
