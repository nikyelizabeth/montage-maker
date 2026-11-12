import type { Bookmark } from '../../../shared/browser'
import type { MenuItem } from './Menu'

export type BookmarkMenuVariant = 'bar' | 'all'

export interface BookmarkMenuHandlers {
  open: (url: string) => void
  openInNewTab: (url: string) => void
  openInNewWindow: (url: string) => void
  openInPrivateWindow: (url: string) => void
  rename: (b: Bookmark) => void
  edit: (id: string) => void
  imageItems: (b: Bookmark) => MenuItem[]
  addToHome: (b: Bookmark) => void
  setShowOnBar: (id: string, show: boolean) => void
  remove: (id: string) => void
}

/**
 * The one right-click menu for a bookmark, used by the bookmarks bar and by its "All bookmarks" list so they cannot drift.
 * Only the placement item differs: the bar offers "Move to bookmarks list only", the list offers "Add to bookmarks bar".
 */
export function bookmarkMenuItems(b: Bookmark, variant: BookmarkMenuVariant, h: BookmarkMenuHandlers): MenuItem[] {
  return [
    { label: 'Open', onSelect: () => h.open(b.url) },
    { label: 'Open in new tab', onSelect: () => h.openInNewTab(b.url) },
    { label: 'Open in new window', onSelect: () => h.openInNewWindow(b.url) },
    { label: 'Open in private window', onSelect: () => h.openInPrivateWindow(b.url) },
    { label: 'Rename…', onSelect: () => h.rename(b) },
    { label: 'Edit…', onSelect: () => h.edit(b.id) },
    { label: 'Change image…', items: h.imageItems(b) },
    { label: 'Add to Home', onSelect: () => h.addToHome(b) },
    variant === 'bar'
      ? { label: 'Move to bookmarks list only', onSelect: () => h.setShowOnBar(b.id, false) }
      : { label: 'Add to bookmarks bar', disabled: !!b.showOnBar, onSelect: () => h.setShowOnBar(b.id, true) },
    { label: 'Delete', onSelect: () => h.remove(b.id) }
  ]
}
