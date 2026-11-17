import type { Lane } from '../timeline'
import type { Arrangement, ScenePanel } from './model'

/**
 * Panel opacity (T30): a panel of a scene can be see-through. Its picture (after its filters,
 * framing, crop and flip, with its clip transitions) is laid over what is behind it (the scene's
 * background, gaps, other panels) at this opacity; its texts, overlays and sound don't change.
 *
 * Preview and export use the same formula on 8-bit values: the opacity becomes an alpha of
 * 0..255 (`alpha8`), and each channel is `(a·panel + (255 − a)·behind) / 255`, rounded — what
 * FFmpeg's overlay does with a constant alpha plane, and what the preview canvas does with
 * `globalAlpha = a / 255`. At alpha 0 the panel isn't decoded or drawn at all (its timing stays).
 */

/** A stored opacity read safely: 1 when unset or not a number, else clamped to 0..1. */
export function opacityOf(p: Pick<ScenePanel, 'opacity'> | undefined): number {
  const o = p?.opacity
  return typeof o === 'number' && Number.isFinite(o) ? Math.max(0, Math.min(1, o)) : 1
}

/** The value to store: undefined when fully shown (or junk), else clamped to 0..1. */
export function cleanOpacity(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
  const o = Math.max(0, Math.min(1, v))
  return o >= 1 ? undefined : o
}

/** The 8-bit alpha both preview and export blend with. */
export const alpha8 = (opacity: number): number => Math.round(Math.max(0, Math.min(1, opacity)) * 255)

/** The canvas `globalAlpha` for an opacity (the 8-bit alpha, so the preview rounds as the export does). */
export const shownAlpha = (opacity: number): number => alpha8(opacity) / 255

/** One 8-bit channel of the panel laid over what is behind it. */
export function blendChannel(panel: number, behind: number, opacity: number): number {
  const a = alpha8(opacity)
  return Math.round((a * panel + (255 - a) * behind) / 255)
}

/** True when the panel isn't drawn at all in its scene (opacity 0 or persisted `hidden`). */
export const isHidden = (p: Pick<ScenePanel, 'opacity' | 'hidden'> | undefined): boolean =>
  p?.hidden === true || alpha8(opacityOf(p)) === 0

/** True when the panel blends with what is behind it (neither hidden nor fully shown). */
export const isSeeThrough = (p: Pick<ScenePanel, 'opacity'> | undefined): boolean => {
  const a = alpha8(opacityOf(p))
  return a > 0 && a < 255
}

/** The lane's opacity field (set only when the panel isn't fully shown). */
export function laneOpacity(p: ScenePanel): { opacity?: number } {
  const o = opacityOf(p)
  return alpha8(o) < 255 ? { opacity: o } : {}
}

/**
 * FFmpeg filters that give a panel's stream its opacity before it is overlaid on the scene (empty
 * when fully shown). The constant alpha plane makes `overlay` blend it as `blendChannel` does.
 */
export function ffOpacity(opacity: number | undefined): string {
  const a = alpha8(opacity ?? 1)
  return a >= 255 ? '' : `,format=yuva420p,lut=a=${a}`
}

/**
 * The lanes of a scene the export decodes and composes, with their rectangles: hidden panels are
 * left out. A shown mirror of a hidden panel keeps showing that panel's clips (it gets its own
 * stream of them, as a mirror of a different size does).
 */
export function shownLanes<R>(lanes: Lane[], rects: R[]): { lanes: Lane[]; rects: R[] } {
  const hidden = new Set(lanes.filter((l) => l.opacity !== undefined && alpha8(l.opacity) === 0).map((l) => l.panel))
  if (!hidden.size) return { lanes, rects }
  const byPanel = new Map(lanes.map((l) => [l.panel, l]))
  const out: { lanes: Lane[]; rects: R[] } = { lanes: [], rects: [] }
  lanes.forEach((l, i) => {
    if (hidden.has(l.panel)) return
    const src = l.mirrorOf !== null && hidden.has(l.mirrorOf) ? byPanel.get(l.mirrorOf) : undefined
    out.lanes.push(src ? { ...l, mirrorOf: null, clips: src.clips } : l)
    out.rects.push(rects[i] ?? rects[0])
  })
  return out
}

/** Panels the export decodes in a scene (hidden / opacity-0 ones aren't). */
export const shownPanelCount = (panels: ScenePanel[]): number => panels.filter((p) => !isHidden(p)).length

/**
 * Cleans opacities read from a file: missing stays missing (fully shown), numbers are clamped to
 * 0..1 and 1 is dropped, anything else is dropped. Returns the same arrangement when nothing changed.
 */
export function normalizeOpacities(a: Arrangement): Arrangement {
  let changed = false
  const scenes = a.scenes.map((s) => {
    if (!s.panels.some((p) => 'opacity' in p)) return s
    const panels = s.panels.map((p) => {
      if (!('opacity' in p)) return p
      const o = cleanOpacity(p.opacity)
      if (o === p.opacity) return p
      changed = true
      const { opacity: _o, ...rest } = p
      return o === undefined ? rest : { ...rest, opacity: o }
    })
    return { ...s, panels }
  })
  return changed ? { ...a, scenes } : a
}
