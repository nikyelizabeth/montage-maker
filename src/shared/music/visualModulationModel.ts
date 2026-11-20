/**
 * Music-driven visual modulation: the stored shape and its validator (R14). Split from `visualModulation.ts` without heavy
 * imports because `model.ts` runs `visualModulationProblem` for the `setVisualModulation` command (same split as
 * `modulationModel.ts`). Pure, no IO.
 */
import { isObj } from './check'
import { MOD_CURVES, type ModCurve } from './modulationModel'

/**
 * Picture parameters a modulator may drive, with their units and range. `neutral` is the value with no modulation.
 * Position is a fraction of the frame size (0 = centred, 1 = moved one full width/height right/down).
 */
export const VISUAL_PROPS = {
  opacity: { min: 0, max: 1, neutral: 1, unit: 'fraction' },
  scale: { min: 0.1, max: 4, neutral: 1, unit: 'factor' },
  positionX: { min: -1, max: 1, neutral: 0, unit: 'frame widths' },
  positionY: { min: -1, max: 1, neutral: 0, unit: 'frame heights' },
  rotation: { min: -180, max: 180, neutral: 0, unit: 'degrees' },
  brightness: { min: -1, max: 1, neutral: 0, unit: 'offset' },
  contrast: { min: 0, max: 2, neutral: 1, unit: 'factor' },
  saturation: { min: 0, max: 2, neutral: 1, unit: 'factor' },
  blur: { min: 0, max: 50, neutral: 0, unit: 'pixels' }
} as const
export type VisualProp = keyof typeof VISUAL_PROPS
export const VISUAL_PROP_IDS = Object.keys(VISUAL_PROPS) as VisualProp[]

export const VISUAL_MOD_CAPS = { bindings: 64 } as const
/** Labs flag of the "Modulate picture" UI and its Ctrl K command (the stored bindings play whenever they exist). */
export const PICTURE_MOD_LABS_ID = 'labs.pictureModulation' as const
/** What the picture settings are called in the UI. */
export const VISUAL_PROP_LABELS: Record<VisualProp, string> = {
  opacity: 'Opacity',
  scale: 'Size',
  positionX: 'Position left/right',
  positionY: 'Position up/down',
  rotation: 'Rotation',
  brightness: 'Brightness',
  contrast: 'Contrast',
  saturation: 'Saturation',
  blur: 'Blur'
}
/** Layer id of the whole output picture (all layers together). */
export const VISUAL_OUTPUT_LAYER = 'output'

export interface VisualModBinding {
  /** Id of a modulator in the music section's `modulators`. */
  modulator: string
  /** Video layer id, or `output` for the whole picture. */
  layer: string
  prop: VisualProp
  /** -1..1: fraction of the property's range moved at full modulator output. */
  depth: number
  curve?: ModCurve
  /** 0..1 normalised range the result is held inside. Default 0..1. */
  min?: number
  max?: number
  /** 0..1 normalised centre. Default: the property's neutral value. */
  base?: number
  [unknown: string]: unknown
}

const LAYER_ID = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/
const unit = (v: unknown): boolean => v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1)
export const visualBindingKey = (b: Pick<VisualModBinding, 'modulator' | 'layer' | 'prop'>): string => `${b.modulator}\u0000${b.layer}\u0000${b.prop}`

/** Why `raw` is not a valid binding list (null = valid). The modulator and layer need not exist (kept, skipped when played). */
export function visualModulationProblem(raw: unknown): string | null {
  if (!Array.isArray(raw)) return 'visual modulation must be a list'
  if (raw.length > VISUAL_MOD_CAPS.bindings) return `at most ${VISUAL_MOD_CAPS.bindings} visual bindings`
  const seen = new Set<string>()
  for (const [i, b] of (raw as unknown[]).entries()) {
    const where = `visual binding ${i + 1}`
    if (!isObj(b)) return `${where}: not an object`
    if (typeof b.modulator !== 'string' || !LAYER_ID.test(b.modulator)) return `${where}: the modulator id is invalid`
    if (typeof b.layer !== 'string' || !LAYER_ID.test(b.layer) || b.layer.includes('..')) return `${where}: the layer id is invalid`
    if (typeof b.prop !== 'string' || !Object.prototype.hasOwnProperty.call(VISUAL_PROPS, b.prop)) return `${where}: the picture setting is not modulatable`
    if (typeof b.depth !== 'number' || !Number.isFinite(b.depth) || b.depth < -1 || b.depth > 1) return `${where}: depth must be -1..1`
    if (b.curve !== undefined && !(MOD_CURVES as readonly unknown[]).includes(b.curve)) return `${where}: curve is invalid`
    if (!unit(b.min) || !unit(b.max) || !unit(b.base)) return `${where}: min, max and base must be 0..1`
    if (((b.min as number | undefined) ?? 0) > ((b.max as number | undefined) ?? 1)) return `${where}: min is above max`
    const key = visualBindingKey(b as VisualModBinding)
    if (seen.has(key)) return `${where}: this modulator already drives that setting`
    seen.add(key)
  }
  return null
}
