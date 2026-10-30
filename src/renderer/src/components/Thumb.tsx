import { memo, useEffect, useState } from 'react'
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

const ICONS: Record<MediaKind | 'audio', string> = { image: '🖼', gif: '🎞', video: '🎬', audio: '🎵' }

/** A small cached preview; requested only after the card has stayed on screen briefly. */
export const Thumb = memo(function Thumb({ file, kind, missing }: { file: string; kind: MediaKind; missing?: boolean }) {
  const [src, setSrc] = useState<string | null | undefined>(() => cache.get(file))
  useEffect(() => {
    if (missing || cache.has(file)) {
      setSrc(missing ? null : cache.get(file))
      return
    }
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
  }, [file, missing])
  if (missing) return <div className="thumb-placeholder missing">missing</div>
  return src ? (
    <img src={src} decoding="async" draggable={false} />
  ) : (
    <div className="thumb-placeholder">{src === null ? ICONS[kind] : ''}</div>
  )
})
