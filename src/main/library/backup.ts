import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { indexProblems, migrateManifest, type CopyProgress, type LibraryMode } from '../../shared/library'
import { writeAtomic } from '../atomic'

/**
 * Backups, restores and moves of a whole Library folder (spec 28). Files are copied byte for byte, so
 * every protected area stays encrypted with its own key, and library.json carries the key wraps
 * (password and recovery) each area needs. Nothing is decrypted, so no password is needed and no
 * area has to be unlocked. Every copy is checked against a hash before it counts, work happens in a
 * `.partial` folder that is renamed only when complete, and the source is never changed or removed.
 */

export const BACKUP_MANIFEST = 'library-backup.json'
const FORMAT = 'montage-maker-library-backup'
const PARTIAL = '.partial'

export interface BackupFile {
  /** Relative to the Library folder, with forward slashes. */
  path: string
  size: number
  sha256: string
}

export interface BackupManifest {
  format: typeof FORMAT
  version: 1
  createdAt: string
  mode: LibraryMode
  /** Protected areas whose key wraps are in library.json. */
  areas: number
  files: BackupFile[]
}

interface Listed {
  rel: string
  size: number
  mtimeMs: number
}

const TOP_FILES = /^(library\.json|index-plain\.json|index-[0-9a-f]+\.bin|journal-[0-9a-f]+\.bin)$/i
/** Folders carried along; caches are made again and work files are temporary. */
const KEPT_DIRS = ['objects', 'removed', 'backups']
const LEFTOVER = /\.(part|tmp)$/i

/** The files a backup or move carries, with their sizes. */
export async function libraryFiles(root: string): Promise<Listed[]> {
  const out: Listed[] = []
  const add = async (rel: string): Promise<void> => {
    const st = await stat(path.join(root, rel))
    out.push({ rel: rel.split(path.sep).join('/'), size: st.size, mtimeMs: st.mtimeMs })
  }
  for (const e of await readdir(root, { withFileTypes: true })) if (e.isFile() && TOP_FILES.test(e.name)) await add(e.name)
  const walk = async (rel: string): Promise<void> => {
    for (const e of await readdir(path.join(root, rel), { withFileTypes: true }).catch(() => [])) {
      const child = path.join(rel, e.name)
      if (e.isDirectory()) await walk(child)
      else if (e.isFile() && !LEFTOVER.test(e.name)) await add(child)
    }
  }
  for (const d of KEPT_DIRS) await walk(d)
  if (!out.some((f) => f.rel.toLowerCase() === 'library.json')) throw new Error('There is no Library in that folder.')
  return out
}

async function hashFile(file: string, signal?: AbortSignal): Promise<string> {
  const h = createHash('sha256')
  await pipeline(createReadStream(file), new Transform({ transform: (c: Buffer, _e, cb) => (h.update(c), cb()) }), { signal })
  return h.digest('hex')
}

/** Copies one file, hashing what was read, then reads the copy back and checks it matches. */
async function copyChecked(from: string, to: string, expect: string | null, signal: AbortSignal | undefined, onBytes: (n: number) => void): Promise<string> {
  await mkdir(path.dirname(to), { recursive: true })
  const h = createHash('sha256')
  const tap = new Transform({
    transform: (c: Buffer, _e, cb) => {
      h.update(c)
      onBytes(c.length)
      cb(null, c)
    }
  })
  await pipeline(createReadStream(from), tap, createWriteStream(to), { signal })
  const read = h.digest('hex')
  if (expect && read !== expect) throw new Error(`${path.basename(from)} doesn't match the backup's record (damaged or changed).`)
  if ((await hashFile(to, signal)) !== read) throw new Error(`The copy of ${path.basename(from)} doesn't match the original (the destination drive may be failing).`)
  return read
}

/** A name in `parent` not taken by a folder or an unfinished copy of one. */
function freeName(parent: string, base: string): string {
  for (let n = 1; ; n++) {
    const name = n === 1 ? base : `${base} (${n})`
    if (!existsSync(path.join(parent, name)) && !existsSync(path.join(parent, name + PARTIAL))) return path.join(parent, name)
  }
}

const stamp = (d = new Date()): string => {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}${p(d.getMinutes())}`
}

/** True when `inner` is `outer` or inside it. */
export function isInside(inner: string, outer: string): boolean {
  const rel = path.relative(path.resolve(outer), path.resolve(inner))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/** Runs a copy into its own `.partial` folder, which is removed if the copy doesn't finish. */
async function inPartial<T>(work: string, fn: () => Promise<T>): Promise<T> {
  await mkdir(work, { recursive: true })
  try {
    return await fn()
  } catch (err) {
    await rm(work, { recursive: true, force: true }).catch(() => {})
    throw err
  }
}

async function copyAll(
  fromRoot: string,
  toDir: string,
  files: { rel: string; size: number; sha256?: string }[],
  signal: AbortSignal | undefined,
  onProgress: (p: CopyProgress) => void
): Promise<BackupFile[]> {
  const total = files.reduce((n, f) => n + f.size, 0)
  let done = 0
  const out: BackupFile[] = []
  for (const [i, f] of files.entries()) {
    signal?.throwIfAborted()
    const sha256 = await copyChecked(path.join(fromRoot, f.rel), path.join(toDir, f.rel), f.sha256 ?? null, signal, (n) => {
      done += n
      onProgress({ files: i, of: files.length, done, total })
    })
    out.push({ path: f.rel, size: f.size, sha256 })
  }
  onProgress({ files: files.length, of: files.length, done: total, total })
  return out
}

const manifestOf = async (root: string): Promise<{ mode: LibraryMode; areas: number }> => {
  const { manifest } = migrateManifest(JSON.parse(await readFile(path.join(root, 'library.json'), 'utf8')))
  return { mode: manifest.mode, areas: manifest.domains.length }
}

/**
 * Backs the Library up into a new folder inside `parent`. An interrupted backup leaves only a
 * `.partial` folder, which is never taken for a backup.
 */
export async function backupLibrary(root: string, parent: string, signal: AbortSignal | undefined, onProgress: (p: CopyProgress) => void): Promise<{ dir: string; files: number; bytes: number }> {
  if (isInside(parent, root)) throw new Error('Choose a folder outside the Library.')
  const files = await libraryFiles(root)
  const { mode, areas } = await manifestOf(root)
  const dir = freeName(parent, `Montage Maker Library backup ${stamp()}`)
  const work = dir + PARTIAL
  return inPartial(work, async () => {
    const copied = await copyAll(root, work, files, signal, onProgress)
    const m: BackupManifest = { format: FORMAT, version: 1, createdAt: new Date().toISOString(), mode, areas, files: copied }
    await writeAtomic(path.join(work, BACKUP_MANIFEST), JSON.stringify(m, null, 2))
    await rename(work, dir)
    return { dir, files: copied.length, bytes: copied.reduce((n, f) => n + f.size, 0) }
  })
}

/** Reads a backup's record, refusing anything that isn't a complete backup this app understands. */
export async function readBackup(dir: string): Promise<BackupManifest> {
  if (dir.endsWith(PARTIAL)) throw new Error('This backup was interrupted before it finished, so it can’t be restored.')
  const file = path.join(dir, BACKUP_MANIFEST)
  if (!existsSync(file)) throw new Error('That folder isn’t a Library backup (or the backup didn’t finish).')
  const m = JSON.parse(await readFile(file, 'utf8')) as Partial<BackupManifest>
  if (m.format !== FORMAT || !Array.isArray(m.files)) throw new Error('That folder isn’t a Library backup.')
  if (m.version !== 1) throw new Error('This backup was made by a newer version of the app.')
  for (const f of m.files) {
    if (typeof f?.path !== 'string' || typeof f.size !== 'number' || !/^[0-9a-f]{64}$/.test(String(f.sha256))) throw new Error('The backup’s record is damaged.')
    // Never write outside the restore folder.
    if (f.path.includes('..') || path.isAbsolute(f.path) || /^[a-z]:/i.test(f.path)) throw new Error('The backup’s record is damaged.')
  }
  if (!m.files.some((f) => f.path === 'library.json')) throw new Error('The backup has no Library file.')
  return m as BackupManifest
}

/**
 * Checks a backup completely without changing anything: every file is present with the recorded size
 * and hash, the Library file is readable by this version, and every encrypted index belongs to an
 * area whose key wraps are there. Returns the problems found (none means it can be restored).
 */
export async function verifyBackup(dir: string, signal: AbortSignal | undefined, onProgress: (p: CopyProgress) => void): Promise<{ manifest: BackupManifest; problems: string[] }> {
  const manifest = await readBackup(dir)
  const problems: string[] = []
  const total = manifest.files.reduce((n, f) => n + f.size, 0)
  let done = 0
  for (const [i, f] of manifest.files.entries()) {
    signal?.throwIfAborted()
    const file = path.join(dir, f.path)
    const st = await stat(file).catch(() => null)
    if (!st) problems.push(`${f.path} is missing.`)
    else if (st.size !== f.size) problems.push(`${f.path} has the wrong size.`)
    else if ((await hashFile(file, signal)) !== f.sha256) problems.push(`${f.path} is damaged.`)
    done += f.size
    onProgress({ files: i + 1, of: manifest.files.length, done, total })
  }
  if (!problems.some((p) => p.startsWith('library.json'))) {
    try {
      const { manifest: lm } = migrateManifest(JSON.parse(await readFile(path.join(dir, 'library.json'), 'utf8')))
      const areas = new Set(lm.domains.map((d) => d.id.toLowerCase()))
      for (const f of manifest.files) {
        const m = /^index-([0-9a-f]+)\.bin$/i.exec(f.path)
        if (m && !areas.has(m[1].toLowerCase())) problems.push(`${f.path} belongs to a protected folder the backup has no key record for.`)
      }
    } catch (err) {
      problems.push(`The Library file can’t be read: ${(err as Error).message}`)
    }
  }
  // The unencrypted index is the one list readable without passwords: it must name only files the app could have made.
  if (manifest.files.some((f) => f.path === 'index-plain.json') && !problems.some((p) => p.startsWith('index-plain.json'))) {
    try {
      const bad = indexProblems(JSON.parse(await readFile(path.join(dir, 'index-plain.json'), 'utf8')))
      if (bad.folders.length || bad.assets.length) problems.push('index-plain.json lists items with names the app never makes (the backup may have been altered).')
    } catch {
      problems.push('index-plain.json can’t be read.')
    }
  }
  return { manifest, problems }
}

/**
 * Restores a backup into a new folder inside `parent` (never over an existing Library), after checking
 * it; each restored file is checked again against the backup's record.
 */
export async function restoreBackup(dir: string, parent: string, signal: AbortSignal | undefined, onProgress: (p: CopyProgress) => void): Promise<{ dir: string; files: number }> {
  const { manifest, problems } = await verifyBackup(dir, signal, () => {})
  if (problems.length) throw new Error(`The backup can’t be restored: ${problems.slice(0, 3).join(' ')}${problems.length > 3 ? ` (and ${problems.length - 3} more)` : ''}`)
  if (isInside(parent, dir)) throw new Error('Choose a folder outside the backup.')
  const to = freeName(parent, `Restored Library ${stamp()}`)
  const work = to + PARTIAL
  return inPartial(work, async () => {
    await copyAll(dir, work, manifest.files.map((f) => ({ rel: f.path, size: f.size, sha256: f.sha256 })), signal, onProgress)
    await rename(work, to)
    return { dir: to, files: manifest.files.length }
  })
}

/**
 * Copies the Library to a new folder inside `parent` and checks it. Files that changed during the
 * copy are copied again; the original folder is left exactly as it was.
 */
export async function copyLibraryTo(root: string, parent: string, signal: AbortSignal | undefined, onProgress: (p: CopyProgress) => void): Promise<{ dir: string; files: number; bytes: number }> {
  if (isInside(parent, root)) throw new Error('Choose a folder outside the current Library.')
  const to = freeName(parent, path.basename(path.resolve(root)) || 'Montage Maker Library')
  const work = to + PARTIAL
  return inPartial(work, async () => {
    let files = await libraryFiles(root)
    await copyAll(root, work, files, signal, onProgress)
    for (let pass = 0; pass < 3; pass++) {
      const now = await libraryFiles(root)
      const was = new Map(files.map((f) => [f.rel, f]))
      const changed = now.filter((f) => {
        const w = was.get(f.rel)
        return !w || w.size !== f.size || w.mtimeMs !== f.mtimeMs
      })
      if (!changed.length) {
        await rename(work, to)
        return { dir: to, files: now.length, bytes: now.reduce((n, f) => n + f.size, 0) }
      }
      await copyAll(root, work, changed, signal, onProgress)
      files = now
    }
    throw new Error('The Library kept changing while it was copied. Try again when nothing is being imported or prepared.')
  })
}
