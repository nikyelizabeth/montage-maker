import type { MusicCommand, MusicSection } from '../../../../shared/music/model'
import { eqBypassCommand } from './stripSectionsModel'

type Track = MusicSection['tracks'][number]

/**
 * MIX-v3-names-fader-trim: pure command builders for the held registry commands `music.mixerResetFaders` and
 * `music.mixerInvertPolarity`. They act on the selected strips that have the field and are not locked, return one command
 * (a batch when several strips change, so one undo step) or null when nothing would change.
 */
function oneStep(cmds: Extract<MusicCommand, { op: 'setTrack' }>[], label: string): MusicCommand | null {
  if (cmds.length === 0) return null
  return cmds.length === 1 ? cmds[0] : { op: 'batch', label, commands: cmds }
}

export function resetFadersCommand(tracks: readonly Track[], selected: ReadonlySet<string>, faderTypes: readonly string[]): MusicCommand | null {
  const cmds = tracks
    .filter((t) => selected.has(t.id) && !t.locked && faderTypes.includes(t.type) && t.gainDb !== 0)
    .map((t) => ({ op: 'setTrack' as const, id: t.id, gainDb: 0 }))
  return oneStep(cmds, `Reset ${cmds.length} faders`)
}

/**
 * MIX-v3-sections-eq-gate: `music.mixerEqBypass` toggles the EQ bypass of every selected unlocked strip that has an EQ
 * insert (each strip as its own BYP would), one undo step. Null when no selected strip has an EQ.
 */
export function eqBypassSelectedCommand(tracks: readonly Track[], selected: ReadonlySet<string>): MusicCommand | null {
  const cmds = tracks
    .filter((t) => selected.has(t.id))
    .map((t) => eqBypassCommand(t.id, t.inserts, t.locked === true))
    .filter((c): c is MusicCommand => c !== null)
  if (cmds.length === 0) return null
  return cmds.length === 1 ? cmds[0] : { op: 'batch', label: `Bypass EQ on ${cmds.length} strips`, commands: cmds }
}

/** Polarity lives on audio, group and return strips (not on instrument hosts, which have no invert field on the strip). */
export function invertPolarityCommand(tracks: readonly Track[], selected: ReadonlySet<string>, noInvertTypes: readonly string[]): MusicCommand | null {
  const cmds = tracks
    .filter((t) => selected.has(t.id) && !t.locked && t.type !== 'folder' && !noInvertTypes.includes(t.type))
    .map((t) => ({ op: 'setTrack' as const, id: t.id, invert: !t.invert }))
  return oneStep(cmds, `Invert polarity of ${cmds.length} strips`)
}
