/**
 * Browser Downloads box: extract (media download) jobs from the shared jobs queue.
 * Views must not call window.api for these (docs/ARCHITECTURE-UI.md).
 */

import { useEffect, useState } from 'react'
import type { JobStatus, JobSummary } from '../../../shared/jobs'

const ACTIVE: ReadonlySet<JobStatus> = new Set(['running', 'queued', 'paused'])

/** Extract jobs only, newest first (createdAt descending). */
export function browserDownloadJobs(jobs: readonly JobSummary[]): JobSummary[] {
  return jobs.filter((j) => j.type === 'extract').slice().sort((a, b) => b.createdAt - a.createdAt)
}

/** How many downloads are still in flight (for the toolbar badge). */
export function activeBrowserDownloadCount(jobs: readonly JobSummary[]): number {
  return browserDownloadJobs(jobs).filter((j) => ACTIVE.has(j.status)).length
}

function useJobsSnapshot(): JobSummary[] {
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

/** Live extract-job list for the Browser Downloads box. */
export function useBrowserDownloadJobs(): JobSummary[] {
  return browserDownloadJobs(useJobsSnapshot())
}

/** Active extract count for the Downloads toolbar badge. */
export function useActiveBrowserDownloadCount(): number {
  return activeBrowserDownloadCount(useJobsSnapshot())
}

export function pauseBrowserDownload(id: string): Promise<void> {
  return window.api.jobs.pause(id)
}

export function resumeBrowserDownload(id: string): Promise<void> {
  return window.api.jobs.resume(id)
}

export function cancelBrowserDownload(id: string): Promise<void> {
  return window.api.jobs.cancel(id)
}

export function retryBrowserDownload(id: string): Promise<void> {
  return window.api.jobs.retry(id)
}

/** Open the folder a finished download wrote to (first output's parent, else destRoot). */
export async function openBrowserDownloadFolder(job: Pick<JobSummary, 'outputs' | 'destRoot'>): Promise<void> {
  const out = job.outputs[0]
  if (out) {
    const slash = Math.max(out.lastIndexOf('/'), out.lastIndexOf('\\'))
    await window.api.openPath(slash > 0 ? out.slice(0, slash) : out)
    return
  }
  if (job.destRoot) await window.api.openPath(job.destRoot)
}
