import { memo, useEffect, useState, useSyncExternalStore } from 'react'
import { isProtectedPath } from '../../../shared/library'
import type { MediaKind } from '../../../shared/types'
import { mediaUrl } from '../util'

/** Recently resolved thumbnail URLs (just strings; the images themselves are released on unmount). */
const cache = new Map<string, string | null>()
const MAX_CACHE = 5000

function remember(file: string, url: string | null): void {
  cache.delete(file)
  cache.set(file, url)
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!)
}

let lockGeneration = 0
const lockSubs = new Set<() => void>()
const subscribeLock = (fn: () => void): (() => void) => {
  lockSubs.add(fn)
  return () => lockSubs.delete(fn)
}

/** Protected folders locked: their thumbnails are dropped and asked for again (refused while locked). */
export function forgetProtectedThumbs(): void {
  for (const k of [...cache.keys()]) if (isProtectedPath(k)) cache.delete(k)
  lockGeneration++
  lockSubs.forEach((fn) => fn())
}

const ICONS: Record<MediaKind | 'audio', string> = { image: '🖼', gif: '🎞', video: '🎬', audio: '🎵' }

/** A small cached preview; requested only after the card has stayed on screen briefly. */
export const Thumb = memo(function Thumb({ file, kind, missing }: { file: string; kind: MediaKind; missing?: boolean }) {
  const [src, setSrc] = useState<string | null | undefined>(() => cache.get(file))
  const locks = useSyncExternalStore(subscribeLock, () => lockGeneration)
  useEffect(() => {
    if (missing || cache.has(file)) {
      setSrc(missing ? null : cache.get(file))
      return
    }
    setSrc(undefined)
    let alive = true
    // Skip cards that only flash past while scrolling quickly.
    const t = window.setTimeout(() => {
      window.api
        .thumbnail(file)
        .then((p) => {
          const url = p ? mediaUrl(p) : null
          remember(file, url)
          if (alive) setSrc(url)
        })
        .catch(() => alive && setSrc(null))
    }, 120)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [file, missing, locks])
  if (missing) return <div className="thumb-placeholder missing">missing</div>
  return src ? (
    <img src={src} decoding="async" draggable={false} />
  ) : (
    // A protected item without a picture is almost always in a locked folder.
    <div className="thumb-placeholder" title={src === null && isProtectedPath(file) ? 'Protected item (locked or no picture yet)' : undefined}>
      {src === null ? (isProtectedPath(file) ? '🔒' : ICONS[kind]) : ''}
    </div>
  )
})
