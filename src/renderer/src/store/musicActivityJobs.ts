/**
 * Model for the Music Activity centre: jobs.list / onChanged and cancel/retry/resume.
 * Views must not call window.api for these (docs/ARCHITECTURE-UI.md).
 */

import { useEffect, useState } from 'react'
import type { JobSummary } from '../../../shared/jobs'

/** Current jobs snapshot + live updates from the shared queue. */
export function useMusicActivityJobs(): JobSummary[] {
  const [jobs, setJobs] = useState<JobSummary[]>([])
  useEffect(() => {
    let alive = true
    void window.api.jobs.list().then((list) => {
      if (alive) setJobs(list)
    })
    const off = window.api.jobs.onChanged((list) => {
      if (alive) setJobs(list)
    })
    return () => {
      alive = false
      off()
    }
  }, [])
  return jobs
}

export function cancelMusicActivityJob(id: string): Promise<void> {
  return window.api.jobs.cancel(id)
}

export function retryMusicActivityJob(id: string): Promise<void> {
  return window.api.jobs.retry(id)
}

export function resumeMusicActivityJob(id: string): Promise<void> {
  return window.api.jobs.resume(id)
}
