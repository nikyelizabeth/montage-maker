import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

interface Props {
  /** What the tip is about; used for the button's accessible name. */
  topic: string
  children: React.ReactNode
}

/**
 * An "i" button with an explanation. Opens on hover or keyboard focus, stays open when clicked,
 * closes with Escape or a click elsewhere, and keeps itself inside the window.
 */
export function InfoTip({ topic, children }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const hoverTimer = useRef<number | undefined>(undefined)
  const id = useId()

  const hide = (): void => {
    setOpen(false)
    setPinned(false)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        hide()
        btn.current?.focus()
      }
    }
    const onDown = (e: MouseEvent): void => {
      if (!tip.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) hide()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('mousedown', onDown)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open || !btn.current || !tip.current) return
    const b = btn.current.getBoundingClientRect()
    const t = tip.current.getBoundingClientRect()
    const left = Math.max(6, Math.min(b.left + b.width / 2 - t.width / 2, window.innerWidth - t.width - 6))
    let top = b.bottom + 6
    if (top + t.height > window.innerHeight - 6) top = Math.max(6, b.top - t.height - 6)
    setPos({ left, top })
  }, [open])

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`info-tip ${pinned ? 'pinned' : ''}`}
        aria-label={`About ${topic}`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => {
          window.clearTimeout(hoverTimer.current)
          hoverTimer.current = window.setTimeout(() => setOpen(true), 250)
        }}
        onMouseLeave={() => {
          window.clearTimeout(hoverTimer.current)
          if (!pinned) hoverTimer.current = window.setTimeout(() => setOpen(false), 200)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => !pinned && setOpen(false)}
        onClick={(e) => {
          e.stopPropagation()
          e.preventDefault()
          if (pinned) hide()
          else {
            setPinned(true)
            setOpen(true)
          }
        }}
      >
        i
      </button>
      {open && (
        <div
          ref={tip}
          id={id}
          role="tooltip"
          className="info-pop"
          style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
          onMouseEnter={() => window.clearTimeout(hoverTimer.current)}
          onMouseLeave={() => !pinned && setOpen(false)}
        >
          {children}
        </div>
      )}
    </>
  )
}
