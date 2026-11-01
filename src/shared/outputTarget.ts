import type { LibraryOutputChoice } from './jobs'
import { folderPath, type LibrarySnapshot } from './library'

/** Where an export, conversion or Split / Trim job puts its finished files (spec 28). */
export interface OutputTarget {
  /** A normal file in the chosen output folder. */
  keepFile: boolean
  /** Also (or only) in the Library, in this folder (null: not in a folder). */
  library: boolean
  folderId: string | null
}

export const NO_LIBRARY: OutputTarget = { keepFile: true, library: false, folderId: null }

export const libraryChoice = (t: OutputTarget): LibraryOutputChoice | null => (t.library ? { folderId: t.folderId, keepFile: t.keepFile } : null)

export interface OutputPlace {
  id: string | null
  label: string
  encrypted: boolean
  locked: boolean
}

type Lib = Pick<LibrarySnapshot, 'exists' | 'mode' | 'strict' | 'folders'> & { protection: Pick<LibrarySnapshot['protection'], 'areas'> }

/** Every Library folder a job could add to, with its protection and whether it's open now. */
export function outputPlaces(lib: Lib): OutputPlace[] {
  const shared = lib.protection.areas.find((a) => a.kind === 'shared')
  const open = (d: string | null): boolean => !d || !!lib.protection.areas.find((a) => a.id === d)?.unlocked
  const top = lib.mode === 'encrypted' ? (shared?.id ?? 'none') : null
  const out: OutputPlace[] = [{ id: null, label: lib.mode === 'encrypted' ? 'The Library (not in a folder)' : 'Not in a folder', encrypted: !!top, locked: !open(top) }]
  const named = lib.folders
    .map((f) => ({ f, name: folderPath(lib.folders, f.id).map((x) => x.name).join(' / ') }))
    .sort((a, b) => a.name.localeCompare(b.name))
  for (const { f, name } of named) out.push({ id: f.id, label: name, encrypted: !!f.domain, locked: !open(f.domain) })
  return out
}

/**
 * The starting choice: exports keep their file and are listed in the unencrypted Library (as before);
 * nothing else is added unless chosen, and never by default when that would need encryption decisions.
 */
export function defaultTarget(lib: Lib | null, addToLibrary: boolean, protectedProject: boolean): OutputTarget {
  if (!addToLibrary || !lib?.exists || lib.mode === 'encrypted' || protectedProject) return NO_LIBRARY
  return { keepFile: true, library: true, folderId: null }
}

/** Why the job can't be queued with this target, or null. */
export function targetProblem(t: OutputTarget, lib: Lib | null, protectedProject: boolean): string | null {
  if (!t.keepFile && !t.library) return 'Choose at least one place for the finished files.'
  if (!t.library) return null
  if (!lib?.exists) return 'There is no Library to add the files to.'
  const p = outputPlaces(lib).find((x) => x.id === t.folderId)
  if (!p) return 'That Library folder no longer exists.'
  if (p.locked) return 'That Library folder is locked. Unlock it in the Library first.'
  if (protectedProject && !p.encrypted) return 'A project with its own password adds its exports only to encrypted Library folders.'
  if (p.encrypted && !t.keepFile && lib.strict)
    return 'Strict mode keeps no temporary unencrypted files, so an encrypted-only result isn’t possible. Keep the normal file too, or turn strict mode off.'
  return null
}

/** What the user ends up with, in words. */
export function targetResult(t: OutputTarget, place: OutputPlace | undefined, fileLabel: string): string {
  if (!t.library) return `Normal unencrypted files in ${fileLabel}.`
  if (!place?.encrypted)
    return t.keepFile
      ? `Normal unencrypted files in ${fileLabel}; the Library lists them where they are (no second copy).`
      : 'Unencrypted copies kept inside the Library; nothing is left in the output folder.'
  return t.keepFile
    ? `An encrypted copy in the Library, and a normal unencrypted file in ${fileLabel}.`
    : 'Only an encrypted copy in the Library. The file is made in the folder’s restricted temporary area and removed once the encrypted copy is checked.'
}
