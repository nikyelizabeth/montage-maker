/**
 * Offline audio processes on a clip selection (R12b-offline-processing). Pure and Electron-free: Float32 channel arrays in,
 * Float32 channel arrays out, no I/O, no randomness (the same input and history always give the same output).
 *
 * Non-destructive: the ORIGINAL audio is never written. A clip keeps a process history (an ordered list of `OfflineStep`) and the
 * result is always rendered from the original through the enabled steps (`renderHistory`), so a step can be changed, disabled,
 * reordered or removed later and the audio is re-rendered, never processed twice. History edits are pure functions that return a
 * new list; the caller stores the list in ONE undo step per user action. Rendering for playback and for export uses this same
 * function, so they agree sample for sample. Protected projects: the work is in memory only, nothing here touches a file.
 *
 * Pitch shift and time stretch run through the DAW-E9 engine (`runStretch`).
 */
import { applySamplePencil, samplePencilOpProblem, type SamplePencilOp } from './samplePencil'
import { MAX_RATIO, MAX_SEMITONES, MIN_RATIO, STRETCH_QUALITIES, runStretch, type StretchQuality } from './stretchDsp'

export const OFFLINE_FADE_SHAPES = ['linear', 'equalPower'] as const
export type OfflineFadeShape = (typeof OFFLINE_FADE_SHAPES)[number]

export type OfflineOp =
  | { type: 'normalize'; peakDb: number }
  | { type: 'gain'; db: number }
  | { type: 'reverse' }
  | { type: 'fadeIn'; samples: number; shape: OfflineFadeShape }
  | { type: 'fadeOut'; samples: number; shape: OfflineFadeShape }
  | { type: 'dcRemove' }
  /** Silences [start, end) in samples from the start of the audio at that point of the history. */
  | { type: 'silence'; start: number; end: number }
  | { type: 'pitchShift'; semitones: number; quality: StretchQuality }
  | { type: 'timeStretch'; ratio: number; quality: StretchQuality }
  /** 1.6.14 sample pencil: rewrite individual samples (see samplePencil.ts). Not in OFFLINE_OP_TYPES (pencil UI only). */
  | SamplePencilOp

/** UI-facing process types (Sample pencil is added only by its own editor, not this list). */
export const OFFLINE_OP_TYPES = ['normalize', 'gain', 'reverse', 'fadeIn', 'fadeOut', 'dcRemove', 'silence', 'pitchShift', 'timeStretch'] as const
export type OfflineOpType = (typeof OFFLINE_OP_TYPES)[number]

export const OFFLINE_OP_LABELS: Record<OfflineOpType, string> = {
  normalize: 'Normalize', gain: 'Gain', reverse: 'Reverse', fadeIn: 'Fade in', fadeOut: 'Fade out',
  dcRemove: 'Remove DC offset', silence: 'Silence', pitchShift: 'Pitch shift', timeStretch: 'Time stretch'
}

export interface OfflineStep { id: string; enabled: boolean; op: OfflineOp }
export type OfflineHistory = readonly OfflineStep[]

export const MAX_OFFLINE_STEPS = 32
export const MIN_OFFLINE_GAIN_DB = -96
export const MAX_OFFLINE_GAIN_DB = 24
/** Pitch shift and stretch work in memory; same cap as the clip stretch (300 s at the given rate is checked by the caller). */
export const MAX_OFFLINE_SAMPLES = 1 << 28

const isNum = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

/** Reason why `op` cannot be used, or null. */
export function offlineOpProblem(op: unknown): string | null {
  if (typeof op !== 'object' || op === null) return 'process is missing'
  const o = op as Record<string, unknown>
  switch (o.type) {
    case 'normalize': return isNum(o.peakDb, -60, 0) ? null : 'normalize peak must be between -60 and 0 dB'
    case 'gain': return isNum(o.db, MIN_OFFLINE_GAIN_DB, MAX_OFFLINE_GAIN_DB) ? null : `gain must be between ${MIN_OFFLINE_GAIN_DB} and ${MAX_OFFLINE_GAIN_DB} dB`
    case 'reverse': case 'dcRemove': return null
    case 'fadeIn': case 'fadeOut':
      if (!isCount(o.samples)) return 'fade length must be a whole number of samples'
      return (OFFLINE_FADE_SHAPES as readonly unknown[]).includes(o.shape) ? null : 'unknown fade shape'
    case 'silence': return isCount(o.start) && isCount(o.end) && o.end > o.start ? null : 'silence needs a start and a later end'
    case 'pitchShift':
      if (!isNum(o.semitones, -MAX_SEMITONES, MAX_SEMITONES)) return `pitch must be within ±${MAX_SEMITONES} semitones`
      return (STRETCH_QUALITIES as readonly unknown[]).includes(o.quality) ? null : 'unknown stretch quality'
    case 'timeStretch':
      if (!isNum(o.ratio, MIN_RATIO, MAX_RATIO)) return `stretch must be between ${MIN_RATIO}x and ${MAX_RATIO}x`
      return (STRETCH_QUALITIES as readonly unknown[]).includes(o.quality) ? null : 'unknown stretch quality'
    case 'samplePencil': return samplePencilOpProblem(op)
    default: return 'unknown process'
  }
}

/** Reason why a stored history is invalid, or null. */
export function historyProblem(h: unknown): string | null {
  if (!Array.isArray(h)) return 'history must be a list'
  if (h.length > MAX_OFFLINE_STEPS) return `up to ${MAX_OFFLINE_STEPS} processes per clip`
  const ids = new Set<string>()
  for (const s of h) {
    if (typeof s !== 'object' || s === null) return 'bad process step'
    const st = s as Record<string, unknown>
    if (typeof st.id !== 'string' || st.id === '' || ids.has(st.id)) return 'process step ids must be unique'
    ids.add(st.id)
    if (typeof st.enabled !== 'boolean') return 'bad process step'
    const p = offlineOpProblem(st.op)
    if (p) return p
  }
  return null
}

const dbToGain = (db: number): number => Math.pow(10, db / 20)

function peakOf(ch: Float32Array[]): number {
  let p = 0
  for (const c of ch) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]!); if (a > p) p = a }
  return p
}

function mapAll(ch: Float32Array[], f: (c: Float32Array) => Float32Array): Float32Array[] { return ch.map(f) }

function fadeGain(t: number, shape: OfflineFadeShape): number {
  return shape === 'equalPower' ? Math.sin(t * Math.PI / 2) : t
}

/** Applies one process; never changes `ch` (returns new arrays). */
export function applyOfflineOp(ch: Float32Array[], sampleRate: number, op: OfflineOp): Float32Array[] {
  const p = offlineOpProblem(op)
  if (p) throw new Error(p)
  const len = ch[0]?.length ?? 0
  if (ch.some((c) => c.length !== len)) throw new Error('All channels must have the same length.')
  if (len > MAX_OFFLINE_SAMPLES) throw new Error('The audio is too long to process.')
  switch (op.type) {
    case 'gain': { const g = dbToGain(op.db); return mapAll(ch, (c) => c.map((v) => v * g)) }
    case 'normalize': {
      const pk = peakOf(ch)
      if (pk === 0) return mapAll(ch, (c) => c.slice())
      const g = dbToGain(op.peakDb) / pk
      return mapAll(ch, (c) => c.map((v) => v * g))
    }
    case 'reverse': return mapAll(ch, (c) => c.slice().reverse())
    case 'dcRemove': return mapAll(ch, (c) => {
      if (c.length === 0) return c.slice()
      let sum = 0
      for (let i = 0; i < c.length; i++) sum += c[i]!
      const mean = sum / c.length
      return c.map((v) => v - mean)
    })
    case 'fadeIn': return mapAll(ch, (c) => {
      const o = c.slice()
      const n = Math.min(op.samples, o.length)
      for (let i = 0; i < n; i++) o[i] = o[i]! * fadeGain(i / n, op.shape)
      return o
    })
    case 'fadeOut': return mapAll(ch, (c) => {
      const o = c.slice()
      const n = Math.min(op.samples, o.length)
      for (let i = 0; i < n; i++) o[o.length - 1 - i] = o[o.length - 1 - i]! * fadeGain(i / n, op.shape)
      return o
    })
    case 'silence': return mapAll(ch, (c) => {
      const o = c.slice()
      o.fill(0, Math.min(op.start, o.length), Math.min(op.end, o.length))
      return o
    })
    case 'pitchShift': case 'timeStretch': {
      if (len < 2) return mapAll(ch, (c) => c.slice())
      const outLen = op.type === 'timeStretch' ? Math.max(1, Math.round(len * op.ratio)) : len
      return runStretch({
        channels: ch, sampleRate, quality: op.quality,
        semitones: op.type === 'pitchShift' ? op.semitones : 0,
        map: [{ src: 0, dst: 0 }, { src: len, dst: outLen }]
      })
    }
    case 'samplePencil': return applySamplePencil(ch, op.strokes)
  }
}

/** Renders the ORIGINAL through every enabled step, in order. An empty or all-disabled history returns a copy of the original. */
export function renderHistory(original: Float32Array[], sampleRate: number, history: OfflineHistory): Float32Array[] {
  const p = historyProblem(history)
  if (p) throw new Error(p)
  let cur: Float32Array[] = original.map((c) => c.slice())
  for (const s of history) if (s.enabled) cur = applyOfflineOp(cur, sampleRate, s.op)
  return cur
}

/** Output length in samples of `inputLength` through the enabled steps (without rendering). */
export function historyLength(inputLength: number, history: OfflineHistory): number {
  let n = inputLength
  for (const s of history) if (s.enabled && s.op.type === 'timeStretch') n = Math.max(1, Math.round(n * s.op.ratio))
  return n
}

/* ---- History edits: pure, each returns a NEW list (the caller stores it as one undo step) ---- */

export type HistoryEdit = { ok: true; history: OfflineStep[] } | { ok: false; reason: string }

const fail = (reason: string): HistoryEdit => ({ ok: false, reason })

export function appendStep(h: OfflineHistory, id: string, op: OfflineOp): HistoryEdit {
  const p = offlineOpProblem(op)
  if (p) return fail(p)
  if (h.length >= MAX_OFFLINE_STEPS) return fail(`up to ${MAX_OFFLINE_STEPS} processes per clip`)
  if (h.some((s) => s.id === id)) return fail('process step ids must be unique')
  return { ok: true, history: [...h, { id, enabled: true, op }] }
}

export function updateStep(h: OfflineHistory, id: string, op: OfflineOp): HistoryEdit {
  const p = offlineOpProblem(op)
  if (p) return fail(p)
  if (!h.some((s) => s.id === id)) return fail('process step not found')
  return { ok: true, history: h.map((s) => (s.id === id ? { ...s, op } : s)) }
}

export function setStepEnabled(h: OfflineHistory, id: string, enabled: boolean): HistoryEdit {
  if (!h.some((s) => s.id === id)) return fail('process step not found')
  return { ok: true, history: h.map((s) => (s.id === id ? { ...s, enabled } : s)) }
}

export function removeStep(h: OfflineHistory, id: string): HistoryEdit {
  if (!h.some((s) => s.id === id)) return fail('process step not found')
  return { ok: true, history: h.filter((s) => s.id !== id) }
}

export function moveStep(h: OfflineHistory, id: string, to: number): HistoryEdit {
  const from = h.findIndex((s) => s.id === id)
  if (from < 0) return fail('process step not found')
  if (!Number.isInteger(to) || to < 0 || to >= h.length) return fail('position is outside the history')
  const next = h.slice()
  const [s] = next.splice(from, 1)
  next.splice(to, 0, s!)
  return { ok: true, history: next }
}
