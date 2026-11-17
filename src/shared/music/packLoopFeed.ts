/**
 * Map installed optional sound-pack files into Loop browser rows (REACH-03).
 * Pure: no I/O. Main resolves absolute paths under the sound-library root; the host merges with Library audio.
 */

import type { LoopEntry } from './loopBrowser'
import type { SoundPackFileEntry, SoundPackInstallRecord } from './soundPacks'

/** Audio extensions accepted as loop rows (lowercase, with dot). */
export const PACK_LOOP_AUDIO_EXTS = ['.wav', '.wave', '.aif', '.aiff', '.flac', '.ogg', '.mp3', '.m4a'] as const

const normPathKey = (p: string): string => p.replace(/\\/g, '/').toLowerCase()

export function isPackLoopAudioPath(relPath: string): boolean {
  const n = relPath.replace(/\\/g, '/').toLowerCase()
  const base = n.split('/').pop() ?? ''
  const dot = base.lastIndexOf('.')
  if (dot < 0) return false
  const ext = base.slice(dot)
  return (PACK_LOOP_AUDIO_EXTS as readonly string[]).includes(ext)
}

/** Stable LoopEntry id for a pack-relative file (never collides with Library asset ids). */
export function packLoopEntryId(packId: string, relPath: string): string {
  return `pack:${packId}:${relPath.replace(/\\/g, '/')}`
}

export type PackLoopFileInput = Pick<SoundPackFileEntry, 'path' | 'licenceId'> & {
  /** Optional display title; defaults to the file basename. */
  title?: string
}

/**
 * Build LoopEntry rows from an install record + absolute pack directory.
 * `src` must already be confined by the caller (main joins root/packs/<id>/ + safe relative path).
 */
export function loopsFromPackInstall(
  packId: string,
  packDirAbs: string,
  files: readonly PackLoopFileInput[],
  opts?: { tags?: readonly string[]; join?: (dir: string, ...parts: string[]) => string }
): LoopEntry[] {
  const join = opts?.join ?? ((dir: string, ...parts: string[]) => [dir, ...parts].join('/'))
  const baseTags = [...(opts?.tags ?? []), 'pack', packId]
  const out: LoopEntry[] = []
  for (const f of files) {
    if (!isPackLoopAudioPath(f.path)) continue
    const rel = f.path.replace(/\\/g, '/')
    const parts = rel.split('/').filter(Boolean)
    if (parts.some((p) => p === '..' || p === '.')) continue
    const title = f.title?.trim() || parts[parts.length - 1] || rel
    out.push({
      id: packLoopEntryId(packId, rel),
      title,
      src: join(packDirAbs, ...parts),
      tags: baseTags,
      packId,
      licenceId: f.licenceId
    })
  }
  return out
}

/** Convenience from a full install record. */
export function loopsFromInstallRecord(
  record: Pick<SoundPackInstallRecord, 'id' | 'files'>,
  packDirAbs: string,
  opts?: { tags?: readonly string[]; join?: (dir: string, ...parts: string[]) => string }
): LoopEntry[] {
  return loopsFromPackInstall(record.id, packDirAbs, record.files, opts)
}

/**
 * Merge Library + pack catalogues. Later rows with the same normalized `src` are skipped.
 * Prefer Library order first so open-project assets win over pack duplicates.
 */
export function mergeLoopCatalogues(...groups: readonly (readonly LoopEntry[])[]): LoopEntry[] {
  const seen = new Set<string>()
  const out: LoopEntry[] = []
  for (const group of groups) {
    for (const L of group) {
      if (!L.src) continue
      const key = normPathKey(L.src)
      if (seen.has(key)) continue
      seen.add(key)
      out.push(L)
    }
  }
  return out
}
