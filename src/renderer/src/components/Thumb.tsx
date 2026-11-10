import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { hoverController, hoverSource, type HoverSource, type HoverTarget } from '../hover/hoverPreview'
import { isProtectedPath } from '../../../shared/library'
import type { MediaKind } from '../../../shared/types'
import { mediaUrl } from '../util'
import { thumbQueue } from '../thumbQueue'
import { setThumbRefreshHandler } from '../store/thumbRefreshBus'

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

/** Called when protected thumbnails are dropped (other caches of them drop theirs too). */
export const onProtectedThumbsForgotten = subscribeLock

const refreshSubs = new Set<(file: string) => void>()
/** Other pictures of items (timeline, Storyboard) drop theirs when a custom thumbnail is set or reset. */
export const onThumbRefreshed = (fn: (file: string) => void): (() => void) => {
  refreshSubs.add(fn)
  return () => refreshSubs.delete(fn)
}

/** A custom thumbnail was set or reset for this file: the card asks for its picture again. */
export function refreshThumb(file: string): void {
  refreshSubs.forEach((fn) => fn(file))
  cache.delete(file)
  cache.delete(file + "#hdr")
  lockGeneration++
  lockSubs.forEach((fn) => fn())
}

setThumbRefreshHandler(refreshThumb)

/** Protected folders locked: their thumbnails are dropped and asked for again (refused while locked). */
export function forgetProtectedThumbs(): void {
  for (const k of [...cache.keys()]) if (isProtectedPath(k)) cache.delete(k)
  lockGeneration++
  lockSubs.forEach((fn) => fn())
}

const ICONS: Record<MediaKind | 'audio', string> = { image: '🖼', gif: '🎞', video: '🎬', audio: '🎵' }

/** A small cached preview; requested only after the card has stayed on screen briefly. */
export const Thumb = memo(function Thumb({ file, kind, missing, preview, hdr }: { file: string; kind: MediaKind; missing?: boolean; preview?: boolean; hdr?: boolean }) {
  const still = <ThumbImage file={file} kind={kind} missing={missing} hdr={hdr} />
  return preview && !missing && (kind === 'video' || kind === 'gif') ? <HoverPreview file={file} kind={kind} hdr={hdr}>{still}</HoverPreview> : still
})

const ThumbImage = memo(function ThumbImage({ file, kind, missing, hdr }: { file: string; kind: MediaKind; missing?: boolean; hdr?: boolean }) {
  // An item found to be HDR after its thumbnail was cached gets a new entry (and a new, tone-mapped picture).
  const ck = hdr ? `${file}#hdr` : file
  const [src, setSrc] = useState<string | null | undefined>(() => cache.get(ck))
  const locks = useSyncExternalStore(subscribeLock, () => lockGeneration)
  useEffect(() => {
    if (missing || cache.has(ck)) {
      setSrc(missing ? null : cache.get(ck))
      return
    }
    setSrc(undefined)
    let cancel: (() => void) | null = null
    // Skip cards that only flash past while scrolling quickly; the rest wait in a bounded, cancellable queue.
    const t = window.setTimeout(() => {
      cancel = thumbQueue.enqueue(
        () => window.api.thumbnail(file),
        (p) => {
          const url = p ? mediaUrl(p) : null
          remember(ck, url)
          setSrc(url)
        },
        () => setSrc(null)
      )
    }, 120)
    return () => {
      cancel?.()
      window.clearTimeout(t)
    }
  }, [file, ck, missing, locks])
  if (missing) return <div className="thumb-placeholder missing">missing</div>
  return src ? (
    <img src={src} alt="" decoding="async" draggable={false} />
  ) : (
    // A protected item without a picture is almost always in a locked folder.
    <div className="thumb-placeholder" title={src === null && isProtectedPath(file) ? 'Protected item (locked or no picture yet)' : undefined}>
      {src === null ? (isProtectedPath(file) ? '🔒' : ICONS[kind]) : ''}
    </div>
  )
})

type Phase = 'idle' | 'loading' | 'playing' | 'error'

/** Releases a video's decoder and file right away (unmounting alone may keep them until garbage collection). */
function release(v: HTMLVideoElement | null): void {
  if (!v) return
  v.pause()
  v.removeAttribute('src')
  v.load()
}

/**
 * Plays a muted, looping preview over the thumbnail after a short hover, or from the ▶ button.
 * Never touches selection, edits or the project's sound; only existing preview copies are used (none is made).
 */
function HoverPreview({ file, kind, hdr, children }: { file: string; kind: MediaKind; hdr?: boolean; children: React.ReactNode }): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>('idle')
  const [source, setSource] = useState<HoverSource>(null)
  const [full, setFull] = useState<HoverSource>(null)
  const video = useRef<HTMLVideoElement | null>(null)
  const gen = useRef(0)
  const c = hoverController()
  const target = useMemo<HoverTarget>(
    () => ({
      start: () => {
        const g = ++gen.current
        setPhase('loading')
        const peek = kind === 'video' ? window.api.preview.peekProxy({ path: file, kind: 'video' }).catch(() => null) : Promise.resolve(null)
        void peek.then((proxy) => {
          if (g !== gen.current) return
          const s = hoverSource(kind, file, proxy, mediaUrl, !!hdr)
          setSource(s)
          setPhase(s ? 'loading' : 'error')
        })
      },
      stop: () => {
        gen.current++
        release(video.current)
        setSource(null)
        setPhase((p) => (p === 'error' ? p : 'idle'))
      }
    }),
    [file, kind, hdr]
  )
  // Unmounted (scrolled out of a VirtualGrid) or a different file: stop.
  useEffect(() => {
    setPhase('idle')
    return () => c.stop(target)
  }, [c, target])
  const failed = (): void => {
    c.stop(target)
    setPhase('error')
  }
  const showing = source && phase !== 'error'
  return (
    <div
      className="hover-thumb"
      // The Full preview is a portal: its pointer events bubble here through React and must not restart the hover.
      onPointerEnter={(e) => !full && e.currentTarget.contains(e.target as Node) && c.enter(target)}
      onPointerLeave={() => c.stop(target)}>
      {children}
      {showing &&
        (source.as === 'video' ? (
          <video ref={video} className="hover-media" src={source.url} muted loop autoPlay playsInline disablePictureInPicture onPlaying={() => setPhase('playing')} onError={failed} />
        ) : (
          <img className="hover-media" alt="" src={source.url} draggable={false} onLoad={() => setPhase('playing')} onError={failed} />
        ))}
      <div className="hover-controls" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <button
          className={`hover-play ${phase}`}
          aria-label={showing ? 'Stop preview' : 'Play preview'}
          title={showing ? 'Stop the preview' : 'Play a short muted preview here (it also starts when you rest the pointer on the card)'}
          onClick={() => {
            if (phase === 'error') setPhase('idle')
            c.toggle(target)
          }}>
          {phase === 'loading' ? '…' : showing ? '■' : '▶'}
        </button>
        {phase === 'playing' && source && (
          <button
            className="hover-full"
            aria-label="Full preview"
            title="Open a larger preview with playback controls"
            onClick={() => {
              setFull(source)
              c.stop(target)
            }}>
            ⤢
          </button>
        )}
      </div>
      {phase === 'error' && <div className="hover-error">Preview not available</div>}
      {full && createPortal(<FullPreview source={full} onClose={() => setFull(null)} />, document.body)}
    </div>
  )
}

function FullPreview({ source, onClose }: { source: NonNullable<HoverSource>; onClose: () => void }): React.JSX.Element {
  const v = useRef<HTMLVideoElement | null>(null)
  useEffect(() => () => release(v.current), [])
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) onClose()
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal full-preview" role="dialog" aria-modal="true" aria-label="Full preview">
        {source.as === 'video' ? <video ref={v} src={source.url} controls autoPlay muted /> : <img src={source.url} alt="" />}
        <div className="modal-actions">
          <button autoFocus onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
