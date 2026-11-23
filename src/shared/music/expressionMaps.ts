/**
 * MX-expression-maps: expression maps (articulations, keyswitches, output notes/CC) kept on `track.expressionMap` beside
 * (never inside) `instrument`. Pure TypeScript, Electron-free.
 *
 * `resolveExpression` / `planExpression` are control / test / export ONLY. They never run on the audio callback: a live path
 * reads a POD snapshot (`compileExpressionSnapshot`) and writes the existing MidiQueue. An expression map is a PLAYBACK
 * transform: never baked into clip notes or protected media. It is MIDI/CC on the instrument host, NOT ARA.
 * Unknown articulation fields and unknown articulations round-trip; an unreadable map is kept and bypassed.
 *
 * Note repeat / arp: a keyswitch is emitted once when the active articulation CHANGES (and on the first note), never once
 * per repeated note, so repeat/arp output cannot re-trigger the switch. Output CC values are emitted per source note.
 */

/** Hard caps: a hostile project can never overrun a block with keyswitch / CC extras. */
export const EXPRESSION_CAPS = { articulations: 64, ccPerArticulation: 8, outputNotes: 4, nameLength: 64, outputEvents: 4096 } as const

export interface ArticulationCc {
  /** MIDI controller number 0..127. */
  cc: number
  /** Controller value 0..127. */
  value: number
}
export interface Articulation {
  /** Unique id inside the map (stable; `name` is only the label). */
  id: string
  name: string
  /** Keyswitch pitch 0..127 played (1 tick, soft) before the first note of this articulation. */
  keyswitch?: number
  /** Extra pitch offsets (-48..48, not 0) layered on every note while this articulation is active. */
  outputNotes?: number[]
  /** CCs sent with every note while this articulation is active. */
  cc: ArticulationCc[]
  /** Optional exclusive group label (articulations in a group replace each other in the editor). */
  group?: string
  [k: string]: unknown
}
export interface ExpressionMap {
  id: string
  articulations: Articulation[]
  /** The articulation applied to playback (an `id` in `articulations`). Absent = no articulation (notes pass through). */
  active?: string
  [k: string]: unknown
}

export interface ExprNote {
  tick: number
  durTicks: number
  pitch: number
  velocity: number
}
export type ExprEvent =
  | { kind: 'note'; tick: number; durTicks: number; pitch: number; velocity: number; keyswitch?: true }
  | { kind: 'cc'; tick: number; cc: number; value: number }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
const inRange = (v: unknown, lo: number, hi: number): v is number => isInt(v) && v >= lo && v <= hi

/** Why an articulation is invalid, or null. Unknown extra fields are VALID (kept). */
export function articulationProblem(a: unknown): string | null {
  if (!isObj(a)) return 'articulation must be an object'
  if (typeof a.id !== 'string' || a.id === '' || a.id.length > EXPRESSION_CAPS.nameLength) return 'articulation id missing'
  if (typeof a.name !== 'string' || a.name === '' || a.name.length > EXPRESSION_CAPS.nameLength) return 'articulation name missing'
  if (a.keyswitch !== undefined && !inRange(a.keyswitch, 0, 127)) return 'keyswitch must be a note 0..127'
  if (a.outputNotes !== undefined) {
    if (!Array.isArray(a.outputNotes) || a.outputNotes.length > EXPRESSION_CAPS.outputNotes) return `at most ${EXPRESSION_CAPS.outputNotes} output notes`
    for (const o of a.outputNotes) if (!inRange(o, -48, 48) || o === 0) return 'output note offset must be -48..48 and not 0'
  }
  if (!Array.isArray(a.cc)) return 'articulation cc must be a list'
  if (a.cc.length > EXPRESSION_CAPS.ccPerArticulation) return `at most ${EXPRESSION_CAPS.ccPerArticulation} cc per articulation`
  for (const c of a.cc) {
    if (!isObj(c) || !inRange(c.cc, 0, 127) || !inRange(c.value, 0, 127)) return 'cc and value must be 0..127'
  }
  if (a.group !== undefined && (typeof a.group !== 'string' || a.group.length > EXPRESSION_CAPS.nameLength)) return 'group must be text'
  return null
}

/** Why a stored map is invalid, or null. */
export function expressionMapProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'expression map must be an object'
  if (typeof raw.id !== 'string' || raw.id === '' || raw.id.length > EXPRESSION_CAPS.nameLength) return 'expression map id missing'
  if (!Array.isArray(raw.articulations)) return 'articulations must be a list'
  if (raw.articulations.length > EXPRESSION_CAPS.articulations) return `at most ${EXPRESSION_CAPS.articulations} articulations`
  const ids = new Set<string>()
  for (const a of raw.articulations) {
    const p = articulationProblem(a)
    if (p) return p
    const id = (a as { id: string }).id
    if (ids.has(id)) return 'articulation ids must be unique'
    ids.add(id)
  }
  if (raw.active !== undefined && (typeof raw.active !== 'string' || !ids.has(raw.active))) return 'active articulation is not in the map'
  return null
}

/** The map as stored (or null when absent/invalid). Unknown fields are kept. */
export function readExpressionMap(raw: unknown): ExpressionMap | null {
  return raw !== undefined && expressionMapProblem(raw) === null ? (raw as ExpressionMap) : null
}

/** The active articulation of a map, or null (none selected / not found). */
export function activeArticulation(map: ExpressionMap | null): Articulation | null {
  if (!map || map.active === undefined) return null
  return map.articulations.find((a) => a.id === map.active) ?? null
}

/**
 * One source note -> the MIDI it produces under `art`: the CCs, then the note, then each layered output note. With no
 * articulation the note passes through unchanged. Keyswitch is NOT emitted here (see `planExpression`: once per change).
 */
export function resolveExpression(note: ExprNote, map: ExpressionMap | null, activeId?: string | null): ExprEvent[] {
  const id = activeId === undefined ? map?.active : activeId
  const art = map && id != null ? (map.articulations.find((a) => a.id === id) ?? null) : null
  const base: ExprEvent = { kind: 'note', tick: note.tick, durTicks: note.durTicks, pitch: note.pitch, velocity: note.velocity }
  if (!art || articulationProblem(art) !== null) return [base]
  const out: ExprEvent[] = art.cc.map((c) => ({ kind: 'cc', tick: note.tick, cc: c.cc, value: c.value }))
  out.push(base)
  for (const off of art.outputNotes ?? []) {
    const p = note.pitch + off
    if (p >= 0 && p <= 127) out.push({ ...base, pitch: p })
  }
  return out
}

/**
 * A whole note list -> events (sorted by tick, stable). `activeFor(note)` picks the articulation per note (default: the map's
 * active one); when the articulation changes (and on the first articulated note) its keyswitch is emitted first, 1 tick long,
 * 1 tick before the note (clamped at 0). Output is capped at `EXPRESSION_CAPS.outputEvents`.
 */
export function planExpression(notes: readonly ExprNote[], map: ExpressionMap | null, activeFor?: (n: ExprNote) => string | null | undefined): ExprEvent[] {
  const out: ExprEvent[] = []
  let last: string | null = null
  const sorted = notes.map((n, i) => ({ n, i })).sort((a, b) => a.n.tick - b.n.tick || a.i - b.i)
  for (const { n } of sorted) {
    const id = activeFor ? (activeFor(n) ?? null) : (map?.active ?? null)
    const art = map && id !== null ? (map.articulations.find((a) => a.id === id) ?? null) : null
    if (art && articulationProblem(art) === null && art.id !== last && art.keyswitch !== undefined) {
      out.push({ kind: 'note', tick: Math.max(0, n.tick - 1), durTicks: 1, pitch: art.keyswitch, velocity: 1, keyswitch: true })
    }
    last = art ? art.id : null
    for (const e of resolveExpression(n, map, id)) {
      if (out.length >= EXPRESSION_CAPS.outputEvents) return out
      out.push(e)
    }
  }
  return out
}

/** Immutable POD view for the live path: flat numbers only, no objects the callback must allocate or lock. */
export interface ExpressionSnapshot {
  /** Active articulation index (-1 = none). */
  active: number
  /** keyswitch pitch per articulation (-1 = none). */
  keyswitch: Int16Array
  /** CC pairs [cc, value, cc, value, ...] per articulation, flattened; `ccStart` has `n + 1` offsets into it. */
  ccFlat: Uint8Array
  ccStart: Uint16Array
  /** Output-note offsets per articulation, flattened; `offStart` has `n + 1` offsets. */
  offFlat: Int8Array
  offStart: Uint16Array
}
export function compileExpressionSnapshot(map: ExpressionMap | null): ExpressionSnapshot {
  const arts = map ? map.articulations.filter((a) => articulationProblem(a) === null) : []
  const ccFlat: number[] = []
  const ccStart: number[] = [0]
  const offFlat: number[] = []
  const offStart: number[] = [0]
  for (const a of arts) {
    for (const c of a.cc) ccFlat.push(c.cc, c.value)
    ccStart.push(ccFlat.length)
    for (const o of a.outputNotes ?? []) offFlat.push(o)
    offStart.push(offFlat.length)
  }
  return {
    active: map?.active === undefined ? -1 : arts.findIndex((a) => a.id === map.active),
    keyswitch: Int16Array.from(arts.map((a) => a.keyswitch ?? -1)),
    ccFlat: Uint8Array.from(ccFlat),
    ccStart: Uint16Array.from(ccStart),
    offFlat: Int8Array.from(offFlat),
    offStart: Uint16Array.from(offStart)
  }
}
