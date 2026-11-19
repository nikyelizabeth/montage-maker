/**
 * CM-6 vertical / square reframe helpers (patent-safe form).
 *
 * Build ONLY: cover-crop maths from a focus point (default centre) and optional per-shot
 * `aspectFocus` overrides. Neutral names: "Vertical 9:16", "Square 1:1", "Reframe".
 *
 * Reframe compose (export): when any clip stores an override, Also-make vertical / square use a
 * separate `planScene` at the target size with cover + focus (never overload post-compose crops).
 *
 * Not built: automatic subject / people tracking (PATENT-CHECKLIST B6 — needs an Apache-2.0-style
 * model with patent grant). Older builds ignore `aspectFocus`; this build stamps `requires: aspect-reframe`
 * when any override is stored.
 */
import type { Project, Resolution } from '../types'
import { parseResolution } from './layouts'
import type { Arrangement, ClipInstance, Rect } from './model'

/** Target shapes for vertical / square versions. */
export type AspectId = '9:16' | '1:1'

/** Preview stage aspect chips (master 16:9 plus reframe targets). */
export type PreviewAspectId = '16:9' | AspectId

export const ASPECT_REFRAME_FEATURE = 'aspect-reframe'

export const ASPECT_IDS: readonly AspectId[] = ['9:16', '1:1']

export const PREVIEW_ASPECT_IDS: readonly PreviewAspectId[] = ['16:9', '9:16', '1:1']

export type AspectFocus = { x: number; y: number }

export type AspectFocusMap = Partial<Record<AspectId, AspectFocus>>

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5)

/** Even pixel size (FFmpeg / 4:2:0 friendly). */
export const evenPx = (x: number): number => Math.max(2, 2 * Math.round(x / 2))

/** Clamp a focus point to 0..1 (missing / non-finite → centre). */
export function clampFocus(f: AspectFocus | undefined | null): AspectFocus {
  if (!f) return { x: 0.5, y: 0.5 }
  return { x: clamp01(f.x), y: clamp01(f.y) }
}

/** True when the focus is the default centre (do not store / stamp). */
export const isCentreFocus = (f: AspectFocus): boolean => Math.abs(f.x - 0.5) < 1e-9 && Math.abs(f.y - 0.5) < 1e-9

/**
 * Cover crop of a `sw`×`sh` picture into a `tw`×`th` frame, as 0..1 of the source.
 * Focus (0..1) picks which part stays visible when the crop is smaller than the source.
 */
export function coverCrop(sw: number, sh: number, tw: number, th: number, focusX = 0.5, focusY = 0.5): Rect {
  if (!(sw > 0 && sh > 0 && tw > 0 && th > 0)) return { x: 0, y: 0, w: 1, h: 1 }
  const target = tw / th
  const source = sw / sh
  let w: number
  let h: number
  if (source > target) {
    // Source is wider: crop left/right.
    h = 1
    w = target / source
  } else {
    // Source is taller (or same): crop top/bottom.
    w = 1
    h = source / target
  }
  const fx = clamp01(focusX)
  const fy = clamp01(focusY)
  return { x: (1 - w) * fx, y: (1 - h) * fy, w, h }
}

/** Output pixel size for a reframe of a `W`×`H` master (matches Also-make vertical / square). */
export function reframeOutputSize(W: number, H: number, aspect: AspectId): { width: number; height: number } {
  if (aspect === '9:16') return { width: evenPx(Math.min(W, (H * 9) / 16)), height: evenPx(H) }
  const side = evenPx(Math.min(W, H))
  return { width: side, height: side }
}

/** Also-make `vertical` / `square` → reframe aspect id (null for scale / main). */
export function aspectForVariantKind(kind: string): AspectId | null {
  if (kind === 'vertical') return '9:16'
  if (kind === 'square') return '1:1'
  return null
}

/**
 * Shallow project copy with `render.resolution` set to the reframe output size.
 * Does not mutate the live project; used only for a separate planScene / preview view.
 */
export function projectForReframe(project: Project, aspect: AspectId): Project {
  const [W, H] = parseResolution(project.render.resolution)
  const { width, height } = reframeOutputSize(W, H, aspect)
  const resolution = `${width}x${height}` as Resolution
  const view = { ...project, render: { ...project.render, resolution } }
  reframeViews.set(view, aspect)
  return view
}

/** Reframe preview copies and the aspect chip they were made for (never saved: a WeakMap, not a project field). */
const reframeViews = new WeakMap<Project, AspectId>()

/**
 * The aspect chip a preview project copy was made for, or null for the project itself (FIX-REVIEW-1.6.16 M8: the
 * preview reframes only for the explicit chip, never because the output resolution happens to be square or tall).
 */
export const reframeAspectOf = (project: Project): AspectId | null => reframeViews.get(project) ?? null

/** View-only preview size: master resolution for 16:9, else reframeOutputSize. Never writes the project. */
export function previewViewSize(project: Project, aspect: PreviewAspectId): { width: number; height: number } {
  const [W, H] = parseResolution(project.render.resolution)
  if (aspect === '16:9') return { width: W, height: H }
  return reframeOutputSize(W, H, aspect)
}

/**
 * Focus for one clip and aspect: stored override, else the panel's focus, else centre.
 * `panelFocus` is read-only (never written back from reframe).
 */
export function focusFor(
  clip: Pick<ClipInstance, 'aspectFocus'> | null | undefined,
  aspect: AspectId,
  panelFocus?: { focusX?: number; focusY?: number } | null
): AspectFocus {
  const stored = clip?.aspectFocus?.[aspect]
  if (stored) return clampFocus(stored)
  if (panelFocus && (panelFocus.focusX !== undefined || panelFocus.focusY !== undefined)) {
    return clampFocus({ x: panelFocus.focusX ?? 0.5, y: panelFocus.focusY ?? 0.5 })
  }
  return { x: 0.5, y: 0.5 }
}

/**
 * Set or clear a per-shot focus override. Centre / null removes that aspect key; empty map removes the field.
 * Mutates `clip` (call from an `edit()` step so undo sticks).
 */
export function setClipAspectFocus(clip: ClipInstance, aspect: AspectId, focus: AspectFocus | null): void {
  const next = { ...(clip.aspectFocus ?? {}) }
  if (!focus || isCentreFocus(clampFocus(focus))) delete next[aspect]
  else next[aspect] = clampFocus(focus)
  const keys = Object.keys(next) as AspectId[]
  if (!keys.length) delete clip.aspectFocus
  else clip.aspectFocus = next
}

/** Whether any clip in the arrangement (or nested sequences' clips passed separately) stores an override. */
export function arrangementUsesAspectReframe(a: Arrangement): boolean {
  return a.scenes.some((s) => s.panels.some((p) => p.clips.some((c) => c.aspectFocus && Object.keys(c.aspectFocus).length > 0)))
}

/** Deep-copy `aspectFocus` for structuredCloneClip (spread alone aliases the map). */
export function cloneAspectFocus(map: AspectFocusMap | undefined): AspectFocusMap | undefined {
  if (!map) return undefined
  const out: AspectFocusMap = {}
  for (const id of ASPECT_IDS) {
    const f = map[id]
    if (f) out[id] = { x: f.x, y: f.y }
  }
  return Object.keys(out).length ? out : undefined
}
