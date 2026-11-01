import { useId, useRef } from 'react'
import { InfoTip } from './InfoTip'

interface Props {
  id: string
  title: React.ReactNode
  /** One line describing the current settings, shown next to the title (always when collapsed). */
  summary?: string
  /** Problems worth seeing even while the section is collapsed. */
  warnings?: string[]
  info?: React.ReactNode
  open: boolean
  onToggle: (open: boolean) => void
  /** Extra controls on the right of the header (kept clickable when collapsed). */
  actions?: React.ReactNode
  className?: string
  children: React.ReactNode
}

/** Collapsible settings group with a summary line and a warning badge. */
export function Section({ id, title, summary, warnings = [], info, open, onToggle, actions, className = '', children }: Props): React.JSX.Element {
  const bodyId = useId()
  const ref = useRef<HTMLElement>(null)
  const label = typeof title === 'string' ? title : id
  return (
    <section ref={ref} className={`section ${open ? 'open' : 'closed'} ${className}`} data-section={id}>
      <header className="section-head">
        <button className="section-toggle" aria-expanded={open} aria-controls={bodyId}
          title={`${open ? 'Collapse' : 'Expand'} this section. The text beside its name summarises the current settings.`}
          onClick={() => onToggle(!open)}
        >
          <span className="chevron" aria-hidden>
            {open ? '▾' : '▸'}
          </span>
          <span className="section-title">{title}</span>
          {summary && <span className="section-summary">{summary}</span>}
        </button>
        {warnings.length > 0 && (
          <span className="warn-badge" title={warnings.join('\n')}>
            ⚠ {warnings.length}
            {!open && (
              <button
                className="link"
                title="Open this section and scroll to its warnings"
                onClick={() => {
                  onToggle(true)
                  requestAnimationFrame(() => ref.current?.querySelector('.section-warnings')?.scrollIntoView({ block: 'nearest' }))
                }}
              >
                Show
              </button>
            )}
          </span>
        )}
        {info && <InfoTip topic={label}>{info}</InfoTip>}
        {actions}
      </header>
      {open && (
        <div className="section-body" id={bodyId}>
          {warnings.length > 0 && (
            <div className="section-warnings" role="status">
              {warnings.map((w) => (
                <div className="note" key={w}>
                  {w}
                </div>
              ))}
            </div>
          )}
          {children}
        </div>
      )}
    </section>
  )
}
