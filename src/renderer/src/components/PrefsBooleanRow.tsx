import { Switch } from '../ui'

type Props = {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  error?: boolean
  /** Optional help under the label (left column). */
  hint?: string
  title?: string
  testId?: string
  className?: string
}

/**
 * Preferences boolean row: visible label (+ optional hint) on the left, switch right-aligned,
 * vertically centred. Whole-row click works via the label’s htmlFor pairing inside Switch
 * (hideLabel keeps a screen-reader label on the control). Focus ring stays on the switch.
 */
export function PrefsBooleanRow({ label, checked, onChange, disabled, error, hint, title, testId, className }: Props): React.JSX.Element {
  return (
    <div
      className={['ui-field', 'prefs-bool-row', className].filter(Boolean).join(' ')}
      title={title}
      data-testid={testId}
      onClick={(e) => {
        if (disabled) return
        const t = e.target as HTMLElement
        if (t.closest('button, a, input, select, textarea')) return
        onChange(!checked)
      }}
    >
      <div className="prefs-bool-row-text">
        <span className="ui-label">{label}</span>
        {hint ? <span className="ui-hint">{hint}</span> : null}
      </div>
      <Switch hideLabel label={label} checked={checked} onChange={onChange} disabled={disabled} error={error} title={title} />
    </div>
  )
}
