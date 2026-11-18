/**
 * "Detect tempo" / "Key & chords" (NF-6) for one Library audio item, on request only. Decode, detection and persistence
 * are injected (production: `musicAnalysisLive.ts`, detection in a worker thread), so this file is testable with fakes.
 *
 * Storage rule (see `musicAnalysisStore.ts`): protected items' detections and corrections stay in the private in-memory
 * maps (cleared on lock) and are never persisted or put in the shared cache; only shared entries are handed to `persist`.
 */
import { MUSIC_MAX_SECONDS, type MusicDetection } from '../../shared/music/musicDetect'
import {
  clearPrivate, createMusicStore, effectiveMusic, loadShared, setCorrection, snapshotShared, storeDetection,
  storedCorrection, storedDetection, validateCorrection, type EffectiveMusic, type MusicSnapshot, type MusicStore
} from '../../shared/music/musicAnalysisStore'
import type { LoopSource } from './loopFind'

export interface MusicDeps {
  /** The item's source, or null: unknown id, a locked protected area, not audio. */
  lookup: (assetId: string) => Promise<LoopSource | null>
  /** Mono samples at `source.sampleRate`; at most `maxFrames` (throw when the file is longer). */
  decode: (source: LoopSource, maxFrames: number, signal?: AbortSignal) => Promise<Float32Array>
  /** Runs the detectors off the main thread. */
  detect: (samples: Float32Array, sampleRate: number, signal?: AbortSignal) => Promise<MusicDetection>
  /** Writes the shared snapshot (profile app file). Failures are reported, never thrown at the caller. */
  persist: (snapshot: MusicSnapshot) => Promise<void>
  /** Reads the last shared snapshot, or null (none, or the profile is locked). */
  restore: () => Promise<unknown>
}

export type MusicResult = { ok: true; music: EffectiveMusic } | { ok: false; error: string }

export interface MusicAnalyser {
  /** Stored result with the user's correction, no decode. Null when nothing is stored or the item is unavailable. */
  stored: (assetId: string) => Promise<EffectiveMusic | null>
  /** Stored result, or decode + detect + store. Concurrent requests for the same content share one job. */
  detect: (assetId: string, signal?: AbortSignal) => Promise<MusicResult>
  /** Sets the user's correction (null = reset to detected). Needs a stored detection. */
  correct: (assetId: string, correction: unknown) => Promise<MusicResult>
  clearPrivate: () => void
}

const UNAVAILABLE = 'This item is not available. If it is in a protected folder, unlock it first.'

export function createMusicAnalyser(deps: MusicDeps, store: MusicStore = createMusicStore()): MusicAnalyser {
  const valid = (s: LoopSource | null): s is LoopSource =>
    !!s && /^[0-9a-z:|._-]{1,200}$/i.test(s.contentHash) && Number.isInteger(s.sampleRate) && s.sampleRate >= 8000 && s.sampleRate <= 384000
  let restored: Promise<void> | null = null
  const ensureRestored = (): Promise<void> => {
    // Cache only a successful non-null restore. A null/failed restore (locked encrypted file)
    // must not stick: a later detect after unlock would otherwise persist a snapshot that
    // overwrites the saved shared detections (REVIEW-1.6.13 L3).
    if (!restored) {
      restored = deps.restore().then(
        (raw) => {
          if (raw) loadShared(store, raw)
          else restored = null
        },
        () => {
          restored = null
        }
      )
    }
    return restored
  }
  const save = async (s: LoopSource): Promise<void> => {
    if (s.protected) return
    try {
      await deps.persist(snapshotShared(store))
    } catch {
      // Kept in memory; the next change writes again (e.g. after unlock).
    }
  }
  const effective = (s: LoopSource): EffectiveMusic | null => {
    const d = storedDetection(store, s)
    return d ? effectiveMusic(d, storedCorrection(store, s)) : null
  }
  const running = new Map<string, Promise<MusicResult>>()

  return {
    async stored(id) {
      await ensureRestored()
      const s = await deps.lookup(id)
      return valid(s) ? effective(s) : null
    },
    async detect(id, signal) {
      await ensureRestored()
      const s = await deps.lookup(id)
      if (!valid(s)) return { ok: false, error: UNAVAILABLE }
      const had = effective(s)
      if (had) return { ok: true, music: had }
      const jobKey = `${s.protected ? 'p' : 's'}|${s.contentHash}|${s.sampleRate}`
      const inFlight = running.get(jobKey)
      if (inFlight) return inFlight
      const job = (async (): Promise<MusicResult> => {
        try {
          const samples = await deps.decode(s, MUSIC_MAX_SECONDS * s.sampleRate, signal)
          const d = await deps.detect(samples, s.sampleRate, signal)
          // A protected area locked while the job ran: drop the result rather than hold it in memory after the clear.
          if (s.protected && !valid(await deps.lookup(id))) return { ok: false, error: UNAVAILABLE }
          storeDetection(store, s, d, samples.length)
          await save(s)
          return { ok: true, music: effective(s)! }
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : 'The audio could not be analysed.' }
        } finally {
          running.delete(jobKey)
        }
      })()
      running.set(jobKey, job)
      return job
    },
    async correct(id, correction) {
      await ensureRestored()
      const s = await deps.lookup(id)
      if (!valid(s)) return { ok: false, error: UNAVAILABLE }
      if (!storedDetection(store, s)) return { ok: false, error: 'Analyse this item first.' }
      try {
        setCorrection(store, s, correction === null ? null : validateCorrection(correction))
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : 'The correction is not valid.' }
      }
      await save(s)
      return { ok: true, music: effective(s)! }
    },
    clearPrivate: () => clearPrivate(store)
  }
}
