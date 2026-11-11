import { useLayoutEffect, useRef, useState } from 'react'
import { barBookmarks, barFit, listOnlyBookmarks, siteOf, type Bookmark } from '../../../shared/browser'
import { ContextMenu } from './ContextMenu'
import { Button } from '../ui'
import type { MenuItem } from './Menu'
import { addBrowserBookmarkToHome } from '../store/homeBookmarks'

type Act = (a: string, p?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>

const CHEVRON = 30
const DRAG = 'application/x-mm-bookmark'

/** A small coloured letter standing in for the site's icon (no icon is ever fetched for the bar). */
function Fav({ url }: { url: string }): React.JSX.Element {
  const host = siteOf(url) ?? '?'
  let h = 0
  for (const c of host) h = (h * 31 + c.charCodeAt(0)) % 360
  return (
    <span className="bm-fav" /* design-check-allow: per-site generated hue */ style={{ background: `hsl(${h} 45% 40%)` }} aria-hidden="true">
      {host.charAt(0).toUpperCase()}
    </span>
  )
}

/**
 * The bookmarks bar under the address bar: bookmarks set to show on it, in list order. What does not fit goes behind a
 * "»" button; the others are in the "All bookmarks" menu at the end; a bookmark can be dragged to a new place; right-click gives Open, Open in new tab, Edit, Add to Home, Move to list only, Delete.
 */
export function BookmarksBar({ bookmarks, act, onOpen, onNewTab, onEdit }: { bookmarks: Bookmark[]; act: Act; onOpen: (url: string) => void; onNewTab: (url: string) => void; onEdit: (id: string) => void }): React.JSX.Element {
  const bar = barBookmarks(bookmarks)
  const rest = listOnlyBookmarks(bookmarks)
  const row = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(bar.length)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[]; overlayKind?: 'context-menu' | 'bookmarks-panel' } | null>(null)
  const key = `${bar.map((b) => `${b.id}:${b.title}`).join('|')}#${rest.length > 0}`

  useLayoutEffect(() => {
    const compute = (): void => {
      const widths = [...(measure.current?.children ?? [])].map((c) => (c as HTMLElement).offsetWidth)
      // The whole bar's width (not the row's, which shrinks when the "more" button shows).
      // The "All bookmarks" button at the end takes its own room.
      const all = row.current?.querySelector<HTMLElement>('.bm-all')?.offsetWidth ?? 0
      setFit(barFit(widths, (row.current?.clientWidth ?? 0) - 16 - all, CHEVRON))
    }
    compute()
    const ro = row.current ? new ResizeObserver(compute) : null
    if (row.current && ro) ro.observe(row.current)
    return () => ro?.disconnect()
  }, [key])

  const shown = bar.slice(0, fit)
  const more = bar.slice(fit)
  const addToHome = (b: Bookmark): void => {
    void addBrowserBookmarkToHome({ id: b.id, url: b.url, title: b.title || b.url })
  }
  const itemsFor = (b: Bookmark): MenuItem[] => [
    { label: 'Open', onSelect: () => onOpen(b.url) },
    { label: 'Open in new tab', onSelect: () => onNewTab(b.url) },
    { label: 'Edit…', onSelect: () => onEdit(b.id) },
    { label: 'Add to Home', onSelect: () => addToHome(b) },
    { label: 'Move to bookmarks list only', onSelect: () => void act('bookmarkEdit', { id: b.id, patch: { showOnBar: false } }) },
    { label: 'Delete', onSelect: () => void act('bookmarkRemove', { id: b.id }) }
  ]
  const panelItems = (list: Bookmark[]): MenuItem[] =>
    list.map((b) => ({
      label: b.title,
      onSelect: () => onOpen(b.url),
      items: [{ label: 'Add to Home', onSelect: () => addToHome(b) }]
    }))
  const button = (b: Bookmark, live: boolean): React.JSX.Element => (
    <button
      key={b.id}
      type="button"
      className="bm-chip"
      title={`${b.title}\n${b.url}`}
      draggable={live}
      onClick={() => live && onOpen(b.url)}
      onContextMenu={(e) => {
        if (!live) return
        e.preventDefault()
        setMenu({ x: e.clientX, y: e.clientY, items: itemsFor(b) })
      }}
      onDragStart={(e) => e.dataTransfer.setData(DRAG, b.id)}
      onDragOver={(e) => e.dataTransfer.types.includes(DRAG) && e.preventDefault()}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(DRAG)
        e.preventDefault()
        e.stopPropagation()
        if (id && id !== b.id) void act('bookmarkMove', { id, before: b.id })
      }}
    >
      <Fav url={b.url} />
      <span className="bm-title">{b.title}</span>
    </button>
  )
  return (
    <div
      className="browser-bookmarks"
      ref={row}
      role="toolbar"
      aria-label="Bookmarks bar"
      onDragOver={(e) => e.dataTransfer.types.includes(DRAG) && e.preventDefault()}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(DRAG)
        if (id) void act('bookmarkMove', { id, before: null })
      }}
    >
      <div className="bm-measure" ref={measure} aria-hidden="true">
        {bar.map((b) => (
          <span key={b.id} className="bm-chip">
            <Fav url={b.url} />
            <span className="bm-title">{b.title}</span>
          </span>
        ))}
      </div>
      <div className="bm-row">
        {shown.map((b) => button(b, true))}
      </div>
      {more.length > 0 && (
        <button
          type="button"
          className="bm-more"
          aria-label={`${more.length} more bookmarks`}
          title="More bookmarks"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setMenu({ x: r.left, y: r.bottom, items: panelItems(more), overlayKind: 'bookmarks-panel' })
          }}
        >
          »
        </button>
      )}
      {rest.length > 0 && (
        <Button
          kind="ghost"
          className="bm-chip bm-all"
          data-testid="bookmarks-bar-all"
          aria-haspopup="menu"
          title="Bookmarks that are not on the bar"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setMenu({ x: r.left, y: r.bottom, items: panelItems(rest), overlayKind: 'bookmarks-panel' })
          }}
        >
          <span className="bm-title">All bookmarks ▾</span>
        </Button>
      )}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} overlayKind={menu.overlayKind} onClose={() => setMenu(null)} />}
    </div>
  )
}
