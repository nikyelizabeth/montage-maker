/**
 * NOTES-timeline: point and region notes on the thin NOTES lane of the Music arrangement (`MusicSection.timelineNotes`, contract in
 * shared/music/projectNotes.ts; ProjectNotes.png). Click a note to jump the playhead to its start; double-click (or F2) edits it.
 *
 * Codex decision: like store/trackNotes.ts, `shared/music/model.ts` is outside this task's Owns, so the write mirrors the music
 * section write (one `store.edit`, scope `music`, one undo step) instead of adding a MusicCommand op. The list is cleaned with the
 * contract's `cleanTimelineNotes`; `musicUsesProjectNotes` stamps `requires: ['project-notes']` on save.
 * Note text never goes into undo labels, refusals, logs or command descriptors (labels below are fixed strings).
 */
import { useSyncExternalStore } from 'react'
import { current, castDraft } from 'immer'
import { readMusic, type MusicResult, type MusicSection } from '../../../shared/music/model'
import { cleanTimelineNotes, sanitiseNoteText, type TimelineNote, type TrackNoteStatus, type TrackNoteType } from '../../../shared/music/projectNotes'
import type { Project } from '../../../shared/types'
import * as store from './project'
import { locateMusic, musicPlayhead } from './musicTransport'
import { musicSeekedLinked } from './combinedPlayheadLink'

/** Height of the NOTES lane row (thin: one chip line). */
export const NOTES_LANE_H = 26
/** Narrowest drawn chip, so a point note stays a 24 px hit target. */
export const NOTES_CHIP_MIN_W = 24

/** Pure: the section with its timeline notes replaced (cleaned; an empty list removes the field). */
export function applyTimelineNotes(section: MusicSection, notes: readonly TimelineNote[]): MusicResult {
  const clean = cleanTimelineNotes(notes.map((n) => ({ ...n })))
  const { timelineNotes: _old, ...rest } = section
  return { ok: true, section: clean ? { ...rest, timelineNotes: clean } : (rest as MusicSection) }
}

/** Notes in start order (stable for equal starts). */
export const sortedTimelineNotes = (notes: readonly TimelineNote[] | undefined): TimelineNote[] => [...(notes ?? [])].sort((a, b) => a.start - b.start)

/** First note that starts after `at` (samples), or null. Used by "Jump to next note". */
export function nextTimelineNote(notes: readonly TimelineNote[] | undefined, at: number): TimelineNote | null {
  return sortedTimelineNotes(notes).find((n) => n.start > at) ?? null
}

/** What a lane chip shows: the note's first line, shortened. (UI only; never logged.) */
export function timelineNoteChipText(text: string, max = 60): string {
  const line = text.split('\n')[0].trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

export interface LaneChip {
  id: string
  left: number
  width: number
  point: boolean
  /** Row inside the lane when chips overlap (0 = top); the thin lane draws row 0 and stacks the rest on top of it. */
  row: number
}

/** Widest point chip (board "cue VO": about 140 px); its first line is ellipsised beyond this. */
export const NOTES_POINT_MAX_W = 140
/** Rough px per character of the xs chip font plus the chip's padding (layout estimate; CSS ellipsis does the exact cut). */
const POINT_CHAR_W = 6.5
const POINT_PAD_W = 18
/** Gap kept between a point chip and the next note's start when its width is capped. */
const POINT_GAP = 2

/** Width a point chip wants for its first line: at least the hit target, at most NOTES_POINT_MAX_W. */
export function pointChipWidth(text: string): number {
  const chars = timelineNoteChipText(text).length
  return chars === 0 ? NOTES_CHIP_MIN_W : Math.min(NOTES_POINT_MAX_W, Math.max(NOTES_CHIP_MIN_W, Math.ceil(chars * POINT_CHAR_W + POINT_PAD_W)))
}

/**
 * Pure layout of the lane: chip position and width in px, overlap rows. Region chips span their range (minimum hit target); point
 * chips are as wide as their first line (up to NOTES_POINT_MAX_W), capped by the space to the next note when that space is still a
 * hit target, otherwise kept whole and stacked onto the next free row.
 */
export function laneChips(notes: readonly TimelineNote[] | undefined, sr: number, pps: number): LaneChip[] {
  const px = (s: number): number => (s / sr) * pps
  const ends: number[] = []
  const sorted = sortedTimelineNotes(notes)
  return sorted.map((n, i) => {
    const left = px(n.start)
    let width: number
    if (n.end !== undefined) width = Math.max(NOTES_CHIP_MIN_W, px(n.end) - left)
    else {
      width = pointChipWidth(n.text)
      const next = sorted[i + 1]
      const room = next ? px(next.start) - left - POINT_GAP : Infinity
      if (room >= NOTES_CHIP_MIN_W) width = Math.min(width, room)
    }
    let row = ends.findIndex((e) => e <= left)
    if (row < 0) row = ends.length
    ends[row] = left + width
    return { id: n.id, left, width, point: n.end === undefined, row }
  })
}

/** Number of timeline notes in the open project's music (0 when there is no music). */
export function timelineNoteCount(): number {
  const read = readMusic(store.getState().project.music)
  return read.status === 'ok' ? (read.section.timelineNotes ?? []).length : 0
}

/** `notes.nextTimelineNote`: move the Music playhead to the next note after it (Music Video follows). False when there is none. */
export async function jumpToNextTimelineNote(): Promise<boolean> {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return false
  const n = nextTimelineNote(read.section.timelineNotes, musicPlayhead())
  if (!n) return false
  const err = await locateMusic(n.start)
  if (err) return false
  musicSeekedLinked(n.start)
  return true
}

/** NOTES-all-view Jump: move the Music playhead to one note's start (Music Video follows). False when it no longer exists. */
export async function jumpToTimelineNote(id: string): Promise<boolean> {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return false
  const n = (read.section.timelineNotes ?? []).find((x) => x.id === id)
  if (!n) return false
  const err = await locateMusic(n.start)
  if (err) return false
  musicSeekedLinked(n.start)
  return true
}

/** One undo step that replaces the timeline notes. Null on success, else the refusal (never containing note text). */
function writeTimelineNotes(label: string, change: (notes: TimelineNote[]) => TimelineNote[] | string): string | null {
  let refused: string | null = null
  store.edit(
    label,
    (d) => {
      const read = readMusic((current(d) as Project).music)
      if (read.status !== 'ok') {
        refused = read.status === 'absent' ? 'No music in this project yet.' : read.notice
        return
      }
      const base = [...(read.section.timelineNotes ?? [])]
      const next = change(base)
      if (typeof next === 'string') {
        refused = next
        return
      }
      if (next === base) return
      const r = applyTimelineNotes(read.section, next)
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

export const newTimelineNoteId = (): string => `nl-${crypto.randomUUID().slice(0, 12)}`

/** Add a point note (no `end`) or a region note (undo "Add timeline note"). Empty text is refused. */
export function addTimelineNote(note: { id?: string; start: number; end?: number; type?: TrackNoteType; status?: TrackNoteStatus; text: string }): string | null {
  const text = sanitiseNoteText(note.text)
  if (!text) return 'Type the note first.'
  if (!Number.isFinite(note.start) || note.start < 0) return 'That is not a place on the timeline.'
  const start = Math.floor(note.start)
  const n: TimelineNote = { id: note.id ?? newTimelineNoteId(), text, start, type: note.type ?? 'idea', status: note.status ?? 'open' }
  if (note.end !== undefined && Number.isFinite(note.end) && note.end > start) n.end = Math.floor(note.end)
  return writeTimelineNotes('Add timeline note', (list) => [...list, n])
}

/** Change one note's type, status or text (undo "Edit timeline note"). Clearing the text is refused; Delete removes a note. */
export function updateTimelineNote(id: string, patch: Partial<Pick<TimelineNote, 'type' | 'status' | 'text'>>): string | null {
  if (patch.text !== undefined && !sanitiseNoteText(patch.text)) return 'A note needs some text. Use Delete to remove it.'
  const label = patch.status !== undefined && patch.type === undefined && patch.text === undefined ? (patch.status === 'done' ? 'Mark timeline note done' : 'Reopen timeline note') : 'Edit timeline note'
  return writeTimelineNotes(label, (list) => {
    const i = list.findIndex((n) => n.id === id)
    if (i < 0) return 'That note no longer exists.'
    const n = list[i]
    const next: TimelineNote = { ...n, ...(patch.type ? { type: patch.type } : {}), ...(patch.status ? { status: patch.status } : {}), ...(patch.text !== undefined ? { text: sanitiseNoteText(patch.text) } : {}) }
    if (next.type === n.type && next.status === n.status && next.text === n.text) return list
    return list.map((x, j) => (j === i ? next : x))
  })
}

/** Remove one note (undo "Delete timeline note"). */
export function removeTimelineNote(id: string): string | null {
  return writeTimelineNotes('Delete timeline note', (list) => (list.some((n) => n.id === id) ? list.filter((n) => n.id !== id) : 'That note no longer exists.'))
}

/* ---- view state: lane visibility (layout pref, never note text) and "add a note" requests ---- */

/** 'auto' (default): the lane shows when the song has timeline notes (beginner chrome stays the Notes button only). */
export type NotesLanePref = 'auto' | 'on' | 'off'
interface ViewState {
  lane: NotesLanePref
  /** "Add a note" request from Command Search; the lane opens its draft at the playhead / loop range and clears it. */
  addRequest: number | null
  /** Id of the note to open for editing (keyboard / panel); the lane clears it. */
  editRequest: string | null
}
const KEY = 'mm.notesLane.v1'
function loadLane(): NotesLanePref {
  try {
    const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    return v === 'on' || v === 'off' ? v : 'auto'
  } catch {
    return 'auto'
  }
}
let view: ViewState = { lane: loadLane(), addRequest: null, editRequest: null }
let serial = 0
const listeners = new Set<() => void>()
function setView(next: Partial<ViewState>): void {
  view = { ...view, ...next }
  for (const l of listeners) l()
}
export const getTimelineNotesView = (): ViewState => view
export function subscribeTimelineNotesView(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useTimelineNotesView = (): ViewState => useSyncExternalStore(subscribeTimelineNotesView, getTimelineNotesView, getTimelineNotesView)

/** Is the lane drawn for this pref and number of notes? */
export const notesLaneShown = (pref: NotesLanePref, count: number): boolean => pref === 'on' || (pref === 'auto' && count > 0)

function setLanePref(lane: NotesLanePref): void {
  try {
    localStorage.setItem(KEY, lane)
  } catch {
    /* layout pref is a convenience */
  }
  setView({ lane })
}
/** `notes.toggleLane`: hide a shown lane, show a hidden one (saved per profile). */
export function toggleNotesLane(count: number): void {
  setLanePref(notesLaneShown(view.lane, count) ? 'off' : 'on')
}
/** `notes.addTimelineNote`: show the lane and open a new note at the playhead (or over the loop range when it is on). */
export function requestAddTimelineNote(): void {
  if (view.lane === 'off') setLanePref('on')
  else if (view.lane === 'auto') setView({ lane: 'on' })
  setView({ addRequest: ++serial })
}
export function consumeAddTimelineNote(n: number): void {
  if (view.addRequest === n) setView({ addRequest: null })
}
export function requestEditTimelineNote(id: string): void {
  setView({ editRequest: id })
}
export function consumeEditTimelineNote(): void {
  if (view.editRequest !== null) setView({ editRequest: null })
}
