import { useCallback, useId, useRef, useState } from 'react'
import { Popup, type PopupCloseReason } from './Popup'

export interface MenuItem {
  label: string
  onSelect?: () => void
  /** Shown on the right, e.g. "Ctrl+S". */
  shortcut?: string
  disabled?: boolean
  title?: string
  /** Nested items open as a flyout submenu, e.g. recent projects. */
  items?: MenuItem[]
  separator?: boolean
  /** A small picture shown before the label (e.g. a project cover in the recent list). */
  picture?: string
  /** A toggle row: a check mark (or a dot with `radio`) when true. Undefined means a plain row. */
  checked?: boolean
  radio?: boolean
}

interface Props {
  label: React.ReactNode
  items: MenuItem[]
  title?: string
  className?: string
  /** Accessible name when `label` is an icon. */
  ariaLabel?: string
  align?: 'left' | 'right'
  /** Set when the menu button also stands for something that is open (e.g. a box it opened): sets aria-pressed. */
  pressed?: boolean
}

/** Button with a dropdown list (a portal popup). Keyboard: Enter/Space/ArrowDown open, arrows move, Right/Left open/close submenus, Escape closes. */
export function Menu({ label, items, title, className, ariaLabel, align = 'left', pressed }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const inside = useRef([button]).current

  const close = useCallback((reason: PopupCloseReason): void => {
    setOpen(false)
    if (reason === 'select' || reason === 'escape') button.current?.focus()
  }, [])
  const anchor = useCallback(() => {
    const r = button.current?.getBoundingClientRect()
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 }
  }, [])

  return (
    <>
      <button
        ref={button}
        className={className}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-pressed={pressed}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close('escape') : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        {label}
      </button>
      {open && <Popup anchor={anchor} items={items} align={align} id={id} onClose={close} insideRefs={inside} />}
    </>
  )
}
