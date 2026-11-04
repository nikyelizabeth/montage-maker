// Pure helpers of the embedding phase (AI plan E2b-1): mean vector, zero-shot tags, frame choice, and the rule that
// decides whether an item still needs embedding. No Electron, no files, no model.
import type { MediaAnalysis } from '../../shared/mediaIndex'
import { VOCABULARY_VERSION } from '../../shared/vocabulary'
import type { QVec } from '../library/vectors'
import { VEC_DIM, cosine } from '../library/vectors'

/** Two items whose first (mean) vectors are at least this similar are confirmed as near-duplicates. */
export const NEAR_DUP_COS = 0.92

/** CLIP's learned temperature: similarities are scaled by this before the softmax. */
export const LOGIT_SCALE = 100
export const MAX_TAGS = 5
/** A tag needs at least this share of the softmax mass over the vocabulary. */
export const MIN_TAG_PROB = 0.06
/** Frames embedded for one video (the mean vector is stored besides them). */
export const MAX_FRAMES = 5

export const modelKey = (e: { id: string; revision: string }): string => `${e.id}@${e.revision}#v${VOCABULARY_VERSION}`

/** Unit-length mean of unit vectors (the item's single vector for search). Empty input gives null. */
export function meanUnit(vs: ArrayLike<number>[]): Float32Array | null {
  if (!vs.length) return null
  const out = new Float32Array(VEC_DIM)
  for (const v of vs) for (let i = 0; i < VEC_DIM; i++) out[i] += v[i]
  let n = 0
  for (let i = 0; i < VEC_DIM; i++) n += out[i] * out[i]
  n = Math.sqrt(n)
  if (!(n > 0)) return null
  for (let i = 0; i < VEC_DIM; i++) out[i] /= n
  return out
}

export const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let s = 0
  for (let i = 0; i < VEC_DIM; i++) s += a[i] * b[i]
  return s
}

export interface VocabVec {
  word: string
  vec: Float32Array
}

/** Best-matching vocabulary words for an image vector: softmax over the whole list, then the top words above the floor. */
export function zeroShotTags(image: ArrayLike<number>, vocab: VocabVec[], o: { max?: number; min?: number } = {}): string[] {
  if (!vocab.length) return []
  const logits = vocab.map((w) => dot(image, w.vec) * LOGIT_SCALE)
  const top = Math.max(...logits)
  const exps = logits.map((l) => Math.exp(l - top))
  const sum = exps.reduce((a, b) => a + b, 0)
  return vocab
    .map((w, i) => ({ word: w.word, p: exps[i] / sum }))
    .filter((x) => x.p >= (o.min ?? MIN_TAG_PROB))
    .sort((a, b) => b.p - a.p || (a.word < b.word ? -1 : 1))
    .slice(0, o.max ?? MAX_TAGS)
    .map((x) => x.word)
}

/** Seconds to take frames at: evenly chosen from the analysis' keyframes, else the middle. Images: one frame, no seek (null). */
export function frameTimes(kind: string, duration: number | null | undefined, keyframes: number[] | undefined, max = MAX_FRAMES): (number | null)[] {
  if (kind === 'image') return [null]
  const d = duration && duration > 0 ? duration : 0
  const ks = (keyframes ?? []).filter((t) => Number.isFinite(t) && t >= 0 && (!d || t < d))
  if (!ks.length) return [d ? Math.round(d * 50) / 100 : 0]
  if (ks.length <= max) return ks
  const out: number[] = []
  for (let i = 0; i < max; i++) out.push(ks[Math.round((i * (ks.length - 1)) / (max - 1))])
  return [...new Set(out)]
}

/**
 * Refines hash-based near-duplicate groups (`groupNearDuplicates`) by meaning: inside each group, members whose mean
 * vectors are within `minCos` of each other (single linkage) stay together; a member that looks different is split off.
 * Members without a vector cannot be confirmed and are left out; a group with fewer than two embedded members is dropped.
 * Nothing is removed from the Library by this.
 */
export function refineNearDuplicates(groups: string[][], vectors: ReadonlyMap<string, QVec[]>, minCos = NEAR_DUP_COS): string[][] {
  const out: string[][] = []
  for (const g of groups) {
    const ids = g.filter((id) => vectors.get(id)?.length)
    const parent = ids.map((_, i) => i)
    const find = (i: number): number => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]]
      return i
    }
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) if (cosine(vectors.get(ids[i])![0], vectors.get(ids[j])![0]) >= minCos) parent[find(j)] = find(i)
    const parts = new Map<number, string[]>()
    ids.forEach((id, i) => parts.set(find(i), [...(parts.get(find(i)) ?? []), id]))
    for (const p of parts.values()) if (p.length > 1) out.push(p)
  }
  return out
}

/** A text-image cosine below this is noise for CLIP B/32 (matches are about 0.22-0.35, unrelated pairs about 0.10-0.18). */
export const MIN_SEARCH_COS = 0.2
/** Only items within this much of the best score are listed, so a weak query does not return the whole Library. */
export const SEARCH_BAND = 0.08
export const MAX_SEARCH_RESULTS = 60

/** Cosine of a unit float vector with a quantised one. */
function cosineQ(query: ArrayLike<number>, v: QVec): number {
  let d = 0
  let n = 0
  for (let i = 0; i < VEC_DIM; i++) {
    d += query[i] * v.q[i]
    n += v.q[i] * v.q[i]
  }
  return n ? d / Math.sqrt(n) : 0
}

/**
 * Items ranked by how well their best vector (mean or a video frame) matches the query vector, best first.
 * Keeps scores of at least `min` and within `band` of the best, at most `max`. Ties break by id (stable).
 */
export function rankByMeaning(
  query: ArrayLike<number>,
  items: Iterable<{ id: string; vecs: QVec[] }>,
  o: { min?: number; band?: number; max?: number } = {}
): { id: string; score: number }[] {
  const scored: { id: string; score: number }[] = []
  for (const it of items) {
    let best = -1
    for (const v of it.vecs) best = Math.max(best, cosineQ(query, v))
    if (best >= (o.min ?? MIN_SEARCH_COS)) scored.push({ id: it.id, score: best })
  }
  scored.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
  const top = scored[0]?.score ?? 0
  return scored.filter((x) => x.score >= top - (o.band ?? SEARCH_BAND)).slice(0, o.max ?? MAX_SEARCH_RESULTS)
}

/** The last few query vectors (most recent last). Kept in memory only; the owner drops it on lock, decoy and model change. */
export class QueryCache {
  private readonly m = new Map<string, Float32Array>()
  private readonly cap: number
  constructor(cap = 20) {
    this.cap = cap
  }
  get(key: string): Float32Array | undefined {
    const v = this.m.get(key)
    if (v) {
      this.m.delete(key)
      this.m.set(key, v)
    }
    return v
  }
  set(key: string, v: Float32Array): void {
    this.m.delete(key)
    this.m.set(key, v)
    while (this.m.size > this.cap) this.m.delete(this.m.keys().next().value as string)
  }
  clear(): void {
    this.m.forEach((v) => v.fill(0))
    this.m.clear()
  }
  get size(): number {
    return this.m.size
  }
}

/** Search words normalised for caching and embedding: control characters out, spaces collapsed, lower case, 120 chars. */
export const normaliseQuery = (t: string): string =>
  // eslint-disable-next-line no-control-regex
  t.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120)

/** Vector records that no longer belong to anything: no item with that id, or an item that has no embedding record. */
export function orphanVectorIds(assets: { id: string; analysis?: MediaAnalysis }[], vectors: ReadonlyMap<string, QVec[]>): string[] {
  const live = new Map(assets.map((a) => [a.id, a]))
  const out: string[] = []
  for (const id of vectors.keys()) {
    const a = live.get(id)
    if (!a || !a.analysis?.semantic || a.analysis.semantic.failed) out.push(id)
  }
  return out
}

/** The item's vectors if they were made by the current model version, else undefined (old-model vectors must not be searched). */
export function usableVectors(a: { id: string; analysis?: MediaAnalysis }, key: string, vectors: ReadonlyMap<string, QVec[]>): QVec[] | undefined {
  return a.analysis?.semantic?.model === key && !a.analysis.semantic.failed ? vectors.get(a.id) : undefined
}

/**
 * Whether an item should be embedded now: analysed without error, visual, and either never done, done by another
 * model/vocabulary version, done for another file state, or its vectors are missing.
 */
export function needsEmbedding(
  a: { kind: string; missing?: boolean; analysis?: MediaAnalysis; size: number; mtimeMs: number; version: number; id: string },
  key: string,
  vectors: ReadonlyMap<string, QVec[]> | undefined
): boolean {
  if (a.missing || a.kind === 'audio') return false
  const x = a.analysis
  if (!x || x.error || x.skipped) return false
  if (x.source !== `${a.size}|${Math.round(a.mtimeMs)}` || x.version !== a.version) return false
  const s = x.semantic
  if (!s || s.model !== key) return true
  if (s.failed) return false
  return !vectors?.has(a.id)
}
