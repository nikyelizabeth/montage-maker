import { useEffect, useId, useRef, useState } from 'react'
import { usePopoverPlace } from '../components/usePopoverPlace'
import { tipText } from './keys'

/**
 * Tooltip with an optional shortcut hint. Shows on hover and keyboard focus, hides on Escape; the trigger gets aria-describedby.
 * Placement uses placePopover, so it stays inside the window (and so out from under the taskbar).
 */
export function Tooltip({ text, shortcut, children }: { text: string; shortcut?: string; children: React.ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const id = useId()
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLSpanElement>(open)
  return (
    <span
      ref={anchor}
      className="ui-tooltip-anchor"
      aria-describedby={open ? id : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      {children}
      {open ? (
        <span ref={ref} id={id} role="tooltip" className="ui-tooltip" style={style}>
          {tipText(text, shortcut)}
        </span>
      ) : null}
    </span>
  )
}

/** Button that opens a small panel next to it. Escape or an outside click closes it; focus returns to the button. */
export function Popover({ label, trigger, children }: { label: string; trigger: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(open)
  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent): void => {
      const t = e.target as Node
      if (!ref.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [open, ref])
  return (
    <span ref={anchor} className="ui-tooltip-anchor">
      <button ref={btn} type="button" className="ui-btn ui-btn-secondary" aria-haspopup="dialog" aria-expanded={open} aria-label={typeof trigger === 'string' && !label.toLowerCase().includes(trigger.replace(/[▾\s]+$/u, '').toLowerCase()) ? `${trigger.replace(/\s*▾$/u, '')} (${label})` : label} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open ? (
        <div
          ref={ref}
          role="dialog"
          aria-label={label}
          className="ui-popover"
          style={style}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen(false)
              btn.current?.focus()
            }
          }}
        >
          {children}
        </div>
      ) : null}
    </span>
  )
}

export type ToastItem = { id: string; text: string; tone?: 'neutral' | 'ok' | 'warn' | 'error'; action?: { label: string; run: () => void } }

/** Stack of short messages in the bottom-right of the window (inside the visible area). Errors are announced assertively, the rest politely. */
export function ToastStack({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: string) => void }): React.JSX.Element {
  return (
    <div className="ui-toasts">
      {items.map((t) => (
        <div key={t.id} className={`ui-toast ui-toast-${t.tone ?? 'neutral'}`} role={t.tone === 'error' ? 'alert' : 'status'}>
          <span>{t.text}</span>
          {t.action ? (
            <button type="button" className="ui-btn ui-btn-ghost" onClick={t.action.run}>
              {t.action.label}
            </button>
          ) : null}
          <button type="button" className="ui-btn ui-btn-ghost ui-icon-btn" aria-label="Dismiss" onClick={() => onDismiss(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
