/**
 * Hover "what's this?" (UQ-5): resolve a short explanation for the control under the pointer or focus.
 * Pure string helpers; DOM lookup stays in the renderer.
 */

export interface WhatsThisInfo {
  title: string
  body: string
}

/** Prefer data-help-title / data-help, then aria-label + title, then plain title. */
export function whatsThisFromAttrs(attrs: {
  helpTitle?: string | null
  helpBody?: string | null
  ariaLabel?: string | null
  title?: string | null
  tag?: string
}): WhatsThisInfo | null {
  const body = (attrs.helpBody ?? attrs.title ?? '').trim()
  const labelled = (attrs.helpTitle ?? attrs.ariaLabel ?? '').trim()
  if (!body && !labelled) return null
  const title = labelled || guessTitle(attrs.tag)
  if (!body) return { title, body: 'No longer tip is set for this control yet.' }
  if (!labelled) return { title: 'About this control', body }
  // Avoid duplicating the same string as title and body.
  if (title === body) return { title, body: 'Press F1 or ? while pointing here for help. Open Help for guides and shortcuts.' }
  return { title, body }
}

function guessTitle(tag?: string): string {
  if (!tag) return 'This control'
  const t = tag.toLowerCase()
  if (t === 'button') return 'This button'
  if (t === 'input') return 'This field'
  if (t === 'select') return 'This list'
  if (t === 'a') return 'This link'
  return 'This control'
}

/** True when the key event should trigger what's-this (F1 or ?, not while typing in a field). */
export function isWhatsThisKey(e: { key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean }): boolean {
  if (e.ctrlKey || e.altKey || e.metaKey) return false
  return e.key === 'F1' || e.key === '?' || e.key === '/'
}
