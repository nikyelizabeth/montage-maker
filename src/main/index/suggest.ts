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
/**
 * Panel threshold (the user reviews each row) and automatic threshold (nobody reviews first: IDX 5.3, decision D8), on the
 * cosine of MEAN-CENTRED vectors. Measured (S2c, CLIP B/32, 23 unfiled synthetic items vs 2 folders of 3): correct matches
 * 0.319 / 0.361 / 0.367; wrong ones 0.275 (night-city vs Nature), then 0.054 and below. Raw cosine had every item at 0.7-0.86
 * and could not separate them (S2b). Panel sits below the lowest correct score, automatic just above the highest wrong one.
 * Few samples and synthetic images: to calibrate on real photos (HANDOFF, Unresolved).
 */
export const PANEL_MATCH = 0.25
export const AUTO_MATCH = 0.3
export const MAX_ROWS = 40
export const MAX_IDS_PER_ROW = 200

/** Unit-length copy of a vector (all zero for a zero vector). */
function unitOf(v: QVec): Float32Array {
  const out = new Float32Array(VEC_DIM)
  let n = 0
  for (let i = 0; i < VEC_DIM; i++) n += v.q[i] * v.q[i]
  n = Math.sqrt(n)
  if (n > 0) for (let i = 0; i < VEC_DIM; i++) out[i] = v.q[i] / n
  return out
}

function normalise(v: Float32Array): Float32Array {
  let n = 0
  for (let i = 0; i < VEC_DIM; i++) n += v[i] * v[i]
  n = Math.sqrt(n)
  if (n > 0) for (let i = 0; i < VEC_DIM; i++) v[i] /= n
  return v
}

/** Items an area needs before its mean is a usable "common component" (a mean of a handful is mostly those items themselves). */
export const MIN_CENTRE_ITEMS = 6

/**
 * Running mean of unit vectors, updated one item at a time (`add` when an item is embedded, `remove` when it goes or is
 * re-embedded), so it never needs a pass over the whole Library. One accumulator per protection area: areas never mix.
 */
export class MeanAcc {
  private readonly sum = new Float64Array(VEC_DIM)
  private n = 0

  get count(): number {
    return this.n
  }

  add(v: QVec): void {
    const u = unitOf(v)
    for (let i = 0; i < VEC_DIM; i++) this.sum[i] += u[i]
    this.n++
  }

  remove(v: QVec): void {
    if (this.n === 0) return
    const u = unitOf(v)
    for (let i = 0; i < VEC_DIM; i++) this.sum[i] -= u[i]
    this.n--
  }

  /** The mean, or null while fewer than MIN_CENTRE_ITEMS have been added. */
  mean(): Float32Array | null {
    if (this.n < MIN_CENTRE_ITEMS) return null
    const out = new Float32Array(VEC_DIM)
    for (let i = 0; i < VEC_DIM; i++) out[i] = this.sum[i] / this.n
    return out
  }
}

/** Mean-centred, re-normalised unit vector: what is left once the component every item of the area shares is removed. */
export function centred(v: QVec, mean: Float32Array): Float32Array {
  const u = unitOf(v)
  for (let i = 0; i < VEC_DIM; i++) u[i] -= mean[i]
  return normalise(u)
}

/** One mean per area (key: domain, null = unencrypted), from every item with a vector. An area with too few items has none. */
export function areaMeans(items: readonly SuggestItem[]): Map<string | null, Float32Array> {
  const accs = new Map<string | null, MeanAcc>()
  for (const it of items) {
    if (!it.vec) continue
    let a = accs.get(it.domain)
    if (!a) accs.set(it.domain, (a = new MeanAcc()))
    a.add(it.vec)
  }
  const out = new Map<string | null, Float32Array>()
  for (const [d, a] of accs) {
    const m = a.mean()
    if (m) out.set(d, m)
  }
  return out
}

export interface Centroid {
  folder: SuggestFolder
  /** Unit-length centroid of the members' centred vectors. */
  vec: Float32Array
  /** The mean of the folder's area that the vectors were centred on. */
  mean: Float32Array
}

/**
 * Unit-length mean of the members' centred vectors per folder with enough members. A member in another area than the folder is
 * ignored; a folder in an area without a usable mean (too few items) gets no centroid.
 */
export function folderCentroids(folders: readonly SuggestFolder[], items: readonly SuggestItem[], minMembers = MIN_FOLDER_MEMBERS, means: ReadonlyMap<string | null, Float32Array> = areaMeans(items)): Centroid[] {
  const out: Centroid[] = []
  for (const f of folders) {
    const mean = means.get(f.domain)
    if (!mean) continue
    const sum = new Float32Array(VEC_DIM)
    let n = 0
    for (const it of items) {
      if (it.folderId !== f.id || !it.vec || it.domain !== f.domain) continue
      const u = centred(it.vec, mean)
      for (let i = 0; i < VEC_DIM; i++) sum[i] += u[i]
      n++
    }
    if (n < minMembers) continue
    let norm = 0
    for (let i = 0; i < VEC_DIM; i++) norm += sum[i] * sum[i]
    if (!(norm > 0)) continue
    out.push({ folder: f, vec: normalise(sum), mean })
  }
  return out
}

/** The best folder in the item's own area, with its (centred) cosine score, if at least `min`. Ties go to the folder with the smaller id. */
export function bestFolder(item: SuggestItem, centroids: readonly Centroid[], min = PANEL_MATCH): { folder: SuggestFolder; score: number } | null {
  if (!item.vec || item.folderId) return null
  const cache = new Map<Float32Array, Float32Array>()
  let best: { folder: SuggestFolder; score: number } | null = null
  for (const c of centroids) {
    if (c.folder.domain !== item.domain) continue // never across protection areas
    let u = cache.get(c.mean)
    if (!u) cache.set(c.mean, (u = centred(item.vec, c.mean)))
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
