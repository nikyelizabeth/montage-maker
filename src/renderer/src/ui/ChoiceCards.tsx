import { useRef } from 'react'
import { rovingIndex } from './keys'

export type ChoiceCard<T extends string> = {
  id: T
  label: string
  /** Second line under the label. */
  detail?: string
  /** Shown but not pickable (e.g. "Checking this PC…"); stays reachable so the reason can be read. */
  waiting?: boolean
  icon?: React.ReactNode
  testId?: string
}

/**
 * A labelled group of large toggle buttons for picking one option (aria-pressed). Arrow keys (all four), Home and End
 * move focus; Space or Enter picks. `value` null = nothing picked (e.g. custom settings); the first card is then the tab stop.
 */
export function ChoiceCards<T extends string>({
  label,
  items,
  value,
  onChange,
  className
}: {
  label: string
  items: ChoiceCard<T>[]
  value: T | null
  onChange: (id: T) => void
  className?: string
}): React.JSX.Element {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const sel = items.findIndex((c) => c.id === value)
  const stop = sel >= 0 ? sel : 0
  const onKey = (e: React.KeyboardEvent, i: number): void => {
    const none = items.map(() => false)
    let next = rovingIndex(e.key, i, none)
    if (next === i && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) next = rovingIndex(e.key, i, none, true)
    if (next !== i) {
      e.preventDefault()
      refs.current[next]?.focus()
    }
  }
  return (
    <div role="group" aria-label={label} className={`ui-choice-cards ${className ?? ''}`.trim()}>
      {items.map((c, i) => (
        <button
          key={c.id}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          className={`ui-choice-card${c.id === value ? ' is-selected' : ''}${c.waiting ? ' is-waiting' : ''}`}
          aria-pressed={c.id === value}
          aria-disabled={c.waiting || undefined}
          tabIndex={i === stop ? 0 : -1}
          data-testid={c.testId}
          onKeyDown={(e) => onKey(e, i)}
          onClick={() => !c.waiting && onChange(c.id)}
        >
          {c.icon ? (
            <span className="ui-choice-card-icon" aria-hidden="true">
              {c.icon}
            </span>
          ) : null}
          <span className="ui-choice-card-label">{c.label}</span>
          {c.detail ? <span className="ui-choice-card-detail">{c.detail}</span> : null}
        </button>
      ))}
    </div>
  )
}
