import type { JobSummary } from '../../../shared/jobs'
import { Button } from '../ui/Button'

const ACTIVE = new Set(['running', 'queued', 'paused'])

export function jobsProgress(jobs: JobSummary[]): number {
  const active = jobs.filter((j) => ACTIVE.has(j.status))
  if (!active.length) return 0
  const sum = active.reduce((n, j) => {
    if (j.type === 'render') return n + (j.render?.fraction ?? 0)
    return n + (j.total ? (j.done + j.failed + j.skipped) / j.total : 0)
  }, 0)
  return sum / active.length
}

function Ring({ value }: { value: number }): React.JSX.Element {
  const r = 7
  const c = 2 * Math.PI * r
  return (
    <svg className="ring" width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <circle cx="9" cy="9" r={r} className="ring-bg" />
      <circle cx="9" cy="9" r={r} className="ring-fg" strokeDasharray={`${c * Math.min(1, value)} ${c}`} transform="rotate(-90 9 9)" />
    </svg>
  )
}

export function HeaderJobsChip({ active, jobs, onJobs }: { active: number; jobs: JobSummary[]; onJobs: () => void }): React.JSX.Element | null {
  if (active <= 0) return null
  return (
    <Button kind="ghost" className="tool-btn jobs-chip" title={`${active} unfinished job${active === 1 ? '' : 's'}, ${Math.round(jobsProgress(jobs) * 100)}% done. Open Jobs`} onClick={onJobs}>
      <Ring value={jobsProgress(jobs)} />
      {active}
    </Button>
  )
}
