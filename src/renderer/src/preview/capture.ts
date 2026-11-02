import { isProtectedPath } from '../../../shared/library'
import type { Project } from '../../../shared/types'

/** A still of the whole composition at the preview playhead, kept so the Library can use it as a thumbnail (spec 25). */
export interface Capture {
  png: Uint8Array
  /** The project shows protected media: the still may only go to protected targets. */
  sourceProtected: boolean
  at: number
  /** What the still shows, for labels: the whole composition, or one panel cropped from it. */
  label: string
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
export async function captureCanvas(
  canvas: HTMLCanvasElement,
  project: Project,
  /** A panel's rectangle in composition pixels: only that part of the finished composition is kept. */
  region?: { x: number; y: number; w: number; h: number; label: string }
): Promise<Capture | null> {
  let src = canvas
  if (region) {
    const [W, H] = project.render.resolution.split('x').map(Number)
    const k = canvas.width / (W || canvas.width)
    const kh = canvas.height / (H || canvas.height)
    const x = Math.max(0, Math.round(region.x * k))
    const y = Math.max(0, Math.round(region.y * kh))
    const w = Math.max(1, Math.min(canvas.width - x, Math.round(region.w * k)))
    const h = Math.max(1, Math.min(canvas.height - y, Math.round(region.h * kh)))
    src = document.createElement('canvas')
    src.width = w
    src.height = h
    src.getContext('2d')!.drawImage(canvas, x, y, w, h, 0, 0, w, h)
  }
  const blob = await new Promise<Blob | null>((res) => src.toBlob(res, 'image/png'))
  if (!blob) return null
  last = {
    png: new Uint8Array(await blob.arrayBuffer()),
    sourceProtected: projectUsesProtected(project),
    at: Date.now(),
    label: region ? region.label : 'The whole composition, with titles and overlays'
  }
  subs.forEach((fn) => fn())
  return last
}

/** Drops a held capture (e.g. when protected folders lock, so protected pixels don't linger). */
export function forgetCapture(): void {
  if (!last) return
  last = null
  subs.forEach((fn) => fn())
}

/** Keeps an edited (cropped) picture as the held capture, to use as a Library item's thumbnail. */
export function holdCapture(png: Uint8Array, sourceProtected: boolean, label: string): void {
  last = { png, sourceProtected, at: Date.now(), label }
  subs.forEach((fn) => fn())
}
