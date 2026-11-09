import { friendlyError, type FixId } from '../../../shared/friendlyError'

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'error'

/** Small status label. Colour is never the only signal: always carries text. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }): React.JSX.Element {
  return <span className={`ui-badge ui-tone-${tone}`}>{children}</span>
}

/** Grouped content on a raised surface. `selected` shows the accent border. */
export function Card({ selected, children, className }: { selected?: boolean; children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={`ui-card${selected ? ' is-selected' : ''} ${className ?? ''}`.trim()}>{children}</div>
}

/** Determinate progress bar. Omit `value` for an indeterminate (busy) bar. */
export function ProgressBar({ label, value }: { label: string; value?: number }): React.JSX.Element {
  const pct = value === undefined ? undefined : Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div
      className={`ui-progress${pct === undefined ? ' is-indeterminate' : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div className="ui-progress-fill" style={pct === undefined ? undefined : { width: `${pct}%` }} />
    </div>
  )
}

/** Inline error: says what went wrong and what to do. `role=alert` so it is announced. */
export function ErrorNotice({
  title,
  children,
  action,
  error,
  onFix
}: {
  title?: string
  children?: React.ReactNode
  action?: React.ReactNode
  /** Raw error (Error, string, code): mapped to plain words plus a one-click fix button. */
  error?: unknown
  onFix?: (fixId: FixId) => void
}): React.JSX.Element {
  const friendly = error !== undefined ? friendlyError(error) : undefined
  const fix = friendly?.fix
  const rawText = typeof error === 'string' ? error : error instanceof Error ? error.message : ''
  return (
    <div className="ui-notice ui-tone-error" role="alert">
      <strong>{title ?? friendly?.title ?? 'Something went wrong'}</strong>
      {children ?? friendly ? <div>{children ?? friendly?.why}</div> : null}
      {!children && friendly?.id === 'unknown' && rawText ? <div className="small">{rawText}</div> : null}
      {action ? <div className="ui-notice-action">{action}</div> : null}
      {!action && fix && onFix ? (
        <div className="ui-notice-action">
          <button type="button" className="ui-btn ui-btn-secondary" onClick={() => onFix(fix.id)}>
            {fix.label}
          </button>
        </div>
      ) : null}
    </div>
  )
}

/** One-row status notice (info / warning) with an icon and an optional dismiss button. For conditions the user should
 *  know about but that do not block work; errors use `ErrorNotice`. `role=status` (polite), never a raw sentence in the layout. */
export function Notice({
  tone = 'warn',
  children,
  onDismiss,
  dismissLabel = 'Dismiss this notice',
  testId
}: {
  tone?: 'warn' | 'accent' | 'neutral'
  children: React.ReactNode
  onDismiss?: () => void
  dismissLabel?: string
  testId?: string
}): React.JSX.Element {
  return (
    <div className={`ui-notice is-inline ui-tone-${tone}`} role="status" data-testid={testId}>
      <span className="ui-notice-icon" aria-hidden="true">{tone === 'warn' ? '⚠' : 'ℹ'}</span>
      <div className="ui-notice-text">{children}</div>
      {onDismiss ? (
        <button type="button" className="ui-icon-btn ui-notice-dismiss" aria-label={dismissLabel} title={dismissLabel} data-testid={testId ? `${testId}-dismiss` : undefined} onClick={onDismiss}>
          ✕
        </button>
      ) : null}
    </div>
  )
}

/** Placeholder block while content loads. Decorative, hidden from assistive tech. */
export function Skeleton({ lines = 1 }: { lines?: number }): React.JSX.Element {
  return (
    <div className="ui-skeleton" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="ui-skeleton-line" />
      ))}
    </div>
  )
}

/** Monospace readout for time codes, BPM, levels. `label` is read by screen readers. */
export function CounterDisplay({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <span className="ui-counter" role="status" aria-label={`${label} ${value}`}>
      {value}
    </span>
  )
}
