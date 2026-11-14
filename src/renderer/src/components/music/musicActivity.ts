/**
 * UX-8 Music Activity centre — pure helpers over the existing jobs queue.
 * Classifies music jobs, which controls are real, privacy-safe copy, and queue priority labels.
 * No Electron/React. Pause/resume are offered only when the job type supports them.
 */

import { jobPercent, type JobStatus, type JobSummary } from '../../../../shared/jobs'
import { isProtectedPath } from '../../../../shared/library'
import { shouldSuppressToast } from '../../../../shared/notifications'

/** Job types the Music Studio Activity centre owns (mix, stems, bounce, stretch, reverse, …). */
export const MUSIC_ACTIVITY_JOB_TYPES = new Set(['audio-render'] as const)

export type MusicActivityFilter = 'active' | 'history'

export interface MusicJobActions {
  pause: boolean
  resume: boolean
  cancel: boolean
  retry: boolean
}

export interface MusicActivityView {
  /** Running, waiting or paused music jobs, queue order (oldest first). */
  active: JobSummary[]
  /** Finished / failed / cancelled music jobs (newest first), not archived. */
  history: JobSummary[]
}

const ACTIVE: ReadonlySet<JobStatus> = new Set(['queued', 'running', 'paused'])
const HISTORY: ReadonlySet<JobStatus> = new Set(['done', 'failed', 'cancelled'])

export function isMusicActivityJob(job: Pick<JobSummary, 'type'>): boolean {
  return MUSIC_ACTIVITY_JOB_TYPES.has(job.type as 'audio-render')
}

/** Music jobs for the Activity centre: active queue + recent history (archives stay on the Jobs page). */
export function musicActivityView(jobs: readonly JobSummary[]): MusicActivityView {
  const music = jobs.filter((j) => isMusicActivityJob(j) && !j.archivedAt)
  const active = music.filter((j) => ACTIVE.has(j.status)).sort((a, b) => a.createdAt - b.createdAt)
  const history = music.filter((j) => HISTORY.has(j.status)).sort((a, b) => (b.finishedAt ?? b.createdAt) - (a.finishedAt ?? a.createdAt))
  return { active, history }
}

/**
 * Controls that are real for this job. Audio renders refuse pause/resume (cancel and start again);
 * cancel while queued/running; retry after fail/cancel.
 */
export function musicJobActions(job: Pick<JobSummary, 'type' | 'status' | 'needsCpu'>): MusicJobActions {
  if (!isMusicActivityJob(job)) {
    return { pause: false, resume: false, cancel: false, retry: false }
  }
  const active = ACTIVE.has(job.status)
  // Mix/stems/bounce: pause is not offered (engine cancels promptly instead).
  const pause = false
  const resume = false
  const cancel = active
  const retry = job.status === 'failed' || job.status === 'cancelled'
  return { pause, resume, cancel, retry }
}

/** Queue place among active music jobs (1-based). Null when the job is not in the active list. */
export function musicJobPriorityLabel(jobId: string, active: readonly Pick<JobSummary, 'id'>[]): string | null {
  const i = active.findIndex((j) => j.id === jobId)
  if (i < 0) return null
  if (active.length <= 1) return 'Only music job in the queue'
  return `Queue ${i + 1} of ${active.length}`
}

/** 0..1 progress when known; parses "Rendering the mix: N%" from stages for in-flight audio renders. */
export function musicJobProgressFraction(job: Pick<JobSummary, 'type' | 'total' | 'done' | 'skipped' | 'render' | 'extract' | 'stages' | 'status'>): number | null {
  if (job.status === 'done') return 1
  if (job.status === 'failed' || job.status === 'cancelled') return null
  const fromStages = job.stages?.match(/(\d+)\s*%/)
  if (fromStages) {
    const n = Number(fromStages[1])
    if (Number.isFinite(n)) return Math.max(0, Math.min(1, n / 100))
  }
  const pct = jobPercent(job)
  return pct == null ? null : pct / 100
}

export interface PrivacyDisplayOpts {
  /** Jobs section lock already replaced titles with "Locked job". */
  jobsLocked?: boolean
}

/** Title/body/error safe for toasts and the Activity list (no protected paths). */
export function privacySafeMusicJob(
  job: JobSummary,
  opts: PrivacyDisplayOpts = {}
): { title: string; detail: string | null; error: string | null; locked: boolean } {
  const locked = opts.jobsLocked === true || job.projectLocked === true || job.title === 'Locked job'
  if (locked) {
    return {
      title: 'Locked job',
      detail: null,
      error: job.error ? 'Failed' : null,
      locked: true
    }
  }
  const detailParts: string[] = []
  if (job.stages) detailParts.push(job.stages)
  if (job.library?.domain) detailParts.push('Saved encrypted in the Library')
  else if (job.destRoot && isProtectedPath(job.destRoot)) detailParts.push('Saved encrypted')
  else if (job.destRoot) detailParts.push('Saved to your chosen folder')
  if (job.outputs.some((p) => isProtectedPath(p))) {
    if (!detailParts.some((d) => /encrypt/i.test(d))) detailParts.push('Output is encrypted')
  }
  return {
    title: job.title,
    detail: detailParts.length ? detailParts.join(' · ') : null,
    error: job.error ?? null,
    locked: false
  }
}

/** Completion toasts stay quiet while recording/playing or under Do not disturb (shared UQ-8 rule). */
export function musicActivityNotificationsQuiet(opts: {
  now: number
  dndUntil: number | null
  playing: boolean
  recording: boolean
}): boolean {
  return shouldSuppressToast(opts)
}

export function musicActivityFilterList(view: MusicActivityView, filter: MusicActivityFilter): JobSummary[] {
  return filter === 'active' ? view.active : view.history
}

export const MUSIC_ACTIVITY_STATUS_LABEL: Record<JobStatus, string> = {
  queued: 'Waiting',
  running: 'Running',
  paused: 'Paused',
  done: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled'
}
