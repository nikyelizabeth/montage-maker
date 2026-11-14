/**
 * Windows traces of protected work (SEC-hardening-c cp4). Best effort, never throws, never blocks:
 *  - FILE_ATTRIBUTE_NOT_CONTENT_INDEXED (`attrib +I`) on the Library folder and on protected staging, so Windows Search does
 *    not index file names and contents there (files created later inherit the flag; existing files are not rewritten).
 *  - The app's own Recent/jump-list entries are cleared when the last protected area locks.
 * Residual traces (the shell's Recent folder from file dialogs, thumbnail cache, Prefetch, pagefile, Search index of files
 * already there) are listed in docs/SECURITY.md.
 */
import { execFile } from 'node:child_process'

export type AttribRunner = (file: string, args: string[]) => void

const defaultRun: AttribRunner = (file, args) => {
  execFile(file, args, { windowsHide: true }, () => {})
}

/** `attrib +I /D <dir>`: sets "not content indexed" on a folder itself. */
export const notIndexedArgs = (dir: string): string[] => ['+I', '/D', dir]

const done = new Set<string>()

/** Marks one folder once per process. Returns whether a command was issued (false off Windows, for repeats, or odd paths). */
export function markNotIndexed(dir: string, platform: string = process.platform, run: AttribRunner = defaultRun): boolean {
  if (platform !== 'win32' || !dir || /[\r\n\0]/.test(dir) || done.has(dir.toLowerCase())) return false
  done.add(dir.toLowerCase())
  try {
    run('attrib', notIndexedArgs(dir))
    return true
  } catch {
    return false
  }
}

/** Test hook. */
export const resetNotIndexed = (): void => done.clear()

/** Calls `clear` once each time the last protected area locks (anyUnlocked goes true -> false). */
export function createRecentsCleaner(clear: () => void): (anyUnlocked: boolean) => void {
  let was = false
  return (anyUnlocked) => {
    const lockedNow = was && !anyUnlocked
    was = anyUnlocked
    if (!lockedNow) return
    try {
      clear()
    } catch {
      /* ignore */
    }
  }
}
