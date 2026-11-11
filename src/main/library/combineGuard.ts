/**
 * Pure checks for Library combine (no Electron/image imports, so tests can load it).
 * Used by combine.ts.
 */
import path from 'node:path'
import { samePath } from '../../shared/projectName'
import { findKnownLibrary } from '../../shared/knownLibraries'

/** Same roster check as library:close; plain error when sourceRoot is not remembered. */
export function combineUnknownSourceError(sourceRoot: string, knownRoots: readonly string[]): string | null {
  if (!sourceRoot) return 'That Library is not on the list.'
  const resolved = path.resolve(sourceRoot)
  const list = knownRoots.map((p) => ({ path: path.resolve(p), name: '', lastOpened: '' }))
  if (!findKnownLibrary(list, resolved)) return 'That Library is not on the list.'
  return null
}

/**
 * Undo of a combine removes asset ids from the ACTIVE Library, so it is only allowed
 * while that Library is still the job's destination (ids from another Library must
 * never be removed from whatever is open now).
 */
export function combineUndoDestError(jobDestRoot: string, activeRoot: string | null | undefined): string | null {
  if (!activeRoot) return 'Open the Library the items were added to, then try again.'
  if (!samePath(path.resolve(jobDestRoot), path.resolve(activeRoot))) {
    return 'Open the Library the items were added to, then try again.'
  }
  return null
}
