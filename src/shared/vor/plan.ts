/**
 * Render plan (IR), Stage A (SA2). Pure data and pure functions: a description of what an export
 * does, built from the export planner's segments, scenes and joins. Nothing here changes how the
 * export renders; the plan only lists, per stage, the registered operations used, their backend
 * capability, the picture format (bit depth, chroma, transfer, primaries, frame rate), and what a
 * tiled run would need (tiling, region of interest, halo). Later stages route stages by capability.
 * Spec: docs/spec/2026-11-05-render-plan.md.
 *
 * No global resolution ceiling: canvas size is only checked against each stage's own backend
 * capability (`capabilityIssues`). Sizes and byte counts use safe-integer arithmetic (`mulSafe`),
 * so they stay exact beyond 2^31 (and fail loudly, not silently, beyond 2^53).
 */
import { OPERATIONS, backendFor, operation } from './registry'
import type { BackendId, BackendLevel, OperationDef, OutOfCore } from './types'

// ---- Picture format (per stage) ----

export type ChromaFormat = '4:2:0' | '4:2:2' | '4:4:4' | 'rgb'
export type TransferId = 'bt709' | 'srgb' | 'pq' | 'hlg' | 'linear' | 'other'
export type PrimariesId = 'bt709' | 'bt2020' | 'p3' | 'other'

/** Frame rate as a rational; `variable` marks sources without a constant rate. */
export interface Rate {
  num: number
  den: number
  variable?: boolean
}

export interface PictureFormat {
  /** Bits per colour component (8 today, 10 in HDR export, 16 for float/linear stages). */
  bitDepth: number
  chroma: ChromaFormat
  transfer: TransferId
  primaries: PrimariesId
  range: 'limited' | 'full'
  alpha: boolean
}

export const SDR_8: PictureFormat = { bitDepth: 8, chroma: '4:2:0', transfer: 'bt709', primaries: 'bt709', range: 'limited', alpha: false }
export const HDR_10 = (transfer: 'pq' | 'hlg'): PictureFormat => ({ bitDepth: 10, chroma: '4:2:0', transfer, primaries: 'bt2020', range: 'limited', alpha: false })

export const rate = (num: number, den = 1, variable = false): Rate => (variable ? { num, den, variable } : { num, den })
export const rateValue = (r: Rate): number => r.num / r.den

// ---- Regions, tiling, halo ----

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Tiles of `tileW` x `tileH` output pixels; each tile also reads `overlap` pixels around it. */
export interface Tiling {
  tileW: number
  tileH: number
  overlap: number
}

// ---- Plan ----

export interface PlannedOp {
  id: string
  version: number
  params: Record<string, number | string>
  /** Capability per backend, from the registry. */
  backends: { backend: BackendId; level: BackendLevel }[]
  outOfCore: OutOfCore
  /** Pixels of neighbouring picture the operation reads around each output pixel (0: none). */
  haloPx: number
}

export type StageKind = 'segment' | 'transition' | 'scene-composite' | 'background' | 'text'

export interface PlanStage {
  /** The planner's cache key for the stage (segments, transitions) or a derived id. */
  id: string
  kind: StageKind
  scene: number
  /** Panel/lane index inside the scene, when the stage belongs to one. */
  lane?: number
  frames: number
  width: number
  height: number
  input: PictureFormat
  output: PictureFormat
  rate: Rate
  ops: PlannedOp[]
  /** Sum of the operations' halos: what a tile must read beyond its own area. */
  haloPx: number
  /** Region of the stage's input that the whole output needs (the full frame unless an op crops). */
  roi: Rect
  /** Set when the stage must be processed in tiles (declared, or chosen by `tileFor`). */
  tiling?: Tiling
  /** Worst capability across the operations, per backend: a stage runs on a backend only if every op does. */
  capability: { backend: BackendId; level: BackendLevel }[]
  /** Set when the export planner has no registered operation for something the stage does. */
  unregistered: string[]
}

export interface RenderPlan {
  version: 1
  canvas: { width: number; height: number }
  rate: Rate
  output: PictureFormat
  stages: PlanStage[]
}

// ---- Input from the export planner ----

export interface OpRequest {
  id: string
  params?: Record<string, number | string>
}

export interface StageInput {
  id: string
  kind: StageKind
  scene: number
  lane?: number
  frames: number
  width: number
  height: number
  input?: PictureFormat
  output?: PictureFormat
  /** Registered operation ids and parameters, in order of application. Unknown ids go to `unregistered`. */
  ops: OpRequest[]
  tiling?: Tiling
  /** Part of the input the stage reads (a crop), default the whole input. */
  roi?: Rect
}

export interface PlanInput {
  canvas: { width: number; height: number }
  rate: Rate
  output: PictureFormat
  stages: StageInput[]
}

// ---- Safe arithmetic ----

/** Product of non-negative integers, throwing instead of losing precision above 2^53. */
export function mulSafe(...factors: number[]): number {
  let n = 1
  for (const f of factors) {
    if (!Number.isSafeInteger(f) || f < 0) throw new RangeError(`not a safe size: ${f}`)
    n *= f
    if (!Number.isSafeInteger(n)) throw new RangeError('size arithmetic overflow')
  }
  return n
}

export function addSafe(...terms: number[]): number {
  let n = 0
  for (const t of terms) {
    n += t
    if (!Number.isSafeInteger(n) || t < 0) throw new RangeError('size arithmetic overflow')
  }
  return n
}

// ---- Halo and region of interest ----

/** Placeholder fraction of the frame width a "strength-scaled" halo may reach (chromatic aberration); conservative, refine with the op. */
const STRENGTH_HALO_FRACTION = 0.01

/** Pixels an operation reads around each output pixel at the given parameters and frame width. */
export function haloOf(c: OutOfCore, params: Record<string, number | string>, frameWidth: number): number {
  if (c.class !== 'neighbourhood') return 0
  if (c.haloPx !== 'strength-scaled') return c.haloPx
  const s = typeof params.strength === 'number' ? params.strength : 1
  return Math.max(1, Math.ceil(Math.abs(s) * STRENGTH_HALO_FRACTION * frameWidth))
}

const clampRect = (r: Rect, w: number, h: number): Rect => {
  const x0 = Math.max(0, Math.floor(r.x))
  const y0 = Math.max(0, Math.floor(r.y))
  const x1 = Math.min(w, Math.ceil(r.x + r.w))
  const y1 = Math.min(h, Math.ceil(r.y + r.h))
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }
}

/**
 * The input region a stage must read to produce `out` (an output tile): the tile grown by the
 * stage's halo, clamped to the frame; the whole frame when the stage's ops cannot be tiled.
 */
export function inputRegion(stage: Pick<PlanStage, 'width' | 'height' | 'haloPx' | 'ops' | 'roi'>, out: Rect): Rect {
  const whole = { x: 0, y: 0, w: stage.width, h: stage.height }
  if (stage.ops.some((o) => o.outOfCore.class === 'whole-frame-only' || o.outOfCore.class === 'global-statistics')) return whole
  const h = stage.haloPx
  return clampRect({ x: out.x - h, y: out.y - h, w: out.w + 2 * h, h: out.h + 2 * h }, stage.width, stage.height)
}

/** Tiles covering a `width` x `height` frame, row by row; `overlap` is carried for the reader (`inputRegion` adds halos). */
export function tileGrid(width: number, height: number, t: Tiling): Rect[] {
  if (!(t.tileW > 0 && t.tileH > 0)) throw new RangeError('tile size must be positive')
  const out: Rect[] = []
  for (let y = 0; y < height; y += t.tileH) {
    for (let x = 0; x < width; x += t.tileW) out.push({ x, y, w: Math.min(t.tileW, width - x), h: Math.min(t.tileH, height - y) })
  }
  return out
}

/** A tiling that keeps one tile's decoded RGBA picture (with halo) within `budgetBytes`. */
export function tileFor(width: number, height: number, haloPx: number, budgetBytes: number): Tiling | null {
  let side = Math.max(width, height)
  while (side >= 64) {
    const tw = Math.min(width, side)
    const th = Math.min(height, side)
    if (mulSafe(tw + 2 * haloPx, th + 2 * haloPx, 4) <= budgetBytes) return { tileW: tw, tileH: th, overlap: haloPx }
    side = Math.floor(side / 2)
  }
  return null
}

// ---- Builder ----

const LEVEL_RANK: Record<BackendLevel, number> = { unsupported: 0, fallback: 1, 'offline-only': 2, optimised: 3, native: 4 }
const BACKENDS: BackendId[] = ['preview-canvas', 'preview-webgl', 'ffmpeg', 'cpu']

function plannedOp(def: OperationDef, req: OpRequest, width: number): PlannedOp {
  const params = req.params ?? {}
  return {
    id: def.id,
    version: def.version,
    params,
    backends: BACKENDS.map((b) => ({ backend: b, level: backendFor(def, b).level })),
    outOfCore: def.outOfCore,
    haloPx: haloOf(def.outOfCore, params, width)
  }
}

/** Per backend, the lowest level any operation of the stage has; a stage without ops is native everywhere. */
function stageCapability(ops: PlannedOp[]): PlanStage['capability'] {
  return BACKENDS.map((backend) => {
    let worst: BackendLevel = 'native'
    for (const o of ops) {
      const l = o.backends.find((b) => b.backend === backend)!.level
      if (LEVEL_RANK[l] < LEVEL_RANK[worst]) worst = l
    }
    return { backend, level: worst }
  })
}

/** Builds the plan. Pure: the same input gives the same plan; no size limit is applied here. */
export function buildRenderPlan(input: PlanInput): RenderPlan {
  const stages = input.stages.map((s): PlanStage => {
    const unregistered: string[] = []
    const ops: PlannedOp[] = []
    for (const r of s.ops) {
      const def = operation(r.id)
      if (def) ops.push(plannedOp(def, r, s.width))
      else unregistered.push(r.id)
    }
    const haloPx = ops.reduce((n, o) => n + o.haloPx, 0)
    const stage: PlanStage = {
      id: s.id,
      kind: s.kind,
      scene: s.scene,
      ...(s.lane !== undefined ? { lane: s.lane } : {}),
      frames: s.frames,
      width: s.width,
      height: s.height,
      input: s.input ?? input.output,
      output: s.output ?? input.output,
      rate: input.rate,
      ops,
      haloPx,
      roi: s.roi ?? { x: 0, y: 0, w: s.width, h: s.height },
      capability: stageCapability(ops),
      unregistered,
      ...(s.tiling ? { tiling: s.tiling } : {})
    }
    return stage
  })
  return { version: 1, canvas: input.canvas, rate: input.rate, output: input.output, stages }
}

/** Distinct registered operation ids a plan uses, sorted. */
export const planOperations = (p: RenderPlan): string[] => [...new Set(p.stages.flatMap((s) => s.ops.map((o) => o.id)))].sort()

/** Backends on which every operation of the stage is at least `min` (default: native/optimised). */
export function runnableOn(stage: PlanStage, min: BackendLevel = 'optimised'): BackendId[] {
  return stage.capability.filter((c) => LEVEL_RANK[c.level] >= LEVEL_RANK[min]).map((c) => c.backend)
}

// ---- Capability limits (checked per stage, never globally) ----

export interface BackendLimits {
  maxSide?: number
  maxPixels?: number
  maxBitDepth?: number
}

export function capabilityIssues(stage: PlanStage, backend: BackendId, limits: BackendLimits): string[] {
  const out: string[] = []
  if (limits.maxSide !== undefined && Math.max(stage.width, stage.height) > limits.maxSide) out.push(`${backend}: side ${Math.max(stage.width, stage.height)} exceeds ${limits.maxSide}`)
  if (limits.maxPixels !== undefined && mulSafe(stage.width, stage.height) > limits.maxPixels) out.push(`${backend}: ${stage.width}x${stage.height} exceeds ${limits.maxPixels} pixels`)
  if (limits.maxBitDepth !== undefined && Math.max(stage.input.bitDepth, stage.output.bitDepth) > limits.maxBitDepth) out.push(`${backend}: ${stage.output.bitDepth}-bit exceeds ${limits.maxBitDepth}`)
  return out
}

// ---- Preflight: RAM, VRAM and disk per job ----

export interface PreflightInput {
  plan: RenderPlan
  /** Frames of the stage held in memory at once (decoder + filter + encoder pipeline depth). */
  framesInFlight?: number
  /** Parallel stages. */
  workers?: number
  /** Compressed intermediate size per pixel-frame (cache segments), bytes. */
  intermediateBytesPerPixel?: number
  /** Final file bitrate-based estimate, if known (bytes); else derived from pixels. */
  outputBytes?: number
}

export interface Preflight {
  ramBytes: number
  vramBytes: number
  diskBytes: number
  /** Stage whose single frame is the largest (the one that decides whether tiling is needed). */
  largestStage: string | null
}

/** Bytes of one decoded frame of the stage (planar, working at the wider of input/output depth). */
export function frameBytes(width: number, height: number, f: PictureFormat): number {
  const comp = f.chroma === 'rgb' || f.chroma === '4:4:4' ? 3 : f.chroma === '4:2:2' ? 2 : 1.5
  const per = Math.ceil(f.bitDepth / 8)
  const planes = comp + (f.alpha ? 1 : 0)
  return Math.ceil(mulSafe(width, height, per) * planes)
}

/** RAM, VRAM and disk the job needs, estimated from the plan alone (conservative, not measured). */
export function preflight(i: PreflightInput): Preflight {
  const inflight = i.framesInFlight ?? 4
  const workers = Math.max(1, i.workers ?? 1)
  const bpp = i.intermediateBytesPerPixel ?? 0.1
  let peakFrame = 0
  let largest: string | null = null
  let disk = 0
  let ram = 0
  for (const s of i.plan.stages) {
    const wide = s.output.bitDepth > s.input.bitDepth ? s.output : s.input
    const tiled = s.tiling
    const w = tiled ? Math.min(s.width, tiled.tileW + 2 * tiled.overlap) : s.width
    const h = tiled ? Math.min(s.height, tiled.tileH + 2 * tiled.overlap) : s.height
    const one = frameBytes(w, h, wide)
    const working = mulSafe(one, inflight + s.ops.length)
    ram = Math.max(ram, working)
    if (one > peakFrame) {
      peakFrame = one
      largest = s.id
    }
    disk = addSafe(disk, Math.ceil(mulSafe(s.width, s.height, s.frames) * bpp))
  }
  const out = i.outputBytes ?? Math.ceil(mulSafe(i.plan.canvas.width, i.plan.canvas.height, i.plan.stages.reduce((n, s) => Math.max(n, s.frames), 0)) * bpp)
  return {
    ramBytes: mulSafe(ram, workers),
    // A GPU stage holds the frame at 4 bytes per component per pixel (RGBA, float-capable) plus the previous one.
    vramBytes: mulSafe(peakFrame, 2 * workers),
    diskBytes: addSafe(disk, out),
    largestStage: largest
  }
}

// ---- Resumable-render manifest (format only) ----

export type UnitKind = 'frame' | 'tile'

/** One piece of finished work, named by what it is and identified by the hash of its bytes. */
export interface ManifestEntry {
  stage: string
  unit: UnitKind
  frame: number
  /** Tile index in `tileGrid` order; absent for whole frames. */
  tile?: number
  /** Hex digest of the stored bytes (the content hash). */
  hash: string
  bytes: number
}

export interface ResumeManifest {
  version: 1
  /** Hash of the plan (and project inputs) the entries belong to; a different plan invalidates them all. */
  planHash: string
  entries: ManifestEntry[]
}

export const unitKey = (e: Pick<ManifestEntry, 'stage' | 'unit' | 'frame' | 'tile'>): string => `${e.stage}|${e.unit}|${e.frame}|${e.tile ?? ''}`

const HEX = /^[0-9a-f]{40,128}$/

export function manifestIssues(m: ResumeManifest): string[] {
  const out: string[] = []
  if (m.version !== 1) out.push(`unknown version ${m.version}`)
  if (!HEX.test(m.planHash)) out.push('planHash is not a hex digest')
  const seen = new Set<string>()
  for (const e of m.entries) {
    const k = unitKey(e)
    if (seen.has(k)) out.push(`duplicate ${k}`)
    seen.add(k)
    if (!HEX.test(e.hash)) out.push(`${k}: bad hash`)
    if (!Number.isSafeInteger(e.bytes) || e.bytes < 0) out.push(`${k}: bad size`)
    if ((e.unit === 'tile') !== (e.tile !== undefined)) out.push(`${k}: tile index must be set for tiles only`)
  }
  return out
}

/** Units of `wanted` the manifest does not hold for this plan (or whose stored hash differs from `verified`). */
export function pendingUnits(m: ResumeManifest | null, planHash: string, wanted: Pick<ManifestEntry, 'stage' | 'unit' | 'frame' | 'tile'>[], verified?: (e: ManifestEntry) => boolean): typeof wanted {
  if (!m || m.planHash !== planHash || manifestIssues(m).length) return wanted
  const have = new Map(m.entries.map((e) => [unitKey(e), e]))
  return wanted.filter((w) => {
    const e = have.get(unitKey(w))
    return !e || (verified ? !verified(e) : false)
  })
}

/** Exposed for tests: every registered operation id. */
export const registeredIds = (): string[] => OPERATIONS.map((o) => o.id)
