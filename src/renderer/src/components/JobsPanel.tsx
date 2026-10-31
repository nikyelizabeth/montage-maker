import { memo, useEffect, useState } from 'react'
import { PerfStrip } from './PerfStrip'
import { shortDuration, timeRange } from './ExportEstimate'
import { formatTime } from '../../../shared/timeline'
import type { JobProblem, JobSummary } from '../../../shared/jobs'
import { folderPath, isProtectedPath } from '../../../shared/library'
import { useLibrary } from '../store/library'
import { encoderLabel, MODE_LABELS, type Budget, type PerfMode, type PerformanceSettings } from '../../../shared/perf'

interface Props {
  jobs: JobSummary[]
  performance: PerformanceSettings
  onPerformance: (p: PerformanceSettings) => void
  onOpenPerformance: () => void
  onAddOutputs: (id: string) => void
  onUseOutputs: (id: string) => void
  onOpenSplit: (file: string) => void
}

const STATUS: Record<JobSummary['status'], string> = {
  queued: 'Waiting',
  running: 'Running',
  paused: 'Paused',
  done: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled'
}

/** Where the job adds its files in the Library, and how many are there so far. */
function LibraryLine({ out }: { out: NonNullable<JobSummary['library']> }): React.JSX.Element {
  const lib = useLibrary()
  const name = out.folderId ? folderPath(lib?.folders ?? [], out.folderId).map((f) => f.name).join(' / ') || 'a protected folder' : 'the Library'
  return (
    <p className="muted small">
      {out.keepFile ? 'Also added to' : 'Saved only in'} {out.folderId ? `“${name}”` : name} ({out.domain ? 'encrypted' : 'unencrypted'})
      {out.delivered ? ` · ${out.delivered.toLocaleString()} added` : ''}
    </p>
  )
}

const JobRow = memo(function JobRow({
  job,
  onAddOutputs,
  onUseOutputs,
  onOpenSplit
}: {
  job: JobSummary
  onAddOutputs: (id: string) => void
  onUseOutputs: (id: string) => void
  onOpenSplit: (file: string) => void
}): React.JSX.Element {
  const [problems, setProblems] = useState<JobProblem[] | null>(null)
  const finished = job.done + job.failed + job.skipped
  const fraction = job.render ? job.render.fraction : job.total ? finished / job.total : 0
  const active = job.status === 'running' || job.status === 'queued' || job.status === 'paused'
  const showProblems = async (): Promise<void> => setProblems(problems ? null : await window.api.jobs.problems(job.id))
  const playable = job.outputs.filter((o) => !isProtectedPath(o))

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
        ) : job.type === 'split' ? (
          <span>
            {job.done.toLocaleString()} of {job.total.toLocaleString()} piece{job.total === 1 ? '' : 's'}
            {job.failed ? ` · ${job.failed.toLocaleString()} failed` : ''} · {job.copy ? 'copied' : 're-encoded'}
          </span>
        ) : (
          <span>
            {job.done} of {job.total} video{job.total === 1 ? '' : 's'}
            {job.render ? ` · ${job.render.segmentsDone.toLocaleString()}/${job.render.segmentsTotal.toLocaleString()} clips prepared` : ''}
          </span>
        )}
        {job.status === 'running' && job.eta != null && <span>~{shortDuration(job.eta)} left</span>}
        {job.status === 'done' && job.startedAt && job.finishedAt && (
          <span>took {formatTime((job.finishedAt - job.startedAt) / 1000)}</span>
        )}
      </div>
      {job.timing && (job.status === 'queued' || job.status === 'running') && (
        <p className="muted small job-timing">
          {job.timing.waiting && job.timing.waiting.mid > 0 ? `Starts in ${timeRange(job.timing.waiting)} · ` : ''}
          {job.timing.processing ? `${job.status === 'running' ? 'Remaining' : 'Takes'} ${timeRange(job.timing.processing)}` : 'Estimating…'}
          {job.timing.finishAt ? ` · done around ${new Date(job.timing.finishAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
        </p>
      )}
      {job.render?.etaNote && job.status === 'running' && <p className="muted small">{job.render.etaNote}</p>}
      {job.status === 'running' ? (
        <PerfStrip job={job} />
      ) : (
        <>
          {job.stages && <p className="muted small">{job.stages}</p>}
          {job.fallback && <p className="warn-text small">{job.fallback}</p>}
          {job.warnings?.map((w) => (
            <p key={w} className="warn-text small">
              {w}
            </p>
          ))}
        </>
      )}
      {job.needsCpu && (
        <p className="warn-text small">
          Waiting for you: {job.needsCpu} Continuing on the CPU keeps everything already finished and redoes only what used that encoder.
        </p>
      )}
      {job.library && <LibraryLine out={job.library} />}
      {job.error && <p className="error small">{job.error}</p>}
      <div className="job-actions">
        {job.needsCpu && (
          <button className="primary" onClick={() => window.api.jobs.continueOnCpu(job.id)}>
            Continue on CPU
          </button>
        )}
        {job.status === 'running' && (
          <button title="Stops after the files currently being converted" onClick={() => window.api.jobs.pause(job.id)}>
            Pause
          </button>
        )}
        {job.spacePaused && job.status === 'paused' && (
          <button onClick={() => void window.api.jobs.changeOutputDir(job.id)}>Choose another output folder…</button>
        )}
        {!job.needsCpu && (job.status === 'paused' || (job.status === 'failed' && job.type !== 'render')) && (
          <button onClick={() => window.api.jobs.resume(job.id)}>Resume</button>
        )}
        {active && (
          <button className="danger" onClick={() => window.api.jobs.cancel(job.id)}>
            Cancel
          </button>
        )}
        {!active && (job.failed > 0 || job.status === 'failed') && (
          <button onClick={() => window.api.jobs.retry(job.id)}>{job.type === 'render' ? 'Retry' : 'Retry failed'}</button>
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
            <button title="Adds the converted files to this project’s media as new items" onClick={() => onAddOutputs(job.id)}>
              Add to project
            </button>
            <button
              title="Points matching library items at the converted files, keeping their panels and timing. Originals stay on disk."
              onClick={() => onUseOutputs(job.id)}
            >
              Use in montage
            </button>
          </>
        )}
        {(job.type === 'render' || job.type === 'split') &&
          playable.slice(0, 12).map((o) => (
            <button key={o} onClick={() => window.api.openPath(o)} title={o}>
              Play {o.split(/[\\/]/).pop()}
            </button>
          ))}
        {(job.type === 'render' || job.type === 'split') && playable.length > 12 && (
          <span className="muted small">and {(playable.length - 12).toLocaleString()} more in the folder</span>
        )}
        {(job.type === 'render' || job.type === 'split') && job.outputs.length > 0 && !active && (
          <button title="Adds the finished files to this project’s media" onClick={() => onAddOutputs(job.id)}>
            Add to project
          </button>
        )}
        {job.type === 'render' && job.outputs.length === 1 && !active && (
          <button title="Cut this file into parts or save extracts. The montage isn’t changed." onClick={() => onOpenSplit(job.outputs[0])}>
            Open in Split / Trim
          </button>
        )}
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

export function JobsPanel({ jobs, performance, onPerformance, onOpenPerformance, onAddOutputs, onUseOutputs, onOpenSplit }: Props): React.JSX.Element {
  const ordered = [...jobs].reverse()
  const [budget, setBudget] = useState<Budget | null>(null)
  useEffect(() => {
    void window.api.perf.preview(performance).then(setBudget)
    return window.api.perf.onChanged(() => void window.api.perf.preview(performance).then(setBudget))
  }, [performance])

  return (
    <div className="jobs-panel">
      <div className="jobs-toolbar">
        <h2>Jobs</h2>
        <label title="Same setting as in Performance…. Applies to jobs added from now on.">
          Performance
          <select
            value={performance.mode}
            onChange={(e) => {
              const mode = e.target.value as PerfMode
              if (mode === 'custom') onOpenPerformance()
              else onPerformance({ ...performance, mode })
            }}
          >
            {(Object.keys(MODE_LABELS) as PerfMode[]).map((m) => (
              <option key={m} value={m}>
                {MODE_LABELS[m].label}
              </option>
            ))}
          </select>
        </label>
        {budget && (
          <span className="small">
            {budget.workers} file{budget.workers === 1 ? '' : 's'} / {budget.segmentWorkers} clips at a time · {encoderLabel(budget.encoder)}
          </span>
        )}
        <button onClick={onOpenPerformance}>Details…</button>
        <span className="muted small">Jobs run one after another and are remembered if the app closes.</span>
      </div>
      {ordered.length === 0 && <p className="muted">No jobs yet. Conversions and renders show up here.</p>}
      <div className="jobs-list">
        {ordered.map((j) => (
          <JobRow key={j.id} job={j} onAddOutputs={onAddOutputs} onUseOutputs={onUseOutputs} onOpenSplit={onOpenSplit} />
        ))}
      </div>
    </div>
  )
}
