import { useId } from 'react'
import type { EmptyAction, EmptyModel } from '../../../shared/emptyStates'
import { runEmptyCommand } from '../store/emptyActions'
import { uiCmd } from '../store/viewUi'

interface Props {
  model: EmptyModel
  /** Handlers for actions that are not commands (the Library's own); keyed by action id. */
  handlers?: Record<string, () => void | Promise<void>>
  disabled?: boolean
  /** A smaller, horizontal card for short panes (the timeline). */
  compact?: boolean
  /** Extra content under the buttons (for example the Library folder path). */
  children?: React.ReactNode
}

/** The one empty-state card: icon, title, one sentence, real actions, and a screen-reader line. */
export function EmptyState({ model, handlers, disabled, compact, children }: Props): React.JSX.Element {
  const id = useId()
  const run = (a: EmptyAction): void => {
    const h = handlers?.[a.id]
    if (h) void h()
    else void runEmptyCommand(a, uiCmd)
  }
  return (
    <section className={`empty-state${compact ? ' compact' : ''}`} data-testid={`empty-${model.id}`} aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`}>
      <div className="empty-state-icon" aria-hidden="true">
        {model.icon}
      </div>
      <div className="empty-state-body">
        <h3 id={`${id}-t`}>{model.title}</h3>
        <p id={`${id}-d`}>{model.text}</p>
        <span className="sr-only" role="status">
          {model.srText}
        </span>
        {model.actions.length > 0 && (
          <div className="row empty-state-actions">
            {model.actions.map((a) => (
              <button key={a.id} className={a.primary ? 'primary' : undefined} title={a.title} disabled={disabled} onClick={() => run(a)}>
                {a.label}
              </button>
            ))}
          </div>
        )}
        {children}
      </div>
    </section>
  )
}
