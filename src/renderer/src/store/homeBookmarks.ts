/**
 * Home bookmark-tile helpers (UI-layers: views must not call window.api directly).
 * Opening a tile uses the in-app Browser; Remove from Home never deletes the bookmark.
 * Add to Home from Browser surfaces seals a favicon via the Browser session when possible.
 * Rename / custom image sync keeps bar, All bookmarks, and Home tiles aligned.
 */
import { useEffect, useState } from 'react'
import {
  addBookmarkToHome,
  renameHomeBookmark,
  setHomeBookmarkCustomImage,
  syncHomeBookmarkTitle,
  type HomeBookmarkTile
} from '../../../shared/homeLayout'
import { getHomeLayout, setHomeLayout } from './homeLayout'

export type BrowserBookmarkRow = { id: string; title: string; url: string; customImageKey?: string }

export async function listBrowserBookmarks(): Promise<BrowserBookmarkRow[]> {
  const r = await window.api.browser.do('bookmarkList')
  const list = Array.isArray(r['bookmarks']) ? (r['bookmarks'] as BrowserBookmarkRow[]) : []
  return list.filter((b) => b && typeof b.id === 'string' && typeof b.url === 'string')
}

/** Open URL in the in-app Browser (caller should also switch to the Browser workspace). */
export async function openBrowserUrl(url: string): Promise<{ ok: boolean; error?: string }> {
  const r = await window.api.browser.do('open', { text: url })
  return { ok: !!r.ok, error: typeof r.error === 'string' ? r.error : undefined }
}

async function homeProfileKey(): Promise<string | null> {
  try {
    const p = await window.api.profile.get()
    return p?.displayName ?? null
  } catch {
    return null
  }
}

/** Apply a Home tile (from Customize, Browser menus, or main `add-home` event). */
export async function applyBookmarkTileToHome(tile: HomeBookmarkTile, profile?: string | null): Promise<HomeBookmarkTile> {
  const key = profile === undefined ? await homeProfileKey() : profile
  const next = addBookmarkToHome(getHomeLayout(key), tile)
  setHomeLayout(key, next)
  return next.bookmarks.find((b) => b.id === tile.id) ?? tile
}

/**
 * Add an existing browser bookmark to Home (Bookmarks bar / All bookmarks / star).
 * Seals a favicon through the Browser session when possible; letter chip remains the fallback.
 */
export async function addBrowserBookmarkToHome(bookmark: BrowserBookmarkRow, profile?: string | null): Promise<HomeBookmarkTile | null> {
  const r = await window.api.browser.do('addToHome', { id: bookmark.id })
  if (!r.ok || !r['tile'] || typeof r['tile'] !== 'object') return null
  const t = r['tile'] as Record<string, unknown>
  const tile: HomeBookmarkTile = {
    id: typeof t.id === 'string' ? t.id : bookmark.id,
    url: typeof t.url === 'string' ? t.url : bookmark.url,
    title: typeof t.title === 'string' ? t.title : bookmark.title || bookmark.url,
    faviconKey: typeof t.faviconKey === 'string' ? t.faviconKey : undefined,
    customImageKey: typeof t.customImageKey === 'string' ? t.customImageKey : bookmark.customImageKey
  }
  return applyBookmarkTileToHome(tile, profile)
}

/** Rename a browser bookmark and sync the matching Home tile title (clears a Home-only name). */
export async function renameBrowserBookmark(id: string, title: string, pageTitleFallback: string): Promise<{ ok: boolean; title: string; error?: string }> {
  const nextTitle = title.trim() || pageTitleFallback.trim() || 'Bookmark'
  const r = await window.api.browser.do('bookmarkEdit', { id, patch: { title: nextTitle } })
  if (!r.ok) return { ok: false, title: nextTitle, error: typeof r.error === 'string' ? r.error : 'Could not rename.' }
  const key = await homeProfileKey()
  const layout = getHomeLayout(key)
  if (layout.bookmarks.some((b) => b.id === id)) {
    setHomeLayout(key, syncHomeBookmarkTitle(layout, id, nextTitle))
  }
  return { ok: true, title: nextTitle }
}

/** Rename only the Home tile display name (empty clears to the stored page title). */
export async function renameHomeBookmarkTile(id: string, name: string): Promise<void> {
  const key = await homeProfileKey()
  setHomeLayout(key, renameHomeBookmark(getHomeLayout(key), id, name))
}

/** Pick/seal a custom image for a browser bookmark and mirror onto the Home tile when present. */
export async function pickBookmarkCustomImage(id: string, source: 'computer' | 'library'): Promise<{ ok: boolean; customImageKey?: string; error?: string }> {
  const r = await window.api.browser.do('bookmarkImagePick', { id, source })
  if (!r.ok) return { ok: false, error: typeof r.error === 'string' ? r.error : undefined }
  const customImageKey = typeof r['customImageKey'] === 'string' ? r['customImageKey'] : undefined
  if (customImageKey) {
    const key = await homeProfileKey()
    const layout = getHomeLayout(key)
    if (layout.bookmarks.some((b) => b.id === id)) {
      setHomeLayout(key, setHomeBookmarkCustomImage(layout, id, customImageKey))
    }
  }
  return { ok: true, customImageKey }
}

/** Clear custom image (back to site icon / letter chip) on bookmark + Home tile. */
export async function resetBookmarkCustomImage(id: string): Promise<{ ok: boolean; error?: string }> {
  const r = await window.api.browser.do('bookmarkImageReset', { id })
  if (!r.ok) return { ok: false, error: typeof r.error === 'string' ? r.error : undefined }
  const key = await homeProfileKey()
  const layout = getHomeLayout(key)
  if (layout.bookmarks.some((b) => b.id === id)) {
    setHomeLayout(key, setHomeBookmarkCustomImage(layout, id, null))
  }
  return { ok: true }
}

/** Read a sealed Home favicon (null when missing / locked session cannot decrypt). */
export async function readHomeBookmarkFavicon(cacheKey: string): Promise<string | null> {
  if (!cacheKey) return null
  const r = await window.api.browser.do('homeFaviconRead', { key: cacheKey })
  return typeof r['dataUrl'] === 'string' ? r['dataUrl'] : null
}

/** Letter chip or sealed favicon for a Home bookmark tile (never used on login/lock). */
export function useHomeBookmarkFavicon(faviconKey: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setUrl(null)
    if (!faviconKey)
      return () => {
        live = false
      }
    void readHomeBookmarkFavicon(faviconKey).then((d) => {
      if (live) setUrl(d)
    })
    return () => {
      live = false
    }
  }, [faviconKey])
  return url
}

/** Subscribe to Browser lock state (for hiding Home/bookmark previews). */
export function useBrowserLocked(): boolean {
  const [locked, setLocked] = useState(false)
  useEffect(() => {
    let live = true
    void window.api.browser.get().then(
      (s) => {
        if (live) setLocked(!!s.state?.locked)
      },
      () => {
        if (live) setLocked(false)
      }
    )
    const off = window.api.browser.onState((s) => setLocked(!!s.state?.locked))
    return () => {
      live = false
      off()
    }
  }, [])
  return locked
}
