import { useEffect, useId, useRef } from 'react'

type Props = {
  title: string
  onClose: () => void
  children: React.ReactNode
  /** Buttons, right-aligned at the bottom. */
  actions?: React.ReactNode
  /** Width cap in px; the dialog always stays inside the visible window (taskbar-safe, scrolls when short). */
  width?: number
  /** Standard width: S 400, M 560 (default), L 760. `width` overrides it. */
  size?: 'S' | 'M' | 'L'
  /** Destructive variant: marks the dialog and names the object being affected (shown under the title). Not dismissible by Escape or backdrop. */
  danger?: { object: string }
  /** Close on Escape and backdrop click (default true). Turn off for destructive confirmations that need a choice. */
  dismissible?: boolean
  /** Round badge left of the title. */
  icon?: 'info' | 'warn' | 'error'
  /** Small link row under the message (e.g. Details, copy error, open log). */
  details?: React.ReactNode
  /** Controls in the header row after the title (e.g. a view switch); same place whatever the body shows. */
  headExtra?: React.ReactNode
  /** Extra class on the dialog box (layout variants such as a fixed footer with a scrolling body). */
  className?: string
}

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/**
 * Modal dialog: role=dialog, aria-modal, labelled by its title, focus moves in on open, Tab stays inside, Escape closes,
 * focus returns to the opener on close. Sized with max-height/width of the window so it never reaches under the taskbar.
 */
const SIZES = { S: 400, M: 560, L: 760 } as const

export function Dialog({ title, onClose, children, actions, width, size = 'M', danger, dismissible: dismissibleProp = true, icon, details, headExtra, className }: Props): React.JSX.Element {
  const dismissible = dismissibleProp && !danger
  const maxWidth = width ?? SIZES[size]
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  // Captured during the first render, before React applies any child autoFocus.
  const openerRef = useRef<HTMLElement | null>(typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null))
  useEffect(() => {
    const opener = openerRef.current
    // An element that asked for autoFocus (e.g. Cancel in a destructive confirmation) keeps it.
    if (box.current && !box.current.contains(document.activeElement)) {
      const first = box.current.querySelector<HTMLElement>(FOCUSABLE)
      ;(first ?? box.current).focus()
    }
    return () => opener?.focus?.()
  }, [])
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape' && dismissible) {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key === 'Enter' && !e.defaultPrevented && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && box.current) {
      // Enter = the primary action, unless focus is on something that uses Enter itself. Danger dialogs never default to the destructive button.
      const t = e.target as HTMLElement
      if (/^(TEXTAREA|BUTTON|A|SELECT)$/.test(t.tagName) || t.isContentEditable) return
      const primary = box.current.querySelector<HTMLButtonElement>('.ui-dialog-actions button.primary:not(:disabled), .ui-dialog-actions button[data-primary]:not(:disabled)')
      if (primary && !danger) {
        e.preventDefault()
        primary.click()
      }
      return
    }
    if (e.key !== 'Tab' || !box.current) return
    const list = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (list.length === 0) return
    const a = document.activeElement
    if (e.shiftKey && (a === list[0] || a === box.current)) {
      e.preventDefault()
      list[list.length - 1].focus()
    } else if (!e.shiftKey && a === list[list.length - 1]) {
      e.preventDefault()
      list[0].focus()
    }
  }
  return (
    <div className="ui-scrim" onMouseDown={(e) => e.target === e.currentTarget && dismissible && onClose()}>
      <div
        ref={box}
        className={`${danger ? 'ui-dialog ui-dialog-danger' : 'ui-dialog'}${className ? ` ${className}` : ''}`}
        role={danger ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        style={{ maxWidth }}
        onKeyDown={onKey}
      >
        <div className="ui-dialog-head">
          {icon ? (
            <span className={`ui-dialog-icon ui-dialog-icon-${icon}`} aria-hidden="true">
              {icon === 'info' ? 'i' : '!'}
            </span>
          ) : null}
          <h2 id={id} className="ui-dialog-title">
            {title}
          </h2>
          {headExtra ?? null}
        </div>
        {danger ? <p className="ui-dialog-object">{danger.object}</p> : null}
        <div className="ui-dialog-body">{children}</div>
        {details ? <div className="ui-dialog-details">{details}</div> : null}
        {actions ? <div className="ui-dialog-actions">{actions}</div> : null}
        {/* Last in DOM so initial focus / Tab walk skip it first; CSS grid places it in the header row (right of "?"). */}
        {dismissible ? (
          <button type="button" className="ui-dialog-x" aria-label="Close" onClick={onClose}>
            {'×'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
