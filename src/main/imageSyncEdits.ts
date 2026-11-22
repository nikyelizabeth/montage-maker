/**
 * Image Studio sync-edits batch (IMG-sync-edits / IG-4). Registers on the **existing** job queue via
 * `registerExternalJobs` — never a second runner; never blocks export. Applies quick-edit stack groups
 * to many paths in memory only; originals and protected media bytes are never written.
 *
 * Call `initImageSyncEdits` once from main (so unit tests can use enqueue without loading jobs.ts).
 */
import { randomUUID } from 'node:crypto'
import type { JobSummary } from '../shared/jobs'

/** Minimal Jobs-list hooks (matches `ExternalJobs` in jobs.ts; kept local so unit tests do not load jobs.ts). */
interface ExternalJobsHooks {
  list: () => JobSummary[]
  pause: (id: string) => boolean
  resume: (id: string) => boolean
  cancel: (id: string) => boolean
  retry: (id: string) => boolean
  remove: (ids: string[]) => number
  archive: (ids: string[], on: boolean) => number
  finishedIds: () => string[]
  lockDomains: (domains: Set<string>) => void
  lockPaused: () => number
}
import {
  cleanSyncChecklist,
  planSyncBatch,
  type SyncSettingId,
  type SyncTargetIn,
  type SyncTargetOut
} from '../shared/imageSyncEdits'
import { cleanQuickEdit, type QuickEditStack } from '../shared/imageQuickEdit'

export type ImageSyncJobStatus = JobSummary['status']

export interface ImageSyncJob {
  id: string
  title: string
  status: ImageSyncJobStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  done: number
  total: number
  failed: number
  skipped: number
  results: SyncTargetOut[]
  abort?: AbortController
  pauseGate?: { paused: boolean }
}

const jobs: ImageSyncJob[] = []
let notify: () => void = () => {}
let registered = false

function summarize(j: ImageSyncJob): JobSummary {
  return {
    id: j.id,
    type: 'image-sync',
    title: j.title,
    status: j.status,
    createdAt: j.createdAt,
    startedAt: j.startedAt,
    finishedAt: j.finishedAt,
    error: j.error,
    total: j.total,
    done: j.done,
    failed: j.failed,
    skipped: j.skipped,
    running: j.status === 'running' ? 1 : 0,
    eta: null,
    outputs: [],
    stages: j.done || j.total ? `Synced ${j.done} of ${j.total}` : undefined
  }
}

/** Wire into the existing Jobs list (call once from main). Safe to call again (no-op). */
export function initImageSyncEdits(deps: { notifyJobs: () => void; registerExternalJobs: (e: ExternalJobsHooks) => void }): void {
  notify = deps.notifyJobs
  if (registered) return
  registered = true
  deps.registerExternalJobs({
    list: () => jobs.map(summarize),
    pause: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j || j.status !== 'running') return false
      j.status = 'paused'
      if (j.pauseGate) j.pauseGate.paused = true
      notify()
      return true
    },
    resume: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j || j.status !== 'paused') return false
      j.status = 'running'
      if (j.pauseGate) j.pauseGate.paused = false
      notify()
      void pump(j)
      return true
    },
    cancel: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j || (j.status !== 'running' && j.status !== 'queued' && j.status !== 'paused')) return false
      j.abort?.abort()
      j.status = 'cancelled'
      j.finishedAt = Date.now()
      notify()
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
      notify()
      return before - jobs.length
    },
    archive: () => 0,
    finishedIds: () => jobs.filter((j) => j.status === 'done' || j.status === 'failed' || j.status === 'cancelled').map((j) => j.id),
    lockDomains: () => {
      // Edit stacks are not protected media bytes; lock does not cancel sync.
    },
    lockPaused: () => 0
  })
}

const yieldTick = (): Promise<void> => new Promise((r) => setImmediate(r))

async function waitWhilePaused(j: ImageSyncJob): Promise<boolean> {
  while (j.pauseGate?.paused) {
    if (j.abort?.signal.aborted) return false
    await yieldTick()
  }
  return !j.abort?.signal.aborted
}

async function pump(j: ImageSyncJob): Promise<void> {
  if (j.status !== 'running' && j.status !== 'queued') return
  j.status = 'running'
  j.startedAt ??= Date.now()
  notify()
  while (j.done < j.total) {
    if (j.abort?.signal.aborted) {
      j.status = 'cancelled'
      j.finishedAt = Date.now()
      notify()
      return
    }
    if (!(await waitWhilePaused(j))) {
      j.status = 'cancelled'
      j.finishedAt = Date.now()
      notify()
      return
    }
    if (j.abort?.signal.aborted) {
      j.status = 'cancelled'
      j.finishedAt = Date.now()
      notify()
      return
    }
    j.done++
    notify()
    await yieldTick()
  }
  j.status = 'done'
  j.finishedAt = Date.now()
  notify()
}

export interface EnqueueImageSyncRequest {
  source: unknown
  groups: unknown
  targets: SyncTargetIn[]
}

export type EnqueueImageSyncResult =
  | { ok: true; id: string; count: number; results: SyncTargetOut[] }
  | { ok: false; reason: string }

/**
 * Plan the sync (pure) then queue progress on the existing Jobs list. Returns applied stacks immediately
 * so the renderer can persist them; the job tracks progress/cancel for large sets without blocking the UI.
 */
export function enqueueImageSync(req: EnqueueImageSyncRequest): EnqueueImageSyncResult {
  const groups = cleanSyncChecklist(req.groups) as SyncSettingId[]
  if (!groups.length) return { ok: false, reason: 'Choose at least one setting to sync.' }
  const source = cleanQuickEdit(req.source)
  const targets = (Array.isArray(req.targets) ? req.targets : []).filter((t) => t && typeof t.path === 'string' && t.path)
  if (!targets.length) return { ok: false, reason: 'Choose at least one picture to sync onto.' }
  const results = planSyncBatch(source, targets, groups)
  if (!results.length) return { ok: false, reason: 'No pictures could be synced.' }
  const job: ImageSyncJob = {
    id: randomUUID(),
    title: `Sync edits · ${results.length.toLocaleString()} picture${results.length === 1 ? '' : 's'}`,
    status: 'queued',
    createdAt: Date.now(),
    done: 0,
    total: results.length,
    failed: 0,
    skipped: results.filter((r) => r.unchanged).length,
    results,
    abort: new AbortController(),
    pauseGate: { paused: false }
  }
  jobs.push(job)
  notify()
  void pump(job)
  return { ok: true, id: job.id, count: results.length, results }
}

/** Applied stacks for a finished (or in-progress) sync job — renderer persists these; originals stay untouched. */
export function imageSyncResults(id: string): { stack: QuickEditStack; path: string }[] | null {
  const j = jobs.find((x) => x.id === id)
  return j ? j.results.map((r) => ({ path: r.path, stack: r.stack })) : null
}

/** Test/helper: summaries of sync jobs currently registered on the external Jobs list. */
export function listImageSyncJobs(): JobSummary[] {
  return jobs.map(summarize)
}

/** Test helper: clear in-memory sync jobs between cases. */
export function resetImageSyncEditsForTests(): void {
  jobs.length = 0
}
