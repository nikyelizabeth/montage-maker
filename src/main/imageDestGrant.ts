/**
 * REVIEW-1.7.3 HIGH fix: Image Studio write destinations must come from a save dialog shown by main.
 * `grantImageDest` records a dialog's filePath; `claimImageDest` checks a renderer-supplied dest against
 * that set (and refuses app-data / profile / key / protected folders). A grant is one-shot: it is consumed
 * only when the write succeeded (`release`), so a refused or failed write can be retried in the same dialog result.
 * Pure of Electron: the caller passes the blocked roots.
 */
import path from 'node:path'
import { isProtectedPath } from '../shared/library'

const norm = (p: string): string => path.resolve(p).replace(/\//g, '\\').toLowerCase()

const grants = new Set<string>()

export function grantImageDest(p: unknown): void {
  if (typeof p === 'string' && p && path.isAbsolute(p)) grants.add(norm(p))
}

export function resetImageDestGrantsForTests(): void {
  grants.clear()
}

export function insideAny(p: string, roots: readonly string[]): boolean {
  const n = norm(p)
  return roots.some((r) => {
    if (!r) return false
    const base = norm(r)
    return n === base || n.startsWith(base.endsWith('\\') ? base : `${base}\\`)
  })
}

export type ImageDestClaim = { ok: true; release: () => void } | { ok: false; reason: string }

export function claimImageDest(dest: unknown, blockedRoots: readonly string[]): ImageDestClaim {
  if (typeof dest !== 'string' || !dest || !path.isAbsolute(dest)) return { ok: false, reason: 'Choose where to save with the Save dialog.' }
  if (!grants.has(norm(dest))) return { ok: false, reason: 'Choose where to save with the Save dialog.' }
  if (isProtectedPath(dest) || insideAny(dest, blockedRoots)) {
    return { ok: false, reason: 'Choose a folder outside the app data and protected areas.' }
  }
  return { ok: true, release: () => void grants.delete(norm(dest)) }
}

/** Run `write` only when `dest` was granted by a dialog; consume the grant when it reports ok. */
export async function withImageDest<T extends { ok: boolean }>(
  dest: unknown,
  blockedRoots: readonly string[],
  write: () => T | Promise<T>
): Promise<T | { ok: false; reason: string }> {
  const c = claimImageDest(dest, blockedRoots)
  if (!c.ok) return c
  const r = await write()
  if (r.ok) c.release()
  return r
}
