/**
 * Project notes contract (NOTES-contract): additive, optional data for several typed notes per track, timeline/region notes and
 * lyrics metadata. Pure TypeScript; no UI, no network, no AI. See planning/designs/concept/ProjectNotes-NOTES.md.
 *
 * Rules: every field is optional, so old projects load unchanged. The legacy `MusicTrack.note?: string` is never deleted or migrated
 * here; `legacyNoteAsTrackNote` is the display-only path UI slices use. A project that stores any v2 note is stamped
 * `requires: ['project-notes']` (see `montage/migrate.ts`) so a build that does not know it opens the file but will not save over it.
 * Note text lives only inside the sealed project: it never appears in errors, labels, logs or automation descriptors, and the
 * cleaners below never report it.
 */

/** `requires` stamp for projects that store track notes v2, timeline notes or lyrics metadata. */
export const PROJECT_NOTES_FEATURE = 'project-notes'

export type TrackNoteType = 'idea' | 'change' | 'lyric' | 'instrument' | 'mix' | 'other'
export type TrackNoteStatus = 'open' | 'done'

export const TRACK_NOTE_TYPES: readonly TrackNoteType[] = ['idea', 'change', 'lyric', 'instrument', 'mix', 'other']
export const TRACK_NOTE_STATUSES: readonly TrackNoteStatus[] = ['open', 'done']

/** Longest text of one v2 note, in characters (the legacy strip note is 500). */
export const TRACK_NOTE_TEXT_MAX = 2000
/** Most v2 notes kept per track, and most timeline notes kept per section. */
export const TRACK_NOTES_MAX = 200
export const TIMELINE_NOTES_MAX = 1000
const ID_MAX = 64

/** One of several notes on a music track (`MusicTrack.trackNotes`; not `notes`, which reserved midi/drum tracks already use for opaque data). */
export interface TrackNote {
  id: string
  type: TrackNoteType
  status: TrackNoteStatus
  /** Plain text. Same privacy rules as `MusicTrack.note`. */
  text: string
  /** Milliseconds since the epoch; optional. */
  updatedAt?: number
}

/** A note pinned to a time (point note) or a range on the timeline (`MusicSection.timelineNotes`). */
export interface TimelineNote {
  id: string
  text: string
  /** Absent reads as 'idea'. */
  type?: TrackNoteType
  /** Absent reads as 'open'. */
  status?: TrackNoteStatus
  /** Music: samples. (A video slice may define its own unit when it adds its own list.) */
  start: number
  /** Absent = point note. */
  end?: number
  trackId?: string
  clipId?: string
}

/** Lyrics metadata carried by a text document (the UI treats it as lyrics). */
export interface LyricsMeta {
  kindTag: 'lyrics'
  sections?: Array<{ id: string; title: string; startLine: number; endLine: number; link?: { sectionId?: string; markerId?: string } }>
}

// eslint-disable-next-line no-control-regex
const CONTROL = new RegExp('[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g')

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Clean v2 note text: control characters dropped, line breaks kept (as `\n`), trimmed, capped. Returns '' when nothing is left. */
export function sanitiseNoteText(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(/\r\n?/g, '\n').replace(CONTROL, '').trim().slice(0, TRACK_NOTE_TEXT_MAX).trim()
}

function cleanId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const id = raw.replace(CONTROL, '').trim().slice(0, ID_MAX)
  return id || null
}

function cleanType(raw: unknown, fallback: TrackNoteType): TrackNoteType {
  return TRACK_NOTE_TYPES.includes(raw as TrackNoteType) ? (raw as TrackNoteType) : fallback
}

function cleanStatus(raw: unknown, fallback: TrackNoteStatus): TrackNoteStatus {
  return TRACK_NOTE_STATUSES.includes(raw as TrackNoteStatus) ? (raw as TrackNoteStatus) : fallback
}

/**
 * Read a saved `trackNotes` list. Entries that are not usable (no id, empty text, duplicate id) are dropped; unknown types and statuses
 * fall back to 'other' / 'open'. Returns undefined when nothing usable is left or the value is not an array.
 */
export function cleanTrackNotes(raw: unknown): TrackNote[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const seen = new Set<string>()
  const out: TrackNote[] = []
  for (const e of raw) {
    if (out.length >= TRACK_NOTES_MAX) break
    if (!isObj(e)) continue
    const id = cleanId(e.id)
    const text = sanitiseNoteText(e.text)
    if (!id || !text || seen.has(id)) continue
    seen.add(id)
    const note: TrackNote = { id, type: cleanType(e.type, 'other'), status: cleanStatus(e.status, 'open'), text }
    if (typeof e.updatedAt === 'number' && Number.isFinite(e.updatedAt) && e.updatedAt >= 0) note.updatedAt = Math.floor(e.updatedAt)
    out.push(note)
  }
  return out.length ? out : undefined
}

/** Read a saved `timelineNotes` list; same rules as `cleanTrackNotes`, plus a finite, non-negative start and an end after it. */
export function cleanTimelineNotes(raw: unknown): TimelineNote[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const seen = new Set<string>()
  const out: TimelineNote[] = []
  for (const e of raw) {
    if (out.length >= TIMELINE_NOTES_MAX) break
    if (!isObj(e)) continue
    const id = cleanId(e.id)
    const text = sanitiseNoteText(e.text)
    if (!id || !text || seen.has(id)) continue
    if (typeof e.start !== 'number' || !Number.isFinite(e.start) || e.start < 0) continue
    seen.add(id)
    const start = Math.floor(e.start)
    const note: TimelineNote = { id, text, start }
    if (TRACK_NOTE_TYPES.includes(e.type as TrackNoteType)) note.type = e.type as TrackNoteType
    if (TRACK_NOTE_STATUSES.includes(e.status as TrackNoteStatus)) note.status = e.status as TrackNoteStatus
    if (typeof e.end === 'number' && Number.isFinite(e.end) && e.end > start) note.end = Math.floor(e.end)
    const trackId = cleanId(e.trackId)
    if (trackId) note.trackId = trackId
    const clipId = cleanId(e.clipId)
    if (clipId) note.clipId = clipId
    out.push(note)
  }
  return out.length ? out : undefined
}

/** Count of open notes (what a track badge shows; 0 = no badge). */
export function openNoteCount(notes: readonly { status?: TrackNoteStatus }[] | undefined): number {
  return notes ? notes.filter((n) => (n.status ?? 'open') === 'open').length : 0
}

/**
 * Display-only path for the legacy single note: when a track has a non-empty `note` and no `trackNotes` list, a UI slice may show it as one
 * open 'other' note. Nothing is written or deleted; the id is fixed so the same row is stable across renders.
 */
export const LEGACY_NOTE_ID = 'legacy'
export function legacyNoteAsTrackNote(track: { note?: string; trackNotes?: readonly TrackNote[] }): TrackNote | null {
  if (track.trackNotes && track.trackNotes.length) return null
  if (typeof track.note !== 'string' || !track.note.trim()) return null
  return { id: LEGACY_NOTE_ID, type: 'other', status: 'open', text: track.note }
}

/** Does this music section store any v2 note data (so the project must be stamped `requires: ['project-notes']`)? */
export function musicUsesProjectNotes(music: unknown): boolean {
  if (!isObj(music)) return false
  if (Array.isArray(music.timelineNotes) && music.timelineNotes.length > 0) return true
  const tracks = music.tracks
  return Array.isArray(tracks) && tracks.some((t) => isObj(t) && Array.isArray(t.trackNotes) && t.trackNotes.length > 0)
}
