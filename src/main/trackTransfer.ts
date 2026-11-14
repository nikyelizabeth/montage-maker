/**
 * Track import / export I/O (Labs, 1.6.13 work-ahead).
 *
 * Main-process only: read a source project's music section (refusing locked
 * protected projects) and copy music-source media for a transfer bundle.
 * Encrypted / protected audio is copied as ciphertext only — never decrypted
 * to a plaintext temp. IPC registration is a later wire task.
 */
import { copyFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import {
  musicSectionFromProject,
  parseTrackTransferBundle,
  type MediaCopyMode,
  type MediaCopyPlanItem,
  type TrackTransferBundle
} from '../shared/music/trackTransfer'
import type { MusicSection } from '../shared/music/model'
import { ProjectLockedError, isProtectedEnvelope } from './projectFile'
import { readProject } from './projects'
import { isProtectedPath } from '../shared/library'
import { readProjectFile } from './storage'

export interface ReadSourceMusicOk {
  ok: true
  section: MusicSection
  /** True when the file uses a project password envelope. */
  protected: boolean
  /** Project domain id when protected; null otherwise. */
  protectionId: string | null
}

export interface ReadSourceMusicErr {
  ok: false
  reason: string
  /** True when the caller must unlock with the project password. */
  needsUnlock?: boolean
}

export type ReadSourceMusicResult = ReadSourceMusicOk | ReadSourceMusicErr

/**
 * Read the music section of a project file. Protected projects must already be
 * unlocked in this session (same rule as opening the project).
 */
export async function readSourceProjectMusic(file: string): Promise<ReadSourceMusicResult> {
  if (typeof file !== 'string' || file.length < 1 || file.length > 4096) {
    return { ok: false, reason: 'project path is invalid' }
  }
  try {
    // Peek the envelope first so we can return a clear unlock hint without throwing through layers.
    const rawPeek = await readProjectFile(file)
    if (isProtectedEnvelope(rawPeek)) {
      try {
        const read = await readProject(file)
        const music = musicSectionFromProject(read.value)
        if (!music.ok) return { ok: false, reason: music.reason }
        return {
          ok: true,
          section: music.section,
          protected: true,
          protectionId: read.protection?.id ?? rawPeek.record.id
        }
      } catch (err) {
        if (err instanceof ProjectLockedError) {
          return {
            ok: false,
            reason: 'This project has its own password. Unlock it to import tracks.',
            needsUnlock: true
          }
        }
        throw err
      }
    }
    const read = await readProject(file)
    const music = musicSectionFromProject(read.value)
    if (!music.ok) return { ok: false, reason: music.reason }
    return { ok: true, section: music.section, protected: false, protectionId: null }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not read the project'
    return { ok: false, reason: msg }
  }
}

export interface MediaCopyResultItem {
  sourceId: string
  destSourceId: string
  /** Absolute path or unchanged reference written into the destination MusicSource.ref. */
  ref: string
  copyMode: MediaCopyMode
  ok: boolean
  reason?: string
}

export interface ExecuteMediaCopyResult {
  copied: MediaCopyResultItem[]
  failed: MediaCopyResultItem[]
}

function resolveCopyMode(item: MediaCopyPlanItem): MediaCopyMode {
  if (item.copyMode === 'reference' || item.ref.startsWith('mmlib:')) return 'reference'
  if (item.copyMode === 'ciphertext' || isProtectedPath(item.ref) || /\.mmenc$/i.test(item.ref)) return 'ciphertext'
  return 'plain'
}

/**
 * Copy music-source files for an import. Ciphertext sources are byte-copied (no
 * decrypt). Plain sources are byte-copied. Library refs are left unchanged.
 * `destDir` must be a directory the destination project owns (caller creates it).
 */
export async function executeMediaCopy(
  plan: readonly MediaCopyPlanItem[],
  destDir: string
): Promise<ExecuteMediaCopyResult> {
  const copied: MediaCopyResultItem[] = []
  const failed: MediaCopyResultItem[] = []
  if (typeof destDir !== 'string' || destDir.length < 1) {
    return {
      copied,
      failed: plan.map((p) => ({
        sourceId: p.sourceId,
        destSourceId: p.destSourceId,
        ref: p.ref,
        copyMode: p.copyMode,
        ok: false,
        reason: 'destination folder is invalid'
      }))
    }
  }
  await mkdir(destDir, { recursive: true })

  for (const item of plan) {
    const mode = resolveCopyMode(item)
    if (mode === 'reference') {
      copied.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: item.ref,
        copyMode: 'reference',
        ok: true
      })
      continue
    }
    try {
      const base = path.basename(item.ref)
      // Keep .mmenc suffix so the destination still treats the file as sealed.
      const destName = `${item.destSourceId}-${base}`
      const destPath = path.join(destDir, destName)
      // Byte copy only — never decryptVerified / plaintext staging.
      await copyFile(item.ref, destPath)
      copied.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: destPath,
        copyMode: mode,
        ok: true
      })
    } catch (err) {
      failed.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: item.ref,
        copyMode: mode,
        ok: false,
        reason: err instanceof Error ? err.message : 'copy failed'
      })
    }
  }
  return { copied, failed }
}

/**
 * Apply successful copy results onto a remapped bundle's sources (updates `ref`).
 * Pure-ish: returns a new bundle object; does not touch disk.
 */
export function applyCopiedRefs(
  bundle: TrackTransferBundle,
  copied: readonly MediaCopyResultItem[]
): TrackTransferBundle {
  const parsed = parseTrackTransferBundle(bundle)
  if (!parsed.ok) return bundle
  const byDest = new Map(copied.filter((c) => c.ok).map((c) => [c.destSourceId, c.ref]))
  return {
    ...bundle,
    sources: bundle.sources.map((s) => {
      const ref = byDest.get(s.id)
      return ref !== undefined ? { ...s, ref } : s
    }),
    mediaCopy: bundle.mediaCopy.map((m) => {
      const ref = byDest.get(m.destSourceId)
      return ref !== undefined ? { ...m, ref } : m
    })
  }
}

/** Documented IPC channel names for the wire follow-up (not registered here). */
export const TRACK_TRANSFER_IPC = {
  readBundle: 'music:track:readSource',
  copyMedia: 'music:track:copyMedia'
} as const
