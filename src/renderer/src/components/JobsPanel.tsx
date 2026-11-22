import { memo, useCallback, useEffect, useState } from 'react'
import { BackgroundControls } from './BackgroundControls'
import { EmptyState } from './EmptyState'
import { JOBS_ARCHIVE_EMPTY, JOBS_EMPTY } from '../../../shared/emptyStates'
import { Button, ErrorNotice, ProgressBar } from '../ui'
import { PerfStrip } from './PerfStrip'
import { PopOutButton } from './PopOut'
import { ConfirmDialog, DeleteOutputsDialog } from './JobsCleanup'
import { archiveView, bulkTargets, finishedInList } from '../../../shared/jobCleanup'
import { shortDuration, timeRange } from './ExportEstimate'
import { formatTime } from '../../../shared/timeline'
import type { JobProblem, JobSummary } from '../../../shared/jobs'
import { folderPath, isProtectedPath } from '../../../shared/library'
import { formatBytes } from '../../../shared/jobCleanup'
import { useLibrary } from '../store/library'
import { playOutputs } from '../store/player'
import { queueForOutputs } from '../../../shared/playerSources'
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

const ACTIVE = new Set<JobSummary['status']>(['running', 'queued', 'paused'])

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

const when = (t: number): string => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

/** One-line progress summary of a job, by job type, plus ETA / duration. */
function JobStats({ job }: { job: JobSummary }): React.JSX.Element {
  return (
    <div className="job-stats">
      {job.type === 'extract' && job.extract ? (
        <span>
          {job.status === 'running' ? `${job.extract.stage[0]!.toUpperCase()}${job.extract.stage.slice(1)} · ` : ''}
          {job.done.toLocaleString()} of {job.total.toLocaleString()} item{job.total === 1 ? '' : 's'}
          {job.failed ? ` · ${job.failed.toLocaleString()} failed` : ''}
          {job.extract.bytes > 0 ? ` · ${formatBytes(job.extract.bytes)}${job.extract.totalBytes ? ` of ${formatBytes(job.extract.totalBytes)}` : ''}` : ''}
        </span>
      ) : job.type === 'convert' ? (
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
  )
}

/** Destination note and per-item list of a download (extract) job. */
function ExtractDetails({ extract }: { extract: NonNullable<JobSummary['extract']> }): React.JSX.Element {
  return (
    <div className="muted small">
      <p>
        Saves to {extract.destination}. {extract.compat === 'enhanced' ? 'Enhanced Compatibility is on. ' : ''}{extract.convert ? ' Downloaded originals are kept temporarily as ordinary files in a private temporary folder and removed when the conversion ends.' : ''}
      </p>
      <ul className="extract-items">
        {extract.items.map((it, i) => (
          <li key={i} className={it.status === 'failed' ? 'error' : ''}>
            {it.name} · {it.status === 'paused' ? 'paused' : it.status === 'done' ? 'done' : it.status === 'failed' ? 'failed' : it.stage.toLowerCase()}
            {it.bytes > 0 && it.status !== 'done' ? ` · ${formatBytes(it.bytes)}${it.totalBytes ? ` of ${formatBytes(it.totalBytes)}` : ''}` : ''}
            {it.note ? ` · ${it.note}` : ''}
            {it.error ? ` · ${it.error}` : ''}
            {it.tried && it.tried.length > 0 && (
              <details>
                <summary>What was tried{it.enhancedMayHelp ? ' (Enhanced Compatibility may help)' : ''}</summary>
                <ul>
                  {it.tried.map((t, k) => (
                    <li key={k}>{t}</li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

const JobRow = memo(function JobRow({
  job,
  selected,
  onSelect,
  onDeleteOutputs,
  onAddOutputs,
  onUseOutputs,
  onOpenSplit,
  onMessage
}: {
  job: JobSummary
  selected: boolean
  onSelect: (id: string, on: boolean) => void
  onDeleteOutputs: (ids: string[]) => void
  onAddOutputs: (id: string) => void
  onUseOutputs: (id: string) => void
  onOpenSplit: (file: string) => void
  onMessage: (m: string) => void
}): React.JSX.Element {
  const [problems, setProblems] = useState<JobProblem[] | null>(null)
  const finished = job.done + job.failed + job.skipped
  const fraction = job.render ? job.render.fraction : job.total ? finished / job.total : 0
  const active = job.status === 'running' || job.status === 'queued' || job.status === 'paused'
  const showProblems = async (): Promise<void> => setProblems(problems ? null : await window.api.jobs.problems(job.id))
  const gone = !!job.outputsDeletedAt

  const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)))
  return (
    <div className={`job-row status-${job.status}${selected ? ' selected' : ''}`} data-job={job.id}>
      <div className="job-head">
        <span className="job-pick">
          {!active && (
            <input
              type="checkbox"
              checked={selected}
              aria-label="Select this job"
              title="Select this job for Archive, Remove from list or Delete output files of selected…"
              onChange={(e) => onSelect(job.id, e.target.checked)}
            />
          )}
          <strong title={job.title}>{job.title}</strong>
        </span>
        <span className={`pill ${job.status}`} title={STATUS[job.status]}>
          {job.status === 'running' || job.status === 'paused' ? `${STATUS[job.status]} · ${pct}%` : STATUS[job.status]}
        </span>
      </div>
      {job.projectLocked && <p className="muted small">Export of a project with its own password (locked). Open and unlock the project to see more or to delete its output files.</p>}
      {job.archivedAt && <p className="muted small">Archived {when(job.archivedAt)}{job.finishedAt ? ` · ended ${when(job.finishedAt)}` : ''}</p>}
      {gone && <p className="muted small">Output files deleted {when(job.outputsDeletedAt!)} (moved to the Recycle Bin or removed from the Library).</p>}
      {job.interrupted && (
        <p className="muted small">
          Stopped when the app closed. Finished files are kept; resuming redoes only the unfinished ones.
        </p>
      )}
      <ProgressBar label={`${job.title} progress`} value={fraction} />
      <JobStats job={job} />
      <JobDetails job={job} />
      <JobActions
        job={job}
        problems={problems}
        onToggleProblems={() => void showProblems()}
        onDeleteOutputs={onDeleteOutputs}
        onAddOutputs={onAddOutputs}
        onUseOutputs={onUseOutputs}
        onOpenSplit={onOpenSplit}
        onMessage={onMessage}
      />
    </div>
  )
})

/** Timing, progress detail, warnings and errors of a job row. */
function JobDetails({ job }: { job: JobSummary }): React.JSX.Element {
  return (
    <>
      {job.timing && (job.status === 'queued' || job.status === 'running') && (
        <p className="muted small job-timing">
          {job.timing.waiting && job.timing.waiting.mid > 0 ? `Starts in ${timeRange(job.timing.waiting)} · ` : ''}
          {job.timing.processing ? `${job.status === 'running' ? 'Remaining' : 'Takes'} ${timeRange(job.timing.processing)}` : 'Estimating…'}
          {job.timing.finishAt ? ` · done around ${new Date(job.timing.finishAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
        </p>
      )}
      {job.render?.etaNote && job.status === 'running' && <p className="muted small">{job.render.etaNote}</p>}
      {job.extract && <ExtractDetails extract={job.extract} />}
      {job.status === 'running' && job.type !== 'extract' ? (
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
      {job.error && (
        <>
          <ErrorNotice error={job.error} />
          <p className="muted small">Details: {job.error}</p>
        </>
      )}
    </>
  )
}

type JobActionsProps = {
  job: JobSummary
  problems: JobProblem[] | null
  onToggleProblems: () => void
  onDeleteOutputs: (ids: string[]) => void
  onAddOutputs: (id: string) => void
  onUseOutputs: (id: string) => void
  onOpenSplit: (file: string) => void
  onMessage: (m: string) => void
}

/** Action buttons and the problem list of a job row. */
function JobActions({ job, problems, onToggleProblems, onDeleteOutputs, onAddOutputs, onUseOutputs, onOpenSplit, onMessage }: JobActionsProps): React.JSX.Element {
  const active = job.status === 'running' || job.status === 'queued' || job.status === 'paused'
  const playable = job.outputs.filter((o) => !isProtectedPath(o))
  const gone = !!job.outputsDeletedAt
  return (
    <>
      <div className="job-actions">
        <JobControlButtons job={job} active={active} gone={gone} onMessage={onMessage} />
        <JobOutputButtons
          job={job}
          active={active}
          gone={gone}
          playable={playable}
          problems={problems}
          onToggleProblems={onToggleProblems}
          onDeleteOutputs={onDeleteOutputs}
          onAddOutputs={onAddOutputs}
          onUseOutputs={onUseOutputs}
          onOpenSplit={onOpenSplit}
        />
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
    </>
  )
}

/** Run-control buttons: continue, pause, resume, cancel, retry. */
function JobControlButtons({ job, active, gone, onMessage }: { job: JobSummary; active: boolean; gone: boolean; onMessage: (m: string) => void }): React.JSX.Element {
  return (
    <>
        {job.needsCpu && (
          <Button
            kind="primary"
            title="Carry on with the CPU encoder instead. Finished work is kept; only what used the failed encoder is redone."
            onClick={() => window.api.jobs.continueOnCpu(job.id)}
          >
            Continue on CPU
          </Button>
        )}
        {job.status === 'running' && (
          <Button
            title={job.type === 'convert' ? 'Stops after the files currently being converted. Resume carries on from there.' : 'Pauses the job; Resume carries on from there.'}
            onClick={() => window.api.jobs.pause(job.id)}
          >
            Pause
          </Button>
        )}
        {job.spacePaused && job.status === 'paused' && (
          <button
            title="The job paused because a drive it writes to ran low on space. Pick a folder with more free space, then resume."
            onClick={() => void window.api.jobs.changeOutputDir(job.id)}
          >
            Choose another output folder…
          </button>
        )}
        {!job.needsCpu && (job.status === 'paused' || (job.status === 'failed' && job.type !== 'render')) && (
          <button
            title={job.status === 'failed' ? 'Try the job again from where it stopped; finished files are kept' : 'Carry on from where the job was paused'}
            onClick={() => window.api.jobs.resume(job.id)}
          >
            Resume
          </button>
        )}
        {active && (
          <Button kind="danger" title="Stops the job for good; it can't be resumed afterwards. Use Pause to continue later." onClick={() => window.api.jobs.cancel(job.id)}>
            Cancel
          </Button>
        )}
        {job.type === 'library-combine' && job.status === 'done' && (job.done > 0 || (job.stages ?? '').includes('Added')) && (
          <Button
            kind="danger"
            title="Removes the items this combine added to the Library. The source Library is unchanged."
            onClick={() =>
              void window.api.library.combineRemoveAdded(job.id).then((r) => {
                if (r.error) onMessage(r.error)
                else onMessage(`Removed ${r.removed.toLocaleString()} item${r.removed === 1 ? '' : 's'} this combine added.`)
              })
            }
          >
            Remove what this combine added
          </Button>
        )}
        {!active && !gone && (job.failed > 0 || job.status === 'failed') && (
          <button
            title={job.type === 'render' ? 'Queue the unfinished videos of this export again' : 'Queue only the files that failed again; finished ones are left as they are'}
            onClick={() => window.api.jobs.retry(job.id)}
          >
            {job.type === 'render' ? 'Retry' : 'Retry failed'}
          </button>
        )}
    </>
  )
}

type JobOutputButtonsProps = Omit<JobActionsProps, 'onMessage'> & { active: boolean; gone: boolean; playable: string[] }

/** Buttons that act on a job's output files and its problem list. */
function JobOutputButtons({ job, active, gone, playable, problems, onToggleProblems, onDeleteOutputs, onAddOutputs, onUseOutputs, onOpenSplit }: JobOutputButtonsProps): React.JSX.Element {
  return (
    <>
        {job.type === 'extract' && job.outputs.length > 0 && (
          <button onClick={() => window.api.openPath(job.outputs[0]!.replace(/[\/][^\/]*$/, ''))} title="Open the folder the files were saved to">
            Open folder
          </button>
        )}
        {job.type !== 'extract' && (job.failed > 0 || job.skipped > 0) && (
          <button title={problems ? 'Hide the list of failed and skipped files' : 'List the files that failed or were skipped, with the reason for each'} onClick={onToggleProblems}>
            {problems ? 'Hide' : 'Show'} problems
          </button>
        )}
        {job.destRoot && (
          <button onClick={() => window.api.openPath(job.destRoot!)} title={`Open the output folder: ${job.destRoot}`}>
            Open folder
          </button>
        )}
        {job.type === 'convert' && job.done > 0 && !active && !gone && (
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
            <button key={o} onClick={() => window.api.openPath(o)} title={`Open in your default player: ${o}`}>
              Play {o.split(/[\\/]/).pop()}
            </button>
          ))}
        {!active && !gone && queueForOutputs(job.outputs) && (
          <button title="Plays this job’s output files in the Montage Maker player. A file that was moved or deleted shows a message there." onClick={() => playOutputs(job.outputs)}>
            Play output
          </button>
        )}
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
          <button
            title={job.archivedAt ? 'Puts this job back in the main Jobs list' : 'Moves this job to the Archive (Archive view above). Nothing is deleted; Restore brings it back.'}
            onClick={() => void window.api.jobs.archive([job.id], !job.archivedAt)}
          >
            {job.archivedAt ? 'Restore to list' : 'Archive'}
          </button>
        )}
        {!active && !gone && job.type !== 'extract' && (job.done > 0 || job.outputs.length > 0) && (
          <button
            disabled={job.projectLocked}
            title={
              job.projectLocked
                ? 'This project is locked. Open and unlock it first, then delete its output files.'
                : 'Moves this job’s output files to the Windows Recycle Bin after showing which files and how much space. Files added to the Library are removed from the Library first.'
            }
            onClick={() => onDeleteOutputs([job.id])}
          >
            Delete output files…
          </button>
        )}
        {!active && (
          <button className="link" title="Removes this entry from the Jobs list only. Finished files stay where they were saved." onClick={() => window.api.jobs.remove(job.id)}>
            Remove from list
          </button>
        )}
    </>
  )
}

export function JobsPanel({ jobs, performance, onPerformance, onOpenPerformance, onAddOutputs, onUseOutputs, onOpenSplit }: Props): React.JSX.Element {
  const [view, setView] = useState<'list' | 'archive'>('list')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [deleting, setDeleting] = useState<string[] | null>(null)
  const [confirm, setConfirm] = useState<{ title: string; body: string; ok: string; danger?: boolean; run: () => void } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const archived = jobs.filter((j) => j.archivedAt)
  const ordered = view === 'archive' ? archiveView(jobs, query, sort) : [...jobs].reverse().filter((j) => !j.archivedAt)
  const shown = new Set(ordered.map((j) => j.id))
  // Only what's visible in this view stays selected (switching views or a search narrows it).
  const picked = [...selected].filter((id) => shown.has(id))
  const finishedCount = finishedInList(jobs).length
  const [budget, setBudget] = useState<Budget | null>(null)
  useEffect(() => {
    void window.api.perf.preview(performance).then(setBudget)
    return window.api.perf.onChanged(() => void window.api.perf.preview(performance).then(setBudget))
  }, [performance])
  const onSelect = useCallback(
    (id: string, on: boolean) =>
      setSelected((s) => {
        const next = new Set(s)
        if (on) next.add(id)
        else next.delete(id)
        return next
      }),
    []
  )
  const onDeleteOutputs = useCallback((ids: string[]) => setDeleting(ids), [])
  const clearSelection = (): void => setSelected(new Set())
  const plural = (n: number, one: string): string => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`
  const bulk = (action: 'archive' | 'restore' | 'remove'): void => {
    const { ok, skipped } = bulkTargets(jobs, picked, action)
    if (!ok.length) {
      setMessage(`Nothing to ${action === 'remove' ? 'remove' : action}: ${[...new Set(skipped.map((s) => s.reason))].join('; ') || 'no jobs selected'}.`)
      return
    }
    const note = skipped.length ? ` ${plural(skipped.length, 'selected job')} ${skipped.length === 1 ? 'is' : 'are'} left as ${skipped.length === 1 ? 'it is' : 'they are'}.` : ''
    const run = (): void => {
      const done = action === 'remove' ? window.api.jobs.removeMany(ok) : window.api.jobs.archive(ok, action === 'archive')
      void done.then((n) => setMessage(`${plural(n, 'job')} ${action === 'archive' ? 'archived' : action === 'restore' ? 'restored to the list' : 'removed from the list'}.`))
      clearSelection()
    }
    setConfirm(
      action === 'archive'
        ? { title: 'Archive selected jobs', body: `Move ${plural(ok.length, 'job')} to the Archive? Files aren’t touched; Restore brings them back.${note}`, ok: 'Archive', run }
        : action === 'restore'
          ? { title: 'Restore selected jobs', body: `Put ${plural(ok.length, 'job')} back in the main Jobs list?${note}`, ok: 'Restore', run }
          : { title: 'Remove selected jobs', body: `Remove ${plural(ok.length, 'job')} from the list? Their output files stay where they were saved.${note}`, ok: 'Remove from list', danger: true, run }
    )
  }

  return (
    <div className="jobs-panel">
      <div className="jobs-toolbar">
        <div className="jobs-toolbar-group jobs-toolbar-primary" role="group" aria-label="Jobs">
          <h2>Render queue</h2>
          <PopOutButton id="jobs" label="Jobs" />
          <span className="muted small jobs-bg-note" title="Exports (the Deliver step in some editors) keep running when you close the Export window; progress stays here on Jobs">
            Keep working while exporting
          </span>
          <button title="Open Performance settings: mode, video encoder, files at a time, processor threads and memory, with a benchmark of this computer." onClick={onOpenPerformance}>
            Details…
          </button>
        </div>
        <div className="jobs-toolbar-group jobs-toolbar-secondary" role="group" aria-label="Performance">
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
        </div>
        <div className="jobs-toolbar-group jobs-toolbar-advanced" role="group" aria-label="Background work">
          <BackgroundControls jobs={jobs} />
          <span className="muted small">Jobs run one after another and are remembered if the app closes.</span>
        </div>
      </div>
      <div className="jobs-views">
        <button className={view === 'list' ? 'active' : ''} title="Running, waiting and recent jobs" onClick={() => setView('list')}>
          Jobs
        </button>
        <button className={view === 'archive' ? 'active' : ''} title="Jobs you archived: search, sort, restore to the list or remove them" onClick={() => setView('archive')}>
          Archive ({archived.length.toLocaleString()})
        </button>
        {view === 'list' ? (
          <button
            disabled={!finishedCount}
            title="Moves every finished, failed and cancelled job to the Archive. Running, waiting and paused jobs stay. Files aren’t touched."
            onClick={() =>
              setConfirm({
                title: 'Archive all finished jobs',
                body: `Move ${plural(finishedCount, 'finished, failed or cancelled job')} to the Archive? Files aren’t touched; Restore brings them back.`,
                ok: 'Archive all',
                run: () => void window.api.jobs.archiveAllFinished().then((n) => setMessage(`${plural(n, 'job')} archived.`))
              })
            }
          >
            Archive all finished
          </button>
        ) : (
          <button
            disabled={!archived.length}
            title="Removes every archived job record. Output files are not touched (use Delete output files… for those)."
            onClick={() =>
              setConfirm({
                title: 'Clear archive',
                body: `Remove ${plural(archived.length, 'archived job')} for good? Only the records go; output files stay where they were saved.`,
                ok: 'Clear archive',
                danger: true,
                run: () => {
                  clearSelection()
                  void window.api.jobs.clearArchive().then((n) => setMessage(`${plural(n, 'archived job')} removed.`))
                }
              })
            }
          >
            Clear archive
          </button>
        )}
        {message && (
          <span className="muted small jobs-message" role="status">
            {message}
          </span>
        )}
      </div>
      {view === 'archive' && (
        <div className="jobs-bulk">
          <input type="search" placeholder="Search archived jobs" aria-label="Search archived jobs" title="Finds archived jobs by their title" value={query} onChange={(e) => setQuery(e.target.value)} />
          <label title="Sort archived jobs by when they ended">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
        </div>
      )}
      {ordered.some((j) => !ACTIVE.has(j.status)) && (
        <div className="jobs-bulk">
          <label title="Select every finished, failed or cancelled job shown here">
            <input
              type="checkbox"
              checked={picked.length > 0 && picked.length === ordered.filter((j) => !ACTIVE.has(j.status)).length}
              onChange={(e) => setSelected(e.target.checked ? new Set(ordered.filter((j) => !ACTIVE.has(j.status)).map((j) => j.id)) : new Set())}
            />{' '}
            Select all
          </label>
          {picked.length > 0 && (
            <>
              <span className="small">{plural(picked.length, 'job')} selected</span>
              {view === 'list' ? (
                <button title="Moves the selected jobs to the Archive. Files aren’t touched." onClick={() => bulk('archive')}>
                  Archive selected
                </button>
              ) : (
                <button title="Puts the selected jobs back in the main Jobs list" onClick={() => bulk('restore')}>
                  Restore selected
                </button>
              )}
              <button title="Removes the selected job records. Their output files stay where they were saved." onClick={() => bulk('remove')}>
                Remove selected from list
              </button>
              <button
                title="Moves the output files of the selected jobs to the Windows Recycle Bin, after one confirmation with the count and size. Jobs of locked projects are skipped."
                onClick={() => setDeleting(picked)}
              >
                Delete output files of selected…
              </button>
              <button className="link" onClick={clearSelection}>
                Clear selection
              </button>
            </>
          )}
        </div>
      )}
      {ordered.length === 0 &&
        (view === 'archive' && archived.length ? (
          <p className="muted">No archived jobs match the search.</p>
        ) : (
          <EmptyState model={view === 'archive' ? JOBS_ARCHIVE_EMPTY : JOBS_EMPTY} />
        ))}
      <div className="jobs-list">
        {ordered.map((j) => (
          <JobRow
            key={j.id}
            job={j}
            selected={selected.has(j.id)}
            onSelect={onSelect}
            onDeleteOutputs={onDeleteOutputs}
            onAddOutputs={onAddOutputs}
            onUseOutputs={onUseOutputs}
            onOpenSplit={onOpenSplit}
            onMessage={setMessage}
          />
        ))}
      </div>
      {confirm && <ConfirmDialog title={confirm.title} body={confirm.body} ok={confirm.ok} danger={confirm.danger} onOk={confirm.run} onClose={() => setConfirm(null)} />}
      {deleting && (
        <DeleteOutputsDialog
          ids={deleting}
          onDone={(m) => {
            setMessage(m)
            clearSelection()
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
