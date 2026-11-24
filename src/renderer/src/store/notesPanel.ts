/**
 * NOTES-panel: view state of the Notes panel (open, docked/undocked box, tab, which project document it shows).
 * Never note text: the text lives only in the project's documents block (sealed with protected projects). Layout is kept in
 * localStorage like the mixer tools box; the open document id is session-only (ids are not content, but a project's ids stay
 * with that project, so it is not persisted across projects).
 */
import { useSyncExternalStore } from 'react'
import type { DocumentRecord } from '../../../shared/documents/model'
import { clampFloat, type FloatRect } from '../../../shared/music/mixerTools'

export type NotesTab = 'document' | 'all' | 'docs'
export type NotesDock = 'docked' | 'undocked'

export interface NotesPanelState {
  open: boolean
  dock: NotesDock
  float?: FloatRect
  tab: NotesTab
  /** Project document shown in the Document tab (id only). */
  docId: string | null
}

const KEY = 'mm.notesPanel.v1'
const DEFAULT: NotesPanelState = { open: false, dock: 'docked', tab: 'document', docId: null }

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** Read saved layout prefs (dock + floating box only). Anything odd falls back to docked. */
export function parseNotesPrefs(raw: unknown): Pick<NotesPanelState, 'dock' | 'float'> {
  if (typeof raw !== 'object' || raw === null) return { dock: 'docked' }
  const o = raw as Record<string, unknown>
  const dock: NotesDock = o.dock === 'undocked' ? 'undocked' : 'docked'
  const f = o.float as Record<string, unknown> | undefined
  if (f && finite(f.x) && finite(f.y) && finite(f.w) && finite(f.h) && f.w > 0 && f.h > 0) return { dock, float: { x: f.x, y: f.y, w: f.w, h: f.h } }
  return { dock }
}

function load(): NotesPanelState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
    return { ...DEFAULT, ...(raw ? parseNotesPrefs(JSON.parse(raw)) : {}) }
  } catch {
    return DEFAULT
  }
}

let state: NotesPanelState = load()
const listeners = new Set<() => void>()

function set(next: Partial<NotesPanelState>): void {
  state = { ...state, ...next }
  if ('dock' in next || 'float' in next) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ dock: state.dock, ...(state.float ? { float: state.float } : {}) }))
    } catch {
      /* layout prefs are a convenience */
    }
  }
  for (const l of listeners) l()
}

export const getNotesPanel = (): NotesPanelState => state
export function subscribeNotesPanel(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useNotesPanel = (): NotesPanelState => useSyncExternalStore(subscribeNotesPanel, getNotesPanel, getNotesPanel)

export const toggleNotesPanel = (): void => set({ open: !state.open })
export const openNotesPanel = (): void => set({ open: true })
export const closeNotesPanel = (): void => set({ open: false })
export const setNotesTab = (tab: NotesTab): void => set({ tab })
export const showNotesDocument = (docId: string | null): void => set({ docId, tab: 'document', open: true })
/** NOTES-all-view (`notes.allNotes`): open the panel on the All notes list. */
export const showAllNotes = (): void => set({ tab: 'all', open: true })
export const setNotesDock =(dock: NotesDock): void => set({ dock })
export const setNotesFloat = (float: FloatRect | undefined): void => set({ float })
/** Project closed or switched: forget the document id (layout stays). */
export const resetNotesDocument = (): void => set({ docId: null })

/** Docked panel width (FIX-NOTES-panel-review #17): 10 % of the window, clamped 380–520 px, never wider than the window. */
export const NOTES_DOCK_MIN = 380
export const NOTES_DOCK_MAX = 520
export function notesPanelWidth(winW: number): number {
  const w = Math.max(0, winW)
  return Math.min(w, Math.max(NOTES_DOCK_MIN, Math.min(NOTES_DOCK_MAX, w * 0.1)))
}

/**
 * `data-notes-docked` on `.app` (FIX-NOTES-panel-review #5): set only while the docked panel is drawn, so the app grid gives it
 * its own column and the studio narrows instead of being covered. Undocked or closed: no attribute (full-width studio).
 */
export function notesDockAttr(s: Pick<NotesPanelState, 'open' | 'dock'>, drawn: boolean, besideAssistant: boolean): 'docked' | 'beside-assistant' | undefined {
  if (!s.open || !drawn || s.dock !== 'docked') return undefined
  return besideAssistant ? 'beside-assistant' : 'docked'
}

/** Undocked box fitted to the window (the app window already sits inside the display work area). */
export function fitNotesFloat(r: FloatRect | undefined, winW: number, winH: number): FloatRect {
  const base = r ?? { x: winW - 420, y: 96, w: 380, h: Math.max(320, winH - 160) }
  return clampFloat(base, winW, winH)
}

/** Documents the Notes panel can show and edit: plain text and Markdown (scripts, maps, maths and PDFs stay in Documents). */
export function notesDocuments(docs: readonly DocumentRecord[], bodies: Record<string, { format: string }>): DocumentRecord[] {
  return docs.filter((d) => d.kind === 'text-document' && bodies[d.id] && bodies[d.id].format !== 'script')
}

/**
 * A lyrics document is a text document whose name says so ("Lyrics", "Song — lyrics.txt"). Codex decision: the contract's
 * `LyricsMeta.kindTag` is not stored on text bodies yet (cleanTextBody keeps format/text/attachments only), so the panel tags by
 * name; NOTES-lyrics-follow may move this to metadata.
 */
export const isLyricsDocument = (d: Pick<DocumentRecord, 'name'>): boolean => /lyric/i.test(d.name)

/** Default name for a new Notes / Lyrics document that does not clash with an existing one ("Notes", "Notes 2", ...). */
export function nextDocumentName(base: 'Notes' | 'Lyrics', docs: readonly Pick<DocumentRecord, 'name'>[]): string {
  const names = new Set(docs.map((d) => d.name.toLowerCase()))
  if (!names.has(base.toLowerCase())) return base
  for (let i = 2; i < 1000; i++) if (!names.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`
  return `${base} ${Date.now().toString(36)}`
}

/** Which document the Document tab shows: the chosen one if it still exists, else the first notes document, else none. */
export function shownDocumentId(docId: string | null, docs: readonly Pick<DocumentRecord, 'id'>[]): string | null {
  if (docId && docs.some((d) => d.id === docId)) return docId
  return docs[0]?.id ?? null
}
