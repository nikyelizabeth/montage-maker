import { randomBytes } from 'node:crypto'
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import type { LibraryOutput, LibraryOutputChoice } from '../../shared/jobs'
import { contentDomain, isProtectedPath, protectedId, protectedPath, sourceFromPage, type Asset, type AssetSource } from '../../shared/library'
import { keyring } from '../keyring'
import { workRoot } from '../work'
import { outputStaging, reopenOutputStaging } from './access'
import { assetPath, currentLibrary, importAndWait, saveChanged } from './service'

/**
 * Export, Convert and Split / Trim outputs that go into the Library (spec 28): to an unencrypted
 * folder (as a reference to the kept file, or a copy), or to a protected one (always an encrypted
 * copy). When no normal file is wanted the job writes into a temporary folder (the area's restricted
 * staging for protected folders) and those files are removed only once the Library has checked copies.
 */

/**
 * Provenance for downloads, kept in memory only (a job file never holds an address): `rememberSource`
 * returns the key a job stores in its `LibraryOutput`; delivering writes the record into the new
 * item's own index (encrypted when the folder is).
 */
const sources = new Map<string, AssetSource>()
export function rememberSource(src: AssetSource | null): string | undefined {
  if (!src) return undefined
  const key = randomBytes(8).toString('hex')
  sources.set(key, src)
  return key
}
export const forgetSource = (key: string | undefined): void => void (key && sources.delete(key))

/** Checks the destination when a job is queued; `dir` replaces the output folder when no file is kept. */
export async function libraryOutput(choice: LibraryOutputChoice | null, protectedProject: boolean): Promise<{ library: LibraryOutput | null; dir: string | null }> {
  if (!choice) return { library: null, dir: null }
  const s = await currentLibrary()
  if (!s) throw new Error('There is no Library to add the files to.')
  const domain = contentDomain(choice.folderId, s.openIndexes(), s.rootDomain)
  if (domain === undefined || (domain && !keyring.isUnlocked(domain, 'area'))) throw new Error('That Library folder is locked or no longer exists. Unlock it in the Library first.')
  if (!domain && protectedProject) throw new Error('A project with its own password adds its exports only to encrypted Library folders.')
  const library: LibraryOutput = { folderId: choice.folderId, domain, keepFile: choice.keepFile }
  if (choice.keepFile) return { library, dir: null }
  const dir = domain ? await outputStaging(domain) : path.join(workRoot(), 'library-out', randomBytes(8).toString('hex'))
  await mkdir(dir, { recursive: true })
  library.temp = dir
  return { library, dir }
}

/**
 * The Library item a delivered output became (for deleting a job's outputs through the Library's own
 * remove): its id, `locked` when its folder is locked, or null when it isn't in the Library any more.
 */
export async function outputLibraryItem(file: string, ref: string, domain: string | null, since: number): Promise<string | 'locked' | null> {
  const s = await currentLibrary()
  if (!s) return domain ? 'locked' : null
  const id = isProtectedPath(ref) ? protectedId(ref) : null
  const same = (a: string | null, b: string): boolean => !!a && path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
  for (const ix of s.openIndexes()) {
    const a = ix.assets.find((x) => (id ? x.id === id : same(assetPath(s, x), ref)))
    if (!a) continue
    // The Library may have matched the output to an item it already had (same content): only the item
    // made from this very file is removed: a reference to it, or a job's copy of a file with its name
    // added after this job was queued (an earlier export's copy is left alone).
    const mine =
      a.storage.type === 'reference'
        ? same(a.storage.path, file)
        : a.origin !== 'import' && a.originalName.toLowerCase() === path.basename(file).toLowerCase() && Date.parse(a.importedAt) >= since
    return mine ? a.id : null
  }
  return domain && !keyring.isUnlocked(domain, 'area') ? 'locked' : null
}

/** Before a job (re)starts: its temporary output folder exists again, restricted for protected areas. */
export async function prepareOutputs(out: LibraryOutput): Promise<void> {
  if (!out.temp) return
  if (out.domain) await reopenOutputStaging(out.domain, out.temp)
  else await mkdir(out.temp, { recursive: true })
}

/**
 * Adds finished outputs to their Library folder. Files already delivered are skipped; files made only
 * for the Library are removed once their copy is listed. `failed` counts files the Library didn't take.
 */
export async function deliverOutputs(files: string[], out: LibraryOutput, origin: Asset['origin'], signal: AbortSignal): Promise<{ failed: number; error?: string }> {
  const s = await currentLibrary()
  if (!s) return { failed: files.length, error: 'the Library is not available' }
  const delivered = new Set((out.delivered ?? []).map((f) => f.toLowerCase()))
  const todo = files.filter((f) => !delivered.has(f.toLowerCase()))
  if (!todo.length) return { failed: 0 }
  if (out.domain && !keyring.isUnlocked(out.domain, 'area')) return { failed: todo.length, error: 'its folder is locked' }
  if (contentDomain(out.folderId, s.openIndexes(), s.rootDomain) !== out.domain) return { failed: todo.length, error: 'its folder was removed or protected differently since the job was queued' }
  const byLower = new Map(todo.map((f) => [f.toLowerCase(), f]))
  const source = out.source ?? (out.sourceKey ? sources.get(out.sourceKey) : undefined)
  const since = Date.now() - 1000
  const got: string[] = []
  const changedAreas = new Set<string | null>()
  const refs = { ...(out.refs ?? {}) }
  const r = await importAndWait(todo, out.keepFile && !out.domain ? 'reference' : 'copy', out.folderId, origin, signal, (file, a) => {
    const f = byLower.get(file.toLowerCase())
    if (!f) return
    got.push(f)
    // Only items this delivery made: an exact copy the Library already had keeps what it has.
    if (source && !a.source && Date.parse(a.importedAt) >= since) {
      // A record saved by an older version may hold an unredacted path: clean it again on the way in.
      a.source = sourceFromPage(source.page, source.title ?? '', source.at) ?? undefined
      changedAreas.add(out.domain)
    }
    refs[f] = a.storage.type === 'object' && a.storage.encrypted ? protectedPath(a) : (assetPath(s, a) ?? f)
  })
  if (changedAreas.size) await saveChanged(s, [...changedAreas]).catch(() => {})
  out.delivered = [...(out.delivered ?? []), ...got]
  out.refs = refs
  if (!out.keepFile) for (const f of got) await rm(f, { force: true }).catch(() => {})
  return { failed: todo.length - got.length, error: r.error }
}
