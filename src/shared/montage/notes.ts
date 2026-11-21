/**
 * Project notes (ED-NOTES): free-form planning/production text stored with the project (`Project.notes`, a plain string).
 * Documents workspace (DOC-workspace) may adopt the same text via `notesToTextBody` / `textBodyToNotes` without a second
 * store: notes remain encrypted, autosaved and recovered with the project file; never exported into the video.
 */

import { notesToTextBody, type TextDocumentBody } from '../documents/textDocument'

/** Longest notes text (characters, about 200 KB of plain text). */
export const NOTES_MAX = 200_000

/** Normalises line endings and cuts to the cap. An empty or non-string value gives ''. */
export function cleanNotes(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.replace(/\r\n?/g, '\n')
  return s.length > NOTES_MAX ? s.slice(0, NOTES_MAX) : s
}

/** "1,234 characters" / "Empty": the Inspector summary never shows the text itself. */
export const notesSummary = (notes: string | undefined): string =>
  notes ? `${notes.length.toLocaleString()} character${notes.length === 1 ? '' : 's'}` : 'Empty'

/** Adopt notes into a Documents text body (markdown). Does not mutate Project.notes. */
export function adoptNotesAsDocumentBody(notes: string | undefined): TextDocumentBody {
  return notesToTextBody(cleanNotes(notes ?? ''))
}

/** Mirror a text-document body back onto the legacy notes string (same cap). */
export function textBodyToNotes(body: TextDocumentBody): string {
  return cleanNotes(body.text)
}

export { notesToTextBody }
