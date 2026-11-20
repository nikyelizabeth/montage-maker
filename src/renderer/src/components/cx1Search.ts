/**
 * CX-1 Search everything (renderer): federated result model + grouping.
 * Keep aligned with pure helpers in `src/main/library/suggestions.ts` (tested there).
 * Never a second index — Library hits come from existing queryAssets / similar / SF-4 terms.
 */
import { DEFAULT_QUERY, queryAssets, type AssetKind, type AssetView } from '../../../shared/library'
import { parseSf4SearchQuery, sf4QueryHasAttributes } from './librarySf4Search'

export type Cx1Studio = 'library' | 'video' | 'music' | 'documents'
export type Cx1Kind = 'clip' | 'song' | 'image' | 'marker' | 'comment' | 'preset' | 'document' | 'lyric'

export type Cx1Open =
  | { action: 'reveal-library'; assetId: string }
  | { action: 'video-markers' }
  | { action: 'music-memory-locations' }
  | { action: 'manage-presets' }
  | { action: 'none' }

export interface Cx1Hit {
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
  emptyNote?: string
}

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

export function cx1TextMatch(haystack: string, query: string): boolean {
  const words = cx1Words(query)
  if (!words.length) return false
  const h = haystack.toLowerCase()
  return words.every((w) => h.includes(w))
}

function cx1KindFromAsset(kind: AssetKind): Cx1Kind {
  if (kind === 'audio') return 'song'
  if (kind === 'image') return 'image'
  return 'clip'
}

export function cx1HitFromLibraryAsset(
  a: Pick<AssetView, 'id' | 'kind' | 'title' | 'originalName'>,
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
  libraryHits: Cx1Hit[]
  videoMarkers?: readonly Cx1MarkerRow[]
  musicMarkers?: readonly Cx1MarkerRow[]
  presets?: readonly Cx1PresetRow[]
  docsIndexReady?: boolean
  documentHits?: Cx1Hit[]
}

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
    if (studio === 'documents' && !input.docsIndexReady) g.emptyNote = CX1_DOCS_EMPTY
    return g
  }).filter((g) => g.hits.length > 0 || !!g.emptyNote)
}

/** Build Library CX-1 hits from the open-area snapshot (reuses queryAssets + optional similar ids). */
export function libraryHitsFromSnapshot(assets: AssetView[], query: string, meaningIds: string[]): Cx1Hit[] {
  const parsed = parseSf4SearchQuery(query)
  const wordsForExact = parsed.words || (sf4QueryHasAttributes(parsed) ? '' : query.trim())
  const view = { assets, folders: [], collections: [], recent: [] }
  const exact = wordsForExact
    ? queryAssets(view, { ...DEFAULT_QUERY, words: wordsForExact, sort: 'imported', desc: true })
    : []
  const exactIds = new Set(exact.map((a) => a.id))
  const meaning = meaningIds.filter((id) => !exactIds.has(id))
  const pool = new Map(assets.map((a) => [a.id, a]))
  const ordered: AssetView[] = [
    ...exact,
    ...meaning.map((id) => pool.get(id)).filter((a): a is AssetView => !!a)
  ]
  const candidates =
    ordered.length > 0
      ? ordered
      : sf4QueryHasAttributes(parsed)
        ? assets.filter((a) => !!(a.terms || a.title || a.originalName))
        : []
  const out: Cx1Hit[] = []
  for (const a of candidates) {
    if (a.missing || a.moving) continue
    if (sf4QueryHasAttributes(parsed) && !ordered.length) {
      // Attribute-only without main SF-4 entry: keep items that at least have analysis terms.
      if (!(a.terms && a.terms.trim())) continue
    }
    const why: string[] = []
    if (exactIds.has(a.id)) why.push('Matched title, file name or tags')
    if (meaning.includes(a.id)) why.push('Similar by meaning')
    if (sf4QueryHasAttributes(parsed) && (a.terms ?? '')) why.push('Matched analysis terms')
    if (!why.length) why.push('Matched Library search')
    out.push(cx1HitFromLibraryAsset(a, why))
  }
  return out
}
