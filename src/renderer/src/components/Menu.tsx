import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

export interface MenuItem {
  label: string
  onSelect?: () => void
  /** Shown on the right, e.g. "Ctrl+S". */
  shortcut?: string
  disabled?: boolean
  title?: string
  /** Nested items open as a submenu inline (indented), e.g. recent projects. */
  items?: MenuItem[]
  separator?: boolean
  /** A small picture shown before the label (e.g. a project cover in the recent list). */
  picture?: string
}

interface Props {
  label: React.ReactNode
  items: MenuItem[]
  title?: string
  className?: string
  /** Accessible name when `label` is an icon. */
  ariaLabel?: string
  align?: 'left' | 'right'
}

const flat = (items: MenuItem[], depth = 0): (MenuItem & { depth: number })[] =>
  items.flatMap((it) => [{ ...it, depth }, ...(it.items ? flat(it.items, depth + 1) : [])])

/** Button with a dropdown list. Keyboard: Enter/Space/ArrowDown open, arrows move, Escape closes. */
export function Menu({ label, items, title, className, ariaLabel, align = 'left' }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const rows = flat(items)

  const close = (refocus = true): void => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (!list.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) close(false)
    }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [open])

  // Keep the list inside the window.
  useLayoutEffect(() => {
    if (!open || !button.current || !list.current) return
    const b = button.current.getBoundingClientRect()
    const l = list.current.getBoundingClientRect()
    let left = align === 'right' ? b.right - l.width : b.left
    left = Math.max(4, Math.min(left, window.innerWidth - l.width - 4))
    let top = b.bottom + 4
    if (top + l.height > window.innerHeight - 4) top = Math.max(4, b.top - l.height - 4)
    setPos({ left, top })
  }, [open, align])

  // Hidden elements can't take focus, so wait until the list has been placed.
  useEffect(() => {
    if (!open || !pos || list.current?.contains(document.activeElement)) return
    list.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [open, pos])

  const move = (dir: 1 | -1): void => {
    const els = [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
    const i = els.indexOf(document.activeElement as HTMLButtonElement)
    els[(i + dir + els.length) % els.length]?.focus()
  }

  return (
    <>
      <button
        ref={button}
        className={className}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        {label}
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          className="menu"
          style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              close()
            } else if (e.key === 'ArrowDown') {
              e.preventDefault()
              move(1)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              move(-1)
            } else if (e.key === 'Tab') close(false)
          }}
        >
          {rows.map((it, i) =>
            it.separator ? (
              <div key={i} className="menu-sep" role="separator" />
            ) : it.items ? (
              <div key={i} className="menu-group" title={it.title} style={{ paddingLeft: 10 + it.depth * 12 }}>
                {it.label}
              </div>
            ) : (
              <button
                key={i}
                role="menuitem"
                disabled={it.disabled}
                title={it.title}
                style={{ paddingLeft: 12 + it.depth * 12 }}
                onClick={() => {
                  close()
                  it.onSelect?.()
                }}
              >
                {it.picture && <img className="menu-pic" src={it.picture} alt="" />}
                <span className="menu-label">{it.label}</span>
                {it.shortcut && <span className="menu-shortcut">{it.shortcut}</span>}
              </button>
            )
          )}
        </div>
      )}
    </>
  )
}
