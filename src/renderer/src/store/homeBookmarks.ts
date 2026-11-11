/**
 * Home bookmark-tile helpers (UI-layers: views must not call window.api directly).
 * Opening a tile uses the in-app Browser; Remove from Home never deletes the bookmark.
 * Add to Home from Browser surfaces seals a favicon via the Browser session when possible.
 */
import { useEffect, useState } from 'react'
import { addBookmarkToHome, type HomeBookmarkTile } from '../../../shared/homeLayout'
import { getHomeLayout, setHomeLayout } from './homeLayout'

export type BrowserBookmarkRow = { id: string; title: string; url: string }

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
    faviconKey: typeof t.faviconKey === 'string' ? t.faviconKey : undefined
  }
  return applyBookmarkTileToHome(tile, profile)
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
    if (!faviconKey) return () => {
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
