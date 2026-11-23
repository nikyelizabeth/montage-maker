/**
 * Insert-chain presets for the Plug-in manager (PluginsV2): named copies of a track's built-in insert chain.
 * Pure helpers (no Node, no DOM). Storage is the caller's job (renderer profile localStorage).
 *
 * Hosted-plugin slots are NOT part of a chain preset (track/strip presets already cover those with state blobs).
 * Sidechain keys are stripped on capture (same rule as track presets) so a preset never points at another project's ids.
 */
import { isMusicId, isObj } from './check'
import { chainProblem, insertProblem, type MusicInsert } from '../audioInserts'
import { withoutKey } from './keyRouting'
import type { MusicCommand, MusicSection } from './model'

export const INSERT_CHAIN_PRESET_VERSION = 1
export const INSERT_CHAIN_CAPS = { presets: 100, nameLength: 80, inserts: 64 } as const

export interface InsertChainPreset {
  id: string
  name: string
  savedAt: string
  /** Built-in inserts only, cloned, keys stripped. */
  inserts: MusicInsert[]
  [unknown: string]: unknown
}

export interface InsertChainStore {
  version: number
  presets: InsertChainPreset[]
  [unknown: string]: unknown
}

export const emptyInsertChainStore = (): InsertChainStore => ({ version: INSERT_CHAIN_PRESET_VERSION, presets: [] })

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

const nameOk = (n: unknown): n is string => typeof n === 'string' && n.trim().length >= 1 && n.trim().length <= INSERT_CHAIN_CAPS.nameLength

/** Why this preset is invalid, or null. */
export function insertChainPresetProblem(p: unknown): string | null {
  if (!isObj(p)) return 'preset is not an object'
  if (!isMusicId(p.id)) return 'preset id is invalid'
  if (!nameOk(p.name) || p.name !== p.name.trim()) return 'preset name is invalid'
  if (typeof p.savedAt !== 'string' || p.savedAt.length > 40) return 'preset date is invalid'
  if (!Array.isArray(p.inserts) || p.inserts.length > INSERT_CHAIN_CAPS.inserts) return 'insert list is invalid'
  for (const i of p.inserts) {
    const why = insertProblem(i)
    if (why) return `effect: ${why}`
  }
  const chain = chainProblem(p.inserts as MusicInsert[])
  if (chain) return chain
  return null
}

export function parseInsertChainStore(raw: unknown): InsertChainStore | null {
  if (!isObj(raw) || raw.version !== INSERT_CHAIN_PRESET_VERSION || !Array.isArray(raw.presets) || raw.presets.length > INSERT_CHAIN_CAPS.presets) return null
  const ids = new Set<string>()
  for (const p of raw.presets) {
    if (insertChainPresetProblem(p) !== null) return null
    const x = p as InsertChainPreset
    if (ids.has(x.id)) return null
    ids.add(x.id)
  }
  return raw as InsertChainStore
}

export type InsertChainEdit = { ok: true; store: InsertChainStore } | { ok: false; reason: string; exists?: true }

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/** Short chip labels for the chain row (De-ess → Comp → EQ). Unknown types show their id. */
const CHIP: Record<string, string> = {
  eq: 'EQ', highpass: 'HP', lowpass: 'LP', compressor: 'Comp', limiter: 'Limit', gate: 'Gate', delay: 'Delay', reverb: 'Reverb',
  parametricEq: 'P-EQ', chorus: 'Chorus', flanger: 'Flanger', saturation: 'Sat', utility: 'Utility', convReverb: 'Conv',
  deEsser: 'De-ess', multiband: 'Multi', hardware: 'HW', amp: 'Amp', cabinet: 'Cab',
  phaser: 'Phaser', autoFilter: 'AutoFlt', transient: 'Trans', imager: 'Imager', crusher: 'Crush'
}

export function chainChipLabels(inserts: readonly { type: string }[]): string[] {
  return inserts.map((i) => CHIP[i.type] ?? i.type)
}

/** Capture the built-in insert chain of one track (or master via "@master"). */
export function captureInsertChain(
  section: MusicSection,
  target: string,
  o: { id: string; name: string; savedAt: string }
): { ok: true; preset: InsertChainPreset } | { ok: false; reason: string } {
  if (!nameOk(o.name)) return { ok: false, reason: `A name needs 1 to ${INSERT_CHAIN_CAPS.nameLength} characters.` }
  if (!isMusicId(o.id)) return { ok: false, reason: 'preset id is invalid' }
  let inserts: MusicInsert[] | undefined
  if (target === '@master') inserts = section.master.inserts
  else {
    const t = section.tracks.find((x) => x.id === target)
    if (!t) return { ok: false, reason: 'That track is not there.' }
    if (t.type === 'folder') return { ok: false, reason: 'A folder has no insert chain.' }
    inserts = t.inserts
  }
  if (!inserts?.length) return { ok: false, reason: 'That strip has no built-in effects to save.' }
  if (inserts.length > INSERT_CHAIN_CAPS.inserts) return { ok: false, reason: `At most ${INSERT_CHAIN_CAPS.inserts} effects.` }
  const preset: InsertChainPreset = {
    id: o.id,
    name: o.name.trim(),
    savedAt: o.savedAt,
    inserts: clone(inserts).map(withoutKey)
  }
  const problem = insertChainPresetProblem(preset)
  if (problem) return { ok: false, reason: problem }
  return { ok: true, preset }
}

export function addInsertChainPreset(store: InsertChainStore, p: InsertChainPreset, overwrite = false): InsertChainEdit {
  const problem = insertChainPresetProblem(p)
  if (problem) return { ok: false, reason: problem }
  const clash = store.presets.find((x) => sameName(x.name, p.name))
  if (clash && !overwrite) return { ok: false, reason: `A chain preset named "${clash.name}" already exists.`, exists: true }
  const rest = store.presets.filter((x) => x !== clash && x.id !== p.id)
  if (rest.length >= INSERT_CHAIN_CAPS.presets) return { ok: false, reason: `At most ${INSERT_CHAIN_CAPS.presets} chain presets.` }
  return { ok: true, store: { ...store, presets: [...rest, p] } }
}

export function removeInsertChainPreset(store: InsertChainStore, id: string): InsertChainEdit {
  if (!store.presets.some((p) => p.id === id)) return { ok: false, reason: 'No such preset.' }
  return { ok: true, store: { ...store, presets: store.presets.filter((p) => p.id !== id) } }
}

/** Apply a chain preset to a track or master: one `setInserts` command (one undo step). */
export function applyInsertChainCommand(
  section: MusicSection,
  preset: InsertChainPreset,
  target: string
): { ok: true; command: MusicCommand } | { ok: false; reason: string } {
  const problem = insertChainPresetProblem(preset)
  if (problem) return { ok: false, reason: problem }
  if (target === '@master') {
    /* ok */
  } else {
    const t = section.tracks.find((x) => x.id === target)
    if (!t) return { ok: false, reason: 'That track is not there.' }
    if (t.type === 'folder') return { ok: false, reason: 'A folder cannot take an insert chain.' }
    if (t.locked === true) return { ok: false, reason: `${t.name} is locked.` }
  }
  const inserts = clone(preset.inserts).map(withoutKey)
  const chain = chainProblem(inserts)
  if (chain) return { ok: false, reason: chain }
  return {
    ok: true,
    command: { op: 'setInserts', target, inserts, label: `Apply insert chain "${preset.name}"` }
  }
}
