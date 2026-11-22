/**
 * VOR declarations for the Image Studio retouch tools (IMG-retouch, IS-2). One operation per tool, generated from the tool list in
 * `shared/imageRetouch.ts`; stills run on the CPU in `applyImageRetouch` for both preview and export (one implementation, no second
 * pipeline). Like the filters these are still-image only and are not merged into OPERATIONS.
 */
import { IMAGE_RETOUCH_TOLERANCE, RETOUCH_TOOLS, RETOUCH_TOOL_LABEL, type RetouchTool } from '../imageRetouch'
import type { ImplRef, OperationDef, ParamSpec } from './types'

const CONST = ['constant'] as const
const impl = (backend: ImplRef['backend']): ImplRef => ({ backend, level: 'native', file: 'src/shared/imageRetouch.ts', symbol: 'applyImageRetouch' })
const COST: Record<RetouchTool, number> = { clone: 1.5, heal: 2, spotHeal: 2.5, dodge: 1, burn: 1, blur: 2.5, sharpen: 2.5, smudge: 2 }

export const imageRetouchOperation = (tool: RetouchTool): OperationDef => {
  const weight = COST[tool]
  const params: ParamSpec[] = [
    { id: 'strength', unit: 'ratio', min: 0, max: 1, default: 0.5, drivers: CONST },
    { id: 'radius', unit: 'ratio', min: 0.002, max: 0.5, default: 0.03, drivers: CONST },
    { id: 'hardness', unit: 'ratio', min: 0, max: 1, default: 0.5, drivers: CONST }
  ]
  return {
    id: `image.retouch.${tool}`,
    version: 1,
    group: 'image',
    label: RETOUCH_TOOL_LABEL[tool],
    params,
    colourSpace: 'display-rgb8',
    alpha: 'preserve',
    time: 'none',
    determinism: 'tolerance',
    tolerance: IMAGE_RETOUCH_TOLERANCE,
    cost: { class: weight <= 1 ? 'trivial' : weight < 2 ? 'light' : weight < 3 ? 'moderate' : 'heavy', weight },
    live: 'reduced-quality',
    outOfCore: tool === 'dodge' || tool === 'burn' || tool === 'clone' ? { class: 'per-pixel', needsFrameCoords: true } : { class: 'neighbourhood', haloPx: 'strength-scaled' },
    previewVariant: { skippable: true, reducedResolution: 'same', note: 'brush size and positions are ratios of the picture, so the preview matches the export' },
    impls: [impl('preview-canvas'), impl('cpu')],
    cpuPath: 'explicit-fallback',
    parity: { id: `image.retouch.${tool}` }
  }
}

export const IMAGE_RETOUCH_OPERATIONS: readonly OperationDef[] = RETOUCH_TOOLS.map(imageRetouchOperation)
