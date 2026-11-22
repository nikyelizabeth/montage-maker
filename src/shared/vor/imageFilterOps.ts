/**
 * VOR declarations for the Image Studio filter set (IMG-filters, G9-IMG-1). Generated from the single table in
 * `shared/imageFilters.ts` so the maths, the typed params and the registry never drift. Like `gradeOps.ts` these are declared
 * here and not merged into OPERATIONS (they are still-image only; video parity fixtures do not apply). Stills run on the CPU in
 * `applyImageFilters` for both preview and export, so there is one implementation, not a second effects system.
 */
import { IMAGE_FILTERS, IMAGE_FILTER_NAMES, IMAGE_FILTER_TOLERANCE, type ImageFilterName } from '../imageFilters'
import type { ImplRef, OperationDef, ParamSpec } from './types'

const CONST = ['constant'] as const
const impl = (backend: ImplRef['backend']): ImplRef => ({ backend, level: 'native', file: 'src/shared/imageFilters.ts', symbol: 'applyImageFilters' })

const COST: Record<string, number> = { gaussianBlur: 2.5, motionBlur: 3, unsharpMask: 3, addNoise: 1.5, reduceNoise: 3, pinch: 2, swirl: 2, ripple: 2, vignette: 1.5, border: 1 }

export const imageFilterOperation = (name: ImageFilterName): OperationDef => {
  const d = IMAGE_FILTERS[name]
  const weight = COST[name] ?? 2
  const params: ParamSpec[] = d.params.map((q) => ({
    id: q.id,
    unit: q.id === 'angle' ? 'degrees' : q.id === 'seed' ? 'none' : 'ratio',
    min: q.min,
    max: q.max,
    default: q.default,
    drivers: CONST
  }))
  return {
    id: `image.${name}`,
    version: 1,
    group: 'image',
    label: d.label,
    params,
    colourSpace: 'display-rgb8',
    alpha: 'preserve',
    time: 'none',
    determinism: name === 'addNoise' ? 'bit-exact' : 'tolerance',
    tolerance: name === 'addNoise' ? { meanAbsDiff: 0, knownDifference: 'seeded and per pixel: bit-exact for one picture size; grain is finer on a bigger picture (zero-mean, same strength)' } : IMAGE_FILTER_TOLERANCE,
    cost: { class: weight <= 1 ? 'trivial' : weight < 2 ? 'light' : weight < 3 ? 'moderate' : 'heavy', weight },
    live: 'reduced-quality',
    outOfCore: d.halo > 0 ? { class: 'neighbourhood', haloPx: 'strength-scaled' } : { class: 'per-pixel', needsFrameCoords: true },
    previewVariant: { skippable: true, reducedResolution: 'same', note: 'every size is a ratio of the shorter side, so the preview matches the export' },
    impls: [impl('preview-canvas'), impl('cpu')],
    cpuPath: 'explicit-fallback',
    parity: { id: `image.${name}` }
  }
}

export const IMAGE_FILTER_OPERATIONS: readonly OperationDef[] = IMAGE_FILTER_NAMES.map(imageFilterOperation)
