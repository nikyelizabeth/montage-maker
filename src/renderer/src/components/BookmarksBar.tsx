import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { barBookmarks, barFit, listOnlyBookmarks, showBookmarkPreviews, siteOf, type Bookmark } from '../../../shared/browser'
import { ContextMenu } from './ContextMenu'
import { bookmarkMenuItems, type BookmarkMenuVariant } from './bookmarkMenu'
import { Button } from '../ui'
import type { MenuItem } from './Menu'
import {
  addBrowserBookmarkToHome,
  pickBookmarkCustomImage,
  readHomeBookmarkFavicon,
  renameBrowserBookmark,
  resetBookmarkCustomImage,
  useBrowserLocked
} from '../store/homeBookmarks'

type Act = (a: string, p?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>

const CHEVRON = 30
const DRAG = 'application/x-mm-bookmark'

/** A small coloured letter standing in for the site's icon (no icon is ever fetched for the bar). */
function LetterFav({ url }: { url: string }): React.JSX.Element {
  const host = siteOf(url) ?? '?'
  let h = 0
  for (const c of host) h = (h * 31 + c.charCodeAt(0)) % 360
  return (
    <span className="bm-fav" /* design-check-allow: per-site generated hue */ style={{ background: `hsl(${h} 45% 40%)` }} aria-hidden="true">
      {host.charAt(0).toUpperCase()}
    </span>
  )
}

/** Neutral placeholder while the Browser is locked and previews are hidden. */
function LockedFav(): React.JSX.Element {
  return (
    <span className="bm-fav bm-fav-locked" aria-hidden="true" title="Preview hidden while the Browser is locked">
      ·
    </span>
  )
}

function Fav({
  bookmark,
  allowPreviews
}: {
  bookmark: Bookmark
  allowPreviews: boolean
}): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(null)
  const key = allowPreviews ? bookmark.customImageKey : undefined
  useEffect(() => {
    let live = true
    setSrc(null)
    if (!key)
      return () => {
        live = false
      }
    void readHomeBookmarkFavicon(key).then((d) => {
      if (live) setSrc(d)
    })
    return () => {
      live = false
    }
  }, [key])
  if (!allowPreviews) return <LockedFav />
  if (src) {
    return (
      <span className="bm-fav bm-fav-img" aria-hidden="true">
        <img src={src} alt="" /* design-check-allow: custom bookmark image fills chip */ style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
      </span>
    )
  }
  return <LetterFav url={bookmark.url} />
}

/**
 * The bookmarks bar under the address bar: bookmarks set to show on it, in list order. What does not fit goes behind a
 * "»" button; the others are in the "All bookmarks" menu at the end; a bookmark can be dragged to a new place; right-click gives Open, Open in new tab, Rename, Edit, Change image, Add to Home, Move to list only, Delete.
 */
export function BookmarksBar({
  bookmarks,
  act,
  onOpen,
  onNewTab,
  onEdit,
  allowPreviewsWhileLocked = false
}: {
  bookmarks: Bookmark[]
  act: Act
  onOpen: (url: string) => void
  onNewTab: (url: string) => void
  onEdit: (id: string) => void
  /** Preferences → Browser: show previews while locked. */
  allowPreviewsWhileLocked?: boolean
}): React.JSX.Element {
  const bar = barBookmarks(bookmarks)
  const rest = listOnlyBookmarks(bookmarks)
  // All bookmarks stays visible whenever there is any bookmark (owner 2026-11-10); list-only when present, else the full set.
  const allMenu = rest.length > 0 ? rest : bookmarks
  const row = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(bar.length)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[]; overlayKind?: 'context-menu' | 'bookmarks-panel' } | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; value: string; fallback: string } | null>(null)
  const renameRef = useRef<HTMLInputElement>(null)
  const browserLocked = useBrowserLocked()
  const allowPreviews = showBookmarkPreviews({ browserLocked, allowWhileLocked: allowPreviewsWhileLocked })
  const key = `${bar.map((b) => `${b.id}:${b.title}:${b.customImageKey ?? ''}`).join('|')}#${bookmarks.length > 0}#${allowPreviews}`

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

  useEffect(() => {
    if (renaming) renameRef.current?.focus()
  }, [renaming])

  const shown = bar.slice(0, fit)
  const more = bar.slice(fit)
  const addToHome = (b: Bookmark): void => {
    void addBrowserBookmarkToHome({ id: b.id, url: b.url, title: b.title || b.url, customImageKey: b.customImageKey })
  }
  const startRename = (b: Bookmark): void => {
    setRenaming({ id: b.id, value: b.title, fallback: b.title || b.url })
  }
  const commitRename = async (): Promise<void> => {
    if (!renaming) return
    const { id, value, fallback } = renaming
    setRenaming(null)
    await renameBrowserBookmark(id, value, fallback)
  }
  const imageItems = (b: Bookmark): MenuItem[] => [
    { label: 'From library', onSelect: () => void pickBookmarkCustomImage(b.id, 'library') },
    { label: 'From computer', onSelect: () => void pickBookmarkCustomImage(b.id, 'computer') },
    { label: 'Reset to site icon', onSelect: () => void resetBookmarkCustomImage(b.id) }
  ]
  const itemsFor = (b: Bookmark, variant: BookmarkMenuVariant = 'bar'): MenuItem[] =>
    bookmarkMenuItems(b, variant, {
      open: onOpen,
      openInNewTab: onNewTab,
      openInNewWindow: (url) => void act('newWindow', { text: url }),
      openInPrivateWindow: (url) => void act('newPrivateWindow', { text: url }),
      rename: startRename,
      edit: onEdit,
      imageItems,
      addToHome,
      setShowOnBar: (id, show) => void act('bookmarkEdit', { id, patch: { showOnBar: show } }),
      remove: (id) => void act('bookmarkRemove', { id })
    })
  // A plain row per bookmark (a click opens it in the current tab); right-click gives the shared bookmark menu (see the effect below).
  const panelItems = (list: Bookmark[]): MenuItem[] => list.map((b) => ({ label: b.title, onSelect: () => onOpen(b.url) }))
  const panelList = useRef<Bookmark[]>([])
  const openPanel = (x: number, y: number, list: Bookmark[]): void => {
    panelList.current = list
    setMenu({ x, y, items: panelItems(list), overlayKind: 'bookmarks-panel' })
  }
  const panelOpen = menu?.overlayKind === 'bookmarks-panel'
  useEffect(() => {
    if (!panelOpen) return
    const onCtx = (e: MouseEvent): void => {
      const row = (e.target as HTMLElement | null)?.closest<HTMLElement>('.menu-row[data-i]')
      const b = row ? panelList.current[Number(row.dataset['i'])] : undefined
      if (!b) return
      e.preventDefault()
      e.stopPropagation()
      setMenu({ x: e.clientX, y: e.clientY, items: itemsFor(b, 'all') })
    }
    document.addEventListener('contextmenu', onCtx, true)
    return () => document.removeEventListener('contextmenu', onCtx, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen])
  const button = (b: Bookmark, live: boolean): React.JSX.Element =>
    renaming?.id === b.id ? (
      <form
        key={b.id}
        className="bm-chip bm-renaming"
        onSubmit={(e) => {
          e.preventDefault()
          void commitRename()
        }}
      >
        <Fav bookmark={b} allowPreviews={allowPreviews} />
        <input /* qa-ui-allow: inline Rename… on bar chip (Enter saves, Esc cancels) */
          ref={renameRef}
          className="bm-rename"
          aria-label="Rename bookmark"
          value={renaming.value}
          onChange={(e) => setRenaming({ ...renaming, value: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              setRenaming(null)
            }
          }}
          onBlur={() => void commitRename()}
        />
      </form>
    ) : (
      <button
        key={b.id}
        type="button"
        className="bm-chip"
        title={`${b.title}\n${b.url}`}
        draggable={live}
        onClick={(e) => {
          if (!live) return
          if (e.ctrlKey || e.metaKey) onNewTab(b.url)
          else onOpen(b.url)
        }}
        onAuxClick={(e) => {
          if (!live || e.button !== 1) return
          e.preventDefault()
          onNewTab(b.url)
        }}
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
        <Fav bookmark={b} allowPreviews={allowPreviews} />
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
            <Fav bookmark={b} allowPreviews={allowPreviews} />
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
            openPanel(r.left, r.bottom, more)
          }}
        >
          »
        </button>
      )}
      {bookmarks.length > 0 && (
        <Button
          kind="ghost"
          className="bm-chip bm-all"
          data-testid="bookmarks-bar-all"
          aria-haspopup="menu"
          title={rest.length > 0 ? 'Bookmarks that are not on the bar' : 'All bookmarks'}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            openPanel(r.left, r.bottom, allMenu)
          }}
        >
          <span className="bm-title">All bookmarks ▾</span>
        </Button>
      )}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} overlayKind={menu.overlayKind} onClose={() => setMenu(null)} />}
    </div>
  )
}
