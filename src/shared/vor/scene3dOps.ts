/**
 * VOR declarations for the optional 3D pass (flag `compositing3d`, src/shared/scene3d).
 * Declared, not merged into OPERATIONS: the registry contract there is "export runs natively via FFmpeg"
 * and the 3D pass is a CPU reference rasteriser whose RGBA frame is painted as an ordinary layer (like
 * generator frames). Same precedent as grade ops (gradeOps.ts). Merge when the GPU path lands with
 * parity fixtures (3D-scene-render-b checkpoint 4).
 */
import type { ImplRef, OperationDef, ParamSpec } from './types'

const KF = ['constant', 'keyframes'] as const
const CONST = ['constant'] as const

const impl = (backend: ImplRef['backend'], level: ImplRef['level'], file: string, symbol: string): ImplRef => ({ backend, level, file, symbol })

const CPU_FILE = 'src/shared/scene3d/cpu/rasterize.ts'
const EVAL_FILE = 'src/shared/scene3d/eval.ts'

const camera: ParamSpec[] = [
  { id: 'camera.fovDeg', unit: 'degrees', min: 1, max: 170, default: 50, drivers: KF },
  { id: 'camera.focusDistance', unit: 'none', min: 0.01, max: 10000, default: 5, drivers: KF },
  { id: 'camera.fStop', unit: 'none', min: 0.5, max: 64, default: 2.8, drivers: KF }
]

/** Evaluate + rasterise a scene to one RGBA8 straight-alpha frame; export authority is the CPU frame. */
export const SCENE3D_RASTERISE: OperationDef = {
  id: 'scene3d.rasterise',
  version: 1,
  group: 'scene3d',
  label: '3D scene',
  params: camera,
  colourSpace: 'display-rgb8',
  alpha: 'generates',
  time: 'per-frame',
  determinism: 'tolerance',
  tolerance: {
    meanAbsDiff: 3,
    knownDifference:
      'CPU frame is bit-exact on one Node build (last-bit Math.pow/sin/cos/tan differences across CPUs); the future WebGL2 path is compared against the CPU frame by mean abs diff (tolerance recorded with its parity test)'
  },
  cost: { class: 'heavy', weight: 4 },
  live: 'reduced-quality',
  outOfCore: { class: 'whole-frame-only', limit: 'the scene and the frame are rendered whole (SCENE3D_LIMITS bound triangles and size)' },
  previewVariant: { skippable: true, reducedResolution: 'cheaper-approximation', note: 'render at a lower resolution; shadows/DOF may be dropped in preview, never in export' },
  impls: [impl('cpu', 'native', CPU_FILE, 'renderCpu'), impl('preview-canvas', 'fallback', CPU_FILE, 'renderCpu')],
  cpuPath: 'explicit-fallback',
  parity: { id: 'scene3d.rasterise' }
}

/** Sample keyframe tracks, resolve parenting and build the view at time t (pure, shared by every back end). */
export const SCENE3D_EVAL: OperationDef = {
  id: 'scene3d.eval',
  version: 1,
  group: 'scene3d',
  label: '3D scene evaluation',
  params: [{ id: 'time', unit: 'seconds', min: 0, default: 0, drivers: CONST }],
  colourSpace: 'source-native',
  alpha: 'ignores',
  time: 'per-frame',
  determinism: 'bit-exact',
  tolerance: { meanAbsDiff: 0 },
  cost: { class: 'trivial', weight: 1 },
  live: 'safe',
  outOfCore: { class: 'whole-frame-only', limit: 'scene graph only; no pixels' },
  previewVariant: { skippable: false, reducedResolution: 'same', note: 'defines the scene state; every back end reads it' },
  impls: [impl('cpu', 'native', EVAL_FILE, 'evalScene')],
  cpuPath: 'explicit-fallback',
  parity: { id: 'scene3d.eval' }
}

export const SCENE3D_OPERATIONS: readonly OperationDef[] = [SCENE3D_RASTERISE, SCENE3D_EVAL]
