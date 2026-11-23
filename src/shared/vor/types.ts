/**
 * Visual Operation Registry (VOR) types, Stage A (SA1). Pure data: nothing here changes how the
 * preview or the FFmpeg export renders. The registry describes the operations that exist today so
 * a later render plan can schedule them, pick a backend and check preview/export parity.
 * Spec: docs/spec/2026-11-05-visual-operation-registry.md.
 */

/** Kind of value a parameter carries; `unit` says how to read the number. */
export type ParamUnit = 'none' | 'ratio' | 'percent' | 'degrees' | 'radians' | 'pixels' | 'seconds' | 'frames' | 'hex-colour' | 'enum'

export interface ParamSpec {
  id: string
  unit: ParamUnit
  /** Inclusive range for numeric params (omit for enum/colour). */
  min?: number
  max?: number
  default: number | string
  /** Allowed values of an enum param. */
  options?: readonly string[]
  /** What can drive it over time; always includes 'constant'. */
  drivers: readonly ParamDriver[]
}

/** What may set a parameter's value. Only 'constant' and 'keyframes' exist in the product today. */
export type ParamDriver = 'constant' | 'keyframes' | 'automation' | 'analysis-track' | 'midi-event' | 'live-meter'

export type WorkingColourSpace = 'display-rgb8' | 'linear-light' | 'source-native'

/** How the operation treats the alpha channel. */
export type AlphaRule = 'preserve' | 'premultiplied-in' | 'generates' | 'ignores'

export type TimeDependence = 'none' | 'per-frame' | 'temporal-window' | 'stateful'

export type DeterminismClass =
  /** Same input gives identical bytes on the same backend. */
  | 'bit-exact'
  /** Same input gives results within `tolerance` across machines/drivers. */
  | 'tolerance'
  /** Depends on machine or a random seed outside the project. */
  | 'non-deterministic'

/** Allowed preview-vs-export difference (0..255 scale, as in the ARCH-3 gate). */
export interface Tolerance {
  meanAbsDiff: number
  /** Known larger differences are recorded, not hidden (parity-results.md). */
  knownDifference?: string
}

/** Relative cost; `weight` is per pixel relative to one simple colour filter (= 1), as in `lookCost`. */
export type CostClass = 'trivial' | 'light' | 'moderate' | 'heavy'
export interface Cost {
  class: CostClass
  weight: number
}

/** Whether the operation may run in a live (low-latency) path. */
export type LiveSafety = 'safe' | 'reduced-quality' | 'offline-only'

/** Backend capability levels. */
export type BackendLevel = 'native' | 'optimised' | 'offline-only' | 'fallback' | 'unsupported'

export type BackendId = 'preview-canvas' | 'preview-webgl' | 'ffmpeg' | 'cpu'

export interface ImplRef {
  backend: BackendId
  level: BackendLevel
  /** Repo-relative file and an identifier that must appear in it (checked by test/vor.test.ts). */
  file: string
  symbol: string
}

/**
 * Out-of-core class (ARCHITECTURE-READINESS "Update 18:40"): how an operation can be run on tiles
 * of a frame that is too big to hold whole.
 */
export type OutOfCore =
  | { class: 'per-pixel'; /** Needs the pixel's position in the whole frame (a tile must be given its offset). */ needsFrameCoords?: boolean }
  | { class: 'neighbourhood'; haloPx: number | 'strength-scaled' }
  | { class: 'geometric-roi'; mapping: 'affine' | 'crop' | 'perspective' }
  | { class: 'global-statistics'; pass: 'analysis' }
  | { class: 'temporal-window'; frames: number }
  | { class: 'whole-frame-only'; limit: string }

/** Reduced-quality variant for preview (hardware-adaptive addendum). */
export interface PreviewVariant {
  /** Whether the op may be skipped on playback when the machine is slow (export never skips). */
  skippable: boolean
  /** Variant used at reduced preview resolution, or null if the full version is cheap enough. */
  reducedResolution: 'same' | 'cheaper-approximation' | 'none'
  note?: string
}

export type OpGroup = 'look' | 'blend' | 'opacity' | 'transform' | 'crop' | 'transition' | 'text' | 'grade' | 'key' | 'mask' | 'image' | 'scene3d'

export interface ParityFixtureRef {
  /** Id in docs/benchmarks/parity-fixtures.json. */
  id: string
}

export interface OperationDef {
  /** Stable id, e.g. `look.sepia`. */
  id: string
  /** Bump when the maths or graph of the operation changes. */
  version: number
  group: OpGroup
  label: string
  params: readonly ParamSpec[]
  colourSpace: WorkingColourSpace
  alpha: AlphaRule
  time: TimeDependence
  determinism: DeterminismClass
  tolerance: Tolerance
  cost: Cost
  live: LiveSafety
  outOfCore: OutOfCore
  previewVariant: PreviewVariant
  /** At least one preview and one export implementation, plus a CPU path or explicit fallback. */
  impls: readonly ImplRef[]
  /** Explicit statement when no CPU path exists; the FFmpeg path is CPU-capable on every machine. */
  cpuPath: 'ffmpeg' | 'canvas2d' | 'explicit-fallback'
  parity: ParityFixtureRef
}

/** Result of `backendFor`: the chosen implementation and why. */
export interface BackendChoice {
  impl: ImplRef | null
  level: BackendLevel
}
