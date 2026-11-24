import { produce } from 'immer'
import { nextMarker, previousMarker, type Marker } from '../../../shared/montage/markers'
import { opByName } from '../../../shared/oplayer/defs'
import { applyProjectBatch } from '../../../shared/oplayer/plan'
import type { Batch } from '../../../shared/oplayer/types'
import { activePreview } from '../preview/active'
import { opsContext } from './ops'
import * as store from './project'

/**
 * Timeline markers (K10) edited from the ruler, the M key, the Markers list and the menus. Every change is a
 * `marker.*` operation, checked and applied inside one `store.edit`: one undo step, the assistant can do the same.
 */

export type MarkerCall = { op: 'marker.add' | 'marker.set' | 'marker.remove'; args: Record<string, unknown> }

/** Checks each call against the result of the ones before it, then applies all as one undo step. Returns an error text or null. */
export function markerRun(label: string, calls: MarkerCall[], coalesce?: string): string | null {
  if (!calls.length) return null
  const ctx = opsContext('user')
  let p = store.getState().project
  for (const c of calls) {
    const def = opByName(c.op)
    if (!def?.apply) return 'Unknown operation.'
    const bad = def.check?.(p, c.args as never, ctx) ?? null
    if (bad) return bad
    p = produce(p, (d) => {
      def.apply!(d, c.args as never, ctx)
    })
  }
  const batch: Batch = { v: 1, label, ops: calls.map((c, i) => ({ id: `m${i}`, op: c.op, args: c.args as Batch['ops'][number]['args'] })) }
  store.edit(label, (d) => applyProjectBatch(d, batch, ctx), coalesce ? { coalesce } : {})
  return null
}

export const markersOf = (): Marker[] => store.getState().project.arrangement.markers ?? []

/** The playhead on the montage clock. */
export const playheadNow = (): number => activePreview()?.now() ?? 0

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** M: a marker at the playhead (a second press at the same place does nothing). */
export function addMarkerAt(t: number, extra: { name?: string; color?: string; note?: string; end?: number } = {}): string | null {
  const at = round3(Math.max(0, t))
  if (markersOf().some((m) => Math.abs(m.t - at) < 0.001)) return 'There is already a marker here.'
  return markerRun('Add marker', [{ op: 'marker.add', args: { t: at, ...extra } }])
}

export const setMarker = (id: string, patch: Record<string, unknown>, label = 'Change marker', coalesce?: string): string | null => markerRun(label, [{ op: 'marker.set', args: { id, ...patch } }], coalesce)
export const removeMarker = (id: string): string | null => markerRun('Remove marker', [{ op: 'marker.remove', args: { id } }])
export const moveMarker = (id: string, t: number): string | null => setMarker(id, { t: round3(Math.max(0, t)) }, 'Move marker')

/** NOTES-timeline: seeks the playhead to one marker's start (a clip-note tag's Jump); false when it no longer exists. */
export function jumpToMarker(id: string): boolean {
  const m = markersOf().find((x) => x.id === id)
  if (!m) return false
  activePreview()?.seek(m.t)
  return true
}

/**
 * NOTES-timeline: video clip notes are range markers over a clip (existing Marker model: t, end, name, note; no new project field).
 * The tag sits on the row of the clip whose span the marker matches; otherwise on the first shown row.
 */
export function clipNoteRow(m: Pick<Marker, 't' | 'end'>, rows: ReadonlyArray<ReadonlyArray<{ ref: unknown; x0: number; x1: number }>>, tol = 0.01): number {
  if (m.end === undefined) return -1
  for (let p = 0; p < rows.length; p++) for (const b of rows[p]) if (b.ref !== null && Math.abs(b.x0 - m.t) < tol && Math.abs(b.x1 - m.end) < tol) return p
  return -1
}

/** Is this marker shown as a clip-note tag (a range marker with a note, or one that spans a clip exactly)? */
export const isClipNoteMarker = (m: Pick<Marker, 'end' | 'note'>, row: number): boolean => m.end !== undefined && (row >= 0 || (typeof m.note === 'string' && m.note.trim() !== ''))

/** What a clip-note tag shows: the note's first line (shortened) when it has one, else the marker name. (UI only; never logged.) */
export function clipNoteTagText(m: Pick<Marker, 'name' | 'note'>, max = 60): string {
  const line = (m.note ?? '').split('\n')[0].trim()
  if (!line) return m.name
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** `notes.clipNote`: one range marker named "Note" over [x0, x1] (one undo step). Returns its id, or the refusal text. */
export function addClipNoteMarker(x0: number, x1: number): { id: string } | { error: string } {
  const err = addMarkerAt(x0, { name: 'Note', end: round3(x1) })
  if (err) return { error: err }
  const at = round3(Math.max(0, x0))
  const m = markersOf().find((x) => Math.abs(x.t - at) < 0.001)
  return m ? { id: m.id } : { error: 'Could not add the note.' }
}

/** Typing in the clip-note editor: one coalesced undo step per marker ("Marker note", same as the Markers list). */
export const setClipNoteText = (id: string, note: string): string | null => setMarker(id, { note }, 'Marker note', `mk-note-${id}`)

/** Seeks the playhead to the next (1) or previous (-1) marker; false when there is none. */
export function gotoMarker(dir: -1 | 1, now = playheadNow()): boolean {
  const m = dir === 1 ? nextMarker(markersOf(), now) : previousMarker(markersOf(), now)
  if (!m) return false
  activePreview()?.seek(m.t)
  return true
}
