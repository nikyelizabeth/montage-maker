/**
 * Panel / layout motion (M2): entrance, exit, stagger and rectangle morph as **ScenePanel.kf** (K1).
 * Pure. Preview and export already sample visual keyframes (`kfVisual.visualAt` / `visualChain`); this module only
 * decides the numbers and the scene/project defaults. No second motion engine.
 *
 * Panel times are scene-local seconds (same as `ScenePanel.kf` in model.ts). Borders and stacking stay G2/G3:
 * edges follow the layout cell; motion moves the cell picture inside that cell (same transform.affine path).
 */
import { cleanKeys, type EasingKind, type KeyframeMap } from './keyframes'
import { visualAt, type VisualState } from './kfVisual'

/** Named entrance/exit recipes (no vendor brand names). */
export type PanelMotionPreset =
  | 'none'
  | 'fade'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'slideDown'
  | 'zoom'
  | 'fadeSlide'
  | 'fadeZoom'

export const PANEL_MOTION_PRESETS: readonly PanelMotionPreset[] = [
  'none',
  'fade',
  'slideLeft',
  'slideRight',
  'slideUp',
  'slideDown',
  'zoom',
  'fadeSlide',
  'fadeZoom'
]

export type PanelMotionEasing = Extract<EasingKind, 'linear' | 'in' | 'out' | 'inOut'>

/** Per-scene or project defaults (omit / none = no automatic recipe). Older builds ignore the field. */
export interface PanelMotionDefaults {
  enter?: PanelMotionPreset
  exit?: PanelMotionPreset
  /** Seconds for one panel's enter or exit (default 0.5). */
  duration?: number
  /** Seconds between successive panels in draw order (default 0.08). */
  stagger?: number
  easing?: PanelMotionEasing
}

export const PANEL_MOTION_DEFAULT_DURATION = 0.5
export const PANEL_MOTION_DEFAULT_STAGGER = 0.08
export const PANEL_MOTION_DEFAULT_EASING: PanelMotionEasing = 'inOut'
/** How far a slide starts off the cell (fraction of cell size). */
export const PANEL_MOTION_SLIDE = 1
/** Zoom start scale for enter (end for exit). */
export const PANEL_MOTION_ZOOM = 0.55

const clampDur = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return PANEL_MOTION_DEFAULT_DURATION
  return Math.max(0, Math.min(30, v))
}
const clampStagger = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return PANEL_MOTION_DEFAULT_STAGGER
  return Math.max(0, Math.min(5, v))
}

/** Safe defaults object (unknown fields dropped; empty → undefined). */
export function cleanPanelMotionDefaults(raw: unknown): PanelMotionDefaults | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const enter = typeof o.enter === 'string' && (PANEL_MOTION_PRESETS as readonly string[]).includes(o.enter) ? (o.enter as PanelMotionPreset) : undefined
  const exit = typeof o.exit === 'string' && (PANEL_MOTION_PRESETS as readonly string[]).includes(o.exit) ? (o.exit as PanelMotionPreset) : undefined
  const easing =
    o.easing === 'linear' || o.easing === 'in' || o.easing === 'out' || o.easing === 'inOut' ? (o.easing as PanelMotionEasing) : undefined
  const duration = typeof o.duration === 'number' && Number.isFinite(o.duration) ? clampDur(o.duration) : undefined
  const stagger = typeof o.stagger === 'number' && Number.isFinite(o.stagger) ? clampStagger(o.stagger) : undefined
  const out: PanelMotionDefaults = {}
  if (enter && enter !== 'none') out.enter = enter
  if (exit && exit !== 'none') out.exit = exit
  if (duration !== undefined && duration !== PANEL_MOTION_DEFAULT_DURATION) out.duration = duration
  if (stagger !== undefined && stagger !== PANEL_MOTION_DEFAULT_STAGGER) out.stagger = stagger
  if (easing && easing !== PANEL_MOTION_DEFAULT_EASING) out.easing = easing
  return Object.keys(out).length ? out : undefined
}

/** Project default over scene default (scene wins when set). */
export function effectivePanelMotion(
  scene: { panelMotion?: PanelMotionDefaults } | undefined,
  project: PanelMotionDefaults | undefined
): PanelMotionDefaults {
  const s = scene?.panelMotion
  return {
    enter: s?.enter ?? project?.enter,
    exit: s?.exit ?? project?.exit,
    duration: s?.duration ?? project?.duration ?? PANEL_MOTION_DEFAULT_DURATION,
    stagger: s?.stagger ?? project?.stagger ?? PANEL_MOTION_DEFAULT_STAGGER,
    easing: s?.easing ?? project?.easing ?? PANEL_MOTION_DEFAULT_EASING
  }
}

type Phase = 'enter' | 'exit'

function pair(prop: 'x' | 'y' | 'scale' | 'opacity', a: number, b: number, t0: number, t1: number, easing: PanelMotionEasing): NonNullable<KeyframeMap['x']> {
  return cleanKeys(prop, [
    { t: t0, v: a, e: { k: easing } },
    { t: t1, v: b, e: { k: 'linear' } }
  ])
}

/**
 * Keyframes for one panel recipe. `delay` is stagger offset (seconds from scene start for enter,
 * or before scene end for exit). Returns undefined for `none` or zero-length motion.
 */
export function panelMotionKeys(opts: {
  preset: PanelMotionPreset
  phase: Phase
  /** Scene duration (seconds); exit keys sit at the end. */
  sceneDuration: number
  duration?: number
  delay?: number
  easing?: PanelMotionEasing
}): KeyframeMap | undefined {
  const preset = opts.preset
  if (preset === 'none') return undefined
  const dur = clampDur(opts.duration)
  const delay = Math.max(0, opts.delay ?? 0)
  const easing = opts.easing ?? PANEL_MOTION_DEFAULT_EASING
  const sceneDur = Math.max(0, opts.sceneDuration)
  if (dur <= 0 || sceneDur <= 0) return undefined

  let t0: number
  let t1: number
  if (opts.phase === 'enter') {
    t0 = delay
    t1 = Math.min(sceneDur, delay + dur)
  } else {
    t1 = Math.max(0, sceneDur - delay)
    t0 = Math.max(0, t1 - dur)
  }
  if (t1 <= t0 + 1e-9) return undefined

  const fromTo = (enterFrom: number, rest: number): [number, number] => (opts.phase === 'enter' ? [enterFrom, rest] : [rest, enterFrom])

  const out: KeyframeMap = {}
  const put = (prop: 'x' | 'y' | 'scale' | 'opacity', a: number, b: number): void => {
    out[prop] = pair(prop, a, b, t0, t1, easing)
  }

  const fade = preset === 'fade' || preset === 'fadeSlide' || preset === 'fadeZoom'
  const slide =
    preset === 'slideLeft' ||
    preset === 'slideRight' ||
    preset === 'slideUp' ||
    preset === 'slideDown' ||
    preset === 'fadeSlide'
  const zoom = preset === 'zoom' || preset === 'fadeZoom'

  if (fade) {
    const [a, b] = fromTo(0, 1)
    put('opacity', a, b)
  }
  if (slide) {
    const S = PANEL_MOTION_SLIDE
    if (preset === 'slideLeft' || preset === 'fadeSlide') {
      const [a, b] = fromTo(-S, 0)
      put('x', a, b)
    } else if (preset === 'slideRight') {
      const [a, b] = fromTo(S, 0)
      put('x', a, b)
    } else if (preset === 'slideUp') {
      const [a, b] = fromTo(-S, 0)
      put('y', a, b)
    } else if (preset === 'slideDown') {
      const [a, b] = fromTo(S, 0)
      put('y', a, b)
    }
  }
  if (zoom) {
    const [a, b] = fromTo(PANEL_MOTION_ZOOM, 1)
    put('scale', a, b)
  }

  return Object.keys(out).length ? out : undefined
}

/** Visual properties written by panel-motion recipes (crop stays for clip / Ken Burns). */
export const PANEL_MOTION_PROPS = ['x', 'y', 'scale', 'rotation', 'opacity'] as const

/** Drop motion props from a map (leave crop / fx / volume). */
export function clearPanelMotionKeys(kf: KeyframeMap | undefined): KeyframeMap | undefined {
  if (!kf) return undefined
  const out: KeyframeMap = { ...kf }
  for (const p of PANEL_MOTION_PROPS) delete out[p]
  return Object.keys(out).length ? out : undefined
}

/** Merge recipe keys into an existing map (replaces motion props only). */
export function mergePanelMotionKeys(existing: KeyframeMap | undefined, motion: KeyframeMap | undefined): KeyframeMap | undefined {
  const base = clearPanelMotionKeys(existing) ?? {}
  if (!motion) return Object.keys(base).length ? base : undefined
  return { ...base, ...motion }
}

/**
 * Stagger delay for panel index `orderIndex` in back-to-front draw order (0 = first to animate).
 */
export function staggerDelay(orderIndex: number, stagger: number | undefined): number {
  return Math.max(0, orderIndex) * clampStagger(stagger)
}

/**
 * Layout morph: animate from rectangle `from` toward `to` (same coordinate space), expressed as
 * x/y/scale keyframes **relative to `to`** (destination cell). Uniform scale uses min(w,h) ratio so
 * aspect is not stretched. Eased over `[delay, delay+duration]` at scene start.
 */
export function layoutMorphKeys(
  from: { x: number; y: number; w: number; h: number },
  to: { x: number; y: number; w: number; h: number },
  opts?: { duration?: number; delay?: number; easing?: PanelMotionEasing }
): KeyframeMap | undefined {
  const dur = clampDur(opts?.duration)
  const delay = Math.max(0, opts?.delay ?? 0)
  const easing = opts?.easing ?? PANEL_MOTION_DEFAULT_EASING
  if (dur <= 0 || to.w <= 0 || to.h <= 0) return undefined
  const sx = from.w / to.w
  const sy = from.h / to.h
  const scale0 = Math.max(0.05, Math.min(sx, sy))
  const fromCx = from.x + from.w / 2
  const fromCy = from.y + from.h / 2
  const toCx = to.x + to.w / 2
  const toCy = to.y + to.h / 2
  // Offset as a fraction of the destination cell (same convention as transform.affine / visualAt).
  const x0 = (fromCx - toCx) / to.w
  const y0 = (fromCy - toCy) / to.h
  const t0 = delay
  const t1 = delay + dur
  if (Math.abs(x0) < 1e-9 && Math.abs(y0) < 1e-9 && Math.abs(scale0 - 1) < 1e-9) return undefined
  return {
    x: pair('x', x0, 0, t0, t1, easing),
    y: pair('y', y0, 0, t0, t1, easing),
    scale: pair('scale', scale0, 1, t0, t1, easing)
  }
}

/**
 * Compose panel motion (outer) with an existing picture state (clip KF / lane mod). Same rule as
 * `combineLaneMod`: position and rotation add, scale and opacity multiply; crop stays on the base.
 */
export function combinePanelMotion(base: VisualState | undefined, panel: VisualState | undefined): VisualState | undefined {
  if (!panel) return base
  const still = panel.x === 0 && panel.y === 0 && panel.scale === 1 && panel.rotation === 0 && panel.opacity === 1
  if (still) return base
  const b = base ?? visualAt(undefined, 0)
  return {
    ...b,
    x: b.x + panel.x,
    y: b.y + panel.y,
    scale: b.scale * panel.scale,
    rotation: b.rotation + panel.rotation,
    opacity: b.opacity * panel.opacity
  }
}

/** True when the panel map has any motion prop keyed. */
export function hasPanelMotion(panel: { kf?: KeyframeMap } | undefined): boolean {
  const kf = panel?.kf
  if (!kf) return false
  return PANEL_MOTION_PROPS.some((p) => (kf[p]?.length ?? 0) > 0)
}
