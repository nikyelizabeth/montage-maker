import { forwardRef } from 'react'
import { tipText } from './keys'

export type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger'

type Base = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  kind?: ButtonKind
  /** Shows a busy state, keeps the width and blocks clicks. */
  loading?: boolean
  /** Error state (for example the last action failed). */
  error?: boolean
  /** Toggled-on look for buttons that act as toggles; also sets aria-pressed. */
  selected?: boolean
  /** Colour of the selected state: warn (mute), ok (solo), danger (arm). Default is the accent. */
  tone?: 'warn' | 'ok' | 'danger'
  shortcut?: string
}

/** One button for the whole app: states hover, active, focus-visible, selected, disabled, loading and error come from ui.css. */
export const Button = forwardRef<HTMLButtonElement, Base & { children?: React.ReactNode }>(function Button(
  { kind = 'secondary', loading, error, selected, tone, shortcut, className, disabled, title, children, type = 'button', ...rest },
  ref
) {
  const cls = ['ui-btn', `ui-btn-${kind}`, selected ? 'is-selected' : '', selected && tone ? `ui-tone-${tone}` : '', loading ? 'is-loading' : '', error ? 'is-error' : '', className ?? '']
    .filter(Boolean)
    .join(' ')
  return (
    <button
      ref={ref}
      type={type}
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={selected === undefined ? undefined : selected}
      aria-invalid={error || undefined}
      title={title ? tipText(title, shortcut) : undefined}
      {...rest}
    >
      {children}
    </button>
  )
})

/** Icon-only button. `label` is required: it is the accessible name and the tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, Base & { label: string; children: React.ReactNode }>(function IconButton(
  { label, shortcut, kind = 'ghost', className, children, ...rest },
  ref
) {
  return (
    <Button ref={ref} kind={kind} className={`ui-icon-btn ${className ?? ''}`.trim()} aria-label={label} title={label} shortcut={shortcut} {...rest}>
      {children}
    </Button>
  )
})
