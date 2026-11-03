// Pure helpers of the embedding phase (AI plan E2b-1): mean vector, zero-shot tags, frame choice, and the rule that
// decides whether an item still needs embedding. No Electron, no files, no model.
import type { MediaAnalysis } from '../../shared/mediaIndex'
import { VOCABULARY_VERSION } from '../../shared/vocabulary'
import type { QVec } from '../library/vectors'
import { VEC_DIM } from '../library/vectors'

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
