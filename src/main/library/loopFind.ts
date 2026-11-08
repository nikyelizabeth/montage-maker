/**
 * "Find loop" (DAW-D13c3 cp1): on request only, decode one Library item to mono in memory, run `analyseAndStoreLoop` and keep
 * the result in the analysis caches. Protected items go to the `private` map only (see `analysisStorage`); both maps live in
 * memory, so nothing derived from protected media is written to disk or to a shared cache. `clearPrivate` runs on lock.
 * The decode itself is injected (production: FFmpeg through the existing media path), so this file is testable with a fake.
 */
import { analyseAndStoreLoop, storedLoop, type AnalysisCaches, type LoopRegion } from '../../shared/music/sampleSlices'

/** Longest sample analysed; a longer file is refused rather than held in memory (60 s at 48 kHz mono = 11.5 MB of float32). */
export const LOOP_MAX_SECONDS = 60

export interface LoopSource {
  /** Where the bytes come from (opaque to this file). */
  ref: string
  /** Lowercase hex SHA-256 of the content, or any stable content key when no hash exists yet. */
  contentHash: string
  sampleRate: number
  protected: boolean
}

export interface LoopDeps {
  /** The item's source, or null: unknown id, a locked protected area, not audio. */
  lookup: (assetId: string) => Promise<LoopSource | null>
  /** Mono samples at `source.sampleRate`; at most `maxFrames` (throw when the file is longer). */
  decode: (source: LoopSource, maxFrames: number, signal?: AbortSignal) => Promise<ArrayLike<number>>
}

export type LoopResult = { ok: true; loop: LoopRegion | null; sampleRate: number } | { ok: false; error: string }

export interface LoopFinder {
  /** Stored loop only: no decode. Null when none is stored or the item is unavailable. */
  stored: (assetId: string) => Promise<{ loop: LoopRegion; sampleRate: number } | null>
  find: (assetId: string, signal?: AbortSignal) => Promise<LoopResult>
  clearPrivate: () => void
}

export function createLoopFinder(deps: LoopDeps, caches: AnalysisCaches = { shared: new Map(), private: new Map() }): LoopFinder {
  const valid = (s: LoopSource | null): s is LoopSource =>
    !!s && /^[0-9a-z:|._-]{1,200}$/i.test(s.contentHash) && Number.isInteger(s.sampleRate) && s.sampleRate >= 8000 && s.sampleRate <= 384000
  return {
    async stored(id) {
      const s = await deps.lookup(id)
      if (!valid(s)) return null
      const loop = storedLoop(caches, s)
      return loop ? { loop, sampleRate: s.sampleRate } : null
    },
    async find(id, signal) {
      const s = await deps.lookup(id)
      if (!valid(s)) return { ok: false, error: 'This item is not available. If it is in a protected folder, unlock it first.' }
      const had = storedLoop(caches, s)
      if (had) return { ok: true, loop: had, sampleRate: s.sampleRate }
      try {
        const samples = await deps.decode(s, LOOP_MAX_SECONDS * s.sampleRate, signal)
        return { ok: true, loop: analyseAndStoreLoop(caches, s, samples), sampleRate: s.sampleRate }
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : 'The loop could not be analysed.' }
      }
    },
    clearPrivate: () => caches.private.clear()
  }
}
