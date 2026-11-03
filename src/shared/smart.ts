// Smart collections and template titles (AI plan S2, IDX 5.2/5.3). Pure: no Electron, no files, no model.
import type { MediaAnalysis } from './mediaIndex'

/** Quality presets a smart collection can use; they read the Tier 1 analysis (and, for near-duplicates, the hashes). */
export type SmartQuality = 'best' | 'dark' | 'near-duplicates'
export const SMART_QUALITIES: SmartQuality[] = ['best', 'dark', 'near-duplicates']

/**
 * A saved definition. Members are never stored: the definition is evaluated live against the open areas, so nothing about a
 * protected item is persisted here and nothing shows while its area is locked. Definitions themselves live in the plain root
 * index only (IDX 11.2.4) and can therefore name protected content: the window says so.
 */
export interface SmartCollection {
  id: string
  name: string
  /** Search words: matched as words (title, tags, analysis terms) and by meaning. */
  text?: string
  /** User tags that every member must have. */
  tags?: string[]
  quality?: SmartQuality
  createdAt: string
}

export const MAX_SMART = 50
const MAX_TAGS = 10

const clean = (s: unknown, max: number): string =>
  // eslint-disable-next-line no-control-regex
  typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

/** A well-formed definition, or null. Used for what is read from disk and for what a window sends. */
export function cleanSmart(raw: unknown): SmartCollection | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' && /^[0-9a-zA-Z-]{8,64}$/.test(r.id) ? r.id : ''
  const name = clean(r.name, 80)
  if (!id || !name) return null
  const text = clean(r.text, 120)
  const tags = Array.isArray(r.tags) ? [...new Set(r.tags.map((t) => clean(t, 60).toLowerCase()).filter(Boolean))].slice(0, MAX_TAGS) : []
  const quality = SMART_QUALITIES.includes(r.quality as SmartQuality) ? (r.quality as SmartQuality) : undefined
  // A definition with no condition would list the whole Library: not a collection.
  if (!text && !tags.length && !quality) return null
  const createdAt = typeof r.createdAt === 'string' && !Number.isNaN(Date.parse(r.createdAt)) ? r.createdAt : new Date(0).toISOString()
  return { id, name, ...(text ? { text } : {}), ...(tags.length ? { tags } : {}), ...(quality ? { quality } : {}), createdAt }
}

export function cleanSmartList(raw: unknown): SmartCollection[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: SmartCollection[] = []
  for (const r of raw) {
    const c = cleanSmart(r)
    if (c && !seen.has(c.id)) {
      seen.add(c.id)
      out.push(c)
    }
  }
  return out.slice(0, MAX_SMART)
}

/** Whether an analysis satisfies a per-item quality preset ('near-duplicates' is a group property, decided by the caller). */
export function qualityMatches(a: MediaAnalysis | undefined, q: Exclude<SmartQuality, 'near-duplicates'>): boolean {
  if (!a || a.error || a.skipped) return false
  if (q === 'dark') return a.brightness?.label === 'dark'
  // Best quality: measured sharp, evenly exposed, at least HD. Items without quality signals are not claimed to be best.
  const k = a.quality
  return !!k && !!a.hashes?.length && !k.blurry && k.exposure === 'ok' && (k.res === 'hd' || k.res === 'fhd' || k.res === 'uhd')
}

export const QUALITY_LABEL: Record<SmartQuality, string> = { best: 'Best quality', dark: 'Dark', 'near-duplicates': 'Near-duplicates' }

/** The starter set offered to the user (one click each; none is created automatically), plus one per frequent auto-tag. */
export function starterSet(autoTagCounts: ReadonlyMap<string, number>, existing: readonly SmartCollection[], minCount = 5, maxTags = 5): Omit<SmartCollection, 'id' | 'createdAt'>[] {
  const taken = new Set(existing.map((c) => c.name.toLowerCase()))
  const out: Omit<SmartCollection, 'id' | 'createdAt'>[] = SMART_QUALITIES.map((q) => ({ name: QUALITY_LABEL[q], quality: q }))
  const byTag = [...autoTagCounts]
    .filter(([, n]) => n >= minCount)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, maxTags)
    .map(([tag]) => ({ name: capitalise(tag), text: tag }))
  return [...out, ...byTag].filter((c) => !taken.has(c.name.toLowerCase()))
}

const capitalise = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * Template title from the top automatic tags and the capture date: "Beach sunset, Oct 2024". No model writes it (decision D4).
 * Null when there is no tag to build on. The month comes from the stored UTC time so the same item always gets the same title.
 */
export function templateTitle(autoTags: readonly string[], date: string | undefined): string | null {
  const words = [...new Set(autoTags.map((t) => clean(t, 40)).filter(Boolean))].slice(0, 2)
  if (!words.length) return null
  const head = capitalise(words.join(' '))
  const t = date ? Date.parse(date) : NaN
  if (Number.isNaN(t)) return head
  const d = new Date(t)
  return `${head}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
