import { useEffect, useId, useState } from 'react'
import { stepValue } from './keys'

type FieldCommon = { label: string; hint?: string; error?: string; className?: string }

/**
 * Timecode input (hh:mm:ss:ff). Shows `value` (already formatted); a typed draft is committed on Enter or blur only when
 * `parse` accepts it, otherwise the field shows `invalidText` and keeps the last good value. Esc reverts the draft.
 */
export function TimecodeField<T>({ label, value, parse, onCommit, hint, invalidText = 'Use hh:mm:ss:ff.', disabled, testId, className }: FieldCommon & {
  value: string; parse: (text: string) => T | null; onCommit: (v: T) => void; invalidText?: string; disabled?: boolean; testId?: string
}): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  const [bad, setBad] = useState(false)
  useEffect(() => { setDraft(value); setBad(false) }, [value])
  const commit = (): void => {
    if (draft === value) { setBad(false); return }
    const v = parse(draft)
    if (v === null) { setBad(true); return }
    setBad(false)
    onCommit(v)
  }
  return (
    <TextField
      label={label} value={draft} onChange={(v) => { setDraft(v); setBad(false) }} hint={hint} error={bad ? invalidText : undefined}
      className={`ui-timecode ${className ?? ''}`.trim()} inputMode="numeric" spellCheck={false} disabled={disabled} data-testid={testId}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') commit(); else if (e.key === 'Escape') { setDraft(value); setBad(false) } }}
    />
  )
}

/** Labelled text input. An `error` string shows under the field and sets aria-invalid. */
export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  className,
  ...rest
}: FieldCommon & { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>): React.JSX.Element {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`ui-textfield ${className ?? ''}`.trim()}>
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      <input
        {...rest}
        id={id}
        className={`ui-input${error ? ' is-error' : ''}`}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={[note ? `${id}-note` : '', rest['aria-describedby'] ?? ''].filter(Boolean).join(' ') || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {note ? (
        <span id={`${id}-note`} className={error ? 'ui-hint ui-tone-error' : 'ui-hint'}>
          {note}
        </span>
      ) : null}
    </div>
  )
}

/** Labelled multi-line text field (import JSON, notes). Same label/error pattern as TextField. */
export function TextArea({
  label,
  value,
  onChange,
  hint,
  error,
  className,
  rows = 4,
  ...rest
}: FieldCommon & { value: string; onChange: (v: string) => void; rows?: number } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>): React.JSX.Element {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`ui-textfield ${className ?? ''}`.trim()}>
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      <textarea
        {...rest}
        id={id}
        rows={rows}
        className={`ui-input${error ? ' is-error' : ''}`}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {note ? (
        <span id={`${id}-note`} className={error ? 'ui-hint ui-tone-error' : 'ui-hint'}>
          {note}
        </span>
      ) : null}
    </div>
  )
}

/** Search box: type=search, Escape clears. */
export function SearchField({ label, value, onChange, placeholder, testId }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; testId?: string }): React.JSX.Element {
  return (
    <input
      data-testid={testId}
      type="search"
      className="ui-input ui-search"
      aria-label={label}
      placeholder={placeholder ?? label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && value) {
          e.stopPropagation()
          onChange('')
        }
      }}
    />
  )
}

/** Labelled dropdown (native select: keyboard, typeahead and the OS list come for free). */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  error,
  hint,
  className,
  testId,
  title,
}: FieldCommon & { value: T; options: { value: T; label: string; disabled?: boolean; /** tooltip, e.g. why a row is disabled */ title?: string }[]; onChange: (v: T) => void; disabled?: boolean; testId?: string; title?: string }): React.JSX.Element {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`ui-textfield ${className ?? ''}`.trim()}>
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      <select
        id={id}
        data-testid={testId}
        className={`ui-input${error ? ' is-error' : ''}`}
        value={value}
        title={title}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled} title={o.title}>
            {o.label}
          </option>
        ))}
      </select>
      {note ? (
        <span id={`${id}-note`} className={error ? 'ui-hint ui-tone-error' : 'ui-hint'}>
          {note}
        </span>
      ) : null}
    </div>
  )
}

type SliderProps = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  /** Value the control returns to on double-click (and Home when `reset` is set). */
  reset?: number
  /** Text shown as the value readout, e.g. "-6.0 dB". Defaults to the number. */
  format?: (v: number) => string
  onChange: (v: number) => void
  disabled?: boolean
  className?: string
}

/**
 * Slider with value readout (role=slider on the native range input is implicit). Arrow keys step, Shift+Arrow steps a tenth,
 * Page keys step by ten, Home/End jump to the ends, double-click resets. The readout is also the aria-valuetext.
 */
export function Slider({ label, value, min, max, step = 1, reset, format, onChange, disabled, className }: SliderProps): React.JSX.Element {
  const id = useId()
  const text = format ? format(value) : String(value)
  const onKey = (e: React.KeyboardEvent): void => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
    if (dir === 0 || !e.shiftKey) return
    e.preventDefault()
    onChange(stepValue(value, dir, min, max, step, true))
  }
  return (
    <div className={`ui-slider ${className ?? ''}`.trim()}>
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      <input
        id={id}
        type="range"
        className="ui-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        onKeyDown={onKey}
        onDoubleClick={() => reset !== undefined && onChange(reset)}
      />
      <output htmlFor={id} className="ui-counter ui-slider-readout">
        {text}
      </output>
    </div>
  )
}
