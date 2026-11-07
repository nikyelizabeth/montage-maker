/**
 * Orphan sweep for the derived-audio folder (DAW-D9 7b-ii blocker 2). Electron-free.
 * Safety rules (senior review): the caller passes the UNION of refs of every project that may share the folder
 * (`null` = a project was unreadable or locked => nothing is deleted); only files that look like our own derived output
 * are touched; `.part` files go only when no render job runs; symlinks and non-files are never removed;
 * a swept protected file is unregistered through `forget` after it is gone.
 */
import { lstat, readdir, rm } from 'node:fs/promises'
import path from 'node:path'

const OWN_FILE = /^[A-Za-z0-9_-]{1,100}\.wav(\.mmenc)?(\.part)?$/
const norm = (p: string): string => path.resolve(p).toLowerCase()

export interface SweepParams {
  dir: string
  /** Absolute refs of every music source of every project sharing `dir`; null when any of them could not be read. */
  referenced: Iterable<string> | null
  jobRunning: boolean
  forget?: (file: string) => Promise<void>
  /** Remove only stale `.part` files; finished files are always kept (the app cannot list every project sharing the folder). */
  partsOnly?: boolean
}

export async function sweepDerivedAudio(p: SweepParams): Promise<{ removed: string[]; kept: string[] }> {
  if (p.referenced === null) return { removed: [], kept: [] }
  const keep = new Set([...p.referenced].filter((r) => path.isAbsolute(r)).map(norm))
  const names = await readdir(p.dir).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return []; throw error })
  const removed: string[] = []
  const kept: string[] = []
  for (const name of names) {
    if (!OWN_FILE.test(name)) continue
    const file = path.join(p.dir, name)
    const isPart = name.endsWith('.part')
    if (isPart ? p.jobRunning : p.partsOnly || keep.has(norm(file))) { kept.push(file); continue }
    const entry = await lstat(file).catch(() => null)
    if (!entry || !entry.isFile() || entry.isSymbolicLink()) { kept.push(file); continue }
    await rm(file)
    removed.push(file)
    if (!isPart && name.endsWith('.mmenc') && p.forget) await p.forget(file)
  }
  return { removed, kept }
}
