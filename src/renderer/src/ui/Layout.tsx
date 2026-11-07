import { useId, useState } from 'react'

/** Collapsible group (panel section, inspector group). Header is a real button with aria-expanded; content is removed when closed. */
export function Section({ title, defaultOpen = true, children, actions }: { title: string; defaultOpen?: boolean; children: React.ReactNode; actions?: React.ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <section className="ui-section">
      <div className="ui-section-head">
        <button type="button" className="ui-section-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span aria-hidden="true">{open ? '▾' : '▸'}</span> {title}
        </button>
        {actions}
      </div>
      {open ? (
        <div id={id} className="ui-section-body">
          {children}
        </div>
      ) : null}
    </section>
  )
}

/** One label/control row of an inspector: label left, control right, wraps when the panel is narrow. */
export function InspectorRow({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="ui-inspector-row">
      <span className="ui-inspector-label">{label}</span>
      <div className="ui-inspector-control">{children}</div>
    </div>
  )
}

/** Selectable row of a list. Clickable rows are buttons so they take focus and Enter/Space. */
export function ListRow({ selected, disabled, onClick, className, title, current, onKeyDown, children }: { selected?: boolean; disabled?: boolean; onClick?: () => void; className?: string; title?: string; /** Marks the row as the current item (aria-current) instead of a toggle (aria-pressed). */ current?: boolean; onKeyDown?: React.KeyboardEventHandler<HTMLElement>; children: React.ReactNode }): React.JSX.Element {
  const cls = `ui-list-row${selected ? ' is-selected' : ''}${className ? ` ${className}` : ''}`
  if (!onClick) return <div className={cls} title={title} onKeyDown={onKeyDown}>{children}</div>
  return (
    <button type="button" className={cls} aria-pressed={current === undefined ? selected : undefined} aria-current={current ? 'true' : undefined} title={title} disabled={disabled} onClick={onClick} onKeyDown={onKeyDown}>
      {children}
    </button>
  )
}
