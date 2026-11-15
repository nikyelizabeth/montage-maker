import { readMusic } from '../../../shared/music/model'
import { saveSpaceCommand, sectionSpaces, spaceSourceFromSave, type SavedSpaceReply, type SpaceEdit, type SpacePreset } from '../../../shared/music/spacePresets'
import { musicCommand } from './musicEdits'
import * as store from './project'

type Reply<T> = { ok: true; value: T } | { ok: false; error: string }

/** Level verdict of a measurement (see shared/music/spaceMeasure levelVerdict). */
export type SpaceVerdict = 'none' | 'low' | 'ok' | 'clipping'
/** What the renderer gets of a measurement (main keeps the IR itself). Peak in dBFS, seconds, ms; overview peaks 0..1. */
export interface SpaceSummary { level: SpaceVerdict; recordedPeakDb: number | null; sampleRate: number; seconds: number; latencyMs: number; overview: number[] }

/** Plays the sweep and records it (main keeps the IR). `level` linear 0..1, `seconds` sweep length, `tailSeconds` recorded after it. */
export async function measureSpace(req: { seconds: number; level: number; inputChannel: number; tailSeconds: number }): Promise<Reply<SpaceSummary>> {
  const r = (await window.api.audio.space.measure(req)) as Reply<SpaceSummary> | undefined
  return r ?? { ok: false, error: 'The room could not be measured.' }
}

/** Overview of the pending IR with `edit` applied, or null (nothing pending). */
export async function previewSpace(edit: SpaceEdit): Promise<number[] | null> {
  const r = (await window.api.audio.space.preview(edit)) as Reply<number[]> | undefined
  return r?.ok ? r.value : null
}

/** Drops the pending measurement in main. */
export function clearSpace(): void {
  void window.api.audio.space.clear()
}

/** The usable space presets of the open project (empty when there is no readable music section). */
export function projectSpaces(): SpacePreset[] {
  const r = readMusic(store.getState().project.music)
  return r.status === 'ok' ? sectionSpaces(r.section) : []
}

/**
 * Saves the measured room (held in main) with `edit` as project audio, then adds the source + preset and, with `use`, points
 * that convolution reverb at it, as ONE undo step "Save space". Returns the refusal text, or null when saved.
 */
export async function saveMeasuredSpace(name: string, edit: SpaceEdit, use?: { target: string; insertId: string }): Promise<string | null> {
  const reply = (await window.api.audio.space.save({ name, edit })) as Reply<SavedSpaceReply> | undefined
  if (!reply) return 'The space could not be saved.'
  if (!reply.ok) return reply.error
  const r = readMusic(store.getState().project.music)
  if (r.status !== 'ok' && r.status !== 'absent') return 'This project’s music cannot be changed.'
  const section = r.status === 'ok' ? r.section : { sources: [], spaces: undefined }
  const source = spaceSourceFromSave(reply.value, section.sources ?? [], () => crypto.randomUUID())
  const preset: SpacePreset = { id: crypto.randomUUID(), name: reply.value.presetName, source: source.id, edit: { ...edit }, origin: 'measured' }
  const chain = use ? (use.target === '@master' ? r.status === 'ok' ? r.section.master.inserts : undefined : r.status === 'ok' ? r.section.tracks.find((t) => t.id === use.target)?.inserts : undefined) : undefined
  const cmd = saveSpaceCommand(section, source, preset, use && chain ? { target: use.target, chain, insertId: use.insertId } : undefined)
  return musicCommand(cmd)
}
