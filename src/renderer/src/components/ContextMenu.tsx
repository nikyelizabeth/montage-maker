import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MenuItem } from './Menu'
import { placePopover } from '../../../shared/popover'

/** Keeps a popup at (x, y) inside the window. */
function usePlaced(x: number, y: number): { ref: React.RefObject<HTMLDivElement | null>; style: React.CSSProperties } {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const place = (): void => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      const at = placePopover({ left: x, top: y, width: 0, height: 0 }, { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight })
      setPos({ left: at.left, top: at.top })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [x, y])
  return { ref, style: pos ? { position: 'fixed', left: pos.left, top: pos.top } : { position: 'fixed', visibility: 'hidden' } }
}

/** Closes on a click outside `ref` or on Escape. */
function useDismiss(ref: React.RefObject<HTMLElement | null>, onClose: () => void): void {
  useEffect(() => {
    const down = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key)
    }
  }, [ref, onClose])
}

/** A right-click menu at a point (window coordinates). */
export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }): React.JSX.Element {
  const { ref, style } = usePlaced(x, y)
  useDismiss(ref, onClose)
  useEffect(() => {
    if (style.visibility !== 'hidden') ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [ref, style.visibility])
  const move = (dir: 1 | -1): void => {
    const els = [...(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
    const i = els.indexOf(document.activeElement as HTMLButtonElement)
    els[(i + dir + els.length) % els.length]?.focus()
  }
  return (
    <div
      ref={ref}
      role="menu"
      className="menu context-menu"
      style={style}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') move(1)
        else if (e.key === 'ArrowUp') move(-1)
        else return
        e.preventDefault()
      }}
    >
      <MenuRows items={items} onClose={onClose} depth={0} />
    </div>
  )
}

/** The rows of a menu; an item with `items` is a group that opens inline (indented) when chosen, closed at first. */
function MenuRows({ items, onClose, depth }: { items: MenuItem[]; onClose: () => void; depth: number }): React.JSX.Element {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <>
      {items.map((it, i) =>
        it.separator ? (
          <div key={i} className="menu-sep" role="separator" />
        ) : it.items ? (
          <div key={i} role="none">
            <button
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={open === i}
              disabled={it.disabled}
              title={it.title}
              style={depth ? { paddingLeft: 12 + depth * 14 } : undefined}
              onClick={() => setOpen(open === i ? null : i)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' && open !== i) setOpen(i)
                else if (e.key === 'ArrowLeft' && open === i) setOpen(null)
                else return
                e.preventDefault()
              }}
            >
              <span className="menu-label">{it.label}</span>
              <span className="menu-shortcut">{open === i ? '▾' : '▸'}</span>
            </button>
            {open === i && <MenuRows items={it.items} onClose={onClose} depth={depth + 1} />}
          </div>
        ) : (
          <button
            key={i}
            role="menuitem"
            disabled={it.disabled}
            title={it.title}
            style={depth ? { paddingLeft: 12 + depth * 14 } : undefined}
            onClick={() => {
              onClose()
              it.onSelect?.()
            }}
          >
            <span className="menu-label">{it.label}</span>
            {it.shortcut && <span className="menu-shortcut">{it.shortcut}</span>}
          </button>
        )
      )}
    </>
  )
}

interface PromptProps {
  x: number
  y: number
  heading: string
  value: string
  /** Shown when empty: what clearing the title shows instead. */
  placeholder: string
  hint?: string
  onApply: (text: string) => void
  onClose: () => void
}

/** A small box at a point for typing a title: Enter saves, Escape cancels; empty clears it. */
export function TitlePrompt({ x, y, heading, value, placeholder, hint, onApply, onClose }: PromptProps): React.JSX.Element {
  const { ref, style } = usePlaced(x, y)
  const [text, setText] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  useDismiss(ref, onClose)
  useEffect(() => {
    if (style.visibility !== 'hidden') input.current?.select()
  }, [style.visibility])
  const apply = (): void => {
    onApply(text)
    onClose()
  }
  return (
    <div ref={ref} className="title-prompt" style={style} role="dialog" aria-label={heading}>
      <label>
        <span className="small">{heading}</span>
        <input
          ref={input}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') apply()
            else if (e.key === 'Escape') onClose()
          }}
        />
      </label>
      {hint && <p className="muted small">{hint}</p>}
      <div className="row">
        <button onClick={onClose}>Cancel</button>
        <button className="primary" onClick={apply}>
          Save
        </button>
      </div>
    </div>
  )
}
