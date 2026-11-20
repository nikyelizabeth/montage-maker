/**
 * "Detect tempo" / "Key & chords" (NF-6) for one Library audio item, on request only. Decode, detection and persistence
 * are injected (production: `musicAnalysisLive.ts`, detection in a worker thread), so this file is testable with fakes.
 *
 * Storage rule (see `musicAnalysisStore.ts`): protected items' detections and corrections stay in the private in-memory
 * maps (cleared on lock) and are never put in the shared cache or the shared snapshot; only shared entries are handed to
 * `persist`. A protected item's record is written only through `sealed` (encrypted with its area key) and read back from
 * there after a lock -> unlock or a restart.
 */
import { MUSIC_MAX_SECONDS, type MusicDetection } from '../../shared/music/musicDetect'
import {
  clearPrivate, createMusicStore, effectiveMusic, loadPrivateRecord, loadShared, privateRecord, setCorrection, snapshotShared,
  storeDetection, storedCorrection, storedDetection, validateCorrection, type EffectiveMusic, type MusicSnapshot, type MusicStore,
  type PrivateMusicRecord
} from '../../shared/music/musicAnalysisStore'
import type { LoopSource } from './loopFind'
import { planFitRequest, validateFitRequest, type FitRequest, type FitResult } from '../../shared/music/fitToLengthRequest'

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
  /**
   * Protected items' records sealed with their area key (`musicAnalysisSealed.ts`). `read` gives null while the area is
   * locked; `write` throws then. Absent: protected results stay in memory only until the next lock.
   */
  sealed?: {
    read: (assetId: string) => Promise<unknown>
    write: (assetId: string, record: PrivateMusicRecord) => Promise<void>
  }
}

export type MusicResult = { ok: true; music: EffectiveMusic } | { ok: false; error: string }

export interface MusicAnalyser {
  /** Stored result with the user's correction, no decode. Null when nothing is stored or the item is unavailable. */
  stored: (assetId: string) => Promise<EffectiveMusic | null>
  /** Stored result, or decode + detect + store. Concurrent requests for the same content share one job. */
  /** `opts.memoryOnly` (import-time only): a protected result this call starts is not sealed to disk. */
  detect: (assetId: string, signal?: AbortSignal, opts?: { memoryOnly?: boolean }) => Promise<MusicResult>
  /** Sets the user's correction (null = reset to detected). Needs a stored detection. */
  correct: (assetId: string, correction: unknown) => Promise<MusicResult>
  clearPrivate: () => void
  /**
   * R14-beats: queues a detection for an item that was just imported. One at a time, off the main thread (the injected
   * detector runs in a worker), failures ignored (the user can still press Analyse). A protected item's result stays in
   * memory only (never sealed to disk until the user changes it). Resolves when this item's turn is over.
   */
  analyseOnImport: (assetId: string) => Promise<void>
  /**
   * R14 "Fit to length": plans that fit the item (or part of it) to a target length, from its analysis (detected first
   * when none is stored) and its decoded samples (bar levels). Nothing is stored or written: plans are positions only.
   */
  fit: (assetId: string, request: unknown, signal?: AbortSignal) => Promise<FitResult>
}

/** Items waiting for an import-time detection; further imports beyond this are skipped (the user can press Analyse). */
export const IMPORT_QUEUE_MAX = 500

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
  const save = async (id: string, s: LoopSource, memoryOnly = false): Promise<void> => {
    try {
      if (!s.protected) return await deps.persist(snapshotShared(store))
      if (memoryOnly) return
      const rec = privateRecord(store, s)
      if (rec && deps.sealed) await deps.sealed.write(id, rec)
    } catch {
      // Kept in memory; the next change writes again (e.g. after unlock).
    }
  }
  /** A protected item not in memory (first use, or after a lock): load its sealed record while the area is unlocked. */
  const unseal = async (id: string, s: LoopSource): Promise<void> => {
    if (!s.protected || !deps.sealed || storedDetection(store, s)) return
    const raw = await deps.sealed.read(id).catch(() => null)
    // Locked while reading: the lock already cleared memory, so do not put the record back.
    if (raw && valid(await deps.lookup(id))) loadPrivateRecord(store, s, raw)
  }
  const effective = (s: LoopSource): EffectiveMusic | null => {
    const d = storedDetection(store, s)
    return d ? effectiveMusic(d, storedCorrection(store, s)) : null
  }
  const running = new Map<string, Promise<MusicResult>>()
  const memoryOnlyJobs = new Set<string>()
  let importQueue: Promise<void> = Promise.resolve()
  let queued = 0

  const api: MusicAnalyser = {
    async stored(id) {
      await ensureRestored()
      const s = await deps.lookup(id)
      if (!valid(s)) return null
      await unseal(id, s)
      return effective(s)
    },
    async detect(id, signal, opts) {
      await ensureRestored()
      const s = await deps.lookup(id)
      if (!valid(s)) return { ok: false, error: UNAVAILABLE }
      await unseal(id, s)
      const had = effective(s)
      // An outdated detection (no onsets / bar starts) is detected again; the correction stays (M2).
      if (had && !had.outdated) return { ok: true, music: had }
      const jobKey = `${s.protected ? 'p' : 's'}|${s.contentHash}|${s.sampleRate}`
      const inFlight = running.get(jobKey)
      if (inFlight) return inFlight
      // L6: only a job the import itself starts is kept in memory only; joining a user's Analyse never marks it.
      if (opts?.memoryOnly && s.protected) memoryOnlyJobs.add(jobKey)
      const job = (async (): Promise<MusicResult> => {
        try {
          const samples = await deps.decode(s, MUSIC_MAX_SECONDS * s.sampleRate, signal)
          const d = await deps.detect(samples, s.sampleRate, signal)
          // A protected area locked while the job ran: drop the result rather than hold it in memory after the clear.
          if (s.protected && !valid(await deps.lookup(id))) return { ok: false, error: UNAVAILABLE }
          storeDetection(store, s, d, samples.length)
          await save(id, s, memoryOnlyJobs.has(jobKey))
          return { ok: true, music: effective(s)! }
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : 'The audio could not be analysed.' }
        } finally {
          running.delete(jobKey)
          memoryOnlyJobs.delete(jobKey)
        }
      })()
      running.set(jobKey, job)
      return job
    },
    async correct(id, correction) {
      await ensureRestored()
      const s = await deps.lookup(id)
      if (!valid(s)) return { ok: false, error: UNAVAILABLE }
      await unseal(id, s)
      if (!storedDetection(store, s)) return { ok: false, error: 'Analyse this item first.' }
      try {
        setCorrection(store, s, correction === null ? null : validateCorrection(correction))
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : 'The correction is not valid.' }
      }
      await save(id, s)
      return { ok: true, music: effective(s)! }
    },
    clearPrivate: () => clearPrivate(store),
    analyseOnImport(id) {
      if (queued >= IMPORT_QUEUE_MAX) return Promise.resolve()
      queued++
      const turn = importQueue.then(async () => {
        try {
          // A protected item's result is kept in memory only, but only when this call starts the job (L6).
          await api.detect(id, undefined, { memoryOnly: true })
        } catch {
          // Ignored: Analyse stays available.
        } finally {
          queued--
        }
      })
      importQueue = turn
      return turn
    },
    async fit(id, request, signal) {
      let req: FitRequest
      try {
        req = validateFitRequest(request)
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : 'The request is not valid.' }
      }
      const r = await api.detect(id, signal)
      if (!r.ok) return r
      const s = await deps.lookup(id)
      if (!valid(s)) return { ok: false, error: UNAVAILABLE }
      try {
        const samples = await deps.decode(s, MUSIC_MAX_SECONDS * s.sampleRate, signal)
        if (s.protected && !valid(await deps.lookup(id))) return { ok: false, error: UNAVAILABLE }
        return planFitRequest(r.music, samples, req)
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : 'The audio could not be read.' }
      }
    }
  }
  return api
}
