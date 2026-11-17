/**
 * Browser Downloads box: in-flight and recent media downloads (extract jobs).
 * Own box like History / Bookmarks / Captures (no Downloads|Captures|Bookmarks tab strip).
 * Explanations live behind the header "?" (help-text rule); rows stay one compact card at ~310 px.
 */

import { useEffect, useState } from 'react'
import { Badge, Button, IconButton, Popover, ProgressBar } from '../ui'
import { jobPercent, type JobSummary } from '../../../shared/jobs'
import { formatBytes } from '../../../shared/jobCleanup'
import { runCommand } from '../store/commands'
import {
  cancelBrowserDownload,
  openBrowserDownloadFolder,
  pauseBrowserDownload,
  resumeBrowserDownload,
  retryBrowserDownload,
  useBrowserDownloadJobs
} from '../store/browserDownloads'
import { sendDownloadJobToProject } from '../store/browserSendToProject'
import { Icon } from './icons'

/** Harness-only: `window.dispatchEvent(new CustomEvent('mm-seed-browser-downloads', { detail: JobSummary[] | null }))`. */
const SEED_EVENT = 'mm-seed-browser-downloads'

const STATUS: Record<JobSummary['status'], string> = {
  queued: 'Waiting',
  running: 'Running',
  paused: 'Paused',
  done: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled'
}

/** Copy shown only in the header "?" popover (never as always-visible paragraphs). */
export const BROWSER_DOWNLOADS_HELP =
  'Media downloads from this Browser. Progress also appears in Jobs. Locking the Browser pauses them until you unlock.'

export const BROWSER_DOWNLOADS_PRIVATE_HELP =
  'Private Browsing keeps no history after you close this window. Downloads you save to the Library stay.'

export const BROWSER_DOWNLOADS_EMPTY =
  'No downloads yet. Use Media on this page, or right-click a link or media item.'

/** One-line status under the bar (destination / bytes / eta); falls back to the status word. */
export function downloadNote(job: JobSummary): string {
  const e = job.extract
  const parts: string[] = []
  if (e?.destination) parts.push(e.destination)
  if (job.library) {
    parts.push(job.library.keepFile ? 'Also in Library' : 'Saved to Library')
  }
  if (job.status === 'running' || job.status === 'paused' || job.status === 'queued') {
    if (e && e.bytes > 0) {
      parts.push(e.totalBytes ? `${formatBytes(e.bytes)} of ${formatBytes(e.totalBytes)}` : formatBytes(e.bytes))
    }
    if (job.eta != null && job.eta > 0) {
      parts.push(`${Math.max(1, Math.round(job.eta))} s left`)
    }
  }
  if (parts.length === 0) parts.push(STATUS[job.status])
  return parts.join(' · ')
}

/** Colour tip for done (ok) / running (accent); % and status text stay the non-colour signal. */
function statusDotTone(status: JobSummary['status']): 'ok' | 'accent' | null {
  if (status === 'done') return 'ok'
  if (status === 'running') return 'accent'
  return null
}

/** Row action with tip above the button so it never covers the next row's title/%. Native title is suppressed. */
function DlAction({
  tip,
  testId,
  onClick,
  children
}: {
  tip: string
  testId: string
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <span className="browser-dl-tip" data-tip={tip}>
      <IconButton label={tip} title="" data-testid={testId} onClick={onClick}>
        {children}
      </IconButton>
    </span>
  )
}

function DownloadRow({ job }: { job: JobSummary }): React.JSX.Element {
  const pct = jobPercent(job)
  const active = job.status === 'running' || job.status === 'queued' || job.status === 'paused'
  const showBar = active || job.status === 'done'
  const barValue =
    pct != null ? pct / 100 : job.total > 0 ? (job.done + job.skipped) / job.total : job.status === 'done' ? 1 : undefined
  const pctLabel = pct != null ? `${pct}%` : job.status === 'done' ? '100%' : active ? STATUS[job.status] : ''
  const dotTone = statusDotTone(job.status)

  return (
    <li className="browser-bm browser-dl-row" data-testid="browser-download-row" data-job={job.id} data-status={job.status}>
      <div className="browser-dl-topline">
        {dotTone ? (
          <span
            className={`browser-dl-dot browser-dl-dot-${dotTone}`}
            data-testid="browser-download-dot"
            data-tone={dotTone}
            aria-hidden="true"
          />
        ) : null}
        <span className="browser-row-title" title={job.title}>
          {job.title}
        </span>
        {pctLabel ? (
          <span className="browser-dl-pct" data-testid="browser-download-pct">
            {pctLabel}
          </span>
        ) : null}
      </div>
      {showBar ? <ProgressBar label={`${job.title} progress`} value={barValue} /> : null}
      <div className="browser-dl-statusline">
        <span className="browser-row-meta muted small">{downloadNote(job)}</span>
        <span className="browser-row-actions">
          {job.status === 'running' && (
            <DlAction tip="Pause" testId="browser-download-pause" onClick={() => void pauseBrowserDownload(job.id)}>
              ❚❚
            </DlAction>
          )}
          {(job.status === 'paused' || (job.status === 'failed' && !job.needsCpu)) && (
            <DlAction
              tip={job.status === 'failed' ? 'Retry' : 'Resume'}
              testId={job.status === 'failed' ? 'browser-download-retry' : 'browser-download-resume'}
              onClick={() => void (job.status === 'failed' ? retryBrowserDownload(job.id) : resumeBrowserDownload(job.id))}
            >
              ▶
            </DlAction>
          )}
          {active && (
            <DlAction tip="Cancel" testId="browser-download-cancel" onClick={() => void cancelBrowserDownload(job.id)}>
              ✕
            </DlAction>
          )}
          {job.status === 'done' && (job.outputs.length > 0 || !!job.destRoot) && (
            <>
              <DlAction
                tip="Send to project: add the finished files to the open project (one undo step)"
                testId="browser-download-send"
                onClick={() => sendDownloadJobToProject(job.id)}
              >
                <Icon name="importFolder" />
              </DlAction>
              <DlAction tip="Open folder" testId="browser-download-open" onClick={() => void openBrowserDownloadFolder(job)}>
                <Icon name="open" />
              </DlAction>
            </>
          )}
        </span>
      </div>
      {job.error && <p className="error small">{job.error}</p>}
    </li>
  )
}

/** Side box listing Browser media downloads (extract jobs) with pause / resume / cancel. */
export function BrowserDownloads({ isPrivate }: { isPrivate: boolean }): React.JSX.Element {
  const live = useBrowserDownloadJobs()
  const [seed, setSeed] = useState<JobSummary[] | null>(null)
  useEffect(() => {
    const on = (e: Event): void => {
      const detail = (e as CustomEvent<JobSummary[] | null>).detail
      setSeed(Array.isArray(detail) ? detail : null)
    }
    window.addEventListener(SEED_EVENT, on)
    return () => window.removeEventListener(SEED_EVENT, on)
  }, [])
  const jobs = seed ?? live
  const inFlight = jobs.filter((j) => j.status === 'running' || j.status === 'queued' || j.status === 'paused').length
  return (
    <aside className="browser-side" aria-label="Downloads" data-testid="browser-downloads">
      <div className="browser-card-head browser-side-head">
        <h3>Downloads</h3>
        {inFlight > 0 ? (
          <span data-testid="browser-downloads-count">
            <Badge tone="accent">{inFlight}</Badge>
          </span>
        ) : null}
        <Popover
          label="About Browser downloads"
          testId="browser-downloads-help"
          trigger={<span aria-hidden="true">?</span>}
        >
          <p className="muted small" data-testid="browser-downloads-help-body">
            {BROWSER_DOWNLOADS_HELP}
          </p>
          {isPrivate ? (
            <p className="muted small" data-testid="browser-downloads-private-note">
              {BROWSER_DOWNLOADS_PRIVATE_HELP}
            </p>
          ) : null}
        </Popover>
        <span className="spacer" />
        <Button
          kind="secondary"
          className="browser-head-btn"
          title="Open the Jobs tab for the full list, archive and output actions"
          onClick={() => void runCommand('workspace.jobs')}
        >
          Open Jobs…
        </Button>
      </div>
      {jobs.length === 0 ? (
        <p className="muted small" data-testid="browser-downloads-empty">
          {BROWSER_DOWNLOADS_EMPTY}
        </p>
      ) : (
        <ul className="browser-list" data-testid="browser-downloads-list">
          {jobs.map((j) => (
            <DownloadRow key={j.id} job={j} />
          ))}
        </ul>
      )}
    </aside>
  )
}
