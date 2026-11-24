/**
 * NOTES-all-view: the "All notes" list of the Notes panel (ProjectNotes-all.png). One flat list of every typed note in the
 * project: music track notes (v2 + the legacy strip note), NOTES-lane timeline notes and video clip notes (range markers with a
 * note). Filter by track / source, type and status; tick done; Jump.
 *
 * Pure: rows and filters are computed from the project; nothing here writes, logs or names a note's text outside the row itself.
 * Video clip notes are existing markers (no type, no status in their model): they show without a type badge, are always "open"
 * and their tick is disabled with a truthful tooltip (honest UI; no new project field in this slice).
 */
import type { Marker } from '../../../../shared/montage/markers'
import type { MusicSection } from '../../../../shared/music/model'
import { TRACK_NOTE_TYPES, type TrackNoteStatus, type TrackNoteType } from '../../../../shared/music/projectNotes'
import { trackNoteRows } from '../../store/trackNotes'
import { sortedTimelineNotes } from '../../store/timelineNotes'

export type AllNoteSource = 'track' | 'timeline' | 'video'

export interface AllNoteRow {
  /** Stable key: `<source>:<owner>:<id>`. */
  key: string
  source: AllNoteSource
  /** Note id (track note id, timeline note id, marker id). */
  id: string
  /** Music track id for track notes. */
  trackId?: string
  /** Where it lives, for the second line ("Vox lead", "Timeline", "Video"). */
  where: string
  /** Second-line detail ("region", "point", "V1 clip", "strip note"). */
  detail?: string
  /** Absent for video clip notes (markers have no type). */
  type?: TrackNoteType
  status: TrackNoteStatus
  text: string
  /** Legacy strip note: shown, never migrated; no done status. */
  legacy?: boolean
  /** Sort position inside its source (samples for timeline notes, seconds for markers). */
  at?: number
}

/** "Filter by track": all, one music track, the NOTES lane, or video clip notes. */
export type AllNotesScope = 'all' | 'timeline' | 'video' | `track:${string}`
export interface AllNotesFilter {
  scope: AllNotesScope
  /** null = every type. */
  type: TrackNoteType | null
  /** null = open and done. */
  status: TrackNoteStatus | null
}
export const ALL_NOTES_FILTER: AllNotesFilter = { scope: 'all', type: null, status: null }

/** Every note row of the project, in a stable order: tracks (arrangement order), then the NOTES lane (time), then video clip notes (time). */
export function allNoteRows(section: MusicSection | null, markers: readonly Marker[] | undefined): AllNoteRow[] {
  const rows: AllNoteRow[] = []
  for (const t of section?.tracks ?? []) {
    for (const n of trackNoteRows(t)) {
      rows.push({
        key: `track:${t.id}:${n.id}`,
        source: 'track',
        id: n.id,
        trackId: t.id,
        where: t.name || 'Track',
        detail: n.legacy ? 'strip note' : undefined,
        type: n.type,
        status: n.status,
        text: n.text,
        ...(n.legacy ? { legacy: true } : {})
      })
    }
  }
  for (const n of sortedTimelineNotes(section?.timelineNotes)) {
    rows.push({ key: `timeline::${n.id}`, source: 'timeline', id: n.id, where: 'Timeline', detail: n.end === undefined ? 'point' : 'region', type: n.type ?? 'idea', status: n.status ?? 'open', text: n.text, at: n.start })
  }
  for (const m of [...(markers ?? [])].sort((a, b) => a.t - b.t)) {
    if (m.end === undefined || typeof m.note !== 'string' || !m.note.trim()) continue
    rows.push({ key: `video::${m.id}`, source: 'video', id: m.id, where: 'Video', detail: 'clip', status: 'open', text: m.note, at: m.t })
  }
  return rows
}

export function filterAllNotes(rows: readonly AllNoteRow[], f: AllNotesFilter): AllNoteRow[] {
  return rows.filter((r) => {
    if (f.scope === 'timeline' && r.source !== 'timeline') return false
    if (f.scope === 'video' && r.source !== 'video') return false
    if (f.scope.startsWith('track:') && !(r.source === 'track' && `track:${r.trackId}` === f.scope)) return false
    if (f.type !== null && r.type !== f.type) return false
    if (f.status !== null && r.status !== f.status) return false
    return true
  })
}

export interface ScopeChip {
  id: AllNotesScope
  label: string
}

/** Scope chips: "All tracks", each music track that has notes (arrangement order), "Timeline" and "Video" when they have notes. */
export function scopeChips(rows: readonly AllNoteRow[]): ScopeChip[] {
  const out: ScopeChip[] = [{ id: 'all', label: 'All tracks' }]
  const seen = new Set<string>()
  for (const r of rows) {
    if (r.source !== 'track' || !r.trackId || seen.has(r.trackId)) continue
    seen.add(r.trackId)
    out.push({ id: `track:${r.trackId}`, label: r.where })
  }
  if (rows.some((r) => r.source === 'timeline')) out.push({ id: 'timeline', label: 'Timeline' })
  if (rows.some((r) => r.source === 'video')) out.push({ id: 'video', label: 'Video' })
  return out
}

/** Type chips: only the types the project's notes use (contract order), so the row stays short. */
export function typeChips(rows: readonly AllNoteRow[]): TrackNoteType[] {
  const used = new Set(rows.map((r) => r.type).filter((t): t is TrackNoteType => !!t))
  return TRACK_NOTE_TYPES.filter((t) => used.has(t))
}

/** A filter whose scope / type no longer exists (note deleted, track removed) falls back to "all" for that part. */
export function validFilter(f: AllNotesFilter, rows: readonly AllNoteRow[]): AllNotesFilter {
  const scopes = new Set(scopeChips(rows).map((c) => c.id))
  const types = new Set(typeChips(rows))
  const scope = scopes.has(f.scope) ? f.scope : 'all'
  const type = f.type !== null && types.has(f.type) ? f.type : null
  return scope === f.scope && type === f.type ? f : { ...f, scope, type }
}

/** Title line of a row: the note's first line, shortened (UI only). */
export function noteTitle(text: string, max = 80): string {
  const line = text.split('\n')[0].trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** Why the done tick of this row cannot change, or null when it can. */
export function doneLockedReason(r: Pick<AllNoteRow, 'source' | 'legacy'>): string | null {
  if (r.legacy) return 'The earlier strip note has no done status (edit it in the track notes)'
  if (r.source === 'video') return 'Video clip notes have no done status yet'
  return null
}

/** Why Jump cannot run from the current studio, or null when it can. Music notes jump in Music; video clip notes on the video timeline. */
export function jumpBlockedReason(r: Pick<AllNoteRow, 'source'>, music: boolean): string | null {
  if (r.source === 'video') return music ? 'Switch to Video or Music Video to jump to this clip note' : null
  if (!music) return r.source === 'track' ? 'Open the Music studio to show this track’s notes' : 'Open the Music studio to jump to this note'
  return null
}
