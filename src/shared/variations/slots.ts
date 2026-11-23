/**
 * Variation slots (VAR-export-recipes): typed shapes stored in `VariationOverlay.slots` for template data and
 * later language / caption versions (hooks only: nothing here translates or generates).
 * Units: seconds on the montage clock; lengths > 0; texts are plain strings.
 */
export interface TemplateSlot {
  /** Template id (see `templates.ts`). */
  template: string
  /** Hard length cap in seconds (teaser / vertical). */
  maxSeconds?: number
  /** Window kept, in seconds on each panel's lane clock. */
  window?: { in: number; out: number }
  /** User-confirmed highlight marks (seconds). */
  highlights?: { start: number; end: number }[]
  /** Lyric video: id of a master text the variation shows, and that the background is the master's. */
  textSlot?: { textId: string | null; backgroundFromMaster: true }
}

/** Reserved for language/caption versions; shape only. */
export interface LanguageSlot {
  language: string
  captionsRef?: string
}

export const TEMPLATE_SLOT_KEY = 'template'
export const LANGUAGE_SLOT_KEY = 'language'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const pos = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

/** Reads the template slot defensively (null when absent/invalid); unknown fields are ignored. */
export function readTemplateSlot(slots: Record<string, unknown> | undefined): TemplateSlot | null {
  const t = slots?.[TEMPLATE_SLOT_KEY]
  if (!isObj(t) || typeof t.template !== 'string' || !t.template) return null
  const w = t.window
  const window = isObj(w) && typeof w.in === 'number' && typeof w.out === 'number' && w.in >= 0 && w.out > w.in ? { in: w.in, out: w.out } : undefined
  const highlights = Array.isArray(t.highlights)
    ? t.highlights.filter((h): h is { start: number; end: number } => isObj(h) && typeof h.start === 'number' && typeof h.end === 'number' && h.start >= 0 && h.end > h.start)
    : undefined
  const ts = t.textSlot
  return {
    template: t.template,
    ...(pos(t.maxSeconds) ? { maxSeconds: t.maxSeconds } : {}),
    ...(window ? { window } : {}),
    ...(highlights?.length ? { highlights } : {}),
    ...(isObj(ts) ? { textSlot: { textId: typeof ts.textId === 'string' ? ts.textId : null, backgroundFromMaster: true as const } } : {})
  }
}

export function readLanguageSlot(slots: Record<string, unknown> | undefined): LanguageSlot | null {
  const l = slots?.[LANGUAGE_SLOT_KEY]
  return isObj(l) && typeof l.language === 'string' && l.language ? { language: l.language, ...(typeof l.captionsRef === 'string' ? { captionsRef: l.captionsRef } : {}) } : null
}
