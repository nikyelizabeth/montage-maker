/**
 * NOTES-track-v2: several typed notes per music track (`MusicTrack.trackNotes`, contract in shared/music/projectNotes.ts), shown as a
 * badge (open count) on the track header, the mixer strip and the inspector; all three open the same popover and edit through the
 * functions below (one implementation, several access points).
 *
 * Codex decision: `shared/music/model.ts` is outside this task's Owns, so the write mirrors `applyMusicCommand`'s section write (like
 * `replaceTempoMap` in musicEdits.ts) instead of adding a MusicCommand op: one `store.edit`, scope `music`, one undo step. The list is
 * cleaned with the contract's `cleanTrackNotes`; `musicUsesProjectNotes` stamps `requires: ['project-notes']` on save.
 *
 * The legacy single `note` is never migrated or deleted here: it is shown as its own row (display-only, fixed type Other / Open) and
 * edited through the existing `setTrack { note }` command, so the mixer's Note field and the popover stay one value.
 * Note text never goes into labels, refusals, logs or command descriptors (labels below are fixed strings).
 */
import { useSyncExternalStore } from 'react'
import { current, castDraft } from 'immer'
import { readMusic, type MusicResult, type MusicSection, type MusicTrack } from '../../../shared/music/model'
import { cleanTrackNotes, LEGACY_NOTE_ID, openNoteCount, sanitiseNoteText, type TrackNote, type TrackNoteStatus, type TrackNoteType } from '../../../shared/music/projectNotes'
import type { Project } from '../../../shared/types'
import * as store from './project'
import { musicCommand } from './musicEdits'

export const TRACK_NOTE_TYPE_LABEL: Record<TrackNoteType, string> = {
  idea: 'Idea',
  change: 'Change later',
  lyric: 'Lyric',
  instrument: 'Instrument',
  mix: 'Mix',
  other: 'Other'
}
export const TRACK_NOTE_STATUS_LABEL: Record<TrackNoteStatus, string> = { open: 'Open', done: 'Done' }

export interface TrackNoteRow extends TrackNote {
  /** The legacy single strip note (`MusicTrack.note`): fixed type/status, edited through `setTrack { note }`. */
  legacy?: true
}

type NotesTrack = Pick<MusicTrack, 'note' | 'trackNotes'>

/** Rows the popover lists: the v2 notes, then the legacy strip note when it has text (display-only, never migrated). */
export function trackNoteRows(track: NotesTrack): TrackNoteRow[] {
  const rows: TrackNoteRow[] = [...(track.trackNotes ?? [])]
  if (typeof track.note === 'string' && track.note.trim()) rows.push({ id: LEGACY_NOTE_ID, type: 'other', status: 'open', text: track.note, legacy: true })
  return rows
}

/** Badge number: open v2 notes plus the legacy note (always open). 0 = no badge. */
export const trackOpenNotes = (track: NotesTrack): number => openNoteCount(trackNoteRows(track))

/** Short summary of the types of open notes ("Idea + Change"), for the header's second line. Never note text. */
export function trackNoteTypesSummary(track: NotesTrack): string {
  const types = [...new Set(trackNoteRows(track).filter((r) => r.status === 'open').map((r) => r.type))]
  return types.map((t) => (t === 'change' ? 'Change' : TRACK_NOTE_TYPE_LABEL[t])).join(' + ')
}

/** Pure: the section with `trackId`'s v2 notes replaced (cleaned; an empty list removes the field). */
export function applyTrackNotes(section: MusicSection, trackId: string, notes: readonly TrackNote[]): MusicResult {
  if (!section.tracks.some((t) => t.id === trackId)) return { ok: false, reason: 'no such track' }
  const clean = cleanTrackNotes(notes.map((n) => ({ ...n })))
  return {
    ok: true,
    section: {
      ...section,
      tracks: section.tracks.map((t) => {
        if (t.id !== trackId) return t
        const { trackNotes: _old, ...rest } = t
        return clean ? { ...rest, trackNotes: clean } : rest
      })
    }
  }
}

/** One undo step that replaces a track's v2 notes. Null on success, else the refusal (never containing note text). */
function writeTrackNotes(trackId: string, label: string, change: (notes: TrackNote[]) => TrackNote[] | string): string | null {
  let refused: string | null = null
  store.edit(
    label,
    (d) => {
      const read = readMusic((current(d) as Project).music)
      if (read.status !== 'ok') {
        refused = read.status === 'absent' ? 'No music in this project yet.' : read.notice
        return
      }
      const track = read.section.tracks.find((t) => t.id === trackId)
      if (!track) {
        refused = 'That track no longer exists.'
        return
      }
      const base = [...(track.trackNotes ?? [])]
      const next = change(base)
      if (typeof next === 'string') {
        refused = next
        return
      }
      if (next === base) return // nothing changed: no write
      const r = applyTrackNotes(read.section, trackId, next)
      if (!r.ok) {
        refused = r.reason
        return
      }
      d.music = castDraft(r.section)
    },
    { scope: 'music' }
  )
  return refused
}

export const newTrackNoteId = (): string => `tn-${crypto.randomUUID().slice(0, 12)}`

/** Add a note (undo "Add track note"). Empty text is refused: the popover keeps an empty draft until something is typed. */
export function addTrackNote(trackId: string, note: { id?: string; type: TrackNoteType; status?: TrackNoteStatus; text: string }): string | null {
  const text = sanitiseNoteText(note.text)
  if (!text) return 'Type the note first.'
  return writeTrackNotes(trackId, 'Add track note', (list) => [...list, { id: note.id ?? newTrackNoteId(), type: note.type, status: note.status ?? 'open', text, updatedAt: Date.now() }])
}

/** Change one note's type, status or text (undo "Edit track note"). Clearing the text is refused; Delete removes a note. */
export function updateTrackNote(trackId: string, noteId: string, patch: Partial<Pick<TrackNote, 'type' | 'status' | 'text'>>): string | null {
  if (noteId === LEGACY_NOTE_ID) {
    if (patch.text === undefined) return 'The earlier strip note has no type or status.'
    return musicCommand({ op: 'setTrack', id: trackId, note: patch.text })
  }
  if (patch.text !== undefined && !sanitiseNoteText(patch.text)) return 'A note needs some text. Use Delete to remove it.'
  return writeTrackNotes(trackId, patch.status !== undefined && patch.type === undefined && patch.text === undefined ? (patch.status === 'done' ? 'Mark track note done' : 'Reopen track note') : 'Edit track note', (list) => {
    const i = list.findIndex((n) => n.id === noteId)
    if (i < 0) return 'That note no longer exists.'
    const n = list[i]
    const next: TrackNote = { ...n, ...(patch.type ? { type: patch.type } : {}), ...(patch.status ? { status: patch.status } : {}), ...(patch.text !== undefined ? { text: sanitiseNoteText(patch.text) } : {}), updatedAt: Date.now() }
    if (next.type === n.type && next.status === n.status && next.text === n.text) return list
    return list.map((x, j) => (j === i ? next : x))
  })
}

/** Remove one note (undo "Delete track note"); the legacy row clears `note` through `setTrack`. */
export function removeTrackNote(trackId: string, noteId: string): string | null {
  if (noteId === LEGACY_NOTE_ID) return musicCommand({ op: 'setTrack', id: trackId, note: null })
  return writeTrackNotes(trackId, 'Delete track note', (list) => (list.some((n) => n.id === noteId) ? list.filter((n) => n.id !== noteId) : 'That note no longer exists.'))
}

/* ---- view state: badge visibility (layout pref, never note text) and "open the popover for this track" requests ---- */

export type TrackNotesSurface = 'header' | 'mixer' | 'inspector'
interface ViewState {
  badges: boolean
  request: { trackId: string; surface: TrackNotesSurface; n: number } | null
}
const KEY = 'mm.trackNoteBadges.v1'
function loadBadges(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}
let view: ViewState = { badges: loadBadges(), request: null }
let serial = 0
const listeners = new Set<() => void>()
function setView(next: Partial<ViewState>): void {
  view = { ...view, ...next }
  for (const l of listeners) l()
}
export const getTrackNotesView = (): ViewState => view
export function subscribeTrackNotesView(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useTrackNotesView = (): ViewState => useSyncExternalStore(subscribeTrackNotesView, getTrackNotesView, getTrackNotesView)

/** Show or hide the header and mixer badges (the inspector entry always stays). Saved per profile in localStorage. */
export function setTrackNoteBadges(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* layout pref is a convenience */
  }
  setView({ badges: on })
}
export const toggleTrackNoteBadges = (): void => setTrackNoteBadges(!view.badges)

/** Ask the badge of `trackId` on `surface` to open its popover (Command Search / keyboard). The badge clears the request. */
export function requestTrackNotes(trackId: string, surface: TrackNotesSurface): void {
  setView({ request: { trackId, surface, n: ++serial } })
}
/**
 * `notes.trackNotes`: open the popover of the selected music track on its arrangement header (the header shows the badge while the
 * popover is open, even with no notes). Returns false when no track is selected or the Music studio is not shown.
 */
export function openTrackNotesForSelection(musicShown: boolean, selectedTrack: string | null): boolean {
  if (!musicShown || !selectedTrack) return false
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok' || !read.section.tracks.some((t) => t.id === selectedTrack)) return false
  requestTrackNotes(selectedTrack, 'header')
  return true
}
export function consumeTrackNotesRequest(n: number): void {
  if (view.request?.n === n) setView({ request: null })
}
