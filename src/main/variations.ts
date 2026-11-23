/**
 * Variations persistence (VAR-core). No new store, no new crypto: the variations block rides inside the SAME
 * project file, written by the caller-supplied sealed writer (the existing `writeProjectFile` / `sealProject`
 * path, which writes atomically and encrypts protected projects). Nothing here reads or writes plaintext of a
 * protected project, touches keys, or keeps a copy on disk.
 */
import { withRequires } from '../shared/montage/migrate'
import type { Project } from '../shared/types'
import { cleanVariations, type VariationsBlock } from '../shared/variations/model'

/** Writes `value` as the whole project file (atomic + sealed for protected projects). */
export type ProjectWriter = (file: string, value: Project) => Promise<void>

/**
 * The project as it would be saved with `block` (undefined / empty removes the key again): `requires` is
 * recomputed, every other field is kept as is. Never mutates `project`.
 */
export function projectWithVariations(project: Project, block: VariationsBlock | undefined): Project {
  const { variations: _old, ...rest } = project
  void _old
  const clean = cleanVariations(block)
  return withRequires(clean ? { ...rest, variations: clean } : rest) as Project
}

/**
 * Saves the project with the block in one atomic write. On any failure (kill, lock, disk) the writer's atomic
 * contract leaves the existing file untouched and the input objects are never modified, so the project stays
 * loadable and unchanged.
 */
export async function saveVariations(file: string, project: Project, block: VariationsBlock | undefined, write: ProjectWriter): Promise<Project> {
  const next = projectWithVariations(project, block)
  await write(file, next)
  return next
}
