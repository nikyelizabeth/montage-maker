import { useEffect, useRef, useState } from 'react'
import { BASIS_LABELS, SPACE_LABELS } from '../../../shared/estimate'
import { formatTime } from '../../../shared/timeline'
import type { Project } from '../../../shared/types'
import { getExportDraft, isExportDialogOpen, publishEstimate, resolveExport, useExportDialogOpen, useExportDraft, useSharedEstimate } from '../store/exportRequest'
import { timeRange } from './ExportEstimate'
import { activePreview } from '../preview/active'

/** Edits come in bursts (typing, dragging); the estimate waits for a pause. */
const DEBOUNCE_MS = 1200
/** Free space and queued jobs change on their own; looked at again this often. */
const REFRESH_MS = 60_000
const PLAYING_RETRY_MS = 2000

export type EstimateVerb = 'export' | 'split' | 'process'

interface Props {
  project: Project
  verb: EstimateVerb
  /** Narrow window: "~2–4 min" instead of "Est. export: 2–4 min". */
  short: boolean
  onOpen: () => void
}

/**
 * The time the export would take as the dialog is set up now (or its defaults), from the same estimator as
 * the dialog. While the dialog is open it shows the dialog's estimate rather than making its own.
 * Changes are not announced to screen readers; the details are in the tooltip and the dialog.
 */
export function ToolbarEstimate({ project, verb, short, onOpen }: Props): React.JSX.Element {
  const draft = useExportDraft()
  const dialogOpen = useExportDialogOpen()
  const shared = useSharedEstimate()
  const [tick, setTick] = useState(0)
  const token = useRef(0)
  const resolved = resolveExport(project, draft)
  const requestKey = JSON.stringify(resolved.request)

  useEffect(() => {
    if (dialogOpen) return
    const mine = ++token.current
    if (resolved.problem) {
      publishEstimate({ busy: false, est: null, error: resolved.problem })
      return
    }
    publishEstimate({ busy: true })
    const run = (): void => {
      // A large project's estimate keeps the main process busy for a few hundred ms; not while the preview plays.
      if (activePreview()?.getState().playing) {
        t = window.setTimeout(run, PLAYING_RETRY_MS)
        return
      }
      const r = resolveExport(project, getExportDraft())
      void window.api.estimateExport(project, r.request, mine).then((reply) => {
        if (mine !== token.current || 'stale' in reply || isExportDialogOpen()) return
        if ('error' in reply) publishEstimate({ busy: false, est: null, error: reply.error })
        else publishEstimate({ busy: false, est: reply.estimate, error: null })
      })
    }
    let t = window.setTimeout(run, DEBOUNCE_MS)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, requestKey, dialogOpen, tick])

  useEffect(() => {
    const t = window.setInterval(() => !activePreview()?.getState().playing && setTick((n) => n + 1), REFRESH_MS)
    // Encoder and resource settings change the plan without touching the project.
    const off = window.api.perf.onChanged(() => setTick((n) => n + 1))
    return () => {
      window.clearInterval(t)
      off()
    }
  }, [])

  const { est, busy, error } = shared
  const known = !!est && !est.needsSample
  const time = known ? timeRange(est.time) : '—'
  const label = short ? (known ? `~${time.replace(/^about /, '')}` : 'Est. —') : `Est. ${verb}: ${time}`
  const space = est && est.status !== 'ready' ? est.status : null
  const files = est ? est.outputs.length : 0
  const parts = resolved.equal ? resolved.request.split?.count : undefined
  const scope =
    resolved.request.scope === 'panels'
      ? `Each panel as its own file (${resolved.request.panels?.length ?? 0})`
      : resolved.request.scope === 'range'
        ? parts
          ? `${parts.toLocaleString()} equal parts of ${resolved.usesRange ? 'the From/To range' : 'the whole montage'}`
          : `From ${formatTime(resolved.range.start)} to ${formatTime(resolved.range.end)}`
        : project.render.batchCount > 1
          ? `All ${project.render.batchCount} videos`
          : 'Whole montage'
  const finish = est ? new Date(Date.now() + ((est.waiting?.mid ?? 0) + est.time.mid) * 1000) : null

  return (
    <span className="toolbar-estimate">
      <button
        className={`estimate-btn${busy ? ' updating' : ''}`}
        aria-describedby="toolbar-estimate-tip"
        aria-label={`${label}. Estimated ${verb} time: ${known ? time : 'not known yet'}${space ? `. Disk space: ${SPACE_LABELS[space]}` : ''}. Open the estimate details`}
        onClick={onOpen}
      >
        {label}
        {space && <span className={`estimate-dot ${space === 'insufficient' ? 'bad' : 'warn'}`} aria-hidden />}
      </button>
      <span id="toolbar-estimate-tip" role="tooltip" className="estimate-tip">
        {est ? (
          <>
            <strong>
              {known ? `${verb[0].toUpperCase()}${verb.slice(1)} time ${time}` : 'Not enough measurements from this computer yet for a time estimate'}
            </strong>
            <span>
              {BASIS_LABELS[est.basis]}
              {known && finish ? ` · done around ${finish.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </span>
            {est.waiting && <span>Starts after the exports queued ahead ({timeRange(est.waiting)})</span>}
            {!known && <span>Rough figure: {timeRange(est.time)}. Each export makes it better, or measure a sample in the dialog.</span>}
            <span>
              {scope} · {est.W}×{est.H} · {est.fps} fps · {est.formatLabel}
            </span>
            {files > 1 && !parts && <span>{files.toLocaleString()} files</span>}
            {space && <span className="warn-text">Disk space: {SPACE_LABELS[space]}. Click for the explanation.</span>}
          </>
        ) : (
          <span>{error ? `No estimate: ${error}` : 'Estimating…'}</span>
        )}
        {busy && est && <span className="muted">Updating…</span>}
      </span>
    </span>
  )
}
