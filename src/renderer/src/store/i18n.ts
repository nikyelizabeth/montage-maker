// Renderer side of the i18n layer (PQ-3b): the locale is read once from the page URL (`?locale=en-XA`, set by the
// main process only for isolated developer runs) and t() renders catalogue keys for it. See docs/adr/2026-11-09-i18n-layer.md.
import { sanitizeLocale, translate, type MessageParams } from '../../../shared/i18n'

const locale = sanitizeLocale(typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get('locale'))

export const appLocale = (): string => locale

/** Translates `key` for the app locale (English unless the pseudo-locale is on). */
export function t(key: string, params?: MessageParams): string {
  return translate(key, params, locale)
}
