/**
 * Insert chains (task DAW-C8): the project data for built-in processors, their parameter tables, and the pure chain edits
 * (add, remove, reorder, copy/paste, presets). Mirrors native/audio-service/src/Dsp.h: type ids, parameter order and defaults
 * must match it (test/audioInserts.test.ts checks the table against the native header text).
 */

export const MAX_INSERTS = 6
export const MAX_INSERT_PARAMS = 16

export const INSERT_TYPES = ['eq', 'highpass', 'lowpass', 'compressor', 'limiter', 'gate', 'delay', 'reverb'] as const
export type InsertType = (typeof INSERT_TYPES)[number]
/** Native type id (0 is "none"). */
export const INSERT_TYPE_ID: Record<InsertType, number> = { eq: 1, highpass: 2, lowpass: 3, compressor: 4, limiter: 5, gate: 6, delay: 7, reverb: 8 }

export interface ParamSpec {
  key: string
  label: string
  unit: string
  min: number
  max: number
  def: number
}

const eqBand = (n: number, freq: number, q: number): ParamSpec[] => [
  { key: `f${n}`, label: `Band ${n} frequency`, unit: 'Hz', min: 20, max: 20000, def: freq },
  { key: `g${n}`, label: `Band ${n} gain`, unit: 'dB', min: -24, max: 24, def: 0 },
  { key: `q${n}`, label: `Band ${n} Q`, unit: '', min: 0.1, max: n === 1 || n === 4 ? 4 : 18, def: q }
]

/** Parameter tables in native order (p[0], p[1], ...). */
export const INSERT_PARAMS: Record<InsertType, ParamSpec[]> = {
  eq: [...eqBand(1, 100, 0.7), ...eqBand(2, 400, 1), ...eqBand(3, 2500, 1), ...eqBand(4, 8000, 0.7)],
  highpass: [
    { key: 'freq', label: 'Frequency', unit: 'Hz', min: 10, max: 22000, def: 80 },
    { key: 'slope', label: 'Slope', unit: 'dB/oct', min: 12, max: 48, def: 12 }
  ],
  lowpass: [
    { key: 'freq', label: 'Frequency', unit: 'Hz', min: 10, max: 22000, def: 12000 },
    { key: 'slope', label: 'Slope', unit: 'dB/oct', min: 12, max: 48, def: 12 }
  ],
  compressor: [
    { key: 'threshold', label: 'Threshold', unit: 'dB', min: -60, max: 0, def: -18 },
    { key: 'ratio', label: 'Ratio', unit: ':1', min: 1, max: 100, def: 3 },
    { key: 'attack', label: 'Attack', unit: 'ms', min: 0.05, max: 500, def: 10 },
    { key: 'release', label: 'Release', unit: 'ms', min: 1, max: 5000, def: 120 },
    { key: 'knee', label: 'Knee', unit: 'dB', min: 0, max: 24, def: 6 },
    { key: 'makeup', label: 'Makeup gain', unit: 'dB', min: -24, max: 24, def: 0 }
  ],
  limiter: [
    { key: 'ceiling', label: 'Ceiling', unit: 'dBFS', min: -24, max: 0, def: -1 },
    { key: 'release', label: 'Release', unit: 'ms', min: 1, max: 2000, def: 80 },
    { key: 'input', label: 'Input gain', unit: 'dB', min: -12, max: 24, def: 0 }
  ],
  gate: [
    { key: 'threshold', label: 'Threshold', unit: 'dB', min: -90, max: 0, def: -50 },
    { key: 'ratio', label: 'Ratio', unit: ':1', min: 1, max: 100, def: 20 },
    { key: 'attack', label: 'Attack', unit: 'ms', min: 0.05, max: 200, def: 1 },
    { key: 'release', label: 'Release', unit: 'ms', min: 1, max: 5000, def: 100 },
    { key: 'hold', label: 'Hold', unit: 'ms', min: 0, max: 2000, def: 50 },
    { key: 'range', label: 'Range', unit: 'dB', min: -90, max: 0, def: -80 }
  ],
  delay: [
    { key: 'time', label: 'Time', unit: 'ms', min: 1, max: 1000, def: 350 },
    { key: 'feedback', label: 'Feedback', unit: '', min: 0, max: 0.95, def: 0.35 },
    { key: 'damping', label: 'Damping', unit: 'Hz', min: 200, max: 20000, def: 6000 },
    { key: 'pingpong', label: 'Ping-pong', unit: '', min: 0, max: 1, def: 0 }
  ],
  reverb: [
    { key: 'size', label: 'Size', unit: '', min: 0, max: 1, def: 0.5 },
    { key: 'damping', label: 'Damping', unit: '', min: 0, max: 1, def: 0.5 },
    { key: 'width', label: 'Width', unit: '', min: 0, max: 1, def: 1 }
  ]
}

/** Default dry/wet per type: reverb and delay start as sends-like blends, the rest are fully in the signal path. */
export const DEFAULT_MIX: Record<InsertType, number> = { eq: 1, highpass: 1, lowpass: 1, compressor: 1, limiter: 1, gate: 1, delay: 0.3, reverb: 0.25 }

/** Processors that report a look-ahead latency, in milliseconds at the default rate (native value: round(1.5 ms * rate)). */
export const LATENCY_MS: Partial<Record<InsertType, number>> = { limiter: 1.5 }

export interface MusicInsert {
  /** Stable id inside the project (for undo, UI keys and presets). */
  id: string
  type: InsertType
  bypass: boolean
  /** Dry/wet 0..1 (1 = fully processed). */
  mix: number
  /** Parameters in the order of `INSERT_PARAMS[type]`. */
  params: number[]
  [unknown: string]: unknown
}

const isId = (v: unknown): v is string => typeof v === 'string' && v.length >= 1 && v.length <= 64 && /^[A-Za-z0-9_.-]+$/.test(v)

export function defaultParams(type: InsertType): number[] {
  return INSERT_PARAMS[type].map((p) => p.def)
}

export function newInsert(id: string, type: InsertType): MusicInsert {
  return { id, type, bypass: false, mix: DEFAULT_MIX[type], params: defaultParams(type) }
}

/** Why a stored insert is not acceptable (null: fine). Values out of their range are refused, never clamped silently. */
export function insertProblem(x: unknown): string | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return 'insert is not an object'
  const o = x as Record<string, unknown>
  if (!isId(o['id'])) return 'bad insert id'
  if (!(INSERT_TYPES as readonly unknown[]).includes(o['type'])) return 'unknown insert type'
  const spec = INSERT_PARAMS[o['type'] as InsertType]
  if (typeof o['bypass'] !== 'boolean') return 'bad bypass flag'
  if (typeof o['mix'] !== 'number' || !(o['mix'] >= 0 && o['mix'] <= 1)) return 'dry/wet out of range'
  const p = o['params']
  if (!Array.isArray(p) || p.length !== spec.length) return 'wrong number of parameters'
  for (let i = 0; i < spec.length; i++) {
    const v = p[i]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < spec[i].min || v > spec[i].max) return `parameter ${spec[i].key} out of range`
  }
  return null
}

export function chainProblem(list: unknown): string | null {
  if (!Array.isArray(list)) return 'inserts is not a list'
  if (list.length > MAX_INSERTS) return `a chain holds at most ${MAX_INSERTS} inserts`
  const seen = new Set<string>()
  for (const x of list) {
    const p = insertProblem(x)
    if (p) return p
    const id = (x as MusicInsert).id
    if (seen.has(id)) return 'duplicate insert id'
    seen.add(id)
  }
  return null
}

/** The native request for one chain position (an empty position sends type 0). */
export function insertRequest(target: string, pos: number, ins: MusicInsert | null): { type: 'setInsert'; track: string; pos: number; kind: number; bypass: boolean; mix: number; params: number[] } {
  if (ins === null) return { type: 'setInsert', track: target, pos, kind: 0, bypass: false, mix: 1, params: [] }
  return { type: 'setInsert', track: target, pos, kind: INSERT_TYPE_ID[ins.type], bypass: ins.bypass, mix: ins.mix, params: ins.params.slice() }
}

// ---- pure chain edits (each returns a new list or a refusal) ---------------------------------------------------------

export type ChainResult = { ok: true; chain: MusicInsert[] } | { ok: false; reason: string }
const fail = (reason: string): ChainResult => ({ ok: false, reason })

export function addInsert(chain: readonly MusicInsert[], ins: MusicInsert, at = chain.length): ChainResult {
  if (chain.length >= MAX_INSERTS) return fail(`a chain holds at most ${MAX_INSERTS} inserts`)
  if (chain.some((x) => x.id === ins.id)) return fail('an insert with this id exists')
  const p = insertProblem(ins)
  if (p) return fail(p)
  const i = Math.max(0, Math.min(chain.length, at))
  return { ok: true, chain: [...chain.slice(0, i), ins, ...chain.slice(i)] }
}

export function removeInsert(chain: readonly MusicInsert[], id: string): ChainResult {
  return chain.some((x) => x.id === id) ? { ok: true, chain: chain.filter((x) => x.id !== id) } : fail('no such insert')
}

export function moveInsert(chain: readonly MusicInsert[], id: string, to: number): ChainResult {
  const from = chain.findIndex((x) => x.id === id)
  if (from < 0) return fail('no such insert')
  if (!Number.isInteger(to) || to < 0 || to >= chain.length) return fail('position out of range')
  const next = chain.slice()
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return { ok: true, chain: next }
}

/** Changes bypass, dry/wet and/or parameters (by index) of one insert. */
export function changeInsert(chain: readonly MusicInsert[], id: string, change: { bypass?: boolean; mix?: number; params?: Record<number, number> }): ChainResult {
  const i = chain.findIndex((x) => x.id === id)
  if (i < 0) return fail('no such insert')
  const cur = chain[i]
  const params = cur.params.slice()
  for (const [k, v] of Object.entries(change.params ?? {})) {
    const idx = Number(k)
    if (!Number.isInteger(idx) || idx < 0 || idx >= params.length) return fail('no such parameter')
    params[idx] = v
  }
  const next: MusicInsert = { ...cur, bypass: change.bypass ?? cur.bypass, mix: change.mix ?? cur.mix, params }
  const p = insertProblem(next)
  if (p) return fail(p)
  return { ok: true, chain: chain.map((x, j) => (j === i ? next : x)) }
}

/** Copies a chain for pasting on another track: new ids from `makeId`, same settings. */
export function copyChain(chain: readonly MusicInsert[], makeId: (index: number) => string): MusicInsert[] {
  return chain.map((x, i) => ({ ...x, id: makeId(i), params: x.params.slice() }))
}

// ---- presets -----------------------------------------------------------------------------------------------------------

export interface InsertPreset {
  name: string
  type: InsertType
  mix: number
  params: number[]
}

const withParams = (type: InsertType, over: Record<string, number>): number[] =>
  INSERT_PARAMS[type].map((p) => (over[p.key] !== undefined ? over[p.key] : p.def))

/** Factory presets (read-only data; applying one is a normal undoable chain change). */
export const FACTORY_PRESETS: InsertPreset[] = [
  { name: 'Vocal presence', type: 'eq', mix: 1, params: withParams('eq', { f1: 120, g1: -2, f3: 3500, g3: 3, q3: 0.9, f4: 10000, g4: 2 }) },
  { name: 'Remove rumble', type: 'highpass', mix: 1, params: withParams('highpass', { freq: 90, slope: 24 }) },
  { name: 'Gentle leveller', type: 'compressor', mix: 1, params: withParams('compressor', { threshold: -20, ratio: 2.5, attack: 20, release: 200, knee: 10 }) },
  { name: 'Drum glue', type: 'compressor', mix: 1, params: withParams('compressor', { threshold: -16, ratio: 4, attack: 30, release: 100, knee: 4, makeup: 2 }) },
  { name: 'Safe master ceiling', type: 'limiter', mix: 1, params: withParams('limiter', { ceiling: -1, release: 100 }) },
  { name: 'Noise gate', type: 'gate', mix: 1, params: withParams('gate', { threshold: -45, ratio: 30, hold: 80 }) },
  { name: 'Slapback', type: 'delay', mix: 0.25, params: withParams('delay', { time: 110, feedback: 0.15, damping: 5000 }) },
  { name: 'Small room', type: 'reverb', mix: 0.2, params: withParams('reverb', { size: 0.25, damping: 0.6 }) },
  { name: 'Large hall', type: 'reverb', mix: 0.3, params: withParams('reverb', { size: 0.9, damping: 0.4 }) }
]

export function applyPreset(id: string, preset: InsertPreset): MusicInsert {
  return { id, type: preset.type, bypass: false, mix: preset.mix, params: preset.params.slice() }
}
