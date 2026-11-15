/**
 * Stored shape and validation of mixer macros (G-4; commands in `macros.ts`). A macro is one 0..1 control that sets several
 * mix values at once: each target maps the macro value linearly from `min` (at 0) to `max` (at 1). Kept free of `model.ts`
 * imports because `model.ts` runs `macroListProblem` for the `setMacros` command.
 */
import { isMusicId, isObj } from './check'
import { VCA_MAX_DB, VCA_MIN_DB } from './vcaModel'

/**
 * What a target sets: `gainDb` a track fader (dB), `pan` a track pan (-1..1), `vcaGain` a VCA level (dB; `id` is the
 * VCA id). `id` is the track id for the first two.
 */
export const MACRO_TARGET_KINDS = ['gainDb', 'pan', 'vcaGain'] as const
export type MacroTargetKind = (typeof MACRO_TARGET_KINDS)[number]
export interface MacroTarget { kind: MacroTargetKind; id: string; min: number; max: number; [unknown: string]: unknown }
export interface MixMacro {
  id: string
  name: string
  /** 0..1, where the control sits now. */
  value: number
  targets: MacroTarget[]
  [unknown: string]: unknown
}

export const MACRO_CAPS = { macros: 32, targets: 32, nameLength: 64 } as const

/** Value range of a target kind. */
export const macroKindRange = (k: MacroTargetKind): { min: number; max: number } => (k === 'pan' ? { min: -1, max: 1 } : { min: VCA_MIN_DB, max: VCA_MAX_DB })

const inRange = (v: unknown, r: { min: number; max: number }): v is number => typeof v === 'number' && Number.isFinite(v) && v >= r.min && v <= r.max

function targetProblem(t: unknown, where: string): string | null {
  if (!isObj(t) || !(MACRO_TARGET_KINDS as readonly unknown[]).includes(t.kind) || !isMusicId(t.id)) return `${where}: a target is invalid`
  const r = macroKindRange(t.kind as MacroTargetKind)
  if (!inRange(t.min, r) || !inRange(t.max, r)) return `${where}: a target range is out of bounds`
  return null
}

/**
 * Why `raw` is not a valid macro list (null = valid); one macro sets each value at most once. Targets are not required to
 * exist: a target whose track or VCA was deleted is kept and skipped when the macro moves (see `macros.ts`).
 */
export function macroListProblem(raw: unknown): string | null {
  if (!Array.isArray(raw)) return 'macros must be a list'
  if (raw.length > MACRO_CAPS.macros) return `at most ${MACRO_CAPS.macros} macros`
  const ids = new Set<string>()
  for (const m of raw as unknown[]) {
    if (!isObj(m) || !isMusicId(m.id) || ids.has(m.id)) return 'a macro id is missing, invalid or used twice'
    ids.add(m.id)
    const where = `macro ${m.id}`
    if (typeof m.name !== 'string' || m.name.length === 0 || m.name.length > MACRO_CAPS.nameLength) return `${where}: name is missing or longer than ${MACRO_CAPS.nameLength} characters`
    if (!inRange(m.value, { min: 0, max: 1 })) return `${where}: value must be 0..1`
    if (!Array.isArray(m.targets) || m.targets.length > MACRO_CAPS.targets) return `${where}: targets must be a list of at most ${MACRO_CAPS.targets}`
    const seen = new Set<string>()
    for (const t of m.targets as unknown[]) {
      const p = targetProblem(t, where)
      if (p) return p
      const x = t as MacroTarget
      const key = `${x.kind}\u0000${x.id}`
      if (seen.has(key)) return `${where}: a value is set twice`
      seen.add(key)
    }
  }
  return null
}
