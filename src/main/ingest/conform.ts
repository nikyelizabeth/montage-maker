/**
 * Offline-to-online conform — main side (CF-conform-b). Scans a folder of originals into `ConformCandidate[]` and applies a
 * `ConformPlan` to library assets as ONE transaction with an exact undo. The matching rules live in
 * `src/shared/ingest/conform.ts`; nothing here decides a match. Never deletes, moves or rewrites a source file.
 * Probe and hash are injected so the logic is testable without ffmpeg; `defaultConformDeps` wires the real ones.
 */
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Asset } from '../../shared/library'
import type { ConformCandidate, ConformOffline, ConformPlan } from '../../shared/ingest/conform'

export interface ConformProbe {
  reel?: string
  tcStart?: string
  fps?: number | null
  duration?: number | null
}

export interface ConformDeps {
  probe: (file: string, signal?: AbortSignal) => Promise<ConformProbe>
  hash: (file: string, signal?: AbortSignal) => Promise<string>
}

/** Real probe + hash (loaded lazily so tests that inject their own never pull in ffmpeg/electron). */
export async function defaultConformDeps(): Promise<ConformDeps> {
  const [{ probeMedia }, { hashFile }] = await Promise.all([import('../ffmpeg'), import('../library/copy')])
  return {
    probe: async (f, signal) => {
      const p = await probeMedia(f, signal)
      return { reel: p.reel, tcStart: p.tcStart, fps: p.fps, duration: p.duration }
    },
    hash: hashFile
  }
}

const MEDIA = /\.(mp4|mov|m4v|mkv|webm|avi|mxf|mts|m2ts|mpg|mpeg|wav|aif|aiff|flac|mp3|m4a|png|jpe?g|tiff?|webp)$/i
const MAX_FILES = 5000

/** Candidate originals in `folder` (recursive, bounded). An unreadable file stays listed with `exists: true` and no extras. */
export async function scanOriginals(folder: string, deps: ConformDeps, signal?: AbortSignal, profile?: string, stats?: { skippedFolders: number }): Promise<ConformCandidate[]> {
  const files: string[] = []
  const walk = async (dir: string): Promise<void> => {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => {
      if (stats) stats.skippedFolders += 1
      return []
    })
    for (const e of entries) {
      if (files.length >= MAX_FILES) return
      const full = path.join(dir, e.name)
      if (e.isDirectory()) await walk(full)
      else if (e.isFile() && MEDIA.test(e.name)) files.push(full)
    }
  }
  await walk(folder)
  const out: ConformCandidate[] = []
  for (const f of files) {
    if (signal?.aborted) throw new Error('Cancelled.')
    const st = await stat(f).catch(() => null)
    const c: ConformCandidate = { id: f, name: path.basename(f), path: f, exists: !!st, size: st?.size, profile }
    if (st) {
      c.sha256 = await deps.hash(f, signal).catch(() => undefined)
      const p = await deps.probe(f, signal).catch(() => null)
      if (p) {
        c.reel = p.reel
        c.tcStart = p.tcStart
        if (p.fps) c.fps = p.fps
        if (p.duration != null) c.durationSec = p.duration
      }
    }
    out.push(c)
  }
  return out
}

/** What the matcher needs to know about an offline library asset. */
export function offlineFromAsset(a: Asset, usedRange?: { inSec: number; outSec: number }, profile?: string): ConformOffline {
  return { id: a.id, name: a.originalName, sha256: a.sha256, reel: a.reel, tcStart: a.tcStart, fps: a.fps, durationSec: a.duration ?? undefined, usedRange, profile }
}

type Before = { asset: Asset; storage: Asset['storage']; version: number; missing: boolean | undefined; prep: Asset['prep']; prepError: string | undefined }

export interface ConformApplied {
  changed: string[]
  /** Restores every touched asset exactly; safe to call once. */
  undo: () => void
}

/**
 * Re-point matched reference assets at their originals. All-or-nothing: if any matched candidate is no longer on disk or
 * any target is not an editable reference asset, nothing changes. Assets are marked for re-preparation like a relink.
 */
export async function applyConform(assets: Asset[], plan: ConformPlan, candidates: ConformCandidate[]): Promise<ConformApplied> {
  const byAsset = new Map(assets.map((a) => [a.id, a]))
  const byCand = new Map(candidates.map((c) => [c.id, c]))
  const todo: Array<{ a: Asset; c: ConformCandidate }> = []
  for (const { offlineId, candidateId } of plan.apply) {
    const a = byAsset.get(offlineId)
    const c = byCand.get(candidateId)
    if (!a || !c) throw new Error(`Conform refused: ${offlineId} or its original is no longer available.`)
    if (a.storage.type !== 'reference') throw new Error(`Conform refused: ${a.originalName} is stored in the library, not a reference.`)
    if (!(await stat(c.path).then(() => true, () => false))) throw new Error(`Conform refused: ${c.name} is no longer on disk.`)
    todo.push({ a, c })
  }
  const before: Before[] = todo.map(({ a }) => ({ asset: a, storage: a.storage, version: a.version, missing: a.missing, prep: a.prep, prepError: a.prepError }))
  for (const { a, c } of todo) {
    a.storage = { type: 'reference', path: c.path }
    a.version += 1
    delete a.missing
    delete a.prepError
    a.prep = 'queued'
  }
  let undone = false
  return {
    changed: todo.map((t) => t.a.id),
    undo: () => {
      if (undone) return
      undone = true
      for (const b of before) {
        b.asset.storage = b.storage
        b.asset.version = b.version
        if (b.missing === undefined) delete b.asset.missing
        else b.asset.missing = b.missing
        if (b.prepError === undefined) delete b.asset.prepError
        else b.asset.prepError = b.prepError
        b.asset.prep = b.prep
      }
    }
  }
}
