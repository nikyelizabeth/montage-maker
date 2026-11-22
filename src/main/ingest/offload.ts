/**
 * Verified card offload (no electron imports: unit-testable). The source is opened read-only and is NEVER
 * written, renamed or deleted here. Each file is copied to every destination as `<name>.mmpart`, re-read
 * from the destination, compared by SHA-256 with the hash taken while reading the source, and only then
 * renamed into place. Anything we wrote that fails is removed (our own partial copy only).
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, open, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import {
  computeTotals, isMediaName, organisedPath, summariseReport,
  type FileResult, type FileStatus, type OffloadFile, type OffloadManifest, type OffloadReport, type OrganiseMode
} from '../../shared/ingest/types'

const CHUNK = 1024 * 1024
const PART = '.mmpart'

export const PROTECTED_OFFLOAD_REFUSAL =
  "Card offload isn't available while a protected project is open: the copies and the report are not encrypted and list your file names."

export interface OffloadOptions {
  source: string
  destinations: string[]
  organise?: OrganiseMode
  camera?: string | null
  /** True while a protected project / encryption domain is active: refuse (nothing is written). */
  protectedActive?: boolean
  signal?: AbortSignal
  onProgress?: (p: { file: string; doneFiles: number; totalFiles: number; doneBytes: number; totalBytes: number }) => void
  /** Test seam: runs after a destination's temp copy is written and before it is verified. */
  afterWrite?: (info: { rel: string; destIndex: number; tmpPath: string }) => Promise<void> | void
  /** Test seam: runs between chunks of a file (cancel mid-copy). */
  onChunk?: (info: { rel: string; bytes: number }) => void
  now?: () => Date
}

export async function scanSource(root: string): Promise<OffloadManifest> {
  const files: OffloadFile[] = []
  const walk = async (dir: string, rel: string): Promise<void> => {
    const entries = await readdir(dir, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) await walk(join(dir, e.name), r)
      else if (e.isFile() && isMediaName(e.name)) {
        const s = await stat(join(dir, e.name))
        files.push({ rel: r, size: s.size, mtimeMs: s.mtimeMs })
      }
    }
  }
  await walk(root, '')
  return { version: 1, source: root, createdAt: new Date().toISOString(), files, totalBytes: files.reduce((n, f) => n + f.size, 0) }
}

async function sha256File(path: string): Promise<string> {
  const h = createHash('sha256')
  for await (const c of createReadStream(path, { highWaterMark: CHUNK })) h.update(c as Buffer)
  return h.digest('hex')
}

const within = (parent: string, child: string): boolean => {
  const p = resolve(parent).toLowerCase()
  const c = resolve(child).toLowerCase()
  return c === p || c.startsWith(p.endsWith(sep) ? p : p + sep)
}

function emptyReport(o: OffloadOptions, startedAt: string, refused: string | null, now: () => Date): OffloadReport {
  return {
    version: 1, source: o.source, destinations: o.destinations, startedAt, finishedAt: now().toISOString(),
    organise: o.organise ?? 'none', camera: o.camera ?? null, cancelled: false, refused, files: [],
    totals: { files: 0, bytes: 0, verified: 0, failed: 0, cancelled: 0 }, allVerified: false, sourceUntouched: true
  }
}

/** Checks done before any byte is copied. Returns the refusal text, or null. */
export async function preflight(o: OffloadOptions): Promise<string | null> {
  if (o.protectedActive) return PROTECTED_OFFLOAD_REFUSAL
  if (!o.destinations.length) return 'Choose at least one destination folder.'
  const seen = new Set<string>()
  for (const d of o.destinations) {
    const k = resolve(d).toLowerCase()
    if (seen.has(k)) return 'The same destination is listed twice; pick two different drives for a second copy.'
    seen.add(k)
    if (within(o.source, d)) return `The destination ${d} is on the card being copied.`
    if (within(d, o.source)) return `The card ${o.source} is inside the destination ${d}.`
  }
  try {
    if (!(await stat(o.source)).isDirectory()) return `The source ${o.source} is not a folder.`
  } catch {
    return `The source ${o.source} can't be read.`
  }
  for (const d of o.destinations) {
    try {
      if (!(await stat(d)).isDirectory()) return `The destination ${d} is not a folder.`
    } catch {
      return `The destination ${d} isn't available (missing or disconnected).`
    }
  }
  return null
}

/** Copies one file to every still-usable destination. Never throws for per-file failures. */
async function copyOne(f: OffloadFile, o: OffloadOptions, dead: Set<number>, srcRoot: string): Promise<FileResult> {
  const dest: FileResult['dest'] = o.destinations.map(() => ({ status: 'error' as FileStatus, path: null as string | null }))
  const res: FileResult = { rel: f.rel, size: f.size, sha256: null, dest }
  const rel = organisedPath(f, o.organise ?? 'none', o.camera ?? null)
  const finals = o.destinations.map((d) => join(d, ...rel.split('/')))
  const tmps = finals.map((p) => p + PART)
  const writers: { i: number; fd: import('node:fs/promises').FileHandle }[] = []
  const cleanup = async (): Promise<void> => {
    for (const w of writers) await w.fd.close().catch(() => undefined)
    writers.length = 0
    for (let i = 0; i < tmps.length; i++) await rm(tmps[i]!, { force: true }).catch(() => undefined)
  }
  try {
    // Open destinations: a missing/unwritable one fails only itself.
    for (let i = 0; i < o.destinations.length; i++) {
      dest[i] = { status: 'error', path: finals[i]! }
      if (dead.has(i)) { dest[i] = { status: 'missing-dest', path: finals[i]!, detail: 'destination became unavailable earlier in this run' }; continue }
      try {
        const existing = await stat(finals[i]!).catch(() => null)
        if (existing) {
          // Never overwrite. Identical content = already there; different content = leave it and say so.
          const [a, b] = existing.size === f.size ? [await sha256File(join(srcRoot, ...f.rel.split('/'))), await sha256File(finals[i]!)] : ['', 'x']
          res.sha256 = a || res.sha256
          dest[i] = a && a === b ? { status: 'already-there', path: finals[i]! } : { status: 'exists-different', path: finals[i]!, detail: 'a different file is already there; it was left untouched' }
          continue
        }
        await mkdir(dirname(finals[i]!), { recursive: true })
        writers.push({ i, fd: await open(tmps[i]!, 'wx') })
      } catch (err) {
        dead.add(i)
        dest[i] = { status: 'missing-dest', path: finals[i]!, detail: (err as Error).message }
      }
    }
    if (writers.length) {
      const h = createHash('sha256')
      const src = await open(join(srcRoot, ...f.rel.split('/')), 'r')
      let read = 0
      try {
        const buf = Buffer.allocUnsafe(CHUNK)
        for (;;) {
          if (o.signal?.aborted) { await src.close().catch(() => undefined); await cleanup(); markCancelled(dest, finals); return res }
          const { bytesRead } = await src.read(buf, 0, CHUNK, null)
          if (bytesRead === 0) break
          read += bytesRead
          h.update(buf.subarray(0, bytesRead))
          for (const w of [...writers]) {
            try {
              await w.fd.write(buf, 0, bytesRead)
            } catch (err) {
              dead.add(w.i)
              dest[w.i] = { status: 'missing-dest', path: finals[w.i]!, detail: (err as Error).message }
              await w.fd.close().catch(() => undefined)
              await rm(tmps[w.i]!, { force: true }).catch(() => undefined)
              writers.splice(writers.indexOf(w), 1)
            }
          }
          o.onChunk?.({ rel: f.rel, bytes: read })
        }
      } catch (err) {
        await src.close().catch(() => undefined)
        await cleanup()
        for (let i = 0; i < dest.length; i++) if (dest[i]!.status === 'error') dest[i] = { status: 'source-error', path: finals[i]!, detail: (err as Error).message }
        return res
      }
      await src.close().catch(() => undefined)
      const sourceSize = (await stat(join(srcRoot, ...f.rel.split('/'))).catch(() => null))?.size
      if (read !== f.size || sourceSize !== f.size) {
        await cleanup()
        for (let i = 0; i < dest.length; i++) if (dest[i]!.status === 'error') dest[i] = { status: 'source-error', path: finals[i]!, detail: 'the file changed while it was being copied' }
        return res
      }
      const digest = h.digest('hex')
      res.sha256 = digest
      for (const w of writers) await w.fd.close().catch(() => undefined)
      for (const w of writers) {
        const tmp = tmps[w.i]!
        try {
          await o.afterWrite?.({ rel: f.rel, destIndex: w.i, tmpPath: tmp })
          const back = await sha256File(tmp)
          if (back !== digest) {
            await rm(tmp, { force: true })
            dest[w.i] = { status: 'mismatch', path: finals[w.i]!, detail: 'the copy did not match the source; it was removed' }
            continue
          }
          await rename(tmp, finals[w.i]!)
          dest[w.i] = { status: 'verified', path: finals[w.i]! }
        } catch (err) {
          await rm(tmp, { force: true }).catch(() => undefined)
          dest[w.i] = { status: 'error', path: finals[w.i]!, detail: (err as Error).message }
        }
      }
      writers.length = 0
    }
  } catch (err) {
    await cleanup()
    for (let i = 0; i < dest.length; i++) if (dest[i]!.status === 'error') dest[i] = { status: 'error', path: finals[i]!, detail: (err as Error).message }
  }
  return res
}

function markCancelled(dest: FileResult['dest'], finals: string[]): void {
  for (let i = 0; i < dest.length; i++) if (dest[i]!.status !== 'already-there' && dest[i]!.status !== 'missing-dest') dest[i] = { status: 'cancelled', path: finals[i]! }
}

export async function runOffload(o: OffloadOptions): Promise<OffloadReport> {
  const now = o.now ?? ((): Date => new Date())
  const startedAt = now().toISOString()
  const refused = await preflight(o)
  if (refused) return emptyReport(o, startedAt, refused, now)
  let manifest: OffloadManifest
  try {
    manifest = await scanSource(o.source)
  } catch (err) {
    return emptyReport(o, startedAt, `The card couldn't be listed: ${(err as Error).message}`, now)
  }
  if (!manifest.files.length) return emptyReport(o, startedAt, 'No camera media was found on the card.', now)
  const dead = new Set<number>()
  const files: FileResult[] = []
  let doneBytes = 0
  let cancelled = false
  for (const f of manifest.files) {
    if (o.signal?.aborted) {
      cancelled = true
      files.push({ rel: f.rel, size: f.size, sha256: null, dest: o.destinations.map(() => ({ status: 'cancelled' as FileStatus, path: null })) })
      continue
    }
    const r = await copyOne(f, o, dead, o.source)
    if (r.dest.some((d) => d.status === 'cancelled')) cancelled = true
    files.push(r)
    doneBytes += f.size
    o.onProgress?.({ file: f.rel, doneFiles: files.length, totalFiles: manifest.files.length, doneBytes, totalBytes: manifest.totalBytes })
  }
  const totals = computeTotals(files, o.destinations.length)
  const report: OffloadReport = {
    ...emptyReport(o, startedAt, null, now),
    cancelled, files, totals, allVerified: !cancelled && totals.verified === totals.files && totals.files > 0
  }
  await writeReports(report)
  return report
}

/** Report files go to each destination root that is still reachable (never to the card). */
export async function writeReports(r: OffloadReport): Promise<string[]> {
  const written: string[] = []
  const stamp = r.startedAt.replace(/[:.]/g, '-')
  for (const d of r.destinations) {
    try {
      await writeFile(join(d, `ingest-report-${stamp}.json`), JSON.stringify(r, null, 2), 'utf8')
      await writeFile(join(d, `ingest-report-${stamp}.txt`), summariseReport(r), 'utf8')
      written.push(d)
    } catch {
      /* destination unreachable: the failure is already in the report */
    }
  }
  return written
}
