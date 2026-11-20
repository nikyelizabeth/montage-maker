import { spawn } from 'node:child_process'
import type { Asset, DomainIndex } from '../../shared/library'
import type { SemanticInfo } from '../../shared/mediaIndex'
import { VOCABULARY, promptFor } from '../../shared/vocabulary'
import { resolveBuildProfile, type BuildProfileId } from '../../shared/exportFormats'
import type { DomainKey } from '../chunked'
import { STILL_PNG_PIPE } from '../encoderArgs'
import { FFMPEG } from '../ffmpeg'
import { deliverKeys, keyStdio, mmencUsable, type MmencLease } from '../mmencInput'
import { EmbedServiceError } from '../index/embedService'
import { MAX_FRAMES, QueryCache, frameTimes, meanUnit, modelKey, needsEmbedding, normaliseQuery, orphanVectorIds, rankByMeaning, usableVectors, zeroShotTags, type VocabVec } from '../index/semantic'
import { Sf4ResultCache, buildSf4IndexEntry, sf4IndexTerms, type Sf4IndexEntry } from '../index/sf4Index'
import { sf4AnalyserReports, type Sf4AnalyserReport } from '../../shared/mediaIndex'
import { localArgs } from '../protectedPaths'
import { scheduler } from '../scheduler'
import { indexGuard } from './commit'
import type { LibraryStore } from './store'
import { MAX_VECTORS_PER_ITEM, quantise, type QVec, type VecSet } from './vectors'

/**
 * Model-based indexing of one Library item (AI plan E2b-1), the phase after Tier 1 analysis in the preparation loop.
 * Frames are cut by FFmpeg (protected files through the same local-args route as analysis), embedded by the index
 * worker, and the result - the item's vectors and its zero-shot tags - is written in ONE `indexGuard.commit`, so it
 * lands only if the area is still unlocked and the item unchanged, and either both parts land or neither.
 */

const MAX_FRAME_BYTES = 12_000_000
const LIMIT_MS = 5 * 60_000

/** The part of the embedding service this phase uses (the real service or a fake in tests). */
export interface EmbedApi {
  embedImage(bytes: Uint8Array): Promise<Float32Array>
  embedText(text: string): Promise<Float32Array>
}

export interface EmbedderDeps {
  api: EmbedApi
  /** Model id + revision of the installed search model, or null when this build has none. */
  model: () => { id: string; revision: string } | null
  /** Whether Smart indexing is on for this profile (and allowed). */
  enabled: () => boolean
  /** The readable path of an item (decrypting route for protected ones), '' when there is none. */
  src: (s: LibraryStore, a: Asset) => string
  /** Whether a protected area is unlocked now. */
  isUnlocked: (domain: string) => boolean
  /** The area key, or null when locked. */
  keyFor: (domain: string) => DomainKey | null
  /** Cuts one frame (JPEG, or PNG in public-safe builds); replaced in tests. */
  frame?: (file: string, kind: Asset['kind'], at: number | null, signal: AbortSignal) => Promise<Uint8Array>
}

/**
 * FFmpeg arguments for one frame on stdout, shortest side about 448 px (exported for tests): JPEG in private builds,
 * PNG in public-safe ones (no mjpeg encoder there; the embedding service decodes either with sharp).
 */
export function frameArgs(file: string, kind: Asset['kind'], at: number | null, profile: BuildProfileId = resolveBuildProfile()): string[] {
  const scale = ['-an', '-frames:v', '1', '-vf', "scale='if(gt(iw,ih),-2,448)':'if(gt(iw,ih),448,-2)'"]
  const out = profile === 'public-safe' ? [...scale, ...STILL_PNG_PIPE] : [...scale, '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '3', 'pipe:1']
  const seek = kind !== 'image' && at !== null && at > 0 ? ['-ss', at.toFixed(2)] : []
  return ['-nostdin', '-hide_banner', '-loglevel', 'error', ...seek, '-i', file, ...out]
}

function runFrame(args: string[], signal: AbortSignal, keys: MmencLease[] = []): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Error('cancelled'))
    const proc = spawn(FFMPEG, args, { windowsHide: true, stdio: keyStdio(['ignore', 'pipe', 'pipe'], keys) })
    deliverKeys(proc, keys)
    const chunks: Buffer[] = []
    let bytes = 0
    let log = ''
    proc.stdout!.on('data', (c: Buffer) => {
      bytes += c.length
      if (bytes <= MAX_FRAME_BYTES) chunks.push(c)
    })
    proc.stderr!.on('data', (c: Buffer) => {
      if (log.length < 4000) log += c.toString()
    })
    const kill = (): void => void proc.kill('SIGKILL')
    signal.addEventListener('abort', kill, { once: true })
    proc.on('error', reject)
    proc.on('close', (code) => {
      signal.removeEventListener('abort', kill)
      if (signal.aborted) reject(new Error('cancelled'))
      else if (code !== 0 || !bytes || bytes > MAX_FRAME_BYTES) reject(new Error(`ffmpeg could not read a frame (${code})`))
      else resolve(new Uint8Array(Buffer.concat(chunks)))
    })
  })
}

async function cutFrame(file: string, kind: Asset['kind'], at: number | null, signal: AbortSignal): Promise<Uint8Array> {
  const local = await localArgs(frameArgs(file, kind, at), signal, { mmenc: await mmencUsable(FFMPEG) })
  try {
    return await runFrame(local.args, signal, local.mmenc)
  } finally {
    local.release()
  }
}

export class Embedder {
  private vocab: { key: string; vecs: VocabVec[] } | null = null
  private readonly d: EmbedderDeps
  private readonly pruned = new WeakSet<VecSet>()
  private readonly queries = new QueryCache(20)
  private queriesKey: string | null = null
  /** SF-4 attribute/semantic result cache; cleared with queries on lock. */
  private readonly sf4 = new Sf4ResultCache()

  constructor(deps: EmbedderDeps) {
    this.d = deps
  }

  get active(): boolean {
    return this.d.enabled() && this.d.model() !== null
  }

  /** Honest SF-4 analyser availability from the shared analysis-cache (reserved packs stay unavailable). */
  analyserReports(): Sf4AnalyserReport[] {
    const r = sf4AnalyserReports()
    this.sf4.setReports(r)
    return r
  }

  /** SF-4 index entry for one asset (CLIP tags + Tier-1 colour/motion/scenes + user face groups; no invented OCR/objects). */
  indexEntry(a: Asset): Sf4IndexEntry {
    return buildSf4IndexEntry(a.id, a.analysis)
  }

  /** Flattened SF-4 index terms for one asset (for attribute search / explain). */
  indexTerms(a: Asset): string {
    return sf4IndexTerms(this.indexEntry(a))
  }

  private key(): string | null {
    const m = this.d.model()
    return m ? modelKey(m) : null
  }

  /** The open vectors of a domain, loading them first. A locked area gives null. */
  private async vectorsFor(s: LibraryStore, domain: string | null): Promise<VecSet | null> {
    const open = s.vectors(domain)
    if (open) return open
    if (domain && !this.d.isUnlocked(domain)) return null
    try {
      return (await s.loadVectors(domain, this.d.keyFor)).vectors
    } catch {
      return null // locked while loading
    }
  }

  /**
   * Drops vector records that belong to nothing (item gone, or no embedding record on the item) once per loaded set,
   * and rewrites the file. A failed or locked write only leaves the file as it was; the next start prunes again.
   */
  private async prune(s: LibraryStore, ix: DomainIndex, set: VecSet): Promise<void> {
    if (this.pruned.has(set)) return
    this.pruned.add(set)
    const orphans = orphanVectorIds(ix.assets, set)
    if (!orphans.length || s.vectors(ix.domain) !== set) return
    s.dropVectors(ix.domain, orphans)
    await s.saveVectors(ix.domain, this.d.keyFor).catch(() => {})
  }

  /** The next analysed item that has no current embedding. Locked areas and (when off) protected ones are skipped. */
  async pick(s: LibraryStore, o: { indexProtected?: boolean } = {}): Promise<{ ix: DomainIndex; a: Asset } | null> {
    const key = this.key()
    if (!key || !this.d.enabled()) return null
    for (const ix of s.openIndexes()) {
      if (ix.domain && (o.indexProtected === false || !this.d.isUnlocked(ix.domain))) continue
      const set = await this.vectorsFor(s, ix.domain)
      if (!set) continue
      await this.prune(s, ix, set)
      for (const a of ix.assets) if (a.prep === 'ready' && needsEmbedding(a, key, set)) return { ix, a }
    }
    return null
  }

  /** Text vectors of the vocabulary for this model version, made once and kept (a cancel keeps what is done). */
  private async vocabulary(key: string, signal: AbortSignal): Promise<VocabVec[]> {
    if (this.vocab?.key !== key) this.vocab = { key, vecs: [] }
    const v = this.vocab
    while (v.vecs.length < VOCABULARY.length) {
      if (signal.aborted) throw new Error('cancelled')
      const word = VOCABULARY[v.vecs.length]
      v.vecs.push({ word, vec: await this.d.api.embedText(promptFor(word)) })
    }
    return v.vecs
  }

  /**
   * Embeds one item and commits vectors + tags together. 'stopped': cancelled, locked, or the model is unavailable
   * (the loop ends this run); 'changed': the item changed while working (picked again later).
   */
  async embedAsset(s: LibraryStore, ix: DomainIndex, a: Asset, signal: AbortSignal): Promise<'done' | 'stopped' | 'changed'> {
    const key = this.key()
    const file = this.d.src(s, a)
    const unlocked = (): boolean => !ix.domain || this.d.isUnlocked(ix.domain)
    if (!key || !file || !unlocked() || !a.analysis) return 'stopped'
    const set = await this.vectorsFor(s, ix.domain)
    if (!set) return 'stopped'
    const ticket = indexGuard.begin(a.id)
    const analysis = a.analysis
    const both = AbortSignal.any([signal, AbortSignal.timeout(LIMIT_MS)])
    const commit = (apply: () => void): boolean => !signal.aborted && indexGuard.commit(ticket, () => unlocked() && ix.assets.includes(a) && s.vectors(ix.domain) === set && a.analysis === analysis, apply)
    try {
      const vocab = await this.vocabulary(key, signal)
      const frames = frameTimes(a.kind, a.duration, analysis.keyframes, MAX_FRAMES)
      const cut = this.d.frame ?? cutFrame
      const vecs: Float32Array[] = []
      await scheduler.run(
        { lane: 'index', priority: 'background', threads: 1, memMB: 150 },
        async () => {
          for (const at of frames) {
            if (both.aborted) throw new Error('cancelled')
            try {
              vecs.push(await this.d.api.embedImage(await cut(file, a.kind, at, both)))
            } catch (err) {
              // The model being gone ends the run; one unreadable frame only skips that frame.
              if (both.aborted || err instanceof EmbedServiceError) throw err
            }
          }
        },
        both
      )
      if (signal.aborted || !unlocked()) return 'stopped'
      if (!indexGuard.valid(ticket)) return 'changed'
      const mean = meanUnit(vecs)
      const at = new Date().toISOString()
      if (!mean) {
        // Nothing could be read: recorded once so it is not retried until the model changes.
        return commit(() => void (a.analysis = { ...analysis, semantic: { model: key, at, tags: [], failed: true } satisfies SemanticInfo })) ? 'done' : 'changed'
      }
      const q = [mean, ...vecs].slice(0, MAX_VECTORS_PER_ITEM).map((v) => quantise(v))
      const semantic: SemanticInfo = { model: key, at, tags: zeroShotTags(mean, vocab) }
      return commit(() => {
        set.set(a.id, q)
        a.analysis = { ...analysis, semantic }
      })
        ? 'done'
        : 'changed'
    } catch {
      // Cancelled, locked, or the model is not available: nothing is written; the loop ends this run.
      return 'stopped'
    }
  }

  /** Forgets remembered query vectors and SF-4 result cache (lock, decoy, profile switch). */
  dropQueries(): void {
    this.queries.clear()
    this.sf4.clear()
  }

  /**
   * Item ids ranked by meaning for the search words, best first. Only open (unlocked) areas count; a locked area
   * has no vectors in memory and is never loaded here. Empty when search by meaning is off or not available.
   * Also records SF-4 analyser honesty for the session (cleared by `dropQueries` on lock).
   */
  async search(s: LibraryStore, text: string): Promise<string[]> {
    const key = this.key()
    const q = normaliseQuery(text)
    if (!key || !q || !this.d.enabled()) {
      this.sf4.clear()
      return []
    }
    if (this.queriesKey !== key) {
      this.queries.clear()
      this.sf4.clear()
      this.queriesKey = key
    }
    this.sf4.setReports(sf4AnalyserReports())
    let vec = this.queries.get(q)
    if (!vec) {
      try {
        vec = await this.d.api.embedText(promptFor(q))
      } catch {
        return []
      }
      // Locked or switched while the model worked: remember nothing and answer nothing.
      if (!this.d.enabled()) {
        this.sf4.clear()
        return []
      }
      this.queries.set(q, vec)
    }
    const items: { id: string; vecs: QVec[] }[] = []
    for (const ix of s.openIndexes()) {
      if (ix.domain && !this.d.isUnlocked(ix.domain)) continue
      const set = s.vectors(ix.domain)
      if (!set) continue
      for (const a of ix.assets) {
        if (a.missing) continue
        const vecs = usableVectors(a, key, set)
        if (vecs?.length) items.push({ id: a.id, vecs })
      }
    }
    const ids = rankByMeaning(vec, items).map((x) => x.id)
    this.sf4.set(q, ids)
    return ids
  }

  /** Last SF-4 analyser reports from search / analyserReports, or null after lock clear. */
  lastAnalyserReports(): Sf4AnalyserReport[] | null {
    return this.sf4.getReports()
  }

  /** Writes the vector files of these domains (those still open). Called with the index flush; a lock in between skips. */
  async save(s: LibraryStore, domains: Iterable<string | null>): Promise<void> {
    for (const d of new Set(domains)) {
      if (!s.vectors(d)) continue
      await s.saveVectors(d, this.d.keyFor).catch(() => {})
    }
  }
}
