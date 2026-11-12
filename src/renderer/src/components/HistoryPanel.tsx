/**
 * Edit History panel (E7): named undo/redo steps with times; click to jump; pop-out supported.
 */
import { useSyncExternalStore } from 'react'
import type { HistoryStepInfo } from '../../../shared/history'
import { getHistory, subscribe } from '../store/project'
import { jumpHistory, setHistoryOpen } from '../store/historyPanel'
import { PopOutButton } from './PopOut'

function formatWhen(at: number, now: number): string {
  const sec = Math.max(0, Math.round((now - at) / 1000))
  if (sec < 5) return 'just now'
  if (sec < 60) return `${sec}s ago`
  const min = Math.round(sec / 60)
  if (min < 60) return `${min}m ago`
  const d = new Date(at)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function StepRow({
  step,
  kind,
  current,
  now
}: {
  step: HistoryStepInfo
  kind: 'undo' | 'redo'
  current: boolean
  now: number
}): React.JSX.Element {
  return (
    <button
      type="button"
      className={`history-step${kind === 'redo' ? ' is-redo' : ''}${current ? ' is-current' : ''}`}
      data-testid={`history-step-${kind}-${step.id}`}
      aria-current={current || undefined}
      title={kind === 'redo' ? `Redo to “${step.label}”` : `Go back to “${step.label}”`}
      onClick={() => jumpHistory(step.id)}
    >
      <span className="history-step-label">{step.label}</span>
      <span className="history-step-when muted small">{formatWhen(step.at, now)}</span>
    </button>
  )
}

export function HistoryPanel({ windowed = false }: { windowed?: boolean }): React.JSX.Element {
  const history = useSyncExternalStore(subscribe, getHistory)
  const now = Date.now()
  const undoNewestFirst = [...history.undo].reverse()
  const redoOldestFirst = [...history.redo].reverse() // tip of redo first under current, then older redos
  const tipId = history.undo.at(-1)?.id

  return (
    <aside className={`history-panel${windowed ? ' windowed' : ''}`} role="region" aria-label="Edit history" data-testid="history-panel">
      <header className="history-panel-head">
        <h3>History</h3>
        <span className="history-panel-actions">
          {!windowed && <PopOutButton id="history" label="History" />}
          {!windowed && (
            <button type="button" className="icon" aria-label="Close history" title="Close the history panel" onClick={() => setHistoryOpen(false)}>
              ×
            </button>
          )}
        </span>
      </header>
      <div className="history-list" data-testid="history-list">
        {undoNewestFirst.length === 0 && redoOldestFirst.length === 0 && (
          <p className="muted small" data-testid="history-empty">No edits yet this session.</p>
        )}
        {undoNewestFirst.map((step) => (
          <StepRow key={`u-${step.id}`} step={step} kind="undo" current={step.id === tipId} now={now} />
        ))}
        {redoOldestFirst.length > 0 && <div className="history-sep muted small" role="presentation">Redo</div>}
        {redoOldestFirst.map((step) => (
          <StepRow key={`r-${step.id}`} step={step} kind="redo" current={false} now={now} />
        ))}
      </div>
    </aside>
  )
}
