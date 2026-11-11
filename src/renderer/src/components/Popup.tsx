import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MenuItem } from './Menu'
import { placeFlyout, placePopover, type Box } from '../../../shared/popover'
import { navKey, type NavRow } from '../../../shared/menuNav'
import { browserPageLive, openBrowserOverlayMenu } from '../store/browserChromeOverlay'
import type { OverlayMenuRequest } from '../../../shared/browserOverlay'

export type PopupCloseReason = 'select' | 'escape' | 'outside' | 'tab'

interface PopupProps {
  /** Where it hangs from (window coordinates); a function is re-read on resize and zoom. A point is a zero-size box. */
  anchor: Box | (() => Box)
  items: MenuItem[]
  onClose: (reason: PopupCloseReason) => void
  align?: 'left' | 'right'
  id?: string
  ariaLabel?: string
  className?: string
  /** Optional non-interactive block above the first row (e.g. account avatar + name). */
  header?: React.ReactNode
  /** Called when a key the menu leaves alone (Left/Right at the top level) should move to a neighbouring menu. */
  onSibling?: (dir: 1 | -1) => void
  /** Elements that count as "inside" for outside-click detection (the button that opened it). */
  insideRefs?: React.RefObject<HTMLElement | null>[]
  /** When the Browser page is live, menus open on the chrome overlay layer (above WebContentsView). */
  overlayKind?: OverlayMenuRequest['kind']
}

const rowsOf = (items: MenuItem[]): NavRow[] =>
  items.map((it) => ({ label: it.label, disabled: it.disabled, separator: it.separator, sub: !!it.items?.length }))

let lastPointer = { x: -1, y: -1 }

const readAnchor = (a: PopupProps['anchor']): Box => (typeof a === 'function' ? a() : a)

/**
 * A menu panel in a portal at the document root (outside any drag region or clipped container).
 * Placed below its anchor (flipping up only when needed), re-placed on resize/zoom; submenus open as flyouts.
 */
export function Popup({ anchor, items, onClose, align = 'left', id, ariaLabel, className, header, onSibling, insideRefs, overlayKind = 'context-menu' }: PopupProps): React.JSX.Element | null {
  const root = useRef<HTMLDivElement>(null)
  const live = browserPageLive()
  useEffect(() => {
    if (!live) return
    const a = typeof anchor === 'function' ? anchor() : anchor
    const x = a.left + (align === 'right' ? a.width : 0)
    const y = a.top + a.height
    let gone = false
    // Open once per mount: parent re-renders must not dismiss/reopen the OS menu.
    void openBrowserOverlayMenu(overlayKind, x, y, items).then((reason) => {
      if (!gone) onClose(reason === 'select' ? 'select' : 'escape')
    })
    return () => {
      gone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only while page-live
  }, [live, overlayKind])
  useEffect(() => {
    if (live) return
    const down = (e: MouseEvent): void => {
      const t = e.target as Node
      if (root.current?.contains(t) || insideRefs?.some((r) => r.current?.contains(t))) return
      onClose('outside')
    }
    const blur = (): void => onClose('outside')
    // Focus can sit outside the menu (a disabled row was clicked): Escape still closes it.
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose('escape')
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('blur', blur)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('blur', blur)
      window.removeEventListener('keydown', key)
    }
  }, [live, onClose, insideRefs])
  if (live) return null
  return createPortal(
    <div ref={root} className="popup-root" onContextMenu={(e) => e.preventDefault()}>
      <MenuPanel
        items={items}
        depth={0}
        anchor={anchor}
        align={align}
        id={id}
        ariaLabel={ariaLabel}
        className={className}
        header={header}
        focusFirst
        onClose={onClose}
        onSibling={onSibling}
      />
    </div>,
    document.body
  )
}

interface PanelProps {
  items: MenuItem[]
  depth: number
  anchor: PopupProps['anchor']
  align?: 'left' | 'right'
  id?: string
  ariaLabel?: string
  className?: string
  header?: React.ReactNode
  /** Move focus to the first row once placed (keyboard open, or the top-level panel). */
  focusFirst?: boolean
  onClose: (reason: PopupCloseReason) => void
  /** Close just this panel (flyouts); the parent regains focus. */
  onBack?: () => void
  onSibling?: (dir: 1 | -1) => void
}

function MenuPanel({ items, depth, anchor, align, id, ariaLabel, className, header, focusFirst, onClose, onBack, onSibling }: PanelProps): React.JSX.Element {
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; maxHeight: number } | null>(null)
  const [openSub, setOpenSub] = useState<{ index: number; byKey: boolean } | null>(null)
  const typed = useRef({ text: '', at: 0 })
  const rows = rowsOf(items)
  const hasCheck = items.some((it) => it.checked !== undefined)

  /** One entry per item (null for separators), so indexes line up with `items` and `rows`. */
  const rowEls = (): (HTMLButtonElement | null)[] =>
    items.map((_, i) => panel.current?.querySelector<HTMLButtonElement>(`:scope > [data-i="${i}"] > [data-row]`) ?? null)

  useLayoutEffect(() => {
    const place = (): void => {
      const el = panel.current
      if (!el) return
      // Measure at natural size: the previous maxHeight must not shrink the measurement.
      const keep = el.style.maxHeight
      el.style.maxHeight = 'none'
      const r = el.getBoundingClientRect()
      el.style.maxHeight = keep
      const vp = { width: window.innerWidth, height: window.innerHeight }
      const a = readAnchor(anchor)
      const p = depth === 0 ? placePopover(a, { width: r.width, height: r.height }, vp, align) : placeFlyout(a, { width: r.width, height: r.height }, vp)
      setPos((old) => (old && old.left === p.left && old.top === p.top && old.maxHeight === p.maxHeight ? old : { left: p.left, top: p.top, maxHeight: p.maxHeight }))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor, depth, align, items])

  // Hidden elements cannot take focus: focus once the panel has been placed.
  const focused = useRef(false)
  useEffect(() => {
    if (!pos || focused.current || !focusFirst) return
    focused.current = true
    const i = rows.findIndex((r) => !r.separator && !r.disabled)
    rowEls()[i]?.focus()
  }, [pos]) // eslint-disable-line react-hooks/exhaustive-deps

  const rowIndexOf = (el: Element | null): number => (el ? rowEls().indexOf(el as HTMLButtonElement) : -1)

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    // A key that bubbled up from a flyout belongs to the flyout.
    if ((e.target as HTMLElement).closest('[role="menu"]') !== panel.current) return
    const now = Date.now()
    if (e.key.length === 1 && e.key !== ' ') {
      typed.current = { text: now - typed.current.at < 700 ? typed.current.text + e.key : e.key, at: now }
    } else if (e.key !== ' ') typed.current = { text: '', at: 0 }
    const index = rowIndexOf(document.activeElement)
    const act = navKey(e.key, { rows, index, depth, inBar: !!onSibling }, typed.current.text)
    if (act.type === 'none') return
    e.preventDefault()
    e.stopPropagation()
    switch (act.type) {
      case 'focus':
        rowEls()[act.index]?.focus()
        break
      case 'openSub':
        setOpenSub({ index: act.index, byKey: true })
        break
      case 'closeSub':
        if (onBack) onBack()
        break
      case 'activate':
        choose(items[act.index])
        break
      case 'close':
        onClose(e.key === 'Tab' ? 'tab' : 'escape')
        break
      case 'sibling':
        onSibling?.(act.dir)
        break
    }
  }

  const choose = (it: MenuItem | undefined): void => {
    if (!it || it.disabled || it.separator) return
    onClose('select')
    it.onSelect?.()
  }

  const subAnchor = (i: number) => (): Box => {
    const el = rowEls()[i]
    const r = el?.getBoundingClientRect()
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 }
  }

  return (
    <div
      ref={panel}
      id={id}
      role="menu"
      aria-label={ariaLabel}
      className={`menu${className ? ' ' + className : ''}`}
      style={pos ? { left: pos.left, top: pos.top, maxHeight: pos.maxHeight } : { left: 0, top: 0, visibility: 'hidden' }}
      onKeyDown={onKeyDown}
    >
      {depth === 0 && header}
      {items.map((it, i) => {
        if (it.separator) return <div key={i} data-i={i} className="menu-sep" role="separator" />
        const sub = !!it.items?.length
        const role = it.checked === undefined ? 'menuitem' : it.radio ? 'menuitemradio' : 'menuitemcheckbox'
        return (
          <MenuRow
            key={i}
            index={i}
            item={it}
            role={role}
            sub={sub}
            open={openSub?.index === i}
            hasCheck={hasCheck}
            onHover={(e) => {
              if (it.disabled) return
              e.currentTarget.focus({ preventScroll: true })
              setOpenSub(sub ? { index: i, byKey: false } : null)
            }}
            onClick={() => (sub ? setOpenSub((o) => o ?? { index: i, byKey: false }) : choose(it))}
          >
            {sub && openSub?.index === i && it.items && (
              <MenuPanel
                key={openSub.byKey ? 'key' : 'mouse'}
                items={it.items}
                depth={depth + 1}
                anchor={subAnchor(i)}
                focusFirst={openSub.byKey}
                onClose={onClose}
                onBack={() => {
                  setOpenSub(null)
                  rowEls()[i]?.focus()
                }}
              />
            )}
          </MenuRow>
        )
      })}
    </div>
  )
}

interface RowProps {
  index: number
  item: MenuItem
  role: string
  sub: boolean
  open: boolean
  hasCheck: boolean
  onHover: (e: React.MouseEvent<HTMLButtonElement>) => void
  onClick: () => void
  children?: React.ReactNode
}

function MenuRow({ index, item, role, sub, open, hasCheck, onHover, onClick, children }: RowProps): React.JSX.Element {
  return (
    <div role="none" className="menu-row" data-i={index}>
      <button
        data-row
        role={role}
        aria-checked={item.checked === undefined ? undefined : item.checked}
        aria-haspopup={sub ? 'menu' : undefined}
        aria-expanded={sub ? open : undefined}
        aria-disabled={item.disabled || undefined}
        disabled={item.disabled}
        title={item.title}
        tabIndex={-1}
        onMouseMove={(e) => {
          // Only a real pointer move counts: a menu that scrolls under a resting pointer must not steal the keyboard focus.
          if (e.clientX === lastPointer.x && e.clientY === lastPointer.y) return
          lastPointer = { x: e.clientX, y: e.clientY }
          onHover(e)
        }}
        onClick={onClick}
      >
        {hasCheck && <span className="menu-check" aria-hidden="true">{item.checked ? (item.radio ? '●' : '✓') : ''}</span>}
        {item.picture && <img className="menu-pic" src={item.picture} alt="" />}
        <span className="menu-label">{item.label}</span>
        {sub ? <span className="menu-shortcut" aria-hidden="true">▸</span> : item.shortcut && <span className="menu-shortcut">{item.shortcut}</span>}
      </button>
      {children}
    </div>
  )
}
