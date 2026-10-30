import { memo, useState } from 'react'
import { formatTime } from '../../../shared/timeline'
import type { JobProblem, JobSummary } from '../../../shared/jobs'

interface Props {
  jobs: JobSummary[]
  concurrency: number
  onConcurrency: (n: number) => void
  onAddOutputs: (id: string) => void
  onUseOutputs: (id: string) => void
}

const STATUS: Record<JobSummary['status'], string> = {
  queued: 'Waiting',
  running: 'Running',
  paused: 'Paused',
  done: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled'
}

const JobRow = memo(function JobRow({
  job,
  onAddOutputs,
  onUseOutputs
}: {
  job: JobSummary
  onAddOutputs: (id: string) => void
  onUseOutputs: (id: string) => void
}): React.JSX.Element {
  const [problems, setProblems] = useState<JobProblem[] | null>(null)
  const finished = job.done + job.failed + job.skipped
  const fraction = job.render ? job.render.fraction : job.total ? finished / job.total : 0
  const active = job.status === 'running' || job.status === 'queued' || job.status === 'paused'
  const showProblems = async (): Promise<void> => setProblems(problems ? null : await window.api.jobs.problems(job.id))

  return (
    <div className={`job-row status-${job.status}`}>
      <div className="job-head">
        <strong title={job.title}>{job.title}</strong>
        <span className={`pill ${job.status}`}>{STATUS[job.status]}</span>
      </div>
      {job.interrupted && (
        <p className="muted small">
          Stopped when the app closed. Finished files are kept; resuming redoes only the unfinished ones.
        </p>
      )}
      <div className="progress">
        <div style={{ width: `${Math.min(1, fraction) * 100}%` }} />
      </div>
      <div className="job-stats">
        {job.type === 'convert' ? (
          <span>
            {job.done.toLocaleString()} converted · {job.skipped.toLocaleString()} skipped · {job.failed.toLocaleString()} failed ·{' '}
            {job.total.toLocaleString()} total
          </span>
        ) : (
          <span>
            {job.done} of {job.total} video{job.total === 1 ? '' : 's'}
            {job.render ? ` · ${job.render.segmentsDone.toLocaleString()}/${job.render.segmentsTotal.toLocaleString()} clips prepared` : ''}
          </span>
        )}
        {job.status === 'running' && job.eta != null && <span>~{formatTime(job.eta)} left</span>}
        {job.status === 'done' && job.startedAt && job.finishedAt && (
          <span>took {formatTime((job.finishedAt - job.startedAt) / 1000)}</span>
        )}
      </div>
      {job.error && <p className="error small">{job.error}</p>}
      <div className="job-actions">
        {job.status === 'running' && (
          <button title="Stops after the files currently being converted" onClick={() => window.api.jobs.pause(job.id)}>
            Pause
          </button>
        )}
        {(job.status === 'paused' || (job.status === 'failed' && job.type === 'convert')) && (
          <button onClick={() => window.api.jobs.resume(job.id)}>Resume</button>
        )}
        {active && (
          <button className="danger" onClick={() => window.api.jobs.cancel(job.id)}>
            Cancel
          </button>
        )}
        {!active && (job.failed > 0 || job.status === 'failed') && (
          <button onClick={() => window.api.jobs.retry(job.id)}>{job.type === 'convert' ? 'Retry failed' : 'Retry'}</button>
        )}
        {(job.failed > 0 || job.skipped > 0) && (
          <button onClick={() => void showProblems()}>{problems ? 'Hide' : 'Show'} problems</button>
        )}
        {job.destRoot && (
          <button onClick={() => window.api.openPath(job.destRoot!)} title={job.destRoot}>
            Open folder
          </button>
        )}
        {job.type === 'convert' && job.done > 0 && !active && (
          <>
            <button title="Adds the converted files to the library as new items" onClick={() => onAddOutputs(job.id)}>
              Add to library
            </button>
            <button
              title="Points matching library items at the converted files, keeping their panels and timing. Originals stay on disk."
              onClick={() => onUseOutputs(job.id)}
            >
              Use in montage
            </button>
          </>
        )}
        {job.type === 'render' &&
          job.outputs.map((o) => (
            <button key={o} onClick={() => window.api.openPath(o)} title={o}>
              Play {o.split(/[\\/]/).pop()}
            </button>
          ))}
        {!active && (
          <button className="link" onClick={() => window.api.jobs.remove(job.id)}>
            Remove from list
          </button>
        )}
      </div>
      {problems && (
        <ul className="problem-list">
          {problems.length === 0 && <li className="muted">No problems.</li>}
          {problems.map((p, i) => (
            <li key={i} title={p.src}>
              <span className={`pill ${p.status === 'failed' ? 'warn' : ''}`}>{p.status}</span> {p.src.split(/[\\/]/).pop()}
              <span className="muted"> — {p.error ?? p.note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})

export function JobsPanel({ jobs, concurrency, onConcurrency, onAddOutputs, onUseOutputs }: Props): React.JSX.Element {
  const ordered = [...jobs].reverse()
  return (
    <div className="jobs-panel">
      <div className="jobs-toolbar">
        <h2>Jobs</h2>
        <label title="How many files are converted (or render workers used) at the same time. Lower keeps the computer responsive.">
          Work on
          <select value={concurrency} onChange={(e) => onConcurrency(Number(e.target.value))}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} at a time
              </option>
            ))}
          </select>
        </label>
        <span className="muted small">Jobs run one after another and are remembered if the app closes.</span>
      </div>
      {ordered.length === 0 && <p className="muted">No jobs yet. Conversions and renders show up here.</p>}
      <div className="jobs-list">
        {ordered.map((j) => (
          <JobRow key={j.id} job={j} onAddOutputs={onAddOutputs} onUseOutputs={onUseOutputs} />
        ))}
      </div>
    </div>
  )
}
