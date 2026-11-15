import { Dialog } from '../ui'
import { AfterExportPicker } from './AfterExportPicker'
import { changeAfter, defaultAfter, type AfterExport } from '../store/afterExport'
import { BackgroundControls } from './BackgroundControls'
import { useEffect, useRef, useState } from 'react'
import { ExportSetup } from './ExportSetup'
import { shortDuration, timeRange } from './ExportEstimate'
import { STAGE_LABELS } from '../../../shared/estimate'
import { PerfStrip } from './PerfStrip'
import { enqueueRenderJob } from '../store/renderEnqueue'
import { renderDialogQueuedTitle } from './renderDialogTitle'
import * as store from '../store/project'
import { formatTime } from '../../../shared/timeline'
import type { ExportRequest } from '../../../shared/exportFormats'
import type { ExportStudio, ExportView } from '../../../shared/exportGoals'
import type { JobSummary, RenderCheck } from '../../../shared/jobs'
import type { ExportPreset, Project, RenderSettings } from '../../../shared/types'
import { isProtectedPath } from '../../../shared/library'
import { defaultTarget, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'
import { openThumbnailDialog } from '../store/thumbDialog'
import { canEmbedCover } from '../../../shared/thumbCrop'
import { playOutputs } from '../store/player'
import { j2kResultLine } from '../../../shared/jpeg2000'

interface Props {
  project: Project
  jobs: JobSummary[]
  outputDir: string
  selectedScenes: string[]
  presets: ExportPreset[]
  onRender: (patch: Partial<RenderSettings>, label?: string) => void
  onPresets: (next: ExportPreset[]) => void
  /** Export window view and studio (3511c), passed to ExportSetup unchanged. */
  studio?: ExportStudio
  exportView?: unknown
  onExportView?: (v: ExportView) => void
  audioRender?: boolean
  onAudioGoal?: () => void
  onChooseOutputDir: () => void
  onRelink: (paths: string[]) => void
  onClose: () => void
  /** Opens a finished file in the Split / Trim workspace (the montage is left as it is). */
  onOpenSplit: (file: string) => void
  quick: boolean
  openDetails?: boolean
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
/** A JPEG 2000 image-sequence export is a folder (3514mb1a). */
const folderOut = (p: string): boolean => j2kResultLine(p)?.kind === 'sequence'

export function RenderDialog(props: Props): React.JSX.Element {
  const { project, jobs, outputDir, selectedScenes, presets, onRender, onPresets, onChooseOutputDir, onRelink, onClose } = props
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })
  const [skipped, setSkipped] = useState<string[]>([])
  const [playNote, setPlayNote] = useState<string | null>(null)
  const started = useRef(false)
  const request = useRef<ExportRequest | null>(null)
  const lib = useLibrary()
  const protectedProject = !!store.getState().protection
  const [target, setTarget] = useState<OutputTarget | null>(null)
  const shownTarget = target ?? defaultTarget(lib, true, protectedProject)
  const [after, setAfter] = useState<AfterExport>(defaultAfter())
  const startedFrom = useRef('')

  const enqueue = async (skip: string[]): Promise<void> => {
    setSkipped(skip)
    const res = await enqueueRenderJob(project, skip, request.current, shownTarget, after)
    if (!res.ok) setPhase({ kind: 'error', message: res.message })
    else {
      startedFrom.current = res.startedFrom
      setPhase({ kind: 'queued', id: res.id })
    }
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
    return (
      <ExportSetup
        project={project}
        outputDir={outputDir}
        selectedScenes={selectedScenes}
        presets={presets}
        onRender={onRender}
        onPresets={onPresets}
        onChooseOutputDir={onChooseOutputDir}
        onClose={onClose}
        quick={props.quick}
        openDetails={props.openDetails}
        target={shownTarget}
        onTarget={setTarget}
        protectedProject={protectedProject}
        after={after}
        onAfter={setAfter}
        onRelink={onRelink}
        studio={props.studio}
        exportView={props.exportView}
        onExportView={props.onExportView}
        audioRender={props.audioRender}
        onAudioGoal={props.onAudioGoal}
        onExport={(r) => {
          request.current = r
          setPhase({ kind: 'checking' })
        }}
      />
    )
  }

  if (phase.kind === 'checking') {
    return (
      <Dialog title={`Checking ${project.media.length.toLocaleString()} files…`} onClose={onClose} dismissible={false} actions={<button onClick={onClose}>Cancel</button>}>
        <p className="muted">Making sure every photo, GIF, video and song can be read before rendering.</p>
      </Dialog>
    )
  }

  if (phase.kind === 'error') {
    return (
      <Dialog title="Can't render yet" onClose={onClose} dismissible={false} actions={<button onClick={onClose}>Close</button>}>
        <pre className="error">{phase.message}</pre>
      </Dialog>
    )
  }

  if (phase.kind === 'problems') {
    const { missing, corrupt } = phase.check
    const all = [...missing, ...corrupt]
    return (
      <Dialog
        title={`${all.length.toLocaleString()} file${all.length === 1 ? '' : 's'} can't be used`}
        onClose={onClose}
        dismissible={false}
        actions={
          <>
            <button onClick={onClose}>Cancel</button>
            {missing.length > 0 && (
              <button
                title="Closes this check and opens Relink, so you can point the project at where the missing files are now"
                onClick={() => {
                  onRelink(missing)
                  onClose()
                }}
              >
                Find missing files…
              </button>
            )}
            <button className="primary" title="Renders without these files. Only this render is affected; the project and Library are not changed." onClick={() => void enqueue(all)}>
              Skip {all.length.toLocaleString()} and render
            </button>
          </>
        }
      >
        <>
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
        </>
      </Dialog>
    )
  }

  const job = jobs.find((j) => j.id === phase.id)
  const p = job?.render
  const finished = job && (job.status === 'done' || job.status === 'failed' || job.status === 'cancelled')
  const prep = p ? (p.segmentsTotal ? p.segmentsDone / p.segmentsTotal : 1) : 0
  const encode = p ? (p.stage === 'compose' || p.stage === 'done' ? (p.encodeDuration ? p.encodeTime / p.encodeDuration : 0) : 0) : 0
  const stageFraction = p?.phase ? (p.phaseFraction ?? 0) : prep
  const title = renderDialogQueuedTitle(job)

  const actions = finished ? (
    job && (
      <>
        {job.status === 'failed' && <button title="Tries the failed part of this export again with the same settings" onClick={() => window.api.jobs.retry(job.id)}>Retry</button>}
        <button onClick={onClose}>Close</button>
      </>
    )
  ) : (
    <>
      {job?.needsCpu ? (
        <button className="primary" title="Finishes this export with the processor (CPU) encoder instead of the graphics card. Usually slower." onClick={() => window.api.jobs.continueOnCpu(phase.id)}>
          Continue on CPU
        </button>
      ) : job?.status === 'paused' ? (
        <>
          {job.spacePaused && <button title="Saves this export to a folder on a drive with more free space, then carries on" onClick={() => void window.api.jobs.changeOutputDir(phase.id)}>Choose another output folder…</button>}
          <button title="Carries on from where this export paused" onClick={() => window.api.jobs.resume(phase.id)}>Resume</button>
        </>
      ) : (
        <button title="Pauses after the clip being prepared" onClick={() => window.api.jobs.pause(phase.id)}>
          Pause
        </button>
      )}
      <button className="danger" title="Stops this export. A cancelled export can't be resumed; export again to start over." onClick={() => window.api.jobs.cancel(phase.id)}>
        Cancel
      </button>
      <button title="Keep rendering; progress stays in the Jobs tab" onClick={onClose}>
        Run in background
      </button>
      <BackgroundControls jobs={jobs} compact />
    </>
  )

  return (
    <Dialog title={title} onClose={onClose} dismissible={false} width={680} actions={actions}>
      <>
        {skipped.length > 0 && (
          <p className="muted">
            Skipping {skipped.length.toLocaleString()} missing or unreadable file{skipped.length === 1 ? '' : 's'}, as you chose.
          </p>
        )}

        {!finished && (
          <>
            {p && p.batchCount > 1 && (
              <p className="muted">
                File {p.batchIndex + 1} of {p.batchCount}
              </p>
            )}
            <div className="progress-label">
              <span>{p?.phase ? `Stage: ${STAGE_LABELS[p.phase]}` : `Preparation${p ? ` · ${STAGES[p.stage] ?? ''}` : ''}`}</span>
              <span>
                {p?.phase === 'prepare' || !p?.phase
                  ? `${p ? `${p.segmentsDone.toLocaleString()} / ${p.segmentsTotal.toLocaleString()} clips` : ''}${p && p.segmentsCached > 0 ? ` (${p.segmentsCached.toLocaleString()} reused)` : ''}`
                  : p.phase === 'compose' && encode > 0
                    ? `${formatTime(p.encodeTime)} / ${formatTime(p.encodeDuration)}`
                    : ''}
              </span>
            </div>
            <div className="progress" role="progressbar" aria-label="Stage progress" aria-valuenow={Math.round(stageFraction * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div style={{ width: `${stageFraction * 100}%` }} />
            </div>
            <div className="progress-label">
              <span>Overall</span>
              <span>{Math.floor((p?.fraction ?? 0) * 100)}%</span>
            </div>
            <div className="progress" role="progressbar" aria-label="Overall progress" aria-valuenow={Math.floor((p?.fraction ?? 0) * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div style={{ width: `${(p?.fraction ?? 0) * 100}%` }} />
            </div>
            <div className="progress-times">
              <div>
                <label>Elapsed</label>
                <strong>{formatTime(p?.elapsed ?? 0)}</strong>
              </div>
              <div>
                <label>Remaining</label>
                <strong>{job?.status === 'paused' ? 'paused' : job?.eta != null ? `~${shortDuration(job.eta)}` : '…'}</strong>
              </div>
              <div>
                <label>Done around</label>
                <strong>
                  {job?.status !== 'paused' && p?.finishAt ? new Date(p.finishAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '…'}
                </strong>
              </div>
            </div>
            {p?.etaNote && <p className="muted small">{p.etaNote}</p>}
            {job?.status === 'queued' && job.timing?.waiting && (
              <p className="muted small">Starts after the exports ahead of it: {timeRange(job.timing.waiting)}.</p>
            )}
            <AfterExportPicker
              value={after}
              onChange={(v) => {
                setAfter(v)
                changeAfter(phase.id, v, startedFrom.current)
              }}
            />
            <PerfStrip job={job ?? null} />
            {job?.needsCpu && <p className="warn-text small">Waiting for you: {job.needsCpu}</p>}
            {job?.status === 'paused' && job.error && <p className="warn-text small">{job.error}</p>}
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
                {job.library && (
                  <p className="muted small">
                    {job.library.delivered.toLocaleString()} file{job.library.delivered === 1 ? '' : 's'} added to the Library
                    {job.library.domain ? ' (encrypted)' : ''}.
                  </p>
                )}
                <ul className="outputs">
                  {job.outputs.map((o) => (
                    <li key={o}>
                      {isProtectedPath(o) ? (
                        <span>An encrypted Library item</span>
                      ) : (
                        <>
                          <span title={o}>{o}</span>
                          {/* A JPEG 2000 sequence (3514mb1a) is a folder of pictures: the same button opens it; it isn't played or split. */}
                          <button title={folderOut(o) ? 'Opens the folder with the picture files' : 'Opens this file in your default video player'} onClick={() => window.api.openPath(o)}>
                            {folderOut(o) ? 'Open folder' : 'Play'}
                          </button>
                          {!folderOut(o) && (
                            <button title="Plays this export (and the job’s other files) in the Montage Maker player" onClick={() => setPlayNote(playOutputs(job.outputs, o) ? null : 'Nothing in this export can be played in the player.')}>Play in player</button>
                          )}
                          <button title="Opens its folder with the file selected" onClick={() => window.api.showItem(o)}>Show in folder</button>
                          {canEmbedCover(o) && (
                            <button title="Write a cover picture into this finished video (MP4, M4V, MOV, MKV). Players and websites decide for themselves whether they show it." onClick={() => openThumbnailDialog({ target: { kind: 'export', file: o } })}>Set cover…</button>
                          )}
                        </>
                      )}
                      {!folderOut(o) && (
                        <button title="Cut this file into parts or save extracts. The montage isn’t changed." onClick={() => props.onOpenSplit(o)}>
                          Open in Split / Trim
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {job.outputs.map((o) => {
                  if (isProtectedPath(o)) return null
                  // WAV clause only when this montage has sound (3514mb1c N5).
                  const hasSound =
                    project.audio.length > 0 || project.media.some((m) => m.kind === 'video' && m.hasAudio !== false)
                  const line = j2kResultLine(o, { hasSound })
                  return line ? (
                    <p key={`j2k-${o}`} className="small" data-testid="j2k-result-name">
                      {line.text}
                    </p>
                  ) : null
                })}
                {playNote && <p className="muted small" role="status">{playNote}</p>}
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
          </>
        )}
      </>
    </Dialog>
  )
}
