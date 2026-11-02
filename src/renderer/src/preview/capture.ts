import { isProtectedPath } from '../../../shared/library'
import type { Project } from '../../../shared/types'

/** A still of the whole composition at the preview playhead, kept so the Library can use it as a thumbnail (spec 25). */
export interface Capture {
  png: Uint8Array
  /** The project shows protected media: the still may only go to protected targets. */
  sourceProtected: boolean
  at: number
}

let last: Capture | null = null
const subs = new Set<() => void>()

export const lastCapture = (): Capture | null => last
export const onCaptureChange = (fn: () => void): (() => void) => {
  subs.add(fn)
  return () => subs.delete(fn)
}

/** True when any media the project uses lives in a protected folder. */
export const projectUsesProtected = (p: Project): boolean => p.media.some((m) => isProtectedPath(m.path))

/** Reads the canvas as a PNG (the picture only: no handles, outlines or controls, which are not on the canvas). */
export async function captureCanvas(canvas: HTMLCanvasElement, project: Project): Promise<Capture | null> {
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
  if (!blob) return null
  last = { png: new Uint8Array(await blob.arrayBuffer()), sourceProtected: projectUsesProtected(project), at: Date.now() }
  subs.forEach((fn) => fn())
  return last
}

/** Drops a held capture (e.g. when protected folders lock, so protected pixels don't linger). */
export function forgetCapture(): void {
  if (!last) return
  last = null
  subs.forEach((fn) => fn())
}
