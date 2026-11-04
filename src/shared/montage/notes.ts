/**
 * Project notes (ED-NOTES): free-form planning/production text stored with the project (`Project.notes`, a plain string
 * a later Documents workspace can adopt). Saved, encrypted, autosaved and recovered with the rest of the project file;
 * never exported into the video and never shown outside the Notes section.
 */

/** Longest notes text (characters, about 200 KB of plain text). */
export const NOTES_MAX = 200_000

/** Normalises line endings and cuts to the cap. An empty or non-string value gives ''. */
export function cleanNotes(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.replace(/\r\n?/g, '\n')
  return s.length > NOTES_MAX ? s.slice(0, NOTES_MAX) : s
}

/** "1,234 characters" / "Empty": the Inspector summary never shows the text itself. */
export const notesSummary = (notes: string | undefined): string => (notes ? `${notes.length.toLocaleString()} character${notes.length === 1 ? '' : 's'}` : 'Empty')
