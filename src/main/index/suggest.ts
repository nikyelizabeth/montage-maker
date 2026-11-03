// Folder and title suggestions (AI plan S2, IDX 5.3). Pure: items and folders in, suggestions out. Nothing is persisted and
// nothing is applied here; the caller applies only what the user accepts (or, for "Sort new items automatically", a high match).
import { templateTitle } from '../../shared/smart'
import type { QVec } from '../library/vectors'
import { VEC_DIM } from '../library/vectors'

export interface SuggestItem {
  id: string
  folderId: string | null
  /** The area holding the item: null = unencrypted. A suggestion never leaves it. */
  domain: string | null
  title?: string
  autoTags: string[]
  /** Capture (or file) date, ISO. */
  date?: string
  /** The item's mean vector. */
  vec?: QVec
}

export interface SuggestFolder {
  id: string
  name: string
  /** The area its contents are stored in (null = unencrypted). */
  domain: string | null
}

export interface FolderSuggestion {
  folderId: string
  folderName: string
  ids: string[]
}

export interface TitleSuggestion {
  id: string
  title: string
}

/** Members a folder needs before it is a model for suggestions (fewer is too little to call a theme). */
export const MIN_FOLDER_MEMBERS = 3
/** Panel threshold (the user reviews each row) and automatic threshold (nobody reviews first: IDX 5.3, decision D8). */
export const PANEL_MATCH = 0.75
export const AUTO_MATCH = 0.8
export const MAX_ROWS = 40
export const MAX_IDS_PER_ROW = 200

function unitOf(v: QVec): Float32Array {
  const out = new Float32Array(VEC_DIM)
  let n = 0
  for (let i = 0; i < VEC_DIM; i++) n += v.q[i] * v.q[i]
  n = Math.sqrt(n)
  if (n > 0) for (let i = 0; i < VEC_DIM; i++) out[i] = v.q[i] / n
  return out
}

export interface Centroid {
  folder: SuggestFolder
  vec: Float32Array
}

/** Unit-length mean of the members' vectors per folder with enough members. A member in another area than the folder is ignored. */
export function folderCentroids(folders: readonly SuggestFolder[], items: readonly SuggestItem[], minMembers = MIN_FOLDER_MEMBERS): Centroid[] {
  const out: Centroid[] = []
  for (const f of folders) {
    const sum = new Float32Array(VEC_DIM)
    let n = 0
    for (const it of items) {
      if (it.folderId !== f.id || !it.vec || it.domain !== f.domain) continue
      const u = unitOf(it.vec)
      for (let i = 0; i < VEC_DIM; i++) sum[i] += u[i]
      n++
    }
    if (n < minMembers) continue
    let norm = 0
    for (let i = 0; i < VEC_DIM; i++) norm += sum[i] * sum[i]
    norm = Math.sqrt(norm)
    if (!(norm > 0)) continue
    for (let i = 0; i < VEC_DIM; i++) sum[i] /= norm
    out.push({ folder: f, vec: sum })
  }
  return out
}

/** The best folder in the item's own area, with its cosine score, if at least `min`. Ties go to the folder with the smaller id. */
export function bestFolder(item: SuggestItem, centroids: readonly Centroid[], min = PANEL_MATCH): { folder: SuggestFolder; score: number } | null {
  if (!item.vec || item.folderId) return null
  const u = unitOf(item.vec)
  let best: { folder: SuggestFolder; score: number } | null = null
  for (const c of centroids) {
    if (c.folder.domain !== item.domain) continue // never across protection areas
    let d = 0
    for (let i = 0; i < VEC_DIM; i++) d += u[i] * c.vec[i]
    if (d >= min && (!best || d > best.score || (d === best.score && c.folder.id < best.folder.id))) best = { folder: c.folder, score: d }
  }
  return best
}

/** "File these N items in 'Beach'": unfiled items grouped by their best matching folder, largest group first. */
export function suggestFolders(folders: readonly SuggestFolder[], items: readonly SuggestItem[], min = PANEL_MATCH): FolderSuggestion[] {
  const cents = folderCentroids(folders, items)
  const rows = new Map<string, FolderSuggestion>()
  for (const it of items) {
    const b = bestFolder(it, cents, min)
    if (!b) continue
    const row = rows.get(b.folder.id) ?? { folderId: b.folder.id, folderName: b.folder.name, ids: [] }
    if (row.ids.length < MAX_IDS_PER_ROW) row.ids.push(it.id)
    rows.set(b.folder.id, row)
  }
  return [...rows.values()].sort((a, b) => b.ids.length - a.ids.length || (a.folderId < b.folderId ? -1 : 1)).slice(0, MAX_ROWS)
}

/** "Rename to 'Beach sunset, Oct 2024'": only items without a title of their own and with at least one automatic tag. */
export function suggestTitles(items: readonly SuggestItem[], max = 200): TitleSuggestion[] {
  const out: TitleSuggestion[] = []
  for (const it of items) {
    if (it.title) continue
    const title = templateTitle(it.autoTags, it.date)
    if (title) out.push({ id: it.id, title })
    if (out.length >= max) break
  }
  return out
}
