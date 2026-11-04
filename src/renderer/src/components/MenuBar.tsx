import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MenuItem } from './Menu'
import { Popup, type PopupCloseReason } from './Popup'
import { assignMnemonics, mnemonicIndex, stepBar, stripMnemonicMarker } from '../../../shared/menuNav'

export interface BarMenu {
  id: string
  /** May carry an `&` mnemonic marker ("&File"); otherwise the first free letter is used. */
  label: string
  items: MenuItem[]
}

interface Props {
  menus: BarMenu[]
  className?: string
}

/**
 * The menu bar: `role="menubar"` with roving focus. Keyboard: Alt (tapped alone) or F10 focuses the bar, Alt+letter opens that
 * menu, Left/Right/Home/End move, Down/Enter/Space open, Escape leaves. While one menu is open, Left/Right and hovering switch menus.
 * Items are resolved by the caller (commands state is read when the menus are built); nothing here edits a project.
 */
export function MenuBar({ menus, className }: Props): React.JSX.Element {
  const [open, setOpen] = useState(-1)
  const [focus, setFocus] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const bar = useRef<HTMLDivElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const mnemonics = useMemo(() => assignMnemonics(menus.map((m) => m.label)), [menus])
  const insideRefs = useMemo(() => menus.map((_, i) => ({ get current() { return buttons.current[i] } })), [menus])

  const focusButton = useCallback((i: number): void => {
    setFocus(i)
    buttons.current[i]?.focus()
  }, [])

  const enterBar = useCallback(
    (index: number, openIt: boolean): void => {
      const a = document.activeElement as HTMLElement | null
      if (a && !bar.current?.contains(a)) returnTo.current = a
      focusButton(index)
      setOpen(openIt ? index : -1)
    },
    [focusButton]
  )

  const leaveBar = useCallback((): void => {
    setOpen(-1)
    const back = returnTo.current
    returnTo.current = null
    if (back && document.contains(back)) back.focus()
    else (document.activeElement as HTMLElement | null)?.blur()
  }, [])

  // Alt tapped alone, F10, and Alt+letter (a window-level listener: the bar may not have focus).
  useEffect(() => {
    let altAlone = false
    const down = (e: KeyboardEvent): void => {
      if (e.key === 'Alt') {
        altAlone = !e.repeat || altAlone
        return
      }
      const wasAlone = altAlone
      altAlone = false
      if (e.key === 'F10' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        enterBar(0, false)
        return
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !wasAlone) {
        const i = mnemonicIndex(mnemonics, e.key)
        if (i >= 0 && menus[i].items.length) {
          e.preventDefault()
          e.stopPropagation()
          enterBar(i, true)
        }
      }
    }
    const up = (e: KeyboardEvent): void => {
      if (e.key !== 'Alt') return
      const tapped = altAlone
      altAlone = false
      if (!tapped) return
      e.preventDefault()
      if (bar.current?.contains(document.activeElement)) leaveBar()
      else enterBar(0, false)
    }
    const reset = (): void => {
      altAlone = false
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('mousedown', reset, true)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('mousedown', reset, true)
      window.removeEventListener('blur', reset)
    }
  }, [menus, mnemonics, enterBar, leaveBar])

  const close = useCallback(
    (reason: PopupCloseReason): void => {
      setOpen(-1)
      if (reason === 'select') {
        const back = returnTo.current
        returnTo.current = null
        if (back && document.contains(back)) back.focus()
      } else if (reason === 'escape') buttons.current[focus]?.focus()
    },
    [focus]
  )

  const switchTo = (i: number): void => {
    focusButton(i)
    setOpen(menus[i].items.length ? i : -1)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, i: number): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    let next = -1
    switch (e.key) {
      case 'ArrowRight':
        next = stepBar(menus.length, i, 1)
        break
      case 'ArrowLeft':
        next = stepBar(menus.length, i, -1)
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = menus.length - 1
        break
      case 'ArrowDown':
      case 'Enter':
      case ' ':
        e.preventDefault()
        if (menus[i].items.length) setOpen(i)
        return
      case 'Escape':
        e.preventDefault()
        leaveBar()
        return
      default:
        return
    }
    e.preventDefault()
    focusButton(next)
  }

  const anchorOf = (i: number) => () => {
    const r = buttons.current[i]?.getBoundingClientRect()
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 }
  }

  return (
    <div ref={bar} className={`menubar${className ? ' ' + className : ''}`} role="menubar" aria-label="Application menu">
      {menus.map((m, i) => {
        const label = stripMnemonicMarker(m.label)
        const mk = mnemonics[i]
        const at = mk ? label.toLowerCase().indexOf(mk) : -1
        return (
          <div key={m.id} className="menubar-slot" role="none">
            <button
              ref={(el) => {
                buttons.current[i] = el
              }}
              className="menubar-btn"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={open === i}
              aria-keyshortcuts={mk ? `Alt+${mk.toUpperCase()}` : undefined}
              tabIndex={focus === i ? 0 : -1}
              onFocus={() => setFocus(i)}
              onClick={() => setOpen(open === i ? -1 : m.items.length ? i : -1)}
              onMouseEnter={() => {
                // Hover switches menus only while one is already open.
                if (open >= 0 && open !== i) switchTo(i)
              }}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {at >= 0 ? (
                <>
                  {label.slice(0, at)}
                  <u>{label[at]}</u>
                  {label.slice(at + 1)}
                </>
              ) : (
                label
              )}
            </button>
            {open === i && (
              <Popup
                anchor={anchorOf(i)}
                items={m.items}
                ariaLabel={label}
                onClose={close}
                onSibling={(dir) => switchTo(stepBar(menus.length, i, dir))}
                insideRefs={insideRefs}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
