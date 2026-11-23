/**
 * The 3D layer's part of the export overlay plan (3D-assets-export-c). Kept apart from `overlays.ts` (which pulls in the
 * image workers) so it can be tested alone. Frames come from the same `feedFrames` the preview uses; they are made in
 * memory and written to FFmpeg's stdin, so no frame ever lands in the work folder (protected projects included).
 */
import { feedFrames } from '../shared/scene3d/frameFeed'
import type { Scene3D } from '../shared/scene3d/types'

/** One stdin per FFmpeg run, so a second piped 3D layer is refused rather than dropped. */
export const MULTIPLE_3D_REFUSED = 'Only one 3D layer can be exported at a time in this version. Hide the others or export them separately.'

export const THREE_D_SEALED_REFUSED =
  'A 3D layer cannot be exported into a protected (sealed) destination yet: its frames would need a plain file. Export to a normal folder, or hide the 3D layer.'

/** FFmpeg input arguments reading the layer's RGBA frames from stdin. */
export function threeDInputArgs(w: number, h: number, fps: number): string[] {
  return ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-framerate', String(fps), '-i', 'pipe:0']
}

/** Filter steps before the common layer steps (box size is already the frame size). */
export function threeDSteps(frames: number): string[] {
  return ['setpts=PTS-STARTPTS', `trim=end_frame=${frames}`, 'format=rgba']
}

/** RGBA frames (box size, from the layer's start) for `-f rawvideo -i pipe:0`. Ends early, without a partial frame, on cancel. */
export async function* threeDFrames(scene: Scene3D, w: number, h: number, fps: number, count: number, signal?: AbortSignal): AsyncGenerator<Uint8Array> {
  for (const data of feedFrames(scene, 0, count, { width: w, height: h, fps }, () => !!signal?.aborted)) {
    yield Buffer.from(data.buffer, data.byteOffset, data.byteLength)
    // Give the event loop (cancel, progress) a turn between frames.
    await new Promise<void>((r) => setImmediate(r))
  }
}
