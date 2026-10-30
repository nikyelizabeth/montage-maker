import { useEffect, useRef, useState } from 'react'
import { formatTime } from '../../../shared/timeline'
import type { Project, RenderProgress, RenderResult } from '../../../shared/types'

interface Props {
  project: Project
  onClose: () => void
}

export function RenderDialog({ project, onClose }: Props): React.JSX.Element {
  const [progress, setProgress] = useState<RenderProgress | null>(null)
  const [result, setResult] = useState<RenderResult | null>(null)
  const [tick, setTick] = useState(0)
  const started = useRef(false)
  const startTime = useRef(Date.now())

  useEffect(() => {
    if (started.current) return
    started.current = true
    const off = window.api.onRenderProgress(setProgress)
    window.api.startRender(project).then((r) => {
      setResult(r)
      off()
    })
  }, [project])

  useEffect(() => {
    if (result) return
    const t = window.setInterval(() => setTick((n) => n + 1), 500)
    return () => window.clearInterval(t)
  }, [result])

  const elapsed = (Date.now() - startTime.current) / 1000
  void tick
  const fraction = result?.ok ? 1 : (progress?.fraction ?? 0)

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{result ? (result.ok ? 'Done!' : result.cancelled ? 'Cancelled' : 'Render failed') : 'Rendering…'}</h2>

        {!result && (
          <>
            <div className="progress">
              <div style={{ width: `${fraction * 100}%` }} />
            </div>
            <div className="progress-info">
              <span>{Math.floor(fraction * 100)}%</span>
              {progress && progress.batchCount > 1 && (
                <span>
                  Video {progress.batchIndex + 1} of {progress.batchCount}
                </span>
              )}
              <span>
                {progress?.stage === 'compose'
                  ? 'Combining panels and music…'
                  : progress
                    ? progress.laneCount > 1
                      ? `Panel ${progress.laneIndex + 1} of ${progress.laneCount}`
                      : 'Rendering clips…'
                    : 'Starting…'}
              </span>
            </div>
            <div className="progress-times">
              <div>
                <label>{progress?.stage === 'compose' ? 'Video time' : 'Panel time'}</label>
                <strong>
                  {formatTime(progress?.videoTime ?? 0)} / {formatTime(progress?.videoDuration ?? 0)}
                </strong>
              </div>
              <div>
                <label>Elapsed</label>
                <strong>{formatTime(elapsed)}</strong>
              </div>
              <div>
                <label>Remaining</label>
                <strong>{progress?.eta != null ? `~${formatTime(progress.eta)}` : '…'}</strong>
              </div>
            </div>
            <div className="modal-actions">
              <button className="danger" onClick={() => window.api.cancelRender()}>
                Cancel
              </button>
            </div>
          </>
        )}

        {result && (
          <>
            {result.ok && (
              <>
                <p className="muted">Finished in {formatTime(progress?.elapsed ?? elapsed)}. Saved to:</p>
                <ul className="outputs">
                  {result.outputs.map((o) => (
                    <li key={o}>
                      <span title={o}>{o}</span>
                      <button onClick={() => window.api.openPath(o)}>Play</button>
                      <button onClick={() => window.api.showItem(o)}>Show in folder</button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {result.error && <pre className="error">{result.error}</pre>}
            <div className="modal-actions">
              <button onClick={onClose}>Close</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
