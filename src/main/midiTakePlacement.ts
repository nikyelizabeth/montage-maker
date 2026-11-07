/** DAW-D3 cp1d: turns a recovered MIDI journal into ONE undoable project edit, and lists unplaced journals on open.
 * Pure/Electron-free. It never writes project state or deletes a journal: it returns a `batch` music command for the
 * renderer's single edit() (one undo step) and the journal stays on disk until a saved project contains the take.
 * Recovery list entries carry no device ids, paths or packets. A locked profile yields `locked: true` only.
 */
import { readdir } from 'node:fs/promises'
import { recoverMidiJournal, type MidiJournalProtection, type MidiJournalRecovery, type MidiJournalRecord } from './midiRecordingStore'
import { buildMidiTake, type RecordedMidiPacket } from '../shared/music/midiRecording'
import { TempoMap } from '../shared/music/timebase'
import type { MusicCommand } from '../shared/music/model'

export const MIDI_RECORD_LABEL = 'Record MIDI'
export interface MidiPlacementTarget {
  /** Main-owned generation/token of the project the edit would land in. */
  generation: number; token: string
  /** Track ids that currently exist as MIDI/instrument tracks. */
  midiTracks: ReadonlySet<string>
  newClipId: () => string
}
export type MidiPlacement = { ok: true; command: MusicCommand; clips: number } | { ok: false; error: string }

export function planMidiTakePlacement(rec: MidiJournalRecovery, target: MidiPlacementTarget): MidiPlacement {
  const fail = (error: string): MidiPlacement => ({ ok: false, error })
  if (rec.locked) return fail('Unlock the profile to place this MIDI recording.')
  const ctx = rec.context
  if (!ctx || !rec.complete) return fail('This MIDI recording was interrupted; it is kept for recovery and was not placed.')
  if (ctx.projectGeneration === undefined || ctx.projectGeneration !== target.generation || ctx.projectToken !== target.token) return fail('This MIDI recording belongs to another project or an earlier project session; it was kept and not placed.')
  if (rec.records.some((r: MidiJournalRecord) => r.type === 'pass')) return fail('Loop or locate passes cannot be placed yet; the recording was kept.')
  const end = rec.records[rec.records.length - 1]
  if (!end || end.type !== 'end') return fail('This MIDI recording has no end; it was kept and not placed.')
  const toProject = (s: number): number => s - ctx.outputStartSample + ctx.projectStartSample
  let start = ctx.projectStartSample, stop = toProject(end.outputSample)
  if (ctx.punchWindow) { start = Math.max(start, ctx.punchWindow.startSample); stop = Math.min(stop, ctx.punchWindow.endSample) }
  if (!(stop > start)) return fail('Nothing was recorded inside the recording window.')
  let tempo: TempoMap
  try { tempo = new TempoMap(ctx.tempo, ctx.sampleRate) } catch { return fail('The recorded tempo snapshot is invalid; the recording was kept.') }
  const trackOf = new Map(ctx.routes.map(r => [r.inputId, r.trackId]))
  const byTrack = new Map<string, RecordedMidiPacket[]>()
  for (const t of ctx.routes.map(r => r.trackId)) {
    if (!target.midiTracks.has(t)) return fail('A recorded MIDI track no longer exists; the recording was kept and not placed.')
    if (!byTrack.has(t)) byTrack.set(t, [])
  }
  for (const r of rec.records) if (r.type === 'packets') for (const p of r.packets) {
    const t = trackOf.get(p.inputId)
    if (!t) return fail('The recording contains a packet from an unrouted input; it was kept and not placed.')
    byTrack.get(t)!.push({ sample: toProject(p.sample), inputId: p.inputId, bytes: p.bytes })
  }
  const commands: MusicCommand[] = []
  for (const [trackId, packets] of byTrack) {
    const built = buildMidiTake(packets, { clipId: target.newClipId(), trackId, startSample: start, endSample: stop, endReason: end.reason }, tempo)
    if (!built.ok) return fail(`The MIDI recording could not be converted (${built.error}); it was kept and not placed.`)
    if (!built.clip.notes.length && !built.clip.events.length) continue
    commands.push({ op: 'midi', command: { op: 'putClip', clip: built.clip } })
  }
  if (!commands.length) return fail('No MIDI notes or controllers were recorded.')
  return { ok: true, clips: commands.length, command: { op: 'batch', label: MIDI_RECORD_LABEL, commands } }
}

export interface UnplacedMidiTake { id: string; complete: boolean; interrupted: boolean; packetCount: number; locked: boolean; currentProject: boolean }
const JOURNAL_FILE = /^([0-9a-f]{32})\.mmmidi$/

/** Recovery list for the open project: never places anything. Journals of other projects are not listed, and
 * unreadable files are skipped silently (they stay on disk untouched). A locked journal is listed as `locked:true` only. */
export async function scanUnplacedMidiJournals(root: string, scope: MidiJournalProtection, token: string, placed: ReadonlySet<string> = new Set()): Promise<UnplacedMidiTake[]> {
  let names: string[]
  try { names = await readdir(root) } catch { return [] }
  const out: UnplacedMidiTake[] = []
  for (const name of names.sort()) {
    const m = JOURNAL_FILE.exec(name)
    if (!m || placed.has(m[1])) continue
    try {
      const rec = await recoverMidiJournal(root, m[1], scope)
      if (rec.locked) { out.push({ id: m[1], complete: false, interrupted: true, packetCount: 0, locked: true, currentProject: false }); continue }
      if (!rec.context) continue
      out.push({ id: m[1], complete: rec.complete, interrupted: rec.interrupted, packetCount: rec.packetCount, locked: false, currentProject: rec.context.projectToken === token })
    } catch { /* wrong scope/damaged: leave untouched */ }
  }
  return out.filter(t => t.locked || t.currentProject)
}
