import { mediaDuplicateGroups, sizeCandidates, type DupItem, type MediaDupGroup } from '../shared/mediaDuplicates'

/** What the scan needs from the outside, so it can be tested without files or the Library. */
export interface DupScanDeps {
  /** Size and modification time of a plain file, or null when it can't be read. */
  stat(path: string): Promise<{ size: number; mtime: number } | null>
  /** A hash recorded earlier for this file at this size and time (never for protected items). */
  cachedHash(path: string, size: number, mtime: number): Promise<string | undefined>
  /** Records a computed hash for next time. */
  saveHash(path: string, size: number, mtime: number, hash: string): Promise<void>
  /** Streams the file through SHA-256. */
  hash(path: string, signal: AbortSignal, onBytes: (n: number) => void): Promise<string>
  /** The Library's existing hash for a protected item; undefined while its area is locked or none is recorded. */
  libraryHash(assetId: string): string | undefined
}

export interface DupScanInput extends DupItem {}

/**
 * Finds exact duplicates among a project's media entries. Plain files are compared by path, Library id, and
 * size + SHA-256 (only same-size files are hashed, one at a time, reusing recorded hashes). Protected items
 * are compared only by the Library's own hash and are never hashed or recorded here.
 * A cancelled scan returns an empty list.
 */
export async function scanMediaDuplicates(
  input: DupScanInput[],
  deps: DupScanDeps,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void = () => {}
): Promise<MediaDupGroup[]> {
  const stats = new Map<string, { size: number; mtime: number }>()
  const items: DupItem[] = []
  for (const it of input) {
    if (signal.aborted) return []
    if (it.protected) {
      items.push({ ...it })
      continue
    }
    const st = it.missing ? null : await deps.stat(it.path).catch(() => null)
    if (!st) {
      items.push({ ...it, missing: true })
      continue
    }
    stats.set(it.id, st)
    items.push({ ...it, size: st.size })
  }

  const hashes = new Map<string, string>()
  const todo: { it: DupItem; size: number; mtime: number }[] = []
  for (const it of sizeCandidates(items)) {
    if (signal.aborted) return []
    if (it.protected) {
      const h = it.assetId ? deps.libraryHash(it.assetId) : undefined
      if (h) hashes.set(it.id, h)
      continue
    }
    const st = stats.get(it.id)!
    const known = await deps.cachedHash(it.path, st.size, st.mtime)
    if (known) hashes.set(it.id, known)
    else todo.push({ it, size: st.size, mtime: st.mtime })
  }

  const total = todo.reduce((n, x) => n + x.size, 0)
  let done = 0
  let last = 0
  for (const { it, size, mtime } of todo) {
    if (signal.aborted) return []
    try {
      const h = await deps.hash(it.path, signal, (n) => {
        done += n
        if (Date.now() - last > 250) {
          last = Date.now()
          onProgress(done, total)
        }
      })
      hashes.set(it.id, h)
      await deps.saveHash(it.path, size, mtime, h)
    } catch {
      // Unreadable now: left out of content matching.
    }
  }
  if (signal.aborted) return []
  onProgress(total, total)
  return mediaDuplicateGroups(items, (i) => hashes.get(i.id))
}
