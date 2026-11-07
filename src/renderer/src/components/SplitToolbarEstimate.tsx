import { SPACE_LABELS } from '../../../shared/estimate'
import { formatBytes } from '../../../shared/split'
import { useSplit } from '../store/split'
import { timeRange } from './ExportEstimate'

/**
 * The Split / Trim workspace's toolbar estimate: "Est. split" for copies, "Est. process" when pieces are
 * re-encoded. It shows the estimate the workspace made for its current settings; clicking goes to its details.
 */
export function SplitToolbarEstimate({ short }: { short: boolean }): React.JSX.Element {
  const { result, busy, estimateError, source } = useSplit()
  const est = result?.estimate ?? null
  const verb = result?.plan.method.copy === false ? 'process' : 'split'
  const time = est ? timeRange(est.time) : '—'
  const label = short ? (est ? `~${time.replace(/^about /, '')}` : 'Est. —') : `Est. ${verb}: ${time}`
  const space = est && est.space !== 'ready' ? est.space : null
  const reason = !source ? 'Open a file to split or trim' : (estimateError ?? result?.plan.problem ?? result?.targets.error ?? null)
  const open = (): void => {
    const el = document.getElementById('split-estimate')
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
  }
  return (
    <span className="toolbar-estimate">
      <button
        className={`estimate-btn${busy ? ' updating' : ''}`}
        aria-describedby="toolbar-estimate-tip"
        aria-label={`${label}. Estimated ${verb} time: ${est ? time : 'not known yet'}${space ? `. Disk space: ${SPACE_LABELS[space]}` : ''}. Go to the estimate details`}
        onClick={open}
      >
        {label}
        {space && <span className={`estimate-dot ${space === 'insufficient' ? 'bad' : 'warn'}`} aria-hidden />}
      </button>
      <span id="toolbar-estimate-tip" role="tooltip" className="estimate-tip">
        {est ? (
          <>
            <strong>
              {verb === 'split' ? 'Split' : 'Process'} time {time}
            </strong>
            <span>
              {est.files.toLocaleString()} file{est.files === 1 ? '' : 's'} · about {formatBytes(est.size.mid)} · {est.copy ? 'copied, nothing re-encoded' : 're-encoded'}
            </span>
            <span>{est.basis === 'measured' ? 'Speed measured on this computer' : 'Rough estimate'}</span>
            {space && <span className="warn-text">Disk space: {SPACE_LABELS[space]}. Click for the details.</span>}
          </>
        ) : (
          <span>{reason ? `No estimate: ${reason}` : 'Estimating…'}</span>
        )}
        {busy && est && <span className="muted">Updating…</span>}
      </span>
    </span>
  )
}
