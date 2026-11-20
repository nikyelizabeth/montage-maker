import type { Asset, DomainIndex, LibraryOp } from '../../shared/library'
import { DEFAULT_QUERY, captureOf, contentDomain, queryAssets } from '../../shared/library'
import { groupNearDuplicates } from '../../shared/mediaIndex'
import { cleanSmartList, qualityMatches, type SmartCollection } from '../../shared/smart'
import { refineNearDuplicates, usableVectors } from '../index/semantic'
import { buildSf4IndexEntry, type Sf4IndexEntry } from '../index/sf4Index'
import { AUTO_MATCH, PANEL_MATCH, bestFolder, folderCentroids, suggestFolders, suggestTitles, type FolderSuggestion, type SuggestFolder, type SuggestItem, type TitleSuggestion } from '../index/suggest'
import { sf4AnalyserReports, type Sf4AnalyserReport } from '../../shared/mediaIndex'
import type { LibraryStore } from './store'
import type { QVec } from './vectors'

// ---- SF-4 search explain (keep aligned with renderer `librarySf4Search.ts`) ----------------------------------------

/** Parsed Library smart-search query (free words + optional SF-4 attribute filters). */
export interface Sf4SearchQuery {
  words: string
  colour?: 'dark' | 'bright'
  motion?: 'calm' | 'busy' | 'moderate'
  faceGroup?: string
  scenes?: boolean
  speech?: boolean
}

const SF4_COLOUR = new Set(['dark', 'bright'])
const SF4_MOTION = new Set(['calm', 'busy', 'moderate'])

const sf4Take = (raw: string, key: string): string | undefined => {
  const m = raw.match(new RegExp(`(?:^|\\s)${key}:([^\\s]+)`, 'i'))
  return m?.[1]
}

/** Parse `colour:dark motion:calm face:Band scenes speech …free words…`. */
export function parseSf4SearchQuery(text: string): Sf4SearchQuery {
  const raw = (text ?? '').trim()
  if (!raw) return { words: '' }
  let rest = raw
  const colourRaw = sf4Take(rest, '(?:colour|color)')
  const motionRaw = sf4Take(rest, '(?:motion|pace)')
  const faceRaw = sf4Take(rest, '(?:face|face-group|person)')
  const scenes = /(?:^|\s)scenes?(?:\s|$)/i.test(rest)
  const speech = /(?:^|\s)speech(?:\s|$)/i.test(rest)
  rest = rest
    .replace(/(?:^|\s)(?:colour|color):[^\s]+/gi, ' ')
    .replace(/(?:^|\s)(?:motion|pace):[^\s]+/gi, ' ')
    .replace(/(?:^|\s)(?:face|face-group|person):[^\s]+/gi, ' ')
    .replace(/(?:^|\s)scenes?(?:\s|$)/gi, ' ')
    .replace(/(?:^|\s)speech(?:\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const colour = colourRaw && SF4_COLOUR.has(colourRaw.toLowerCase()) ? (colourRaw.toLowerCase() as 'dark' | 'bright') : undefined
  const motion = motionRaw && SF4_MOTION.has(motionRaw.toLowerCase()) ? (motionRaw.toLowerCase() as 'calm' | 'busy' | 'moderate') : undefined
  const faceGroup = faceRaw?.trim() || undefined
  return {
    words: rest,
    ...(colour ? { colour } : {}),
    ...(motion ? { motion } : {}),
    ...(faceGroup ? { faceGroup } : {}),
    ...(scenes ? { scenes: true } : {}),
    ...(speech ? { speech: true } : {})
  }
}

export function sf4QueryHasAttributes(q: Sf4SearchQuery): boolean {
  return !!(q.colour || q.motion || q.faceGroup || q.scenes || q.speech)
}

/** Whether an SF-4 index entry satisfies attribute filters (AND). */
export function matchesSf4Attributes(entry: Sf4IndexEntry, q: Sf4SearchQuery): boolean {
  if (!sf4QueryHasAttributes(q)) return true
  const s = entry.signals
  if (q.colour && s.colour !== q.colour) return false
  if (q.motion) {
    const m = s.motion
    if (!m) return false
    if (q.motion === 'busy' && !(m === 'busy' || m === 'activity')) return false
    if (q.motion === 'calm' && m !== 'calm') return false
    if (q.motion === 'moderate' && m !== 'moderate') return false
  }
  if (q.scenes && !(s.scenes && s.scenes.length > 0)) return false
  if (q.speech && !(s.speech && s.speech.trim())) return false
  if (q.faceGroup) {
    const needle = q.faceGroup.toLowerCase()
    if (!(s.faceGroups ?? []).some((g) => g.toLowerCase().includes(needle))) return false
  }
  return true
}

export type Sf4ExplainOpts = { titleHit?: boolean; meaningHit?: boolean }

/** Short “why matched” lines from an SF-4 index entry (never claims unavailable OCR/objects). */
export function explainSf4Match(entry: Sf4IndexEntry, q: Sf4SearchQuery, opts: Sf4ExplainOpts = {}): string[] {
  const why: string[] = []
  const s = entry.signals
  if (opts.titleHit) why.push('Matched title, file name or tags')
  if (opts.meaningHit) why.push('Similar by meaning')
  if (q.colour && s.colour === q.colour) why.push(`Matched colour: ${s.colour}`)
  if (q.motion && s.motion) {
    if (q.motion === 'busy' && (s.motion === 'busy' || s.motion === 'activity')) why.push('Matched motion: busy')
    else if (s.motion === q.motion) why.push(`Matched motion: ${s.motion}`)
  }
  if (q.scenes && s.scenes?.length) why.push(`Matched scenes (${s.scenes.length} change${s.scenes.length === 1 ? '' : 's'})`)
  if (q.speech && s.speech) why.push('Matched speech transcript')
  if (q.faceGroup && s.faceGroups?.length) {
    const needle = q.faceGroup.toLowerCase()
    const hit = s.faceGroups.find((g) => g.toLowerCase().includes(needle))
    if (hit) why.push(`Matched face group: ${hit}`)
  }
  const words = q.words.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length && s.semanticTags?.length) {
    const tags = s.semanticTags.filter((t) => words.some((w) => t.toLowerCase().includes(w)))
    if (tags.length) why.push(`Matched tags: ${tags.slice(0, 4).join(', ')}`)
  }
  if (!why.length && (q.words || sf4QueryHasAttributes(q))) why.push('Matched analysis terms')
  return why
}

export interface Sf4SearchHit {
  id: string
  why: string[]
}

/**
 * Suggestions, "Sort new items automatically" and smart collections of the Library (AI plan S2).
 *
 * Everything reads only OPEN areas (a locked area has no index in memory, and an area that locks mid-way is skipped), so
 * nothing about locked content is listed, counted or applied. A suggestion never crosses a protection area. What the window
 * sends back on "accept" is only checked against a fresh computation here, never trusted. The undo journal lives in memory
 * and is dropped on lock, decoy, profile switch and quit (`clear`).
 */

export interface SuggesterDeps {
  /** Model key (id@revision#vocabulary) of the installed search model, or null. */
  key: () => string | null
  /** Whether Smart indexing is on. */
  enabled: () => boolean
  isUnlocked: (domain: string) => boolean
  /** Applies a Library operation (the same path as every other edit, including saving and the cross-area rule). */
  runOp: (op: LibraryOp) => Promise<{ error?: string }>
  /** Audit entry for index-source batches (no titles, paths or ids). */
  audit: (entry: unknown) => void
  /** ISO time from which new items are sorted automatically, or null when the option is off. */
  sortSince: () => string | null
  /** Rank by meaning for smart-collection text (empty when not available). */
  rank: (s: LibraryStore, text: string) => Promise<string[]>
}

export interface SuggestionList {
  folders: FolderSuggestion[]
  titles: TitleSuggestion[]
}

export interface AcceptRequest {
  moves: { folderId: string; ids: string[] }[]
  titles: { id: string; title: string }[]
}

interface Step {
  label: string
  moved: { ids: string[]; to: string }[]
  titled: { id: string; was: string | undefined; set: string }[]
}

const MAX_JOURNAL = 10
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

export class Suggester {
  private readonly d: SuggesterDeps
  private readonly journal: Step[] = []
  private readonly fresh = new Set<string>()
  private sf4Reports: Sf4AnalyserReport[] | null = null

  constructor(deps: SuggesterDeps) {
    this.d = deps
  }

  /** Open indexes only (never a locked area). */
  private open(s: LibraryStore): DomainIndex[] {
    return s.openIndexes().filter((ix) => !ix.domain || this.d.isUnlocked(ix.domain))
  }

  private gather(s: LibraryStore): { items: SuggestItem[]; folders: SuggestFolder[] } {
    const key = this.d.key()
    const all = this.open(s)
    const items: SuggestItem[] = []
    if (key) {
      for (const ix of all) {
        const set = s.vectors(ix.domain)
        for (const a of ix.assets) {
          if (a.missing || a.moving) continue
          const sem = a.analysis?.semantic
          const vecs = set ? usableVectors(a, key, set) : undefined
          items.push({ id: a.id, folderId: a.folderId, domain: ix.domain, ...(a.title ? { title: a.title } : {}), autoTags: sem && sem.model === key && !sem.failed ? sem.tags : [], date: captureOf(a), ...(vecs?.[0] ? { vec: vecs[0] } : {}) })
        }
      }
    }
    const folders: SuggestFolder[] = []
    const seen = new Set<string>()
    for (const ix of all) {
      for (const f of ix.folders) {
        const domain = contentDomain(f.id, all, s.rootDomain)
        if (domain === undefined || seen.has(f.id)) continue
        seen.add(f.id)
        folders.push({ id: f.id, name: f.name, domain })
      }
    }
    return { items, folders }
  }

  /** Current suggestions. Empty when Smart indexing is off or no model is installed. */
  list(s: LibraryStore): SuggestionList {
    if (!this.d.enabled() || !this.d.key()) return { folders: [], titles: [] }
    const { items, folders } = this.gather(s)
    return { folders: suggestFolders(folders, items, PANEL_MATCH), titles: suggestTitles(items) }
  }

  private assetOf(s: LibraryStore, id: string): Asset | undefined {
    for (const ix of this.open(s)) {
      const a = ix.assets.find((x) => x.id === id)
      if (a) return a
    }
    return undefined
  }

  private push(step: Step): void {
    this.journal.push(step)
    if (this.journal.length > MAX_JOURNAL) this.journal.shift()
  }

  get undoLabel(): string | null {
    return this.journal[this.journal.length - 1]?.label ?? null
  }

  /** Forgets the undo journal, SF-4 honesty cache and pending new items (lock, decoy, profile switch, quit). */
  clear(): void {
    this.journal.length = 0
    this.fresh.clear()
    this.sf4Reports = null
  }

  /** Honest SF-4 analyser availability (shared analysis-cache). Cleared by `clear` on lock. */
  analyserReports(): Sf4AnalyserReport[] {
    const r = sf4AnalyserReports()
    this.sf4Reports = r
    return r
  }

  /** Last reports from `analyserReports`, or null after lock `clear`. */
  lastAnalyserReports(): Sf4AnalyserReport[] | null {
    return this.sf4Reports
  }

  /** SF-4 index entry for one open-area asset (no invented OCR/objects; face groups are user names only). */
  indexEntry(a: Asset): Sf4IndexEntry {
    return buildSf4IndexEntry(a.id, a.analysis)
  }

  /**
   * Applies what the user accepted: each row is checked against a fresh computation (a row that is no longer suggested, an
   * id that was not in it, or a title that is not the template result is dropped). One undo step for the whole batch.
   */
  async accept(s: LibraryStore, req: AcceptRequest): Promise<{ moved: number; titled: number; error?: string }> {
    const now = this.list(s)
    const rows = new Map(now.folders.map((r) => [r.folderId, new Set(r.ids)]))
    const titles = new Map(now.titles.map((t) => [t.id, t.title]))
    const step: Step = { label: '', moved: [], titled: [] }
    let error: string | undefined
    for (const m of Array.isArray(req.moves) ? req.moves : []) {
      const allowed = rows.get(str(m?.folderId))
      const ids = (Array.isArray(m?.ids) ? m.ids : []).map(str).filter((id) => allowed?.has(id))
      if (!ids.length) continue
      const r = await this.d.runOp({ op: 'moveAssets', ids, folderId: str(m.folderId) })
      if (r.error) error = r.error
      else step.moved.push({ ids, to: str(m.folderId) })
    }
    for (const t of Array.isArray(req.titles) ? req.titles : []) {
      const id = str(t?.id)
      const want = titles.get(id)
      if (!want || want !== str(t?.title)) continue
      const was = this.assetOf(s, id)?.title
      const r = await this.d.runOp({ op: 'setTitle', ids: [id], title: want })
      if (r.error) error = r.error
      else step.titled.push({ id, was, set: want })
    }
    const moved = step.moved.reduce((n, m) => n + m.ids.length, 0)
    if (moved || step.titled.length) {
      step.label = [moved ? `filed ${moved}` : '', step.titled.length ? `renamed ${step.titled.length}` : ''].filter(Boolean).join(', ')
      this.push(step)
    }
    return { moved, titled: step.titled.length, ...(error ? { error } : {}) }
  }

  /** Undoes the latest accepted batch or automatic sort. An item changed since (moved again, retitled) is left alone. */
  async undo(s: LibraryStore): Promise<{ restored: number; error?: string }> {
    const step = this.journal.pop()
    if (!step) return { restored: 0, error: 'Nothing to undo.' }
    let restored = 0
    let error: string | undefined
    for (const m of step.moved) {
      const ids = m.ids.filter((id) => this.assetOf(s, id)?.folderId === m.to)
      if (!ids.length) continue
      const r = await this.d.runOp({ op: 'moveAssets', ids, folderId: null })
      if (r.error) error = r.error
      else restored += ids.length
    }
    for (const t of step.titled) {
      if (this.assetOf(s, t.id)?.title !== t.set) continue
      const r = await this.d.runOp({ op: 'setTitle', ids: [t.id], title: t.was ?? '' })
      if (r.error) error = r.error
      else restored++
    }
    return { restored, ...(error ? { error } : {}) }
  }

  /** An item was just embedded for the first time: a candidate for "Sort new items automatically". */
  noteNew(id: string): void {
    if (this.d.sortSince()) this.fresh.add(id)
  }

  /**
   * Moves new, unfiled items whose best folder in their own area matches at AUTO_MATCH or better. Source 'index': audited
   * without titles or ids, one undo step ("Sorted N new items. Undo"). Returns how many were moved.
   */
  async autoSort(s: LibraryStore): Promise<number> {
    const since = this.d.sortSince()
    const ids = [...this.fresh]
    this.fresh.clear()
    if (!since || !ids.length || !this.d.enabled() || !this.d.key()) return 0
    const sinceMs = Date.parse(since)
    const { items, folders } = this.gather(s)
    const cents = folderCentroids(folders, items)
    const byFolder = new Map<string, string[]>()
    const want = new Set(ids)
    for (const it of items) {
      if (!want.has(it.id)) continue
      const a = this.assetOf(s, it.id)
      if (!a || Date.parse(a.importedAt) < sinceMs) continue // only items that arrived after the option was switched on
      const b = bestFolder(it, cents, AUTO_MATCH)
      if (b) byFolder.set(b.folder.id, [...(byFolder.get(b.folder.id) ?? []), it.id])
    }
    const step: Step = { label: '', moved: [], titled: [] }
    for (const [folderId, group] of byFolder) {
      const r = await this.d.runOp({ op: 'moveAssets', ids: group, folderId })
      if (!r.error) step.moved.push({ ids: group, to: folderId })
    }
    const n = step.moved.reduce((c, m) => c + m.ids.length, 0)
    if (n) {
      step.label = `sorted ${n} new item${n === 1 ? '' : 's'}`
      this.push(step)
    }
    this.d.audit({ source: 'index', outcome: n ? 'applied' : 'refused', code: n ? 'ok' : 'unavailable', target: 'library', risk: n > 10 ? 'review' : 'safe', ops: n ? ['library.moveAssets'] : [], added: 0, removed: 0, changed: n })
    return n
  }

  // ------------------------------------------------------------------------------------------------ smart collections

  /** The stored definitions: only the root area holds them (nothing is read from a locked area). */
  smartOf(s: LibraryStore): SmartCollection[] {
    const root = s.openIndexes().find((ix) => ix.domain === s.rootDomain)
    return root ? cleanSmartList(root.smartCollections) : []
  }

  /** Ids of the items matching a definition, evaluated live over open areas. Order: word matches first, then by meaning. */
  async members(s: LibraryStore, def: SmartCollection): Promise<string[]> {
    const open = this.open(s)
    const assets = open.flatMap((ix) => ix.assets.filter((a) => !a.missing && !a.moving))
    let list: Asset[] = assets
    const key = this.d.key()
    if (def.quality === 'near-duplicates') {
      // Per area: a group never mixes areas, so a plain item is never shown as similar to a protected one.
      const ok = new Set<string>()
      for (const ix of open) {
        const vectors = new Map<string, QVec[]>()
        const set = key ? s.vectors(ix.domain) : undefined
        if (key && set) for (const a of ix.assets) {
          const v = usableVectors(a, key, set)
          if (v) vectors.set(a.id, v)
        }
        const groups = groupNearDuplicates(ix.assets.filter((a) => !a.missing && !a.moving).map((a) => ({ id: a.id, hashes: a.analysis?.hashes })))
        // With vectors the hash groups are confirmed by meaning; members without a vector stay in by their hash.
        const confirmed = vectors.size ? refineNearDuplicates(groups, vectors).flat() : []
        for (const g of groups) {
          if (!vectors.size) g.forEach((id) => ok.add(id))
          else {
            const bare = g.filter((id) => !vectors.has(id))
            if (bare.length > 1) bare.forEach((id) => ok.add(id))
          }
        }
        confirmed.forEach((id) => ok.add(id))
      }
      list = assets.filter((a) => ok.has(a.id))
    } else if (def.quality) {
      list = assets.filter((a) => qualityMatches(a.analysis, def.quality as 'best' | 'dark'))
    }
    if (def.tags?.length) list = list.filter((a) => def.tags!.every((t) => a.tags.includes(t)))
    if (def.text) {
      const view = { assets: list, folders: [], collections: [], recent: [] }
      const exact = queryAssets(view, { ...DEFAULT_QUERY, words: def.text, sort: 'imported', desc: true })
      const have = new Set(exact.map((a) => a.id))
      const rank = await this.d.rank(s, def.text).catch(() => [] as string[])
      const pool = new Map(list.map((a) => [a.id, a]))
      const byMeaning = rank.filter((id) => pool.has(id) && !have.has(id))
      return [...exact.map((a) => a.id), ...byMeaning]
    }
    return list.map((a) => a.id)
  }

  /** Auto-tag counts over open areas, for the starter set. */
  autoTagCounts(s: LibraryStore): Map<string, number> {
    const key = this.d.key()
    const out = new Map<string, number>()
    if (!key) return out
    for (const ix of this.open(s)) for (const a of ix.assets) {
      const sem = a.analysis?.semantic
      if (sem && sem.model === key && !sem.failed) for (const t of sem.tags) out.set(t, (out.get(t) ?? 0) + 1)
    }
    return out
  }

  /**
   * SF-4 search explain over open areas only: attribute filters + why-matched lines.
   * Free words still go through `queryAssets` (title / tags / analysisTerms); meaning ids are optional.
   * Locked areas contribute nothing. Records analyser honesty (cleared by `clear` on lock).
   */
  explainSearch(s: LibraryStore, text: string, meaningIds: string[] = []): Sf4SearchHit[] {
    this.sf4Reports = sf4AnalyserReports()
    const parsed = parseSf4SearchQuery(text)
    const open = this.open(s)
    const assets = open.flatMap((ix) => ix.assets.filter((a) => !a.missing && !a.moving))
    const view = { assets, folders: [], collections: [], recent: [] }
    const wordsForExact = parsed.words || (sf4QueryHasAttributes(parsed) ? '' : text.trim())
    const exact = wordsForExact
      ? queryAssets(view, { ...DEFAULT_QUERY, words: wordsForExact, sort: 'imported', desc: true })
      : sf4QueryHasAttributes(parsed)
        ? assets
        : []
    const exactIds = new Set(exact.map((a) => a.id))
    const meaning = new Set(meaningIds.filter((id) => !exactIds.has(id)))
    const pool = new Map(assets.map((a) => [a.id, a]))
    const ordered: Asset[] = [
      ...exact,
      ...[...meaning].map((id) => pool.get(id)).filter((a): a is Asset => !!a)
    ]
    // Attribute-only search: every open asset that matches filters.
    const candidates = ordered.length ? ordered : sf4QueryHasAttributes(parsed) ? assets : []
    const hits: Sf4SearchHit[] = []
    for (const a of candidates) {
      const entry = buildSf4IndexEntry(a.id, a.analysis)
      if (!matchesSf4Attributes(entry, parsed)) continue
      const why = explainSf4Match(entry, parsed, {
        titleHit: exactIds.has(a.id),
        meaningHit: meaning.has(a.id)
      })
      hits.push({ id: a.id, why })
    }
    return hits
  }

  /**
   * CX-1: Library half of federated Search everything — same open-area `explainSearch` + SF-4 index,
   * never a second index. Maps assets to stable hit ids / studios / open intents for the renderer.
   */
  federateLibrary(s: LibraryStore, text: string, meaningIds: string[] = []): Cx1Hit[] {
    const hits = this.explainSearch(s, text, meaningIds)
    const pool = new Map<string, Asset>()
    for (const ix of this.open(s)) for (const a of ix.assets) pool.set(a.id, a)
    const out: Cx1Hit[] = []
    for (const h of hits) {
      const a = pool.get(h.id)
      if (!a) continue
      out.push(cx1HitFromLibraryAsset(a, h.why))
    }
    return out
  }
}

// ---- CX-1 Search everything (federated; pure model + open intents) ---------------------------------------------

/** Studio bucket for grouped results (documents is always present; empty until G-DOCS index). */
export type Cx1Studio = 'library' | 'video' | 'music' | 'documents'

/** Result kinds CX-1 can surface (documents/lyrics stay empty without a docs index). */
export type Cx1Kind = 'clip' | 'song' | 'image' | 'marker' | 'comment' | 'preset' | 'document' | 'lyric'

/** How the renderer opens a hit in place (no second navigation stack). */
export type Cx1Open =
  | { action: 'reveal-library'; assetId: string }
  | { action: 'video-markers' }
  | { action: 'music-memory-locations' }
  | { action: 'manage-presets' }
  | { action: 'none' }

export interface Cx1Hit {
  /** Stable federated id (`library:<assetId>`, `video-marker:<id>`, …). */
  id: string
  kind: Cx1Kind
  studio: Cx1Studio
  title: string
  subtitle?: string
  why: string[]
  open: Cx1Open
}

export interface Cx1Group {
  studio: Cx1Studio
  label: string
  hits: Cx1Hit[]
  /** Honest empty copy when the studio has no searchable index yet. */
  emptyNote?: string
}

/** Shown for Documents until docs-AI-bridge / G-DOCS ships a document index. */
export const CX1_DOCS_EMPTY =
  'Documents and lyrics are not searchable yet. A document index arrives with the documents bridge (G-DOCS).'

export const CX1_STUDIO_ORDER: readonly Cx1Studio[] = ['library', 'video', 'music', 'documents']

export function cx1StudioLabel(studio: Cx1Studio): string {
  switch (studio) {
    case 'library':
      return 'Library'
    case 'video':
      return 'Video'
    case 'music':
      return 'Music'
    case 'documents':
      return 'Documents'
  }
}

const cx1Words = (q: string): string[] =>
  q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

/** All query words must appear in the haystack (case-insensitive). Empty query matches nothing. */
export function cx1TextMatch(haystack: string, query: string): boolean {
  const words = cx1Words(query)
  if (!words.length) return false
  const h = haystack.toLowerCase()
  return words.every((w) => h.includes(w))
}

function cx1KindFromAsset(kind: Asset['kind']): Cx1Kind {
  if (kind === 'audio') return 'song'
  if (kind === 'image') return 'image'
  return 'clip'
}

/** Map one Library asset + why-matched lines to a CX-1 hit (Library studio). */
export function cx1HitFromLibraryAsset(
  a: Pick<Asset, 'id' | 'kind' | 'title' | 'originalName'>,
  why: string[]
): Cx1Hit {
  const kind = cx1KindFromAsset(a.kind)
  const title = (a.title && a.title.trim()) || a.originalName || a.id
  return {
    id: `library:${a.id}`,
    kind,
    studio: 'library',
    title,
    subtitle: kind === 'song' ? 'Song' : kind === 'image' ? 'Image' : 'Clip',
    why: why.length ? why : ['Matched Library search'],
    open: { action: 'reveal-library', assetId: a.id }
  }
}

export type Cx1MarkerRow = { id: string; name: string; note?: string }

/** Video timeline markers (name) + notes as comments — Video studio. */
export function cx1SearchVideoMarkers(markers: readonly Cx1MarkerRow[], query: string): Cx1Hit[] {
  const out: Cx1Hit[] = []
  for (const m of markers) {
    const nameHit = cx1TextMatch(m.name, query)
    const noteHit = !!(m.note && cx1TextMatch(m.note, query))
    if (!nameHit && !noteHit) continue
    if (nameHit) {
      out.push({
        id: `video-marker:${m.id}`,
        kind: 'marker',
        studio: 'video',
        title: m.name || 'Marker',
        subtitle: 'Timeline marker',
        why: ['Matched marker name'],
        open: { action: 'video-markers' }
      })
    }
    if (noteHit) {
      out.push({
        id: `video-comment:${m.id}`,
        kind: 'comment',
        studio: 'video',
        title: m.note!.trim().slice(0, 80) || 'Comment',
        subtitle: m.name ? `Note on ${m.name}` : 'Marker note',
        why: ['Matched marker note'],
        open: { action: 'video-markers' }
      })
    }
  }
  return out
}

/** Music section markers / memory locations — Music studio. */
export function cx1SearchMusicMarkers(markers: readonly Cx1MarkerRow[], query: string): Cx1Hit[] {
  const out: Cx1Hit[] = []
  for (const m of markers) {
    if (!cx1TextMatch(m.name, query)) continue
    out.push({
      id: `music-marker:${m.id}`,
      kind: 'marker',
      studio: 'music',
      title: m.name || 'Memory location',
      subtitle: 'Music marker',
      why: ['Matched music marker name'],
      open: { action: 'music-memory-locations' }
    })
  }
  return out
}

export type Cx1PresetRow = { id: string; name: string }

/** Workspace layout presets — Library studio (window manage-presets). */
export function cx1SearchPresets(presets: readonly Cx1PresetRow[], query: string): Cx1Hit[] {
  const out: Cx1Hit[] = []
  for (const p of presets) {
    if (!cx1TextMatch(p.name, query)) continue
    out.push({
      id: `preset:${p.id}`,
      kind: 'preset',
      studio: 'library',
      title: p.name,
      subtitle: 'Workspace layout',
      why: ['Matched preset name'],
      open: { action: 'manage-presets' }
    })
  }
  return out
}

export type Cx1FederateInput = {
  query: string
  /** From `Suggester.federateLibrary` / Library snapshot + similar ids (no second index). */
  libraryHits: Cx1Hit[]
  videoMarkers?: readonly Cx1MarkerRow[]
  musicMarkers?: readonly Cx1MarkerRow[]
  presets?: readonly Cx1PresetRow[]
  /** When true (future docs index), documents/lyrics may contribute hits; today always false. */
  docsIndexReady?: boolean
  documentHits?: Cx1Hit[]
}

/**
 * Federate Library + project graph hits into studio groups.
 * Documents group is always present; empty with honest note until a docs index exists.
 */
export function federateCx1(input: Cx1FederateInput): Cx1Group[] {
  const q = input.query.trim()
  const hits: Cx1Hit[] = []
  if (q) {
    hits.push(...input.libraryHits)
    hits.push(...cx1SearchVideoMarkers(input.videoMarkers ?? [], q))
    hits.push(...cx1SearchMusicMarkers(input.musicMarkers ?? [], q))
    hits.push(...cx1SearchPresets(input.presets ?? [], q))
    if (input.docsIndexReady) hits.push(...(input.documentHits ?? []))
  }
  const by = new Map<Cx1Studio, Cx1Hit[]>()
  for (const s of CX1_STUDIO_ORDER) by.set(s, [])
  for (const h of hits) {
    const list = by.get(h.studio) ?? []
    list.push(h)
    by.set(h.studio, list)
  }
  return CX1_STUDIO_ORDER.map((studio) => {
    const list = by.get(studio) ?? []
    const g: Cx1Group = { studio, label: cx1StudioLabel(studio), hits: list }
    if (studio === 'documents' && !input.docsIndexReady) {
      g.emptyNote = CX1_DOCS_EMPTY
    }
    return g
  }).filter((g) => g.hits.length > 0 || !!g.emptyNote)
}
