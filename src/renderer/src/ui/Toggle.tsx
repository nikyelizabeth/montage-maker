import { useId } from 'react'

type Common = {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  error?: boolean
  hint?: string
  className?: string
  /** Tooltip for the whole control (switch and label). */
  title?: string
  testId?: string
  /** Keep the label for screen readers only (table cells whose column header already shows the words). */
  hideLabel?: boolean
}

/** On/off setting. Announces on/off to screen readers (role=switch). Space and Enter toggle. */
export function Switch({ label, checked, onChange, disabled, error, hint, className, title, testId, hideLabel }: Common): React.JSX.Element {
  const id = useId()
  return (
    <span className={`ui-field ${className ?? ''}`.trim()} title={title}>
      <button
        type="button"
        role="switch"
        id={id}
        data-testid={testId}
        aria-checked={checked}
        aria-invalid={error || undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        disabled={disabled}
        className={`ui-switch${checked ? ' is-on' : ''}${error ? ' is-error' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="ui-switch-knob" aria-hidden="true" />
      </button>
      <label htmlFor={id} className={hideLabel ? 'ui-label sr-only' : 'ui-label'}>
        {label}
      </label>
      {hint ? (
        <span id={`${id}-hint`} className="ui-hint">
          {hint}
        </span>
      ) : null}
    </span>
  )
}

/**
 * Tick box for choosing items (several can be on). `locked` (FIX-DAW-G2-review #4): a fixed choice that cannot change
 * (aria-disabled, clicks and Space ignored) but keeps the normal tick, so its on/off state stays readable in every theme
 * (a natively disabled box is drawn pale grey in Light); only its label is muted.
 */
export function Checkbox({ label, checked, onChange, disabled, error, hint, className, title, testId, locked }: Common & { locked?: boolean }): React.JSX.Element {
  const id = useId()
  return (
    <span className={`ui-field${locked ? ' is-locked' : ''} ${className ?? ''}`.trim()} title={title}>
      <input
        id={id}
        data-testid={testId}
        type="checkbox"
        className={`ui-check${error ? ' is-error' : ''}`}
        checked={checked}
        disabled={disabled}
        aria-disabled={locked || undefined}
        aria-invalid={error || undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        title={title}
        onClick={locked ? (e) => e.preventDefault() : undefined}
        onChange={(e) => { if (!locked) onChange(e.target.checked) }}
      />
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      {hint ? (
        <span id={`${id}-hint`} className="ui-hint">
          {hint}
        </span>
      ) : null}
    </span>
  )
}

/** Choose exactly one of a few options. Arrow keys move between options natively. */
export function RadioGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (v: T) => void
  disabled?: boolean
}): React.JSX.Element {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="ui-radio-group">
      {options.map((o) => (
        <label key={o.value} className="ui-field ui-label">
          <input
            type="radio"
            className="ui-radio"
            name={name}
            checked={o.value === value}
            disabled={disabled || o.disabled}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </div>
  )
}
