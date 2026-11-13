import { useRef } from 'react'
import { rovingIndex } from './keys'

export type TabItem<T extends string> = {
  id: T
  label: string
  disabled?: boolean
  badge?: string | number
  /** Tooltip text. */
  title?: string
  /** data-testid on the tab button. */
  testId?: string
  /** id of the panel this tab controls (aria-controls). */
  controls?: string
}

type Props<T extends string> = {
  label: string
  items: TabItem<T>[]
  /** The selected tab, or null when no tab is selected (e.g. a collapsed panel). */
  value: T | null
  onChange: (id: T) => void
  /** Content after the tabs, outside the tablist (a collapse button, an action). */
  trailing?: React.ReactNode
  vertical?: boolean
  /** `tabs` = underlined page tabs; `segmented` = pill group for a small set of modes. */
  variant?: 'tabs' | 'segmented'
  className?: string
}

/**
 * Tab strip (role=tablist) with roving focus: Left/Right (Up/Down when vertical), Home and End move and select.
 * Panels are the caller's: give each panel role=tabpanel and aria-labelledby={`${idPrefix}-${id}`} if you need the link.
 */
export function Tabs<T extends string>({ label, items, value, onChange, trailing, vertical, variant = 'tabs', className }: Props<T>): React.JSX.Element {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const selIdx = items.findIndex((t) => t.id === value)
  const cur = Math.max(0, selIdx)
  // With no selected tab the first enabled tab stays reachable with Tab.
  const stop = selIdx >= 0 ? selIdx : items.findIndex((t) => !t.disabled)
  const onKey = (e: React.KeyboardEvent): void => {
    const next = rovingIndex(e.key, cur, items.map((t) => !!t.disabled), vertical)
    if (next !== cur || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      onChange(items[next].id)
      refs.current[next]?.focus()
    }
  }
  const list = (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className={`ui-tabs ui-tabs-${variant}${vertical ? ' is-vertical' : ''} ${trailing ? '' : (className ?? '')}`.trim()}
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
          aria-controls={t.controls}
          data-testid={t.testId}
          tabIndex={i === stop ? 0 : -1}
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
  if (!trailing) return list
  return (
    <div className={`ui-tabs-bar ${className ?? ''}`.trim()}>
      {list}
      <div className="ui-tabs-trailing">{trailing}</div>
    </div>
  )
}

/**
 * Pill group for choosing one mode out of a few. Same keyboard behaviour as Tabs. `showLabel` puts `label` as a small muted
 * caption before the pills (the accessible name stays the tablist's aria-label; the caption is hidden from screen readers).
 */
export function SegmentedControl<T extends string>({ showLabel, ...p }: Omit<Props<T>, 'variant'> & { showLabel?: boolean }): React.JSX.Element {
  const ctl = <Tabs {...p} variant="segmented" />
  if (!showLabel) return ctl
  return (
    <div className="ui-segmented-field">
      <span className="ui-segmented-label" aria-hidden="true">{p.label}</span>
      {ctl}
    </div>
  )
}
