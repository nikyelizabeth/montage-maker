import { FPS, fpsToRational, type Fps } from '../music/timebase'

// Frame grid of a project fps: the exact rational (29.97 is 30000/1001), so frame k sits at k * den / num
// seconds. Edits snap to it and convert back to integer frames, so repeated edits never drift.
// Leaf module (imports only the timebase) so generators/edit can share it without a dependency cycle.
const frameGrid = (fps: number): Fps => fpsToRational(fps) ?? FPS['30']
/** Length of one frame in seconds. */
export const frameLen = (fps: number): number => {
  const g = frameGrid(fps)
  return g.den / g.num
}
/** Nearest whole frame count for a time in seconds. */
export const toFrame = (sec: number, fps: number): number => {
  const g = frameGrid(fps)
  return Math.round((sec * g.num) / g.den)
}
/** A time in seconds snapped to the nearest frame boundary. */
export const onGrid = (sec: number, fps: number): number => {
  const g = frameGrid(fps)
  return (toFrame(sec, fps) * g.den) / g.num
}
