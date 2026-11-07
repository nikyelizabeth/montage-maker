import { useEffect, useId, useRef } from 'react'

type Props = {
  title: string
  onClose: () => void
  children: React.ReactNode
  /** Buttons, right-aligned at the bottom. */
  actions?: React.ReactNode
  /** Width cap in px; the dialog always stays inside the visible window (taskbar-safe, scrolls when short). */
  width?: number
  /** Close on Escape and backdrop click (default true). Turn off for destructive confirmations that need a choice. */
  dismissible?: boolean
}

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/**
 * Modal dialog: role=dialog, aria-modal, labelled by its title, focus moves in on open, Tab stays inside, Escape closes,
 * focus returns to the opener on close. Sized with max-height/width of the window so it never reaches under the taskbar.
 */
export function Dialog({ title, onClose, children, actions, width = 560, dismissible = true }: Props): React.JSX.Element {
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
        className="ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        style={{ maxWidth: width }}
        onKeyDown={onKey}
      >
        <h2 id={id} className="ui-dialog-title">
          {title}
        </h2>
        <div className="ui-dialog-body">{children}</div>
        {actions ? <div className="ui-dialog-actions">{actions}</div> : null}
      </div>
    </div>
  )
}
