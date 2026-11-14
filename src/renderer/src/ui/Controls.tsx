import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { dbLabel, dbToFader, faderToDb } from '../../../shared/musicUi'
import { commandById } from '../../../shared/commands'
import { runCommand } from '../store/commands'
import { cssPoint, usePopoverPlace } from '../components/usePopoverPlace'
import { rovingIndex, stepValue, tipText } from './keys'
import { useMenuDismiss } from './useMenuDismiss'

const FINE = 0.1

/** Keyboard result for a slider-like control: new value, or null when the key is not handled. Shift = fine, Page = x10, Home/End = ends. */
export function sliderKey(key: string, shift: boolean, value: number, min: number, max: number, step: number, reset?: number): number | null {
  const dir = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : key === 'ArrowLeft' || key === 'ArrowDown' ? -1 : key === 'PageUp' ? 10 : key === 'PageDown' ? -10 : 0
  if (dir !== 0) return stepValue(value, dir, min, max, step, shift && Math.abs(dir) === 1)
  if (key === 'Home') return min
  if (key === 'End') return max
  if (key === 'Enter' && reset !== undefined) return reset
  return null
}

/** Case-insensitive contains-filter for Combobox options. */
export function filterOptions<T extends { label: string }>(options: T[], query: string): T[] {
  const q = query.trim().toLowerCase()
  return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
}

/** How many of `widths` fit in `available` (with room for an overflow button of `moreWidth` once something is hidden). */
export function splitOverflow(widths: number[], available: number, moreWidth: number): number {
  const total = widths.reduce((a, b) => a + b, 0)
  if (total <= available) return widths.length
  let used = moreWidth
  let n = 0
  for (const w of widths) {
    if (used + w > available) break
    used += w
    n++
  }
  return n
}

/**
 * Mixer fader: vertical, role=slider, travel matches the mixer (0 dB at 0.75 of travel, `maxDb` at the top, -inf at the bottom).
 * Arrows step a position hundredth (Shift a thousandth), Page x10, Home/End = -inf/top, double-click or Enter = `reset` (default 0 dB).
 */
export function Fader({ label, db, maxDb = 6, onChange, disabled, resetDb = 0 }: { label: string; db: number; maxDb?: 6 | 12; onChange: (db: number) => void; disabled?: boolean; resetDb?: number }): React.JSX.Element {
  const pos = dbToFader(db, maxDb)
  const text = `${dbLabel(db)} dB`
  const track = useRef<HTMLDivElement>(null)
  const set = (p: number): void => onChange(faderToDb(p, maxDb))
  const fromPointer = (y: number): void => {
    const r = track.current?.getBoundingClientRect()
    if (r && r.height > 0) set(1 - (y - r.top) / r.height)
  }
  return (
    <div className="ui-fader">
      <div
        ref={track}
        className="ui-fader-track"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos * 100)}
        aria-valuetext={text}
        aria-disabled={disabled || undefined}
        onKeyDown={(e) => {
          if (disabled) return
          const next = e.key === 'Enter' ? dbToFader(resetDb, maxDb) : sliderKey(e.key, e.shiftKey, pos, 0, 1, 0.01)
          if (next === null) return
          e.preventDefault()
          set(next)
        }}
        onDoubleClick={() => !disabled && onChange(resetDb)}
        onPointerDown={(e) => {
          if (disabled) return
          e.currentTarget.setPointerCapture?.(e.pointerId)
          fromPointer(e.clientY)
        }}
        onPointerMove={(e) => !disabled && e.buttons === 1 && fromPointer(e.clientY)}
      >
        <div className="ui-fader-fill" style={{ height: `${Math.round(pos * 100)}%` }} />
        <div className="ui-fader-thumb" style={{ bottom: `${Math.round(pos * 100)}%` }} />
      </div>
      <output className="ui-counter ui-fader-readout">{text}</output>
    </div>
  )
}

/** Rotary control: role=slider, Shift+arrows fine, Page x10, vertical drag, double-click resets. The readout is the aria-valuetext. */
export function Knob({ label, value, min, max, step = 1, reset, format, onChange, disabled }: { label: string; value: number; min: number; max: number; step?: number; reset?: number; format?: (v: number) => string; onChange: (v: number) => void; disabled?: boolean }): React.JSX.Element {
  const text = format ? format(value) : String(value)
  const frac = max > min ? (value - min) / (max - min) : 0
  const drag = useRef<{ y: number; v: number } | null>(null)
  return (
    <div className="ui-knob">
      <div
        className="ui-knob-dial"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        aria-disabled={disabled || undefined}
        style={{ ['--knob-angle' as string]: `${Math.round(-135 + frac * 270)}deg` }}
        onKeyDown={(e) => {
          if (disabled) return
          const next = sliderKey(e.key, e.shiftKey, value, min, max, step, reset)
          if (next === null) return
          e.preventDefault()
          onChange(next)
        }}
        onDoubleClick={() => !disabled && reset !== undefined && onChange(reset)}
        onPointerDown={(e) => {
          if (disabled) return
          e.currentTarget.setPointerCapture?.(e.pointerId)
          drag.current = { y: e.clientY, v: value }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || disabled || e.buttons !== 1) return
          const per = (max - min) / (e.shiftKey ? 1 / FINE * 200 : 200)
          onChange(stepValue(d.v, (d.y - e.clientY) * per, min, max, step / 100))
        }}
        onPointerUp={() => (drag.current = null)}
      >
        <span className="ui-knob-mark" />
      </div>
      <span className="ui-label">{label}</span>
      <output className="ui-counter ui-knob-readout">{text}</output>
    </div>
  )
}

export type ComboOption = { value: string; label: string }

/** Type-to-filter dropdown (ARIA 1.2 combobox with a listbox). Arrows move, Enter picks, Escape closes; free typing never changes the value. */
export function Combobox({ label, value, options, onChange, placeholder }: { label: string; value: string; options: ComboOption[]; onChange: (v: string) => void; placeholder?: string }): React.JSX.Element {
  const id = useId()
  const current = options.find((o) => o.value === value)
  const [query, setQuery] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const shown = filterOptions(options, query ?? '')
  const { anchor, ref, style } = usePopoverPlace<HTMLDivElement, HTMLUListElement>(open)
  const pick = (o: ComboOption | undefined): void => {
    if (o) onChange(o.value)
    setOpen(false)
    setQuery(null)
  }
  return (
    <div className="ui-textfield">
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      <div ref={anchor} className="ui-combobox">
        <input
          id={id}
          className="ui-input"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${id}-o${active}` : undefined}
          placeholder={placeholder}
          value={query ?? current?.label ?? ''}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false)
            setQuery(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
              setActive(rovingIndex(e.key, active, shown.map(() => false), true))
            } else if (e.key === 'Enter' && open) {
              e.preventDefault()
              pick(shown[active])
            } else if (e.key === 'Escape' && open) {
              e.stopPropagation()
              setOpen(false)
              setQuery(null)
            }
          }}
        />
        {open ? (
          <ul ref={ref} id={`${id}-list`} role="listbox" aria-label={label} className="ui-popover ui-menu" style={style}>
            {shown.length === 0 ? <li className="ui-hint">No matches</li> : null}
            {shown.map((o, i) => (
              <li key={o.value} id={`${id}-o${i}`} role="option" aria-selected={o.value === value} className={`ui-menu-item${i === active ? ' is-active' : ''}`} onMouseDown={(e) => { e.preventDefault(); pick(o) }}>
                {o.label}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}

export type MenuEntry = { id: string; label: string; shortcut?: string; disabled?: boolean; checked?: boolean; danger?: boolean; run?: () => void; commandId?: string } | { separator: true; id: string }
const isItem = (e: MenuEntry): e is Exclude<MenuEntry, { separator: true }> => !('separator' in e)

/**
 * First focused item of a menu: in a choice menu (every item checkable, exactly one checked and enabled, e.g. the automation
 * mode) the current choice, else the first enabled item. Action menus with a checked toggle and several checked toggles keep
 * the first-item start.
 */
export function menuStartIndex(items: { disabled?: boolean; checked?: boolean }[]): number {
  const checked = items.flatMap((it, i) => (it.checked && !it.disabled ? [i] : []))
  if (checked.length === 1 && items.every((it) => it.checked !== undefined)) return checked[0]
  return Math.max(0, items.findIndex((i) => !i.disabled))
}

/** Menu body (role=menu): roving focus, Enter/Space run, Escape calls onClose. Used by Menu, ContextMenu and the toolbar overflow. */
export function MenuList({ entries, label, onClose, ready = true }: {
  entries: MenuEntry[]
  label: string
  onClose: () => void
  /** False while the surrounding popover is still `visibility: hidden` (first placement): a hidden item cannot take focus. */
  ready?: boolean
}): React.JSX.Element {
  const items = entries.filter(isItem)
  const [idx, setIdx] = useState(() => menuStartIndex(items))
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ready) box.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]')[idx]?.focus()
  }, [idx, ready])
  const run = (it: (typeof items)[number]): void => {
    if (it.disabled) return
    onClose()
    if (it.run) it.run()
    else if (it.commandId) void runCommand(it.commandId)
  }
  return (
    <div
      ref={box}
      role="menu"
      aria-label={label}
      className="ui-menu"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        } else if (e.key === 'Tab') onClose()
        else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault()
          setIdx(rovingIndex(e.key, idx, items.map((i) => !!i.disabled), true))
        }
      }}
    >
      {entries.map((e) => {
        if (!isItem(e)) return <div key={e.id} role="separator" className="ui-menu-sep" />
        const i = items.indexOf(e)
        return (
          <button
            key={e.id}
            type="button"
            role={e.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={e.checked}
            aria-disabled={e.disabled || undefined}
            tabIndex={i === idx ? 0 : -1}
            className={`ui-menu-item${e.danger ? ' ui-tone-error' : ''}`}
            onClick={() => run(e)}
          >
            <span>{e.label}</span>
            {e.shortcut ? <span className="ui-menu-key">{e.shortcut}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

/** Button that opens a menu below it (placed with placePopover, so it stays in the work area). */
export function Menu({
  label,
  trigger,
  entries,
  tb,
  tabIndex,
  disabled,
  title
}: {
  label: string
  trigger: React.ReactNode
  entries: MenuEntry[]
  /** Inside a Toolbar: take part in its arrow-key roving and overflow measuring, ghost style. */
  tb?: boolean
  tabIndex?: number
  disabled?: boolean
  title?: string
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(open)
  const close = (): void => {
    setOpen(false)
    btn.current?.focus()
  }
  const { surfaceProps } = useMenuDismiss({ open, onClose: () => close(), refs: [ref, btn] })
  return (
    <span ref={anchor} className="ui-tooltip-anchor">
      <button
        ref={btn}
        type="button"
        {...(tb ? { 'data-tb': '' } : {})}
        className={tb ? 'ui-btn ui-btn-ghost ui-tb-text' : 'ui-btn ui-btn-secondary'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        aria-disabled={disabled || undefined}
        tabIndex={tabIndex}
        title={title}
        onClick={() => !disabled && setOpen(!open)}
      >
        {trigger}
      </button>
      {open ? (
        <div ref={ref} className="ui-popover" style={style} {...surfaceProps}>
          <MenuList entries={entries} label={label} onClose={close} ready={style.visibility !== 'hidden'} />
        </div>
      ) : null}
    </span>
  )
}

/** Split button: the main action on the left, a caret menu with the related choices on the right. Both parts are real buttons with names. */
export function SplitButton({
  label,
  shortcut,
  onClick,
  children,
  menuLabel,
  entries,
  disabled
}: {
  label: string
  shortcut?: string
  onClick: () => void
  children: React.ReactNode
  menuLabel: string
  entries: MenuEntry[]
  disabled?: boolean
}): React.JSX.Element {
  return (
    <span className="ui-split-btn" role="group" aria-label={label}>
      <button type="button" className="ui-btn ui-btn-secondary" disabled={disabled} title={tipText(label, shortcut)} onClick={onClick}>
        {children}
      </button>
      <Menu label={menuLabel} trigger={<span aria-hidden="true">▾</span>} entries={entries} />
    </span>
  )
}

/**
 * Context menu at a point (right-click / Menu key). `at` is in window pixels (clientX/clientY or a rect corner); the
 * zero-size anchor is converted to CSS pixels under the UI-scale zoom here, then placed like any popover.
 */
export function ContextMenu({ at, entries, label, onClose }: { at: { x: number; y: number }; entries: MenuEntry[]; label: string; onClose: () => void }): React.JSX.Element {
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(true)
  // Focus returns to where it was (the knob or row the menu was opened from) when the menu closes; a chosen item that
  // moves focus itself (e.g. opens a dialog) runs after this and wins.
  const opener = useRef<HTMLElement | null>(typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null))
  const close = (): void => {
    const el = opener.current
    onClose()
    if (el && el.isConnected && el !== document.body) el.focus()
  }
  const { surfaceProps } = useMenuDismiss({ open: true, onClose: () => close(), refs: [ref] })
  const p = cssPoint(at.x, at.y)
  return (
    <>
      <span ref={anchor} className="ui-ctx-anchor" style={{ position: 'fixed', left: p.x, top: p.y, width: 0, height: 0 }} />
      <div ref={ref} className="ui-popover" style={style} onContextMenu={(e) => e.preventDefault()} {...surfaceProps}>
        <MenuList entries={entries} label={label} onClose={close} ready={style.visibility !== 'hidden'} />
      </div>
    </>
  )
}

export type ToolbarItem = { id: string; /** data-testid on the button. */ testId?: string; label: string; icon?: React.ReactNode; shortcut?: string; disabled?: boolean; pressed?: boolean; run?: () => void; commandId?: string; /** Items with the same group sit together; a separator is drawn between groups. */ group?: string; /** Longer tooltip text appended after the label and shortcut. */ hint?: string
  /** Menu button: the item opens these entries. In the overflow ("More") menu they are listed inline as "Label: entry". */
  menu?: MenuEntry[]
  /** Popover button: the item opens this content below it (`close` dismisses). In overflow it opens below the "More" button. */
  popover?: (close: () => void) => React.ReactNode
}

/** Entries the overflow menu shows for a hidden item: a menu item contributes its entries inline, anything else itself. */
export function overflowEntries(hidden: ToolbarItem[], openPopover: (id: string) => void): MenuEntry[] {
  return hidden.flatMap<MenuEntry>((it) => {
    if (it.menu) {
      return it.menu.map((e) => ('separator' in e ? e : { ...e, id: `${it.id}:${e.id}`, label: `${toolbarLabel(it)}: ${e.label}`, disabled: e.disabled || it.disabled }))
    }
    if (it.popover) return [{ id: it.id, label: toolbarLabel(it), shortcut: it.shortcut, disabled: it.disabled, run: () => openPopover(it.id) }]
    return [{ id: it.id, label: toolbarLabel(it), shortcut: it.shortcut, disabled: it.disabled, checked: it.pressed, run: it.run, commandId: it.commandId }]
  })
}

/** Toolbar button that opens free-form content in a popover (kept inside the work area). */
function ToolbarPopoverButton({ item, open, setOpen, tb, tabIndex }: { item: ToolbarItem; open: boolean; setOpen: (o: boolean) => void; tb: boolean; tabIndex?: number }): React.JSX.Element {
  const btn = useRef<HTMLButtonElement>(null)
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(open)
  const close = (): void => {
    setOpen(false)
    btn.current?.focus()
  }
  const { surfaceProps } = useMenuDismiss({ open, onClose: () => close(), refs: [ref, btn] })
  return (
    <span ref={anchor} className="ui-tooltip-anchor">
      {tb ? (
        <button
          ref={btn}
          data-tb=""
          type="button"
          className="ui-btn ui-btn-ghost ui-tb-text"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-disabled={item.disabled || undefined}
          tabIndex={tabIndex}
          title={item.hint ? `${tipText(toolbarLabel(item), item.shortcut)}: ${item.hint}` : tipText(toolbarLabel(item), item.shortcut)}
          onClick={() => !item.disabled && setOpen(!open)}
        >
          {item.icon ?? toolbarLabel(item)} ▾
        </button>
      ) : null}
      {open ? (
        <div ref={ref} className="ui-popover" style={style} role="dialog" aria-label={toolbarLabel(item)} {...surfaceProps}>
          {item.popover?.(() => setOpen(false))}
        </div>
      ) : null}
    </span>
  )
}

/** True when a separator belongs before item `i` (its group differs from the previous item's). */
export function groupBreakBefore(items: ToolbarItem[], i: number): boolean {
  return i > 0 && (items[i].group ?? '') !== (items[i - 1].group ?? '')
}

/** Label for a toolbar item: its own label, or the registered command's. */
export function toolbarLabel(it: ToolbarItem): string {
  return it.label || (it.commandId ? commandById(it.commandId)?.label ?? it.commandId : it.id)
}

/**
 * Toolbar (role=toolbar, one tab stop, arrows move). Items that do not fit move to a "More" menu, so nothing is lost on narrow windows.
 * An item runs `run`, or the shared command `commandId` (so it also shows in Ctrl K with its shortcut).
 */
export function Toolbar({
  label,
  items,
  orientation = 'horizontal',
  pressedLook
}: {
  label: string
  items: ToolbarItem[]
  orientation?: 'horizontal' | 'vertical'
  /** Pressed items (`pressed: true`) show the selected background, e.g. buttons that open/close a box. */
  pressedLook?: boolean
}): React.JSX.Element {
  const bar = useRef<HTMLDivElement>(null)
  const widths = useRef<number[]>([])
  const [visible, setVisible] = useState(items.length)
  const [idx, setIdx] = useState(0)
  useLayoutEffect(() => {
    const el = bar.current
    if (!el || typeof ResizeObserver === 'undefined' || orientation === 'vertical') return
    const measure = (): void => {
      el.querySelectorAll<HTMLElement>('[data-tb]').forEach((n, i) => (widths.current[i] = n.offsetWidth))
      if (widths.current.length >= items.length) setVisible(splitOverflow(widths.current.slice(0, items.length), el.clientWidth, 40))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [items.length, orientation])
  const shown = items.slice(0, visible)
  const hidden = items.slice(visible)
  const [popId, setPopId] = useState<string | null>(null)
  const hiddenPop = hidden.find((it) => it.popover && it.id === popId)
  const vertical = orientation === 'vertical'
  const go = (it: ToolbarItem): void => {
    if (it.disabled) return
    if (it.run) it.run()
    else if (it.commandId) void runCommand(it.commandId)
  }
  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      className={`ui-toolbar${vertical ? ' is-vertical' : ''}${pressedLook ? ' has-pressed-look' : ''}`}
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        const n = rovingIndex(e.key, idx, shown.map((i) => !!i.disabled), vertical)
        setIdx(n)
        bar.current?.querySelectorAll<HTMLElement>('[data-tb]')[n]?.focus()
      }}
    >
      {shown.map((it, i) => (
        <Fragment key={it.id}>
        {groupBreakBefore(shown, i) && <span className="ui-toolbar-sep" role="separator" aria-orientation={vertical ? 'horizontal' : 'vertical'} />}
        {it.menu ? (
          <Menu
            tb
            label={toolbarLabel(it)}
            trigger={<>{it.icon ?? toolbarLabel(it)} ▾</>}
            entries={it.menu}
            tabIndex={i === idx ? 0 : -1}
            disabled={it.disabled}
            title={it.hint ? `${tipText(toolbarLabel(it), it.shortcut)}: ${it.hint}` : tipText(toolbarLabel(it), it.shortcut)}
          />
        ) : it.popover ? (
          <ToolbarPopoverButton item={it} tb open={popId === it.id} setOpen={(o) => setPopId(o ? it.id : null)} tabIndex={i === idx ? 0 : -1} />
        ) : (
        <button
          data-tb=""
          data-testid={it.testId}
          type="button"
          className={`ui-btn ui-btn-ghost ui-icon-btn${it.icon ? '' : ' ui-tb-text'}`}
          aria-label={toolbarLabel(it)}
          title={it.hint ? `${tipText(toolbarLabel(it), it.shortcut)}: ${it.hint}` : tipText(toolbarLabel(it), it.shortcut)}
          aria-pressed={it.pressed}
          aria-disabled={it.disabled || undefined}
          tabIndex={i === idx ? 0 : -1}
          onClick={() => go(it)}
        >
          {it.icon ?? toolbarLabel(it)}
        </button>
        )}
        </Fragment>
      ))}
      {hidden.length ? <Menu label={`More ${label}`} trigger={<span aria-hidden="true">⋯</span>} entries={overflowEntries(hidden, setPopId)} /> : null}
      {hiddenPop ? <ToolbarPopoverButton item={hiddenPop} tb={false} open setOpen={(o) => setPopId(o ? hiddenPop.id : null)} /> : null}
    </div>
  )
}
