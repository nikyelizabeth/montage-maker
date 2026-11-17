/**
 * Music Studio presentation of UX-3 Quick / Standard / Pro (view preference only).
 * Never mutates project/music data; switching level must not touch recording or Stop focus.
 */
import type { MusicInsert } from '../../../../shared/audioInserts'
import { changeTo, defaultSettings } from './fx/insertEditorModel'

/** UX-3 levels for Music Studio surfaces. Standard is the default. */
export type MusicUxLevel = 'quick' | 'standard' | 'pro'

export const MUSIC_UX_LEVELS: readonly MusicUxLevel[] = ['quick', 'standard', 'pro']

export const MUSIC_UX_LEVEL_DEFAULT: MusicUxLevel = 'standard'

export const MUSIC_UX_LEVEL_LABELS: Record<MusicUxLevel, string> = {
  quick: 'Quick',
  standard: 'Standard',
  pro: 'Pro'
}

/** Built-in effect commands that must stay findable in Ctrl K (Command Search). */
export const MUSIC_FX_SEARCHABLE_COMMAND_IDS = [
  'music.editEffects',
  'music.fxOpenEditor',
  'music.fxBypass',
  'music.fxSavePreset',
  'music.fxCompareAB',
  'music.fxImportIr',
  'music.measureRoom'
] as const

export function isMusicUxLevel(v: unknown): v is MusicUxLevel {
  return v === 'quick' || v === 'standard' || v === 'pro'
}

export function parseMusicUxLevel(v: unknown, fallback: MusicUxLevel = MUSIC_UX_LEVEL_DEFAULT): MusicUxLevel {
  return isMusicUxLevel(v) ? v : fallback
}

/**
 * True when mix or any parameter differs from the type defaults (factory empty state).
 * Preset or Pro tweaks count; Quick must still show that they exist.
 */
export function insertUsesProSettings(ins: MusicInsert): boolean {
  const diff = changeTo(ins, defaultSettings(ins.type))
  return diff.mix !== undefined || !!diff.params
}

export function chainHasProModifiedInserts(inserts: readonly MusicInsert[] | undefined): boolean {
  return (inserts ?? []).some(insertUsesProSettings)
}

/** Quick surfaces still show every saved value; they only emphasise the modified path. */
export function showModifiedIndicator(level: MusicUxLevel, modified: boolean): boolean {
  return modified && level !== 'pro'
}

/**
 * Pro chrome (A/B memory, preset manage) stays reachable at every level so Quick never hides a path
 * to inspect or change a modified value; Pro simply keeps it foremost.
 */
export function showProChrome(_level: MusicUxLevel): boolean {
  return true
}
