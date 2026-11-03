import { isProtectedPath } from '../../../shared/library'
import { activePreview } from './active'
import { panelCrop } from '../../../shared/montage/panelCrop'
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
    const { x, y, w, h } = panelCrop(region, W, H, canvas.width, canvas.height)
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

/**
 * Keeps one panel's part of the composition at the playhead as the held capture ("Use panel as thumbnail"):
 * the frame is drawn at the project's full output size, then cropped to the panel's rectangle.
 * Returns a short message for the user.
 */
export async function capturePanel(project: Project, rect: { x: number; y: number; w: number; h: number }, panelNo: number): Promise<string> {
  const e = activePreview()
  if (!e) return 'The preview isn\'t ready.'
  const got = await e.withFullFrame((cv) => captureCanvas(cv, project, { ...rect, label: `Panel ${panelNo}` }))
  const cap = got ? await got : null
  if (!cap) return 'Nothing to capture.'
  return `Panel ${panelNo} captured` + (cap.sourceProtected ? ' (protected media: protected items only)' : '') + '. Choose "capture" in the Library thumbnail dialog.'
}
