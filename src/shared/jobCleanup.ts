import type { JobStatus } from './jobs'

/**
 * Jobs tab cleanup: the Archive, removing records and deleting a job's output files. The rules are
 * here (pure) so the window and the main process agree; the main process always works the plan out
 * again from its own records when it deletes anything.
 */

/** Finished, failed and cancelled jobs; running, queued and paused ones can't be archived or cleaned up. */
export const isEnded = (s: JobStatus): boolean => s === 'done' || s === 'failed' || s === 'cancelled'

export interface CleanupJob {
  id: string
  status: JobStatus
  archivedAt?: number
  /** A job of a project with its own password that is locked: its outputs can't be deleted until unlocked. */
  projectLocked?: boolean
}

export type BulkAction = 'archive' | 'restore' | 'remove' | 'deleteOutputs'

export const BULK_REFUSAL = {
  active: 'still running, waiting or paused',
  archived: 'already archived',
  notArchived: 'not archived',
  locked: 'its project is locked: unlock it first'
} as const

/** Which of the chosen jobs an action applies to, and why the others are left alone. */
export function bulkTargets(jobs: CleanupJob[], ids: Iterable<string>, action: BulkAction): { ok: string[]; skipped: { id: string; reason: string }[] } {
  const byId = new Map(jobs.map((j) => [j.id, j]))
  const ok: string[] = []
  const skipped: { id: string; reason: string }[] = []
  for (const id of new Set(ids)) {
    const j = byId.get(id)
    if (!j) continue
    const reason = !isEnded(j.status)
      ? BULK_REFUSAL.active
      : action === 'archive' && j.archivedAt
        ? BULK_REFUSAL.archived
        : action === 'restore' && !j.archivedAt
          ? BULK_REFUSAL.notArchived
          : action === 'deleteOutputs' && j.projectLocked
            ? BULK_REFUSAL.locked
            : null
    if (reason) skipped.push({ id, reason })
    else ok.push(id)
  }
  return { ok, skipped }
}

/** "Archive all finished": every ended job still in the main list. */
export const finishedInList = (jobs: CleanupJob[]): string[] => jobs.filter((j) => isEnded(j.status) && !j.archivedAt).map((j) => j.id)

/** Archives or restores one job record; false when nothing changed (an active job is never archived). */
export function setArchived(job: { status: JobStatus; archivedAt?: number }, on: boolean, now = Date.now()): boolean {
  if (on) {
    if (!isEnded(job.status) || job.archivedAt) return false
    job.archivedAt = now
    return true
  }
  if (!job.archivedAt) return false
  delete job.archivedAt
  return true
}

/** Archive view: search the title (any word order, any case), newest or oldest first by when the job ended. */
export function archiveView<T extends { title: string; createdAt: number; finishedAt?: number; archivedAt?: number }>(jobs: T[], query: string, sort: 'newest' | 'oldest'): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const when = (j: T): number => j.finishedAt ?? j.createdAt
  return jobs
    .filter((j) => j.archivedAt && words.every((w) => j.title.toLowerCase().includes(w)))
    .sort((a, b) => (sort === 'newest' ? when(b) - when(a) : when(a) - when(b)))
}

// ---------- deleting output files ----------

/** One output of a job, as the main process found it. */
export interface OutputFact {
  jobId: string
  file: string
  /** Bytes on disk; null when the file isn't there. */
  size: number | null
  /** The file should be on disk (false: made only for the Library and removed once it had its copy). */
  expected: boolean
  /** The Library item made from it: its id, `locked` when its folder is locked, or null when there is none (any more). */
  asset: string | 'locked' | null
}

export interface DeletePlan {
  /** Moved to the Recycle Bin (after their Library item, if any, was taken out of the Library). */
  files: { jobId: string; path: string; size: number }[]
  /** Taken out through the Library's own remove (copies kept inside it are set aside in its Removed folder). */
  library: { jobId: string; assetId: string; file: string }[]
  /** Not there any more: skipped and reported. */
  missing: { jobId: string; path: string }[]
  /**
   * Library items in a locked folder: left as they are (unlock it to remove them). Only encrypted
   * copies can be locked (references are always unencrypted), so the kept file beside one is separate
   * and still goes to the Recycle Bin.
   */
  lockedLibrary: { jobId: string; file: string }[]
  /** Jobs left out entirely, with the reason. */
  blocked: { jobId: string; reason: string }[]
  bytes: number
}

const key = (p: string): string => p.replace(/\//g, '\\').toLowerCase()

/** What deleting these outputs would do. Each file and Library item appears once even if jobs share it. */
export function planOutputDeletion(facts: OutputFact[], blocked: { jobId: string; reason: string }[] = []): DeletePlan {
  const plan: DeletePlan = { files: [], library: [], missing: [], lockedLibrary: [], blocked: [...blocked], bytes: 0 }
  const seenFile = new Set<string>()
  const seenAsset = new Set<string>()
  for (const f of facts) {
    if (seenFile.has(key(f.file))) continue
    seenFile.add(key(f.file))
    if (f.asset === 'locked') plan.lockedLibrary.push({ jobId: f.jobId, file: f.file })
    else if (f.asset && !seenAsset.has(f.asset)) {
      seenAsset.add(f.asset)
      plan.library.push({ jobId: f.jobId, assetId: f.asset, file: f.file })
    }
    if (f.size != null) {
      plan.files.push({ jobId: f.jobId, path: f.file, size: f.size })
      plan.bytes += f.size
    } else if (f.expected || !f.asset) plan.missing.push({ jobId: f.jobId, path: f.file })
  }
  return plan
}

/** What happened, for the message afterwards. */
export interface DeleteResult {
  trashed: number
  /** Removed for good (only after the user agreed because the Recycle Bin wasn't available). */
  deleted: number
  library: number
  missing: number
  lockedLibrary: number
  blocked: number
  /** Files the Recycle Bin didn't take: the user is asked before they're deleted for good. */
  noRecycleBin: string[]
  /** Other failures (in use, no permission), one line each. */
  errors: string[]
}

export function deleteSummary(r: DeleteResult): string {
  const n = (k: number, one: string, many = `${one}s`): string => `${k.toLocaleString()} ${k === 1 ? one : many}`
  const parts: string[] = []
  if (r.trashed) parts.push(`${n(r.trashed, 'file')} moved to the Recycle Bin`)
  if (r.deleted) parts.push(`${n(r.deleted, 'file')} deleted permanently`)
  if (r.library) parts.push(`${n(r.library, 'item')} removed from the Library`)
  if (r.missing) parts.push(`${n(r.missing, 'file')} already gone (skipped)`)
  if (r.lockedLibrary) parts.push(`${n(r.lockedLibrary, 'Library item')} left in a locked folder`)
  if (r.blocked) parts.push(`${n(r.blocked, 'job')} skipped`)
  if (r.noRecycleBin.length) parts.push(`${n(r.noRecycleBin.length, 'file')} not deleted: the Recycle Bin isn’t available`)
  if (r.errors.length) parts.push(`${n(r.errors.length, 'file')} couldn’t be deleted`)
  return parts.length ? `${parts.join(' · ')}.` : 'Nothing to delete.'
}

export function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = b / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`
}
