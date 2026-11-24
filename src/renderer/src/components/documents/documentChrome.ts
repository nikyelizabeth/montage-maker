/**
 * NOTES-suite-docs (SuiteUI-documents, items 71–80 / 391–400 / 601–620 / 831–840): pure helpers for the Documents
 * writing chrome — page width choice, the metadata line above the text, and the compact word/character stats.
 * No document content is stored here: only the page-width preference (a UI choice) is remembered locally.
 */

export type PageWidth = 'narrow' | 'medium' | 'wide' | 'full'

export const PAGE_WIDTHS: readonly { id: PageWidth; label: string; maxPx: number | null }[] = [
  { id: 'narrow', label: 'Narrow', maxPx: 560 },
  { id: 'medium', label: 'Medium', maxPx: 760 },
  { id: 'wide', label: 'Wide', maxPx: 1040 },
  { id: 'full', label: 'Full', maxPx: null }
]

export const DEFAULT_PAGE_WIDTH: PageWidth = 'medium'
const PAGE_WIDTH_KEY = 'mm.documents.pageWidth'

export function isPageWidth(v: unknown): v is PageWidth {
  return PAGE_WIDTHS.some((w) => w.id === v)
}

export function pageWidthMax(w: PageWidth): number | null {
  return PAGE_WIDTHS.find((x) => x.id === w)?.maxPx ?? null
}

export function loadPageWidth(store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): PageWidth {
  try {
    const v = store?.getItem(PAGE_WIDTH_KEY)
    return isPageWidth(v) ? v : DEFAULT_PAGE_WIDTH
  } catch {
    return DEFAULT_PAGE_WIDTH
  }
}

export function savePageWidth(w: PageWidth, store: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    store?.setItem(PAGE_WIDTH_KEY, w)
  } catch {
    /* preference only; ignore storage errors */
  }
}

export interface DocumentStats {
  words: number
  characters: number
  lines: number
  /** Reading time in whole seconds at 200 words per minute (0 for empty text). */
  readSeconds: number
}

/** Words = runs of letters/digits (apostrophes inside words kept); [[link]] tokens count as one word each. */
export function documentStats(text: string): DocumentStats {
  const words = (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? []).length
  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length
  return { words, characters: text.length, lines, readSeconds: words === 0 ? 0 : Math.max(1, Math.round((words / 200) * 60)) }
}

export function formatReadTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Compact stats line, e.g. "86 words · 412 characters · 0:26 read". */
export function statsLine(st: DocumentStats): string {
  return `${st.words.toLocaleString()} word${st.words === 1 ? '' : 's'} · ${st.characters.toLocaleString()} character${
    st.characters === 1 ? '' : 's'
  } · ${formatReadTime(st.readSeconds)} read`
}

/** Metadata line separated from the content, e.g. "Document · Markdown · Page width medium". */
export function metadataLine(kind: string, width: PageWidth, extras: readonly string[] = []): string {
  const label = PAGE_WIDTHS.find((w) => w.id === width)?.label.toLowerCase() ?? width
  return ['Document', kind, ...extras, `Page width ${label}`].join(' · ')
}
