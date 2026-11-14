import { useEffect, useState } from 'react'
import type { JobSummary } from '../../../../shared/jobs'
import { Button, Card, ErrorNotice, ProgressBar, SegmentedControl } from '../../ui'
import { runCommand } from '../../store/commands'
import {
  cancelMusicActivityJob,
  resumeMusicActivityJob,
  retryMusicActivityJob,
  useMusicActivityJobs
} from '../../store/musicActivityJobs'
import { InfoTip } from '../InfoTip'
import {
  MUSIC_ACTIVITY_STATUS_LABEL,
  musicActivityFilterList,
  musicActivityNotificationsQuiet,
  musicActivityView,
  musicJobActions,
  musicJobPriorityLabel,
  musicJobProgressFraction,
  privacySafeMusicJob,
  type MusicActivityFilter
} from './musicActivity'

/**
 * UX-8 Music Activity centre: progress, queue place, history/errors and pause/resume/cancel
 * only where the existing jobs API supports them (audio-render: cancel/retry; no pause).
 * Subscribes to the shared jobs list via store/musicActivityJobs; does not own a second queue.
 */
export function MusicActivityCentre(): React.JSX.Element | null {
  const jobs = useMusicActivityJobs()
  const [filter, setFilter] = useState<MusicActivityFilter>('active')
  const [recording, setRecording] = useState(false)
  const [quietNote, setQuietNote] = useState(false)

  useEffect(() => {
    const on = (e: Event): void => setRecording((e as CustomEvent<boolean>).detail === true)
    window.addEventListener('mm-recording-state', on)
    return () => window.removeEventListener('mm-recording-state', on)
  }, [])

  useEffect(() => {
    setQuietNote(
      musicActivityNotificationsQuiet({
        now: Date.now(),
        dndUntil: null,
        playing: false,
        recording
      })
    )
  }, [recording, jobs])

  const view = musicActivityView(jobs)
  if (view.active.length === 0 && view.history.length === 0) return null

  // Prefer History when Active is empty so finished/errors stay visible after a render.
  const effective: MusicActivityFilter =
    filter === 'active' && view.active.length === 0 && view.history.length > 0 ? 'history' : filter
  const list = musicActivityFilterList(view, effective)

  return (
    <div className="music-activity" data-testid="music-activity">
      <Card>
        <header className="job-head">
          <strong id="music-activity-title">Activity</strong>
          <InfoTip topic="Music Activity">
            Mix, stems, bounce, stretch and reverse jobs from this studio. Progress and Cancel live here; the full Jobs page keeps archive and other work. Pause is not offered for audio renders — Cancel and start again. Completion alerts stay quiet while you record.
          </InfoTip>
          <Button
            kind="ghost"
            data-testid="music-activity-open-jobs"
            title="Open the Jobs workspace for archive, other job types and full history"
            onClick={() => void runCommand('workspace.jobs')}
          >
            Open Jobs
          </Button>
        </header>
        {quietNote && (
          <p className="muted small" role="status" data-testid="music-activity-privacy-quiet">
            Recording: completion alerts stay quiet until you stop.
          </p>
        )}
        <SegmentedControl
          showLabel
          label="Show"
          items={[
            {
              id: 'active',
              label: view.active.length ? `In progress (${view.active.length})` : 'In progress',
              testId: 'music-activity-filter-active',
              title: 'Music jobs that are waiting, running or paused'
            },
            {
              id: 'history',
              label: view.history.length ? `History (${view.history.length})` : 'History',
              testId: 'music-activity-filter-history',
              title: 'Finished, failed and cancelled music jobs'
            }
          ]}
          value={effective}
          onChange={(id) => setFilter(id as MusicActivityFilter)}
        />
        <ul className="hub-job-rows" aria-labelledby="music-activity-title" data-testid="music-activity-list">
          {list.length === 0 && (
            <li className="muted small" data-testid="music-activity-empty">
              {effective === 'active' ? 'No music jobs in progress.' : 'No recent music job history.'}
            </li>
          )}
          {list.map((job) => (
            <MusicActivityRow key={job.id} job={job} activeQueue={view.active} />
          ))}
        </ul>
      </Card>
    </div>
  )
}

function MusicActivityRow({ job, activeQueue }: { job: JobSummary; activeQueue: JobSummary[] }): React.JSX.Element {
  const safe = privacySafeMusicJob(job)
  const actions = musicJobActions(job)
  const frac = musicJobProgressFraction(job)
  const priority = musicJobPriorityLabel(job.id, activeQueue)
  const status = MUSIC_ACTIVITY_STATUS_LABEL[job.status]

  return (
    <li className={`job-row status-${job.status}`} data-testid="music-activity-row" data-job={job.id} data-status={job.status}>
      <div className="job-head">
        <strong>{safe.title}</strong>
        <span className="muted small">{status}</span>
      </div>
      {priority && job.status !== 'done' && job.status !== 'failed' && job.status !== 'cancelled' && (
        <p className="muted small" data-testid="music-activity-priority">
          {priority}
        </p>
      )}
      {safe.detail && <p className="muted small">{safe.detail}</p>}
      {frac != null && (job.status === 'running' || job.status === 'queued' || job.status === 'paused') && (
        <ProgressBar label={`${safe.title} ${Math.round(frac * 100)}%`} value={frac} />
      )}
      {safe.error && <ErrorNotice error={safe.error} />}
      <div className="job-actions">
        {actions.resume && (
          <Button title="Carry on from where the job was paused" onClick={() => void resumeMusicActivityJob(job.id)}>
            Resume
          </Button>
        )}
        {actions.cancel && (
          <Button
            kind="danger"
            title="Stops this job for good; it cannot be resumed. Start the export again if you need it."
            data-testid="music-activity-cancel"
            onClick={() => void cancelMusicActivityJob(job.id)}
          >
            Cancel
          </Button>
        )}
        {actions.retry && (
          <Button title="Queue this music job again from the start" data-testid="music-activity-retry" onClick={() => void retryMusicActivityJob(job.id)}>
            Retry
          </Button>
        )}
      </div>
    </li>
  )
}
