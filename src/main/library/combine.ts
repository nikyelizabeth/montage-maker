/**
 * Combine job wrapper (Jobs page). Core engine: combineCore.ts.
 */
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import type { JobSummary } from '../../shared/jobs'
import { samePath } from '../../shared/projectName'
import { findKnownLibrary, libraryDisplayName } from '../../shared/knownLibraries'
import { notifyJobs, registerExternalJobs } from '../jobs'
import { LibraryStore } from './store'
import { currentLibrary, runOp } from './service'
import {
  assertPlainLibrary,
  runCombineInto,
  type CombineHow,
  type CombineReport
} from './combineCore'

export type { CombineHow, CombineReport } from './combineCore'
export { folderOrder, runCombineInto, uniqueName } from './combineCore'

export interface CombineJob {
  id: string
  title: string
  status: JobSummary['status']
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  done: number
  total: number
  skipped: number
  sourceRoot: string
  destRoot: string
  how: CombineHow
  closeSource: boolean
  report?: CombineReport
  abort?: AbortController
}

const jobs: CombineJob[] = []
let removeAddedHandler: ((ids: string[]) => Promise<{ removed: number; error?: string }>) | null = null
let closeSourceHandler: ((dir: string) => Promise<void>) | null = null

export function configureCombine(hooks: {
  removeAdded: (ids: string[]) => Promise<{ removed: number; error?: string }>
  closeSource: (dir: string) => Promise<void>
}): void {
  removeAddedHandler = hooks.removeAdded
  closeSourceHandler = hooks.closeSource
}

function summarize(j: CombineJob): JobSummary {
  return {
    id: j.id,
    type: 'library-combine',
    title: j.title,
    status: j.status,
    createdAt: j.createdAt,
    startedAt: j.startedAt,
    finishedAt: j.finishedAt,
    error: j.error,
    total: j.total,
    done: j.done,
    failed: j.status === 'failed' ? 1 : 0,
    skipped: j.skipped,
    running: j.status === 'running' ? 1 : 0,
    eta: null,
    destRoot: j.destRoot,
    outputs: [],
    stages: j.report
      ? `Added ${j.report.addedIds.length}; skipped ${j.report.duplicates} duplicate${j.report.duplicates === 1 ? '' : 's'}`
      : undefined
  }
}

registerExternalJobs({
  list: () => jobs.map(summarize),
  pause: () => false,
  resume: () => false,
  cancel: (id) => {
    const j = jobs.find((x) => x.id === id)
    if (!j || (j.status !== 'running' && j.status !== 'queued')) return false
    j.abort?.abort()
    j.status = 'cancelled'
    j.finishedAt = Date.now()
    notifyJobs()
    return true
  },
  retry: () => false,
  remove: (ids) => {
    const want = new Set(ids)
    const before = jobs.length
    for (let i = jobs.length - 1; i >= 0; i--) {
      const j = jobs[i]!
      if (want.has(j.id) && (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled')) jobs.splice(i, 1)
    }
    notifyJobs()
    return before - jobs.length
  },
  archive: () => 0,
  finishedIds: () => jobs.filter((j) => j.status === 'done' || j.status === 'failed' || j.status === 'cancelled').map((j) => j.id),
  lockDomains: () => {
    for (const j of jobs) {
      if (j.status === 'running') j.abort?.abort()
    }
  },
  lockPaused: () => 0
})

export function combineJobReport(id: string): CombineReport | null {
  return jobs.find((j) => j.id === id)?.report ?? null
}

export async function removeCombineAdded(id: string): Promise<{ removed: number; error?: string }> {
  const j = jobs.find((x) => x.id === id)
  if (!j?.report?.addedIds.length) return { removed: 0, error: 'Nothing to remove for that job.' }
  if (!removeAddedHandler) return { removed: 0, error: 'Combine undo is not available.' }
  const r = await removeAddedHandler(j.report.addedIds)
  if (!r.error) j.report = { ...j.report, addedIds: [] }
  notifyJobs()
  return r
}

/** Same roster check as library:close; plain error when sourceRoot is not remembered. */
export function combineUnknownSourceError(sourceRoot: string, knownRoots: readonly string[]): string | null {
  const resolved = path.resolve(sourceRoot)
  const list = knownRoots.map((p) => ({ path: path.resolve(p), name: '', lastOpened: '' }))
  if (!findKnownLibrary(list, resolved)) return 'That Library is not on the list.'
  return null
}

export async function startCombineJob(opts: {
  sourceRoot: string
  how: CombineHow
  closeSource: boolean
  /** Absolute paths of the profile's remembered Libraries (same roster as library:close). */
  knownRoots: string[]
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const sourceRoot = path.resolve(opts.sourceRoot)
  // Defence in depth: renderer may send any path; only remembered Libraries may be combined from.
  const unknown = combineUnknownSourceError(sourceRoot, opts.knownRoots)
  if (unknown) return { ok: false, error: unknown }
  const dest = await currentLibrary()
  if (!dest) return { ok: false, error: 'Open a destination Library first.' }
  if (samePath(sourceRoot, dest.root)) return { ok: false, error: 'Choose a different Library to combine from.' }
  if (!LibraryStore.exists(sourceRoot)) return { ok: false, error: 'The source Library folder was not found.' }

  let source: LibraryStore
  try {
    source = await LibraryStore.open(sourceRoot)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
  try {
    assertPlainLibrary(source, 'The source Library')
    assertPlainLibrary(dest, 'The destination Library')
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }

  const id = randomUUID()
  const abort = new AbortController()
  const job: CombineJob = {
    id,
    title: `Combine ${libraryDisplayName(sourceRoot)} → ${libraryDisplayName(dest.root)}`,
    status: 'queued',
    createdAt: Date.now(),
    done: 0,
    total: source.index(null)?.assets.length ?? 0,
    skipped: 0,
    sourceRoot,
    destRoot: dest.root,
    how: opts.how,
    closeSource: opts.closeSource,
    abort
  }
  jobs.push(job)
  notifyJobs()

  void (async () => {
    job.status = 'running'
    job.startedAt = Date.now()
    notifyJobs()
    try {
      const report = await runCombineInto(source, dest, opts.how, abort.signal, (done, total) => {
        job.done = done
        job.total = total
        notifyJobs()
      })
      if (abort.signal.aborted) {
        job.status = 'cancelled'
      } else {
        job.report = report
        job.done = report.addedIds.length + report.duplicates
        job.skipped = report.duplicates
        job.total = Math.max(job.total, job.done)
        job.status = 'done'
        if (opts.closeSource && closeSourceHandler) {
          await closeSourceHandler(sourceRoot).catch(() => {})
        }
      }
    } catch (e) {
      job.status = abort.signal.aborted ? 'cancelled' : 'failed'
      job.error = e instanceof Error ? e.message : String(e)
    } finally {
      job.finishedAt = Date.now()
      notifyJobs()
    }
  })()

  return { ok: true, id }
}

/** Default undo: remove the added asset ids from the active Library. */
export async function defaultRemoveAdded(ids: string[]): Promise<{ removed: number; error?: string }> {
  if (!ids.length) return { removed: 0 }
  try {
    const r = await runOp({ op: 'remove', ids })
    if (r.error) return { removed: 0, error: r.error }
    return { removed: ids.length }
  } catch (e) {
    return { removed: 0, error: e instanceof Error ? e.message : String(e) }
  }
}
