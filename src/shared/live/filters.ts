/**
 * Live per-source filter adapter (G9-LIVE-3 / LIVE-filters).
 *
 * Reuses the Visual Operation Registry live-safety flags and the shared colour/key/crop maths.
 * There is no second filter engine: crop → geometry.crop, colour → grade.adjust, LUT → colour/userLut,
 * chroma → a Live-declared sibling of key.luma (not merged into OPERATIONS until parity fixtures exist,
 * same pattern as GRADE_ADJUST). Ops with `live === 'offline-only'` are refused honestly.
 */
import { applyGradeRgba8 } from '../colour/bake'
import { cleanGradeSpec, identityGrade, type GradeSpec } from '../colour/gradeSpec'
import { applyUserLutRgba8 } from '../colour/userLut'
import type { ParsedCube } from '../colour/cubeParse'
import { GRADE_ADJUST, gradeOperation } from '../vor/gradeOps'
import { OPERATIONS, operation } from '../vor/registry'
import type { LiveSafety, OperationDef } from '../vor/types'

/** Stable Live catalogue ids (map to VOR / colour symbols). */
export type LiveFilterOpId =
  | 'geometry.crop'
  | 'grade.adjust'
  | 'colour.lut'
  | 'key.chroma'

export interface LiveFilterStep {
  id: string
  opId: LiveFilterOpId
  /** When true the step is kept in the stack but skipped on apply. */
  bypass?: boolean
  /** Op params (ratios / enums). Extra keys are ignored on clean. */
  params: Record<string, number | string>
}

/** Shared preview↔program tolerance (ARCH-3 / VOR STD). */
export const LIVE_FILTER_TOLERANCE = { meanAbsDiff: 3 } as const

/** Max filter steps per source (keeps scene JSON bounded). */
export const LIVE_MAX_FILTERS = 8

/**
 * Chroma key declaration for Live (sibling of VOR `key.luma`). Not in OPERATIONS yet — Live resolves
 * it via `resolveLiveFilterOp` so green-screen can ship without a second keyer family.
 */
export const KEY_CHROMA: OperationDef = {
  id: 'key.chroma',
  version: 1,
  group: 'key',
  label: 'Chroma key',
  params: [
    { id: 'keyR', unit: 'ratio', min: 0, max: 1, default: 0, drivers: ['constant'] },
    { id: 'keyG', unit: 'ratio', min: 0, max: 1, default: 1, drivers: ['constant'] },
    { id: 'keyB', unit: 'ratio', min: 0, max: 1, default: 0, drivers: ['constant'] },
    { id: 'threshold', unit: 'ratio', min: 0, max: 1, default: 0.35, drivers: ['constant'] },
    { id: 'softness', unit: 'ratio', min: 0, max: 1, default: 0.1, drivers: ['constant'] },
    { id: 'spill', unit: 'ratio', min: 0, max: 1, default: 0.25, drivers: ['constant'] }
  ],
  colourSpace: 'display-rgb8',
  alpha: 'generates',
  time: 'none',
  determinism: 'tolerance',
  tolerance: { meanAbsDiff: LIVE_FILTER_TOLERANCE.meanAbsDiff },
  cost: { class: 'moderate', weight: 2 },
  live: 'reduced-quality',
  outOfCore: { class: 'per-pixel' },
  previewVariant: {
    skippable: true,
    reducedResolution: 'same',
    note: 'CPU ImageData path; skipped preview shows the unkeyed picture'
  },
  impls: [
    { backend: 'cpu', level: 'native', file: 'src/shared/live/filters.ts', symbol: 'applyChromaKeyRgba' },
    { backend: 'preview-canvas', level: 'native', file: 'src/shared/live/filters.ts', symbol: 'applyChromaKeyRgba' },
    { backend: 'ffmpeg', level: 'fallback', file: 'src/shared/live/filters.ts', symbol: 'applyChromaKeyRgba' }
  ],
  cpuPath: 'explicit-fallback',
  parity: { id: 'key.chroma' }
}

/** Synthetic LUT op (colour module; no VOR id yet). */
export const COLOUR_LUT: OperationDef = {
  id: 'colour.lut',
  version: 1,
  group: 'grade',
  label: 'LUT',
  params: [{ id: 'intensity', unit: 'ratio', min: 0, max: 1, default: 1, drivers: ['constant'] }],
  colourSpace: 'display-rgb8',
  alpha: 'preserve',
  time: 'none',
  determinism: 'tolerance',
  tolerance: { meanAbsDiff: LIVE_FILTER_TOLERANCE.meanAbsDiff },
  cost: { class: 'light', weight: 1.5 },
  live: 'safe',
  outOfCore: { class: 'per-pixel' },
  previewVariant: { skippable: false, reducedResolution: 'same', note: 'LUT changes the picture' },
  impls: [
    { backend: 'cpu', level: 'native', file: 'src/shared/colour/userLut.ts', symbol: 'applyUserLutRgba8' },
    { backend: 'preview-canvas', level: 'native', file: 'src/shared/colour/userLut.ts', symbol: 'applyUserLutRgba8' },
    { backend: 'ffmpeg', level: 'native', file: 'src/shared/montage/filters.ts', symbol: 'ffUserLut' }
  ],
  cpuPath: 'ffmpeg',
  parity: { id: 'colour.lut' }
}

const CATALOGUE: ReadonlyMap<LiveFilterOpId, OperationDef> = new Map([
  ['geometry.crop', operation('geometry.crop')!],
  ['grade.adjust', gradeOperation('grade.adjust') ?? GRADE_ADJUST],
  ['colour.lut', COLOUR_LUT],
  ['key.chroma', KEY_CHROMA]
])

export const LIVE_FILTER_CATALOGUE: readonly { opId: LiveFilterOpId; label: string; live: LiveSafety }[] = [
  { opId: 'geometry.crop', label: 'Crop', live: CATALOGUE.get('geometry.crop')!.live },
  { opId: 'grade.adjust', label: 'Colour', live: CATALOGUE.get('grade.adjust')!.live },
  { opId: 'colour.lut', label: 'LUT', live: CATALOGUE.get('colour.lut')!.live },
  { opId: 'key.chroma', label: 'Chroma key', live: CATALOGUE.get('key.chroma')!.live }
]

export type LiveFilterBackend = 'preview-canvas' | 'cpu' | 'ffmpeg' | 'none'

export type LiveFilterResolve =
  | { ok: true; op: OperationDef; live: LiveSafety }
  | { ok: false; reason: string }

/** Resolve a Live catalogue op; refuses offline-only and unknown ids. */
export function resolveLiveFilterOp(opId: string): LiveFilterResolve {
  const op = CATALOGUE.get(opId as LiveFilterOpId)
  if (!op) {
    const vor = operation(opId)
    if (vor && vor.live === 'offline-only')
      return { ok: false, reason: `"${vor.label}" is offline-only and cannot run on Live.` }
    if (vor) return { ok: false, reason: `"${vor.label}" is not in the Live filter catalogue.` }
    return { ok: false, reason: `Unknown filter "${opId}".` }
  }
  if (op.live === 'offline-only') return { ok: false, reason: `"${op.label}" is offline-only and cannot run on Live.` }
  return { ok: true, op, live: op.live }
}

/** True when every VOR look/blend/… with live !== offline-only is either catalogued or intentionally excluded. */
export function liveSafeVorIds(): string[] {
  return OPERATIONS.filter((o) => o.live !== 'offline-only').map((o) => o.id)
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)

function numParam(params: Record<string, number | string>, id: string, fallback: number): number {
  const v = params[id]
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

export function defaultParams(opId: LiveFilterOpId): Record<string, number | string> {
  const op = CATALOGUE.get(opId)!
  const out: Record<string, number | string> = {}
  for (const p of op.params) out[p.id] = p.default
  return out
}

export function cleanLiveFilterStep(raw: unknown): LiveFilterStep | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const opId = o.opId
  if (opId !== 'geometry.crop' && opId !== 'grade.adjust' && opId !== 'colour.lut' && opId !== 'key.chroma') return null
  const resolved = resolveLiveFilterOp(opId)
  if (!resolved.ok) return null
  const id = typeof o.id === 'string' && o.id.trim() ? o.id.trim() : null
  if (!id) return null
  const params: Record<string, number | string> = {}
  const rawParams = o.params && typeof o.params === 'object' ? (o.params as Record<string, unknown>) : {}
  for (const p of resolved.op.params) {
    const v = rawParams[p.id]
    if (p.unit === 'enum') {
      const s = typeof v === 'string' ? v : String(p.default)
      params[p.id] = p.options?.includes(s) ? s : String(p.default)
    } else {
      const n = typeof v === 'number' && Number.isFinite(v) ? v : Number(p.default)
      const lo = p.min ?? Number.NEGATIVE_INFINITY
      const hi = p.max ?? Number.POSITIVE_INFINITY
      params[p.id] = Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : Number(p.default)))
    }
  }
  const step: LiveFilterStep = { id, opId, params }
  if (o.bypass === true) step.bypass = true
  return step
}

export function cleanLiveFilterStack(raw: unknown): LiveFilterStep[] {
  if (!Array.isArray(raw)) return []
  const out: LiveFilterStep[] = []
  const seen = new Set<string>()
  for (const row of raw) {
    if (out.length >= LIVE_MAX_FILTERS) break
    const step = cleanLiveFilterStep(row)
    if (!step || seen.has(step.id)) continue
    seen.add(step.id)
    out.push(step)
  }
  return out
}

export interface LiveFilterApplyCtx {
  /** Required for colour.lut; when missing the step is skipped with a reason (picture unchanged). */
  lutCube?: ParsedCube | null
  /** Backend in use; 'none' = hardware loss — never change pixels silently. */
  backend?: LiveFilterBackend
}

export interface LiveFilterApplyResult {
  /** Reasons for skipped / blocked steps (empty when all applied). */
  skipped: string[]
  /** True when every active step ran. */
  complete: boolean
}

/**
 * Hardware loss / missing backend: leave the buffer untouched and report why.
 * Never invent a different picture.
 */
export function backendAllowsLiveFilters(backend: LiveFilterBackend | undefined): { ok: true } | { ok: false; reason: string } {
  if (backend === 'none') return { ok: false, reason: 'No picture backend; filters left unchanged.' }
  return { ok: true }
}

/** Mean absolute channel difference (0..255) between two equal-length RGBA buffers. */
export function meanAbsDiffRgba(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = Math.min(a.length, b.length)
  if (n === 0) return 0
  let sum = 0
  for (let i = 0; i < n; i++) sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0))
  return sum / n
}

/** Crop: zero RGBA outside the normalised crop window (same for preview and program). */
export function applyCropRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
  cropX: number,
  cropY: number,
  cropW: number,
  cropH: number
): void {
  const x0 = Math.max(0, Math.min(w, Math.floor(clamp01(cropX) * w)))
  const y0 = Math.max(0, Math.min(h, Math.floor(clamp01(cropY) * h)))
  const x1 = Math.max(x0 + 1, Math.min(w, Math.ceil((clamp01(cropX) + Math.max(0.001, clamp01(cropW))) * w)))
  const y1 = Math.max(y0 + 1, Math.min(h, Math.ceil((clamp01(cropY) + Math.max(0.001, clamp01(cropH))) * h)))
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) continue
      const o = (y * w + x) * 4
      rgba[o] = 0
      rgba[o + 1] = 0
      rgba[o + 2] = 0
      rgba[o + 3] = 0
    }
  }
}

/** Green-screen style chroma key (Rec.709-ish RGB distance + soft edge + light spill reduce). */
export function applyChromaKeyRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  params: { keyR: number; keyG: number; keyB: number; threshold: number; softness: number; spill: number }
): void {
  const kr = clamp01(params.keyR) * 255
  const kg = clamp01(params.keyG) * 255
  const kb = clamp01(params.keyB) * 255
  const thr = clamp01(params.threshold) * 255
  const soft = Math.max(1, clamp01(params.softness) * 255)
  const spill = clamp01(params.spill)
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i]!
    const g = rgba[i + 1]!
    const b = rgba[i + 2]!
    const d = Math.sqrt((r - kr) * (r - kr) + (g - kg) * (g - kg) + (b - kb) * (b - kb))
    let keep = 1
    if (d <= thr) keep = 0
    else if (d < thr + soft) keep = (d - thr) / soft
    rgba[i + 3] = Math.round(rgba[i + 3]! * keep)
    if (spill > 0 && keep < 1) {
      // Pull green toward luminance to cut spill on remaining fringe.
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
      const t = spill * (1 - keep)
      rgba[i + 1] = Math.round(g + (y - g) * t)
    }
  }
}

function gradeFromParams(params: Record<string, number | string>): GradeSpec {
  const base = identityGrade()
  const adj = { ...base.adjustments }
  for (const k of Object.keys(adj) as (keyof typeof adj)[]) {
    const v = params[k]
    if (typeof v === 'number' && Number.isFinite(v)) adj[k] = v
  }
  return cleanGradeSpec({ ...base, adjustments: adj })
}

/**
 * Apply a Live filter stack in place. Preview and program MUST call this same function so parity
 * stays within LIVE_FILTER_TOLERANCE (bit-identical when the same ctx is used).
 */
export function applyLiveFilterStack(
  rgba: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
  stack: readonly LiveFilterStep[],
  ctx: LiveFilterApplyCtx = {}
): LiveFilterApplyResult {
  const skipped: string[] = []
  const gate = backendAllowsLiveFilters(ctx.backend)
  if (!gate.ok) {
    for (const s of stack) if (!s.bypass) skipped.push(`${s.opId}: ${gate.reason}`)
    return { skipped, complete: skipped.length === 0 }
  }
  for (const step of cleanLiveFilterStack(stack)) {
    if (step.bypass) continue
    const resolved = resolveLiveFilterOp(step.opId)
    if (!resolved.ok) {
      skipped.push(`${step.opId}: ${resolved.reason}`)
      continue
    }
    switch (step.opId) {
      case 'geometry.crop':
        applyCropRgba(
          rgba,
          w,
          h,
          numParam(step.params, 'cropX', 0),
          numParam(step.params, 'cropY', 0),
          numParam(step.params, 'cropW', 1),
          numParam(step.params, 'cropH', 1)
        )
        break
      case 'grade.adjust':
        applyGradeRgba8(rgba, gradeFromParams(step.params))
        break
      case 'colour.lut': {
        if (!ctx.lutCube) {
          skipped.push('colour.lut: no LUT loaded; picture left unchanged.')
          break
        }
        applyUserLutRgba8(rgba, ctx.lutCube, numParam(step.params, 'intensity', 1))
        break
      }
      case 'key.chroma':
        applyChromaKeyRgba(rgba, {
          keyR: numParam(step.params, 'keyR', 0),
          keyG: numParam(step.params, 'keyG', 1),
          keyB: numParam(step.params, 'keyB', 0),
          threshold: numParam(step.params, 'threshold', 0.35),
          softness: numParam(step.params, 'softness', 0.1),
          spill: numParam(step.params, 'spill', 0.25)
        })
        break
    }
  }
  return { skipped, complete: skipped.length === 0 }
}

/** Tiny identity→warm chart cube for tests (size 2). */
export function chartLutCube(): ParsedCube {
  const size = 2
  const data = new Float32Array(size * size * size * 3)
  let i = 0
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const R = r / (size - 1)
        const G = g / (size - 1)
        const B = b / (size - 1)
        // Mild warm lift: more red, less blue.
        data[i++] = Math.min(1, R * 1.1 + 0.05)
        data[i++] = G
        data[i++] = Math.max(0, B * 0.9)
      }
    }
  }
  return {
    title: 'live-chart',
    kind: '3d',
    size,
    domainMin: [0, 0, 0],
    domainMax: [1, 1, 1],
    data
  }
}

/** Pure undo stack for Live scene sets (filter edits share this with other workspace edits). */
export function pushLiveUndo<T>(history: T[], current: T, max = 40): T[] {
  const next = [...history, cloneSceneSet(current)]
  return next.length > max ? next.slice(next.length - max) : next
}

export function popLiveUndo<T>(history: T[]): { history: T[]; restored: T | null } {
  if (history.length === 0) return { history, restored: null }
  const restored = history[history.length - 1]!
  return { history: history.slice(0, -1), restored }
}

export function cloneSceneSet<T>(set: T): T {
  return JSON.parse(JSON.stringify(set)) as T
}
