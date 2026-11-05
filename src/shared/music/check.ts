/**
 * Small value checks shared by the music model and its ARCH-2 modules (analysis, MIDI visual events, automation).
 * Kept free of imports from `model.ts` so those modules can be imported by it without a runtime cycle.
 */

export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
export const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
/** Sample positions are capped (about 6 hours at 48 kHz) so that all arithmetic stays exact. */
export const MAX_SAMPLE = 2 ** 40
export const isSample = (v: unknown): v is number => isInt(v) && v >= 0 && v <= MAX_SAMPLE
/** Ids are short tokens: never a path (no separators, drive letters or dots-only names). */
export const isMusicId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/.test(v) && !v.includes('..')
export const isFiniteNum = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
