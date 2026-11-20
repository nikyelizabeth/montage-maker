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
}
