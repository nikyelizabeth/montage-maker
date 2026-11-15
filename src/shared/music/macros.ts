/**
 * Mixer macros (G-4): one control moves several mix values together (faders, pans, VCA levels). Moving a macro is ONE
 * undo step: the new macro value and every target value it sets, in one batch. The values are written into the targets,
 * so playback and export need nothing new (they play the faders, pans and VCAs as stored). A target on a locked strip
 * refuses the whole move, so a macro never half-applies. Control plane only.
 */
import type { MusicCommand, MusicSection } from './model'
import { macroKindRange, macroListProblem, MACRO_CAPS, type MacroTarget, type MacroTargetKind, type MixMacro } from './macroModel'
import { readVcas } from './vca'

export { MACRO_CAPS, macroKindRange, macroListProblem }
export type { MacroTarget, MacroTargetKind, MixMacro } from './macroModel'

/** The section's macros, validated (an unreadable list gives none and stays in the file as it is). */
export function readMacros(s: MusicSection): MixMacro[] {
  const raw = (s as Record<string, unknown>).macros
  return raw === undefined || macroListProblem(raw) !== null ? [] : (raw as MixMacro[])
}

const clamp = (v: number, r: { min: number; max: number }): number => Math.min(r.max, Math.max(r.min, v))

/** The value a target gets at macro position `v` (0..1): linear from `min` to `max`, kept in the kind's range. */
export function macroTargetValue(t: MacroTarget, v: number): number {
  const x = clamp(v, { min: 0, max: 1 })
  return clamp(t.min + (t.max - t.min) * x, macroKindRange(t.kind))
}

const setMacros = (macros: MixMacro[], label: string): MusicCommand => ({ op: 'setMacros', macros, label })

/** New macro; `value` (0..1, default 0) is where the control starts and should match the levels its targets already hold. */
export function addMacroCommand(s: MusicSection, m: { id: string; name: string; targets?: MacroTarget[]; value?: number }): MusicCommand {
  const value = typeof m.value === 'number' && Number.isFinite(m.value) ? clamp(m.value, { min: 0, max: 1 }) : 0
  return setMacros([...readMacros(s), { id: m.id, name: m.name, value, targets: [...(m.targets ?? [])] }], 'Add macro')
}

export function removeMacroCommand(s: MusicSection, id: string): MusicCommand {
  return setMacros(readMacros(s).filter((m) => m.id !== id), 'Remove macro')
}

/** Renames a macro or changes its targets (the mix does not move until the macro does). */
export function editMacroCommand(s: MusicSection, id: string, patch: { name?: string; targets?: MacroTarget[] }): MusicCommand {
  return setMacros(readMacros(s).map((m) => (m.id === id ? { ...m, ...patch } : m)), patch.targets ? 'Change macro targets' : 'Rename macro')
}

/** Range a target gets when its kind changes: pan sweeps the whole field, a level fades from -24 dB to unity. */
const DEFAULT_RANGE: Record<MacroTargetKind, { min: number; max: number }> = { pan: { min: -1, max: 1 }, gainDb: { min: -24, max: 0 }, vcaGain: { min: -24, max: 0 } }

/**
 * Changes one target of macro `id` (index `index` in its target list): its kind and/or the value it reaches at 0 (`min`)
 * and at 1 (`max`), in one undo step. Values are clamped to the kind's range (dB for levels, -1..1 for pan); `min` may be
 * above `max` (the macro then turns the value down). A track target switches between level and pan only; a VCA target
 * stays a VCA level. Changing the kind starts from that kind's default range. The mix does not move until the macro does.
 * Null when the macro or target is not there or the kind switch is not allowed.
 */
export function editMacroTargetCommand(s: MusicSection, id: string, index: number, patch: { kind?: MacroTargetKind; min?: number; max?: number }): MusicCommand | null {
  const macros = readMacros(s)
  const m = macros.find((x) => x.id === id)
  const t = m?.targets[index]
  if (!m || !t) return null
  const kind = patch.kind ?? t.kind
  if ((kind === 'vcaGain') !== (t.kind === 'vcaGain')) return null
  const r = macroKindRange(kind)
  const from = kind === t.kind ? { min: t.min, max: t.max } : DEFAULT_RANGE[kind]
  const num = (v: number | undefined, fallback: number): number => clamp(typeof v === 'number' && Number.isFinite(v) ? v : fallback, r)
  const next: MacroTarget = { ...t, kind, min: num(patch.min, from.min), max: num(patch.max, from.max) }
  return setMacros(macros.map((x) => (x.id === id ? { ...x, targets: x.targets.map((y, i) => (i === index ? next : y)) } : x)), kind === t.kind ? 'Change macro range' : 'Change macro target')
}

/**
 * Moves macro `id` to `value` (0..1): one batch with the macro's new value and every target value. Null when the macro is
 * not there. VCA targets are written in one `setVcas`; targets whose track or VCA is gone are skipped.
 */
export function moveMacroCommand(s: MusicSection, id: string, value: number): MusicCommand | null {
  const macros = readMacros(s)
  const m = macros.find((x) => x.id === id)
  if (!m || !Number.isFinite(value)) return null
  const v = clamp(value, { min: 0, max: 1 })
  const commands: MusicCommand[] = [{ op: 'setMacros', macros: macros.map((x) => (x.id === id ? { ...x, value: v } : x)) }]
  const byTrack = new Map<string, { gainDb?: number; pan?: number }>()
  const vcaGain = new Map<string, number>()
  const tracks = new Set(s.tracks.map((t) => t.id))
  const vcas = new Set(readVcas(s).map((x) => x.id))
  for (const t of m.targets) {
    if (!(t.kind === 'vcaGain' ? vcas : tracks).has(t.id)) continue
    const val = macroTargetValue(t, v)
    if (t.kind === 'vcaGain') vcaGain.set(t.id, val)
    else byTrack.set(t.id, { ...byTrack.get(t.id), [t.kind]: val })
  }
  for (const [tid, patch] of byTrack) commands.push({ op: 'setTrack', id: tid, ...patch })
  if (vcaGain.size) commands.push({ op: 'setVcas', vcas: readVcas(s).map((x) => (vcaGain.has(x.id) ? { ...x, gainDb: vcaGain.get(x.id)! } : x)) })
  return { op: 'batch', label: `Move ${m.name}`, commands }
}

/** Drops targets whose track or VCA is gone (after deleting tracks); null when nothing is stale. */
export function pruneMacrosCommand(s: MusicSection): MusicCommand | null {
  const tracks = new Set(s.tracks.map((t) => t.id))
  const vcas = new Set(readVcas(s).map((v) => v.id))
  const ok = (t: MacroTarget): boolean => (t.kind === 'vcaGain' ? vcas : tracks).has(t.id)
  const macros = readMacros(s)
  if (macros.every((m) => m.targets.every(ok))) return null
  return setMacros(macros.map((m) => ({ ...m, targets: m.targets.filter(ok) })), 'Tidy macros')
}
