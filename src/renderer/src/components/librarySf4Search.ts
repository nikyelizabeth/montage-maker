/**
 * SF-4 Library smart search (renderer): NL words + attribute filters + why-matched copy.
 * Keep aligned with explain helpers in `src/main/library/suggestions.ts` (tested there).
 * The window never receives MediaAnalysis — only `terms` from open areas (locked folders absent).
 */
import { sf4AnalyserReports, type Sf4AnalyserReport } from '../../../shared/mediaIndex'

/** Parsed Library smart-search query (free words + optional SF-4 attribute filters). */
export interface Sf4SearchQuery {
  /** Remaining free-text words (titles, tags, analysis terms, meaning). */
  words: string
  colour?: 'dark' | 'bright'
  motion?: 'calm' | 'busy' | 'moderate'
  /** User-named face group (substring, case-insensitive). */
  faceGroup?: string
  /** Prefer items with scene-change analysis. */
  scenes?: boolean
  /**
   * NF-3 Library shot filter: items with any shot-boundary analysis
   * (`single shot`, `scene changes`, or `many scenes` in terms).
   */
  shot?: boolean
  /** Prefer items with speech / transcript text. */
  speech?: boolean
}

/** Minimal asset fields available in the Library snapshot for SF-4 filters / explain. */
export type Sf4SearchAsset = {
  title?: string
  originalName: string
  tags: string[]
  terms?: string
}

const COLOUR = new Set(['dark', 'bright'])
const MOTION = new Set(['calm', 'busy', 'moderate'])

const take = (raw: string, key: string): string | undefined => {
  const m = raw.match(new RegExp(`(?:^|\\s)${key}:([^\\s]+)`, 'i'))
  return m?.[1]
}

/** Parse `colour:dark motion:calm face:Band scenes speech …free words…` from the search box. */
export function parseSf4SearchQuery(text: string): Sf4SearchQuery {
  const raw = (text ?? '').trim()
  if (!raw) return { words: '' }
  let rest = raw
  const colourRaw = take(rest, '(?:colour|color)')
  const motionRaw = take(rest, '(?:motion|pace)')
  const faceRaw = take(rest, '(?:face|face-group|person)')
  const scenes = /(?:^|\s)scenes?(?:\s|$)/i.test(rest)
  const shot = /(?:^|\s)shots?(?:\s|$)/i.test(rest)
  const speech = /(?:^|\s)speech(?:\s|$)/i.test(rest)
  rest = rest
    .replace(/(?:^|\s)(?:colour|color):[^\s]+/gi, ' ')
    .replace(/(?:^|\s)(?:motion|pace):[^\s]+/gi, ' ')
    .replace(/(?:^|\s)(?:face|face-group|person):[^\s]+/gi, ' ')
    .replace(/(?:^|\s)scenes?(?:\s|$)/gi, ' ')
    .replace(/(?:^|\s)shots?(?:\s|$)/gi, ' ')
    .replace(/(?:^|\s)speech(?:\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const colour = colourRaw && COLOUR.has(colourRaw.toLowerCase()) ? (colourRaw.toLowerCase() as 'dark' | 'bright') : undefined
  const motion = motionRaw && MOTION.has(motionRaw.toLowerCase()) ? (motionRaw.toLowerCase() as 'calm' | 'busy' | 'moderate') : undefined
  const faceGroup = faceRaw?.trim() || undefined
  return {
    words: rest,
    ...(colour ? { colour } : {}),
    ...(motion ? { motion } : {}),
    ...(faceGroup ? { faceGroup } : {}),
    ...(scenes ? { scenes: true } : {}),
    ...(shot ? { shot: true } : {}),
    ...(speech ? { speech: true } : {})
  }
}

/** True when any SF-4 attribute filter (chip or typed) is active. */
export function sf4QueryHasAttributes(q: Sf4SearchQuery): boolean {
  return !!(q.colour || q.motion || q.faceGroup || q.scenes || q.shot || q.speech)
}

/** Terms that mean the item has shot / scene-boundary analysis (incl. single-shot). */
const hasShotTerms = (t: string): boolean =>
  t.includes('scene changes') || t.includes('many scenes') || t.includes('single shot')

/** Merge toolbar attribute chips into a parsed query (chips win over typed tokens of the same kind). */
export function mergeSf4Chips(
  parsed: Sf4SearchQuery,
  chips: {
    colour: 'all' | 'dark' | 'bright'
    motion: 'all' | 'calm' | 'busy' | 'moderate'
    scenes: boolean
    shot: boolean
    speech: boolean
    faceGroup: string
  }
): Sf4SearchQuery {
  return {
    words: parsed.words,
    colour: chips.colour === 'all' ? parsed.colour : chips.colour,
    motion: chips.motion === 'all' ? parsed.motion : chips.motion,
    faceGroup: chips.faceGroup.trim() || parsed.faceGroup,
    scenes: chips.scenes || parsed.scenes,
    shot: chips.shot || parsed.shot,
    speech: chips.speech || parsed.speech
  }
}

const termsOf = (a: Sf4SearchAsset): string => (a.terms ?? '').toLowerCase()

/** Whether snapshot `terms` satisfy SF-4 attribute filters (AND). Free words use Library queryAssets. */
export function matchesSf4Attributes(a: Sf4SearchAsset, q: Sf4SearchQuery): boolean {
  if (!sf4QueryHasAttributes(q)) return true
  const t = termsOf(a)
  if (q.colour && !t.includes(q.colour)) return false
  if (q.motion === 'busy' && !(t.includes('busy') || t.includes('fast cuts') || t.includes('activity'))) return false
  if (q.motion === 'calm' && !(t.includes('calm') || t.includes('slow'))) return false
  if (q.motion === 'moderate' && !t.includes('moderate')) return false
  if (q.scenes && !(t.includes('scene changes') || t.includes('many scenes'))) return false
  if (q.shot && !hasShotTerms(t)) return false
  if (q.speech) {
    // Speech terms exist only when a transcript was produced; honesty strip covers “engine not registered”.
    const speechOk = sf4AnalyserReports().some((r) => r.signal === 'speech' && r.available)
    if (!speechOk || !t.trim()) return false
  }
  if (q.faceGroup) {
    const needle = q.faceGroup.toLowerCase()
    if (!t.includes(`face-group:${needle}`) && !t.includes(needle)) return false
  }
  return true
}

export type Sf4ExplainOpts = {
  titleHit?: boolean
  meaningHit?: boolean
}

/**
 * Short “why matched” lines for one Library hit from snapshot terms (never claims OCR/objects).
 */
export function explainSf4Match(a: Sf4SearchAsset, q: Sf4SearchQuery, opts: Sf4ExplainOpts = {}): string[] {
  const why: string[] = []
  const t = termsOf(a)
  if (opts.titleHit) why.push('Matched title, file name or tags')
  if (opts.meaningHit) why.push('Similar by meaning')
  if (q.colour && t.includes(q.colour)) why.push(`Matched colour: ${q.colour}`)
  if (q.motion === 'busy' && (t.includes('busy') || t.includes('fast cuts'))) why.push('Matched motion: busy')
  else if (q.motion === 'calm' && (t.includes('calm') || t.includes('slow'))) why.push('Matched motion: calm')
  else if (q.motion === 'moderate' && t.includes('moderate')) why.push('Matched motion: moderate')
  if (q.scenes && (t.includes('scene changes') || t.includes('many scenes'))) why.push('Matched scenes')
  if (q.shot && hasShotTerms(t)) why.push('Matched shots')
  if (q.speech && matchesSf4Attributes(a, { words: '', speech: true })) why.push('Matched speech transcript')
  if (q.faceGroup) {
    const needle = q.faceGroup.toLowerCase()
    if (t.includes(`face-group:${needle}`) || t.includes(needle)) why.push(`Matched face group: ${q.faceGroup}`)
  }
  const words = q.words.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length) {
    const tagHits = words.filter((w) => t.includes(w))
    if (tagHits.length && !opts.titleHit) why.push(`Matched analysis: ${tagHits.slice(0, 4).join(', ')}`)
  }
  if (!why.length && (q.words || sf4QueryHasAttributes(q))) why.push('Matched analysis terms')
  return why
}

/** Honesty strip: analysers that cannot contribute today (never treat as “no match”). */
export function sf4UnavailableNotes(reports: Sf4AnalyserReport[] = sf4AnalyserReports()): string[] {
  return reports.filter((r) => !r.available).map((r) => `${r.signal}: ${r.reason}`)
}

/** One-line honesty for the Library toolbar when smart search is active. */
export function sf4HonestyLine(reports: Sf4AnalyserReport[] = sf4AnalyserReports()): string | null {
  const missing = reports.filter((r) => !r.available).map((r) => r.signal)
  if (!missing.length) return null
  return `Not searchable yet: ${missing.join(', ')} (optional packs / engines). Locked folders never appear.`
}
