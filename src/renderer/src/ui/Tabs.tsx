import { useRef } from 'react'
import { rovingIndex } from './keys'

export type TabItem<T extends string> = { id: T; label: string; disabled?: boolean; badge?: string | number; /** Tooltip text. */ title?: string }

type Props<T extends string> = {
  label: string
  items: TabItem<T>[]
  value: T
  onChange: (id: T) => void
  vertical?: boolean
  /** `tabs` = underlined page tabs; `segmented` = pill group for a small set of modes. */
  variant?: 'tabs' | 'segmented'
  className?: string
}

/**
 * Tab strip (role=tablist) with roving focus: Left/Right (Up/Down when vertical), Home and End move and select.
 * Panels are the caller's: give each panel role=tabpanel and aria-labelledby={`${idPrefix}-${id}`} if you need the link.
 */
export function Tabs<T extends string>({ label, items, value, onChange, vertical, variant = 'tabs', className }: Props<T>): React.JSX.Element {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const cur = Math.max(0, items.findIndex((t) => t.id === value))
  const onKey = (e: React.KeyboardEvent): void => {
    const next = rovingIndex(e.key, cur, items.map((t) => !!t.disabled), vertical)
    if (next !== cur || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      onChange(items[next].id)
      refs.current[next]?.focus()
    }
  }
  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className={`ui-tabs ui-tabs-${variant}${vertical ? ' is-vertical' : ''} ${className ?? ''}`.trim()}
      onKeyDown={onKey}
    >
      {items.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          role="tab"
          id={`ui-tab-${t.id}`}
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          disabled={t.disabled}
          title={t.title}
          className={`ui-tab${t.id === value ? ' is-selected' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.badge !== undefined ? <span className="ui-tab-badge">{t.badge}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** Pill group for choosing one mode out of a few. Same keyboard behaviour as Tabs. */
export function SegmentedControl<T extends string>(p: Omit<Props<T>, 'variant'>): React.JSX.Element {
  return <Tabs {...p} variant="segmented" />
}
