import type { FilterName, TransitionKind } from '../types'
import { BLEND_LABELS, FF_BLEND } from '../montage/blendOps'
import type { BlendMode } from '../montage/model'
import type { CostClass, ImplRef, OperationDef, OutOfCore, ParamSpec, PreviewVariant } from './types'
// LAY-luma-key: keyOps symbols referenced by KEY_LUMA impls (test/vor checks file+symbol).

/**
 * The operations that exist today, with where their preview and FFmpeg code lives. Stage A: this is
 * a description only; nothing reads it at render time. `test/vor.test.ts` checks that every filter,
 * blend mode and transition kind in the product is registered, that every referenced file/symbol
 * exists, and that every operation has a parity fixture in docs/benchmarks/parity-fixtures.json.
 */

const KF = ['constant', 'keyframes'] as const
const CONST = ['constant'] as const

const strength = (): ParamSpec => ({ id: 'strength', unit: 'ratio', min: 0, max: 1, default: 1, drivers: CONST })
const costOf = (weight: number): { class: CostClass; weight: number } => ({
  class: weight <= 1 ? 'trivial' : weight < 2 ? 'light' : weight < 3 ? 'moderate' : 'heavy',
  weight
})

const impl = (backend: ImplRef['backend'], level: ImplRef['level'], file: string, symbol: string): ImplRef => ({ backend, level, file, symbol })

const PREVIEW_CHEAP: PreviewVariant = { skippable: true, reducedResolution: 'same' }
const STD_TOLERANCE = { meanAbsDiff: 3 }

// ---- Looks (filters) ----

interface LookRow {
  name: Exclude<FilterName, 'none'>
  label: string
  weight: number
  outOfCore: OutOfCore
  /** Shader-only filters have no CSS equivalent in the preview. */
  shader: boolean
  knownDifference?: string
}

const LOOKS: LookRow[] = [
  { name: 'colorBoost', label: 'Colour boost', weight: 1, outOfCore: { class: 'per-pixel' }, shader: false },
  { name: 'contrastSharpen', label: 'Contrast and sharpen', weight: 2.5, outOfCore: { class: 'neighbourhood', haloPx: 2 }, shader: true },
  { name: 'sepia', label: 'Sepia', weight: 1, outOfCore: { class: 'per-pixel' }, shader: false, knownDifference: 'P3 sepia: about 1 px edge difference (parity-results.md)' },
  { name: 'invert', label: 'Invert', weight: 1, outOfCore: { class: 'per-pixel' }, shader: false },
  { name: 'vignette', label: 'Vignette', weight: 1.5, outOfCore: { class: 'per-pixel', needsFrameCoords: true }, shader: true },
  { name: 'bwContrast', label: 'Black and white, high contrast', weight: 1, outOfCore: { class: 'per-pixel' }, shader: false },
  { name: 'warm', label: 'Warm', weight: 1, outOfCore: { class: 'per-pixel' }, shader: true },
  { name: 'cool', label: 'Cool', weight: 1, outOfCore: { class: 'per-pixel' }, shader: true },
  { name: 'chromatic', label: 'Chromatic aberration', weight: 2, outOfCore: { class: 'neighbourhood', haloPx: 'strength-scaled' }, shader: true },
  {
    name: 'grain',
    label: 'Grain',
    weight: 1.5,
    outOfCore: { class: 'per-pixel', needsFrameCoords: true },
    shader: true,
    knownDifference: 'trig grain is deterministic; sub-pixel sampling may differ by ~1–2 mean abs (EN-8)'
  },
  {
    name: 'softGlow',
    label: 'Soft glow',
    weight: 2.5,
    outOfCore: { class: 'neighbourhood', haloPx: 3 },
    shader: true,
    knownDifference: '7×7 box unsharp vs FFmpeg unsharp kernel; edges may differ slightly'
  }
]

const look = (r: LookRow): OperationDef => ({
  id: `look.${r.name}`,
  version: 1,
  group: 'look',
  label: r.label,
  params: [strength()],
  colourSpace: 'display-rgb8',
  alpha: 'preserve',
  time: 'none',
  determinism: 'tolerance',
  tolerance: r.knownDifference ? { ...STD_TOLERANCE, knownDifference: r.knownDifference } : STD_TOLERANCE,
  cost: costOf(r.weight),
  live: r.weight >= 2 ? 'reduced-quality' : 'safe',
  outOfCore: r.outOfCore,
  previewVariant: r.weight >= 2 ? { skippable: true, reducedResolution: 'cheaper-approximation', note: 'neighbourhood effect: halo shrinks with the preview scale' } : PREVIEW_CHEAP,
  impls: [
    r.shader
      ? impl('preview-webgl', 'native', 'src/renderer/src/preview/filtergl.ts', 'filterGL')
      : impl('preview-canvas', 'native', 'src/renderer/src/preview/compositor.ts', 'cssFilter'),
    impl('ffmpeg', 'native', 'src/shared/montage/filters.ts', 'ffFilter')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: `look.${r.name}` }
})

// ---- Blend modes ----

const BLENDS: Record<BlendMode, { label: string; ff: string }> = Object.fromEntries(
  (Object.keys(FF_BLEND) as BlendMode[]).map((mode) => [mode, { label: BLEND_LABELS[mode].split(' (')[0], ff: FF_BLEND[mode] }])
) as Record<BlendMode, { label: string; ff: string }>

const blend = (mode: BlendMode): OperationDef => ({
  id: `blend.${mode}`,
  version: 1,
  group: 'blend',
  label: BLENDS[mode].label,
  params: [{ id: 'opacity', unit: 'ratio', min: 0, max: 1, default: 1, drivers: KF }],
  colourSpace: 'display-rgb8',
  alpha: 'premultiplied-in',
  time: 'none',
  determinism: 'tolerance',
  tolerance: STD_TOLERANCE,
  cost: costOf(1),
  live: 'safe',
  outOfCore: { class: 'per-pixel' },
  previewVariant: { skippable: mode !== 'normal', reducedResolution: 'same', note: mode === 'normal' ? 'normal is the base composite and is never skipped' : undefined },
  impls: [
    impl('preview-canvas', 'native', 'src/shared/montage/blendOps.ts', 'COMPOSITE'),
    impl('ffmpeg', 'native', 'src/shared/montage/blendOps.ts', 'FF_BLEND')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: `blend.${mode}` }
})

// ---- Transitions ----

const TRANSITIONS: Record<Exclude<TransitionKind, 'cut'>, { label: string; params: ParamSpec[]; weight: number; time: number }> = {
  dissolve: { label: 'Dissolve', params: [], weight: 1, time: 0 },
  fade: { label: 'Fade through colour', params: [{ id: 'color', unit: 'hex-colour', default: '#000000', drivers: CONST }], weight: 1, time: 0 },
  spiral: { label: 'Spiral', params: shaped(['direction', 'intensity', 'softness']), weight: 3, time: 0 },
  pulseZoom: { label: 'Pulse zoom', params: shaped(['intensity', 'softness']), weight: 3, time: 0 },
  radialWipe: { label: 'Radial wipe', params: shaped(['direction', 'softness']), weight: 2, time: 0 },
  breathe: { label: 'Breathe', params: shaped(['intensity']), weight: 2.5, time: 0 },
  tunnel: { label: 'Tunnel', params: shaped(['intensity', 'softness']), weight: 3, time: 0 },
  lumaWipe: { label: 'Luma wipe', params: shaped(['softness']), weight: 2, time: 0 },
  lumaWipeInverse: { label: 'Luma wipe (inverse)', params: shaped(['softness']), weight: 2, time: 0 }
}

function shaped(which: ('direction' | 'intensity' | 'softness')[]): ParamSpec[] {
  const all: Record<string, ParamSpec> = {
    direction: { id: 'direction', unit: 'enum', default: 'cw', options: ['cw', 'ccw'], drivers: CONST },
    intensity: { id: 'intensity', unit: 'ratio', min: 0, max: 1, default: 0.5, drivers: CONST },
    softness: { id: 'softness', unit: 'ratio', min: 0, max: 1, default: 0.3, drivers: CONST }
  }
  return which.map((k) => all[k])
}

const transition = (kind: Exclude<TransitionKind, 'cut'>): OperationDef => {
  const t = TRANSITIONS[kind]
  const isShaped = kind !== 'dissolve' && kind !== 'fade'
  const zooms = kind === 'spiral' ? false : kind === 'pulseZoom' || kind === 'tunnel' || kind === 'breathe'
  return {
    id: `transition.${kind}`,
    version: 1,
    group: 'transition',
    label: t.label,
    params: [{ id: 'duration', unit: 'seconds', min: 0, max: 10, default: 1, drivers: CONST }, ...t.params],
    colourSpace: 'display-rgb8',
    alpha: 'ignores',
    // The join mixes `before` frames of one picture with `after` frames of the next (planJoins).
    time: 'per-frame',
    determinism: 'tolerance',
    tolerance: STD_TOLERANCE,
    cost: costOf(t.weight),
    live: 'reduced-quality',
    // A zoom reads source pixels away from the output pixel; the others are per-pixel masks of two pictures.
    outOfCore: zooms ? { class: 'geometric-roi', mapping: 'affine' } : { class: 'per-pixel', needsFrameCoords: isShaped },
    previewVariant: { skippable: true, reducedResolution: isShaped ? 'cheaper-approximation' : 'same', note: 'a skipped transition plays as a cut in the preview only' },
    impls: [
      impl('preview-webgl', 'native', 'src/renderer/src/preview/transitiongl.ts', 'transitionGL'),
      impl('ffmpeg', 'native', isShaped ? 'src/main/txgraph.ts' : 'src/main/graphs.ts', isShaped ? 'shapedGraph' : 'joinGraph')
    ],
    cpuPath: 'ffmpeg',
    parity: { id: `transition.${kind}` }
  }
}

// ---- Single operations ----

const OPACITY: OperationDef = {
  id: 'composite.opacity',
  version: 1,
  group: 'opacity',
  label: 'Panel opacity',
  params: [{ id: 'opacity', unit: 'ratio', min: 0, max: 1, default: 1, drivers: KF }],
  colourSpace: 'display-rgb8',
  alpha: 'premultiplied-in',
  time: 'none',
  determinism: 'tolerance',
  tolerance: STD_TOLERANCE,
  cost: costOf(1),
  live: 'safe',
  outOfCore: { class: 'per-pixel' },
  previewVariant: { skippable: false, reducedResolution: 'same', note: 'part of the base composite' },
  impls: [
    impl('preview-canvas', 'native', 'src/renderer/src/preview/compositor.ts', 'shownAlpha'),
    impl('ffmpeg', 'native', 'src/main/sceneGraph.ts', 'sceneGraphRaw')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'composite.opacity' }
}

const TRANSFORM: OperationDef = {
  id: 'transform.affine',
  version: 1,
  group: 'transform',
  label: 'Move, scale, rotate',
  params: [
    { id: 'x', unit: 'ratio', min: -1, max: 1, default: 0, drivers: KF },
    { id: 'y', unit: 'ratio', min: -1, max: 1, default: 0, drivers: KF },
    { id: 'scale', unit: 'ratio', min: 0.1, max: 10, default: 1, drivers: KF },
    { id: 'rotation', unit: 'degrees', min: -360, max: 360, default: 0, drivers: KF }
  ],
  colourSpace: 'display-rgb8',
  alpha: 'preserve',
  time: 'per-frame',
  determinism: 'tolerance',
  tolerance: { meanAbsDiff: 3, knownDifference: 'resampling filters differ between canvas and FFmpeg; edge pixels only' },
  cost: costOf(1.5),
  live: 'safe',
  outOfCore: { class: 'geometric-roi', mapping: 'perspective' },
  previewVariant: { skippable: false, reducedResolution: 'same', note: 'placement is the layout; skipping it would show the wrong picture' },
  // Clip picture KF and panel motion (M2 ScenePanel.kf / panelMotion recipes) share visualAt + visualChain.
  impls: [
    impl('preview-canvas', 'native', 'src/renderer/src/preview/compositor.ts', 'paint'),
    impl('ffmpeg', 'native', 'src/shared/montage/kfVisual.ts', 'visualChain'),
    impl('ffmpeg', 'native', 'src/main/sceneGraph.ts', 'sceneGraphRaw'),
    impl('preview-canvas', 'native', 'src/shared/montage/panelMotion.ts', 'combinePanelMotion')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'transform.affine' }
}

const CROP: OperationDef = {
  id: 'geometry.crop',
  version: 1,
  group: 'crop',
  label: 'Crop to panel',
  params: [
    { id: 'cropX', unit: 'ratio', min: 0, max: 1, default: 0, drivers: KF },
    { id: 'cropY', unit: 'ratio', min: 0, max: 1, default: 0, drivers: KF },
    { id: 'cropW', unit: 'ratio', min: 0, max: 1, default: 1, drivers: KF },
    { id: 'cropH', unit: 'ratio', min: 0, max: 1, default: 1, drivers: KF }
  ],
  colourSpace: 'source-native',
  alpha: 'preserve',
  time: 'none',
  determinism: 'bit-exact',
  tolerance: STD_TOLERANCE,
  cost: costOf(0.5),
  live: 'safe',
  outOfCore: { class: 'geometric-roi', mapping: 'crop' },
  previewVariant: { skippable: false, reducedResolution: 'same', note: 'framing; skipping it would show the wrong picture' },
  // One shared function (`panelCrop`) computes the rectangle for both sides.
  impls: [
    impl('preview-canvas', 'native', 'src/shared/montage/panelCrop.ts', 'panelCrop'),
    impl('ffmpeg', 'native', 'src/shared/montage/panelCrop.ts', 'panelCrop')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'geometry.crop' }
}

const TEXT: OperationDef = {
  id: 'text.render',
  version: 1,
  group: 'text',
  label: 'Text and titles',
  params: [
    { id: 'opacity', unit: 'ratio', min: 0, max: 1, default: 1, drivers: KF },
    { id: 'fadeIn', unit: 'seconds', min: 0, max: 60, default: 0, drivers: CONST },
    { id: 'fadeOut', unit: 'seconds', min: 0, max: 60, default: 0, drivers: CONST }
  ],
  colourSpace: 'display-rgb8',
  alpha: 'generates',
  time: 'per-frame',
  // Fonts and the text worker are rasterised in Chromium; the export overlays those images.
  determinism: 'tolerance',
  tolerance: STD_TOLERANCE,
  cost: costOf(2),
  live: 'reduced-quality',
  outOfCore: { class: 'whole-frame-only', limit: 'text images are rasterised at output size by one worker canvas (browser canvas size limit)' },
  previewVariant: { skippable: false, reducedResolution: 'same', note: 'text is part of the content; not skippable' },
  impls: [
    impl('preview-canvas', 'native', 'src/renderer/src/text/draw.ts', 'drawTextBlock'),
    impl('ffmpeg', 'native', 'src/main/textRender.ts', 'renderTextImages')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'text.render' }
}

/** Classical luma key (LAY-luma-key). Chroma (X1) registers a sibling op later — same key family. */
const KEY_LUMA: OperationDef = {
  id: 'key.luma',
  version: 1,
  group: 'key',
  label: 'Luma key',
  params: [
    { id: 'threshold', unit: 'ratio', min: 0, max: 1, default: 0.5, drivers: CONST },
    { id: 'softness', unit: 'ratio', min: 0, max: 1, default: 0.1, drivers: CONST },
    { id: 'invert', unit: 'enum', default: 'false', options: ['false', 'true'], drivers: CONST }
  ],
  colourSpace: 'display-rgb8',
  alpha: 'generates',
  time: 'none',
  determinism: 'tolerance',
  tolerance: {
    ...STD_TOLERANCE,
    knownDifference: 'preview Rec.709 softstep vs FFmpeg lumakey threshold/tolerance/softness; soft edges may differ by a few levels (EN-8)'
  },
  cost: costOf(1.5),
  live: 'reduced-quality',
  outOfCore: { class: 'per-pixel' },
  previewVariant: { skippable: true, reducedResolution: 'same', note: 'CPU ImageData path; skipped preview shows the unkeyed picture' },
  impls: [
    impl('preview-canvas', 'native', 'src/shared/montage/keyOps.ts', 'applyLumaKeyRgba'),
    impl('ffmpeg', 'native', 'src/shared/montage/keyOps.ts', 'ffLumaKey')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'key.luma' }
}

/** Vector masks + garbage mattes (LAY-masks). Distinct from panel-exclusion overlayMask. */
const MASK_VECTOR: OperationDef = {
  id: 'mask.vector',
  version: 1,
  group: 'mask',
  label: 'Vector mask',
  params: [
    { id: 'shape', unit: 'enum', default: 'rect', options: ['rect', 'ellipse', 'polygon', 'bezier'], drivers: CONST },
    { id: 'feather', unit: 'ratio', min: 0, max: 1, default: 0, drivers: KF },
    { id: 'opacity', unit: 'ratio', min: 0, max: 1, default: 1, drivers: KF },
    { id: 'invert', unit: 'enum', default: 'false', options: ['false', 'true'], drivers: CONST },
    { id: 'garbage', unit: 'enum', default: 'false', options: ['false', 'true'], drivers: CONST }
  ],
  colourSpace: 'display-rgb8',
  alpha: 'generates',
  time: 'none',
  determinism: 'tolerance',
  tolerance: {
    ...STD_TOLERANCE,
    knownDifference:
      'preview softstep / polygon raster vs FFmpeg geq (rect/ellipse) or drawn alphamerge (polygon/Bezier); soft edges and poly fill may differ by a few levels (EN-8 ROI)'
  },
  cost: costOf(2),
  live: 'reduced-quality',
  outOfCore: { class: 'per-pixel' },
  previewVariant: { skippable: true, reducedResolution: 'same', note: 'CPU ImageData path; skipped preview shows the unmasked picture' },
  impls: [
    impl('preview-canvas', 'native', 'src/shared/montage/maskOps.ts', 'applyMasksRgba'),
    impl('ffmpeg', 'native', 'src/shared/montage/maskOps.ts', 'ffMasks')
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'mask.vector' }
}

export const OPERATIONS: readonly OperationDef[] = [
  ...LOOKS.map(look),
  ...(Object.keys(BLENDS) as BlendMode[]).map(blend),
  OPACITY,
  TRANSFORM,
  CROP,
  ...(Object.keys(TRANSITIONS) as Exclude<TransitionKind, 'cut'>[]).map(transition),
  TEXT,
  KEY_LUMA,
  MASK_VECTOR
]

// Grade ops are declared in gradeOps.ts but not merged here until COLOUR-K5 adds parity fixtures.
export { GRADE_ADJUST, GRADE_OPERATIONS, gradeOperation, gradeOpColourSpace } from './gradeOps'

// 3D pass ops (flag compositing3d): declared like grade ops, not merged until the GPU path adds parity fixtures.
export { SCENE3D_EVAL, SCENE3D_OPERATIONS, SCENE3D_RASTERISE } from './scene3dOps'

const BY_ID: ReadonlyMap<string, OperationDef> = new Map(OPERATIONS.map((o) => [o.id, o]))

export const operation = (id: string): OperationDef | undefined => BY_ID.get(id)
export const operationId = (group: 'look' | 'blend' | 'transition' | 'grade', name: string): string => `${group}.${name}`

/** Implementation to use on a backend, or null with level 'unsupported'. */
export function backendFor(op: OperationDef, backend: ImplRef['backend']): { impl: ImplRef | null; level: ImplRef['level'] } {
  const impl = op.impls.find((i) => i.backend === backend) ?? null
  return { impl, level: impl ? impl.level : 'unsupported' }
}

/** Whether a playback setting may skip the operation (export never skips). */
export const skippableOnPlayback = (op: OperationDef): boolean => op.previewVariant.skippable
