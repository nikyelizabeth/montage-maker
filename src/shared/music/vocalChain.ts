/**
 * Vocal chain presets (AU-creative-fx): podcast, rap, singing and voice-over, each composed ONLY from existing built-in
 * processors (factory insert presets: gate, EQ, de-esser, compressor, saturation, reverb). Nothing here is a new processor and
 * no audio, impulse response or third-party preset is bundled: the values are original factory presets in audioInserts.ts.
 *
 * Applying one is a single `setInserts` command (one undo step) through the shared insert-chain path (applyInsertChainCommand),
 * so a locked track, a folder or a missing track is refused the same way, and a protected project keeps the chain sealed with the
 * rest of the project (a preset never carries media). A chain longer than the engine's six positions fails honestly instead of
 * being truncated.
 */
import { FACTORY_PRESETS, MAX_INSERTS, newInsert, type InsertPreset, type MusicInsert } from '../audioInserts'
import { applyInsertChainCommand, type InsertChainPreset } from './insertChainPresets'
import type { MusicCommand, MusicSection } from './model'

export type VocalChainId = 'podcast' | 'rap' | 'singing' | 'voiceOver'

export interface VocalChainDef {
  id: VocalChainId
  name: string
  /** One line for the picker (what it is for). */
  summary: string
  /** Factory insert preset ids, in signal order. */
  steps: readonly string[]
}

export const VOCAL_CHAINS: readonly VocalChainDef[] = [
  { id: 'podcast', name: 'Podcast voice', summary: 'Rumble cut, gate, even level, de-ess, presence.', steps: ['factory.removerumble', 'factory.noisegate', 'factory.vocalleveler', 'factory.deessvoice', 'factory.vocalpresence'] },
  { id: 'rap', name: 'Rap vocal', summary: 'Tight low end, hard leveling, bright de-ess, light drive, short room.', steps: ['factory.lowcut200', 'factory.vocalcomp', 'factory.deesshigh', 'factory.satwarmth', 'factory.convvocalroom'] },
  { id: 'singing', name: 'Singing vocal', summary: 'Smooth leveling, gentle de-ess, air, plate reverb.', steps: ['factory.gentleleveller', 'factory.deessgentle', 'factory.peqair', 'factory.convplate'] },
  { id: 'voiceOver', name: 'Voice-over', summary: 'Dry and clear: rumble cut, gate, leveler, de-ess, presence.', steps: ['factory.removerumble', 'factory.tighthiss', 'factory.vocalleveler', 'factory.deessvoice', 'factory.peqvocal'] }
]

const byId = new Map<string, InsertPreset>(FACTORY_PRESETS.filter((p) => p.id !== undefined).map((p) => [p.id as string, p]))

/** Stable id of the chain preset a def becomes (`factory.vocalchain.<id>`). */
export const vocalChainPresetId = (id: VocalChainId): string => `factory.vocalchain.${id}`

/**
 * The inserts of a vocal chain with fresh ids `${idPrefix}${n}`, or why it cannot be built (unknown preset id, or more than
 * MAX_INSERTS positions). Pure; the same input always gives the same chain.
 */
export function buildVocalChain(id: VocalChainId, idPrefix: string): { ok: true; inserts: MusicInsert[] } | { ok: false; reason: string } {
  const def = VOCAL_CHAINS.find((d) => d.id === id)
  if (!def) return { ok: false, reason: 'Unknown vocal chain.' }
  if (def.steps.length > MAX_INSERTS) return { ok: false, reason: `A track holds at most ${MAX_INSERTS} effects.` }
  const inserts: MusicInsert[] = []
  for (const [n, pid] of def.steps.entries()) {
    const p = byId.get(pid)
    if (!p) return { ok: false, reason: `Factory preset ${pid} is missing.` }
    inserts.push({ ...newInsert(`${idPrefix}${n}`, p.type), mix: p.mix, params: [...p.params] })
  }
  return { ok: true, inserts }
}

/** The vocal chain as a chain preset (read-only factory entry for the Plug-in manager list). */
export function vocalChainPreset(id: VocalChainId, idPrefix: string, savedAt: string): { ok: true; preset: InsertChainPreset } | { ok: false; reason: string } {
  const def = VOCAL_CHAINS.find((d) => d.id === id)
  const built = buildVocalChain(id, idPrefix)
  if (!def || !built.ok) return { ok: false, reason: built.ok ? 'Unknown vocal chain.' : built.reason }
  return { ok: true, preset: { id: vocalChainPresetId(id), name: def.name, savedAt, inserts: built.inserts } }
}

/** Apply a vocal chain to a track (or "@master"): one `setInserts` command, so one undo step. Replaces the track's chain. */
export function applyVocalChain(section: MusicSection, id: VocalChainId, target: string, idPrefix: string): { ok: true; command: MusicCommand } | { ok: false; reason: string } {
  const p = vocalChainPreset(id, idPrefix, '')
  if (!p.ok) return p
  const r = applyInsertChainCommand(section, p.preset, target)
  if (!r.ok) return r
  return { ok: true, command: { ...r.command, label: `Apply vocal chain "${p.preset.name}"` } as MusicCommand }
}
