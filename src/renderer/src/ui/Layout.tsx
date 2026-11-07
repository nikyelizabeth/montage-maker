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
export function ListRow({ selected, disabled, onClick, children }: { selected?: boolean; disabled?: boolean; onClick?: () => void; children: React.ReactNode }): React.JSX.Element {
  const cls = `ui-list-row${selected ? ' is-selected' : ''}`
  if (!onClick) return <div className={cls}>{children}</div>
  return (
    <button type="button" className={cls} aria-pressed={selected} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}
