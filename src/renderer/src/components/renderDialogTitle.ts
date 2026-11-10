import type { JobSummary } from '../../../shared/jobs'

export function renderDialogQueuedTitle(job: JobSummary | undefined): string {
  if (!job) return 'Queued…'
  if (job.status === 'done') return 'Done!'
  if (job.status === 'failed') return 'Render failed'
  if (job.status === 'cancelled') return 'Cancelled'
  if (job.status === 'paused') return 'Paused'
  if (job.status === 'queued') return 'Waiting for other jobs…'
  return 'Rendering…'
}
