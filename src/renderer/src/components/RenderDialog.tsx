import { useEffect, useRef, useState } from 'react'
import { PerfStrip } from './PerfStrip'
import { withoutFiles } from '../../../shared/montage/generate'
import { formatTime } from '../../../shared/timeline'
import { outputSummary } from './SettingsPanel'
import type { JobSummary, RenderCheck } from '../../../shared/jobs'
import type { Project } from '../../../shared/types'

interface Props {
  project: Project
  jobs: JobSummary[]
  outputDir: string
  onChooseOutputDir: () => void
  onRelink: (paths: string[]) => void
  onClose: () => void
}

type Phase =
  | { kind: 'setup' }
  | { kind: 'checking' }
  | { kind: 'problems'; check: RenderCheck }
  | { kind: 'error'; message: string }
  | { kind: 'queued'; id: string }

const STAGES: Record<string, string> = {
  segments: 'Preparing clips',
  assemble: 'Joining clips',
  audio: 'Preparing music',
  compose: 'Encoding final video',
  done: 'Finishing'
}

const base = (p: string): string => p.split(/[\\/]/).pop() ?? p

export function RenderDialog({ project, jobs, outputDir, onChooseOutputDir, onRelink, onClose }: Props): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })
  const [skipped, setSkipped] = useState<string[]>([])
  const started = useRef(false)

  const enqueue = async (skip: string[]): Promise<void> => {
    const drop = new Set(skip)
    // Skipping is only ever done after the user confirms it, and only for the listed files.
    const p: Project = withoutFiles(project, drop)
    if (!p.media.length) {
      setPhase({ kind: 'error', message: 'Nothing left to render after skipping the missing files.' })
      return
    }
    setSkipped(skip)
    const id = await window.api.addRenderJob(p, skip)
    setPhase({ kind: 'queued', id })
  }

  useEffect(() => {
    if (phase.kind !== 'checking' || started.current) return
    started.current = true
    void window.api.checkRender(project).then((check) => {
      if (check.spaceError) setPhase({ kind: 'error', message: check.spaceError })
      else if (check.missing.length || check.corrupt.length) setPhase({ kind: 'problems', check })
      else void enqueue([])
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, phase.kind])

  if (phase.kind === 'setup') {
    const s = project.render
    const videos = Math.max(1, s.batchCount)
    return (
      <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="modal export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-title">
          <h2 id="export-title">Export video</h2>
          <dl className="export-facts">
            <dt>Format</dt>
            <dd>MP4 · H.264 video{project.audio.length ? ', AAC audio' : ''}</dd>
            <dt>Picture</dt>
            <dd>{outputSummary(s)}</dd>
            <dt>Length</dt>
            <dd>
              {formatTime(project.arrangement.duration)}
              {videos > 1 ? ` · ${videos} videos${s.shuffleEachRender ? ' (videos after the first are shuffled)' : ''}` : ''}
            </dd>
            <dt>Save to</dt>
            <dd className="row">
              <span className="path" title={outputDir}>
                {outputDir}
              </span>
              <button onClick={onChooseOutputDir}>Change…</button>
            </dd>
          </dl>
          <p className="hint">Change the picture settings under Export in the workspace. Files are never overwritten; each export gets a new name.</p>
          <div className="modal-actions row">
            <button onClick={onClose}>Cancel</button>
            <button className="primary" autoFocus disabled={!project.media.length} onClick={() => setPhase({ kind: 'checking' })}>
              {videos > 1 ? `Export ${videos} videos` : 'Export'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (phase.kind === 'checking') {
    return (
      <div className="modal-backdrop">
        <div className="modal">
          <h2>Checking {project.media.length.toLocaleString()} files…</h2>
          <p className="muted">Making sure every photo, GIF, video and song can be read before rendering.</p>
          <div className="modal-actions">
            <button onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    )
  }

  if (phase.kind === 'error') {
    return (
      <div className="modal-backdrop">
        <div className="modal">
          <h2>Can't render yet</h2>
          <pre className="error">{phase.message}</pre>
          <div className="modal-actions">
            <button onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    )
  }

  if (phase.kind === 'problems') {
    const { missing, corrupt } = phase.check
    const all = [...missing, ...corrupt]
    return (
      <div className="modal-backdrop">
        <div className="modal">
          <h2>
            {all.length.toLocaleString()} file{all.length === 1 ? '' : 's'} can't be used
          </h2>
          <p className="muted">
            The montage won't be changed unless you choose to skip these.{' '}
            {project.arrangement.edited
              ? 'Skipping shows black in their place in this render only, so your edited timing stays the same;'
              : 'Skipping removes them from this render only;'}{' '}
            your library and project stay as they are.
          </p>
          <ul className="problem-list">
            {missing.slice(0, 100).map((p) => (
              <li key={p} title={p}>
                <span className="pill warn">missing</span> {base(p)}
              </li>
            ))}
            {corrupt.slice(0, Math.max(0, 100 - missing.length)).map((p) => (
              <li key={p} title={p}>
                <span className="pill warn">unreadable</span> {base(p)}
              </li>
            ))}
            {all.length > 100 && <li className="muted">…and {(all.length - 100).toLocaleString()} more</li>}
          </ul>
          <div className="modal-actions">
            <button onClick={onClose}>Cancel</button>
            {missing.length > 0 && (
              <button
                onClick={() => {
                  onRelink(missing)
                  onClose()
                }}
              >
                Find missing files…
              </button>
            )}
            <button className="primary" onClick={() => void enqueue(all)}>
              Skip {all.length.toLocaleString()} and render
            </button>
          </div>
        </div>
      </div>
    )
  }

  const job = jobs.find((j) => j.id === phase.id)
  const p = job?.render
  const finished = job && (job.status === 'done' || job.status === 'failed' || job.status === 'cancelled')
  const prep = p ? (p.segmentsTotal ? p.segmentsDone / p.segmentsTotal : 1) : 0
  const encode = p ? (p.stage === 'compose' || p.stage === 'done' ? (p.encodeDuration ? p.encodeTime / p.encodeDuration : 0) : 0) : 0
  const title = !job
    ? 'Queued…'
    : job.status === 'done'
      ? 'Done!'
      : job.status === 'failed'
        ? 'Render failed'
        : job.status === 'cancelled'
          ? 'Cancelled'
          : job.status === 'paused'
            ? 'Paused'
            : job.status === 'queued'
              ? 'Waiting for other jobs…'
              : 'Rendering…'

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{title}</h2>
        {skipped.length > 0 && (
          <p className="muted">
            Skipping {skipped.length.toLocaleString()} missing or unreadable file{skipped.length === 1 ? '' : 's'}, as you chose.
          </p>
        )}

        {!finished && (
          <>
            {p && p.batchCount > 1 && (
              <p className="muted">
                Video {p.batchIndex + 1} of {p.batchCount}
              </p>
            )}
            <div className="progress-label">
              <span>Preparation{p ? ` · ${STAGES[p.stage] ?? ''}` : ''}</span>
              <span>
                {p ? `${p.segmentsDone.toLocaleString()} / ${p.segmentsTotal.toLocaleString()} clips` : ''}
                {p && p.segmentsCached > 0 ? ` (${p.segmentsCached.toLocaleString()} reused)` : ''}
              </span>
            </div>
            <div className="progress">
              <div style={{ width: `${prep * 100}%` }} />
            </div>
            <div className="progress-label">
              <span>Encoding</span>
              <span>{p && encode > 0 ? `${formatTime(p.encodeTime)} / ${formatTime(p.encodeDuration)}` : ''}</span>
            </div>
            <div className="progress">
              <div style={{ width: `${encode * 100}%` }} />
            </div>
            <div className="progress-times">
              <div>
                <label>Overall</label>
                <strong>{Math.floor((p?.fraction ?? 0) * 100)}%</strong>
              </div>
              <div>
                <label>Elapsed</label>
                <strong>{formatTime(p?.elapsed ?? 0)}</strong>
              </div>
              <div>
                <label>Remaining</label>
                <strong>{job?.eta != null ? `~${formatTime(job.eta)}` : '…'}</strong>
              </div>
            </div>
            <PerfStrip job={job ?? null} />
            {job?.needsCpu && <p className="warn-text small">Waiting for you: {job.needsCpu}</p>}
            <div className="modal-actions">
              {job?.needsCpu ? (
                <button className="primary" onClick={() => window.api.jobs.continueOnCpu(phase.id)}>
                  Continue on CPU
                </button>
              ) : job?.status === 'paused' ? (
                <button onClick={() => window.api.jobs.resume(phase.id)}>Resume</button>
              ) : (
                <button title="Pauses after the clip being prepared" onClick={() => window.api.jobs.pause(phase.id)}>
                  Pause
                </button>
              )}
              <button className="danger" onClick={() => window.api.jobs.cancel(phase.id)}>
                Cancel
              </button>
              <button title="Keep rendering; progress stays in the Jobs tab" onClick={onClose}>
                Run in background
              </button>
            </div>
          </>
        )}

        {finished && job && (
          <>
            {job.outputs.length > 0 && (
              <>
                <p className="muted">
                  {job.status === 'done' && job.startedAt && job.finishedAt
                    ? `Finished in ${formatTime((job.finishedAt - job.startedAt) / 1000)}. `
                    : ''}
                  Saved to:
                </p>
                <ul className="outputs">
                  {job.outputs.map((o) => (
                    <li key={o}>
                      <span title={o}>{o}</span>
                      <button onClick={() => window.api.openPath(o)}>Play</button>
                      <button onClick={() => window.api.showItem(o)}>Show in folder</button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {job.stages && <p className="muted small">{job.stages}</p>}
            {job.fallback && <p className="warn-text small">{job.fallback}</p>}
            {job.warnings?.map((w) => (
              <p key={w} className="warn-text small">
                {w}
              </p>
            ))}
            {job.error && <pre className="error">{job.error}</pre>}
            <div className="modal-actions">
              {job.status === 'failed' && <button onClick={() => window.api.jobs.retry(job.id)}>Retry</button>}
              <button onClick={onClose}>Close</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
