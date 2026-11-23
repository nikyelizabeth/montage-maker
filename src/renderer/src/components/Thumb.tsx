import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { HOVER_DELAY_MS, hoverController, hoverSource, type HoverSource, type HoverTarget } from '../hover/hoverPreview'
import { canScrub, scrubBackgroundX, scrubFrame, scrubStep } from '../../../shared/hoverScrub'
import { STRIP_FRAMES } from '../../../shared/timelineVisual'
import { forgetScrubStrips, playSnippet, scrubStrip, stopSnippet } from '../hover/scrubRuntime'
import { isProtectedPath, type AssetKind } from '../../../shared/library'
import type { MediaKind } from '../../../shared/types'
import { mediaUrl } from '../util'
import { thumbQueue } from '../thumbQueue'
import { setThumbRefreshHandler } from '../store/thumbRefreshBus'
import { fetchThumbnail, fetchWaveform, peekVideoProxy } from '../store/thumbPreview'

/** Recently resolved thumbnail URLs (just strings; the images themselves are released on unmount). */
const cache = new Map<string, string | null>()
const waveCache = new Map<string, Uint8Array | null>()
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
  waveCache.delete(file)
  lockGeneration++
  lockSubs.forEach((fn) => fn())
}

setThumbRefreshHandler(refreshThumb)

/** Protected folders locked: their thumbnails are dropped and asked for again (refused while locked). */
export function forgetProtectedThumbs(): void {
  forgetScrubStrips()
  for (const k of [...cache.keys()]) if (isProtectedPath(k)) cache.delete(k)
  for (const k of [...waveCache.keys()]) if (isProtectedPath(k)) waveCache.delete(k)
  lockGeneration++
  lockSubs.forEach((fn) => fn())
}

const ICONS: Record<AssetKind, string> = { image: '🖼', gif: '🎞', video: '🎬', audio: '🎵', model3d: '🧊' }

/** A small cached preview; requested only after the card has stayed on screen briefly. */
export const Thumb = memo(function Thumb({ file, kind, missing, preview, hdr, duration }: { file: string; kind: AssetKind; missing?: boolean; preview?: boolean; hdr?: boolean; duration?: number }) {
  if (kind === 'audio') {
    const wave = <AudioWaveThumb file={file} missing={missing} />
    return preview && !missing && duration ? <SnippetHover file={file} duration={duration}>{wave}</SnippetHover> : wave
  }
  const still = <ThumbImage file={file} kind={kind} missing={missing} hdr={hdr} />
  return preview && !missing && (kind === 'video' || kind === 'gif') ? <HoverPreview file={file} kind={kind} hdr={hdr} duration={duration}>{still}</HoverPreview> : still
})

/** Audio card: after a short rest a few seconds of the file play (setting, never while the transport plays); the button works by keyboard. */
function SnippetHover({ file, duration, children }: { file: string; duration: number; children: React.ReactNode }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const timer = useRef(0)
  const stop = (): void => {
    window.clearTimeout(timer.current)
    stopSnippet()
    setOn(false)
  }
  useEffect(() => stop, [])
  return (
    <div
      className="hover-thumb"
      onPointerEnter={() => {
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setOn(playSnippet(file, duration)), HOVER_DELAY_MS)
      }}
      onPointerLeave={stop}>
      {children}
      <div className="hover-controls" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <button
          className={`hover-play ${on ? 'playing' : ''}`}
          aria-label={on ? 'Stop snippet' : 'Play snippet'}
          title={on ? 'Stop the snippet' : 'Play a few seconds of this sound (the Audio hover snippet setting turns pointer playback on; this button always works unless the transport is playing)'}
          onClick={() => {
            if (on) return stop()
            setOn(playSnippet(file, duration, true))
          }}>
          {on ? '■' : '▶'}
        </button>
      </div>
    </div>
  )
}

/** Loudness outline for a Library / Media card; uses the same preview:waveform path as Split/timeline. */
const AudioWaveThumb = memo(function AudioWaveThumb({ file, missing }: { file: string; missing?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const locks = useSyncExternalStore(subscribeLock, () => lockGeneration)
  const [peaks, setPeaks] = useState<Uint8Array | null | undefined>(() => (missing ? null : waveCache.get(file)))
  useEffect(() => {
    if (missing) {
      setPeaks(null)
      return
    }
    if (waveCache.has(file)) {
      setPeaks(waveCache.get(file))
      return
    }
    setPeaks(undefined)
    let cancel: (() => void) | null = null
    const t = window.setTimeout(() => {
      cancel = thumbQueue.enqueue(
        () => fetchWaveform(file),
        (p) => {
          const peaks = p ? new Uint8Array(p) : null
          waveCache.set(file, peaks)
          if (waveCache.size > MAX_CACHE) waveCache.delete(waveCache.keys().next().value!)
          setPeaks(peaks)
        },
        () => {
          waveCache.set(file, null)
          setPeaks(null)
        }
      )
    }, 120)
    return () => {
      cancel?.()
      window.clearTimeout(t)
    }
  }, [file, missing, locks])
  useLayoutEffect(() => {
    const c = canvas.current
    if (!c || !peaks?.length) return
    const draw = (): void => {
      const w = Math.max(1, c.clientWidth)
      const h = Math.max(1, c.clientHeight)
      c.width = w * devicePixelRatio
      c.height = h * devicePixelRatio
      const g = c.getContext('2d')
      if (!g) return
      g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      g.clearRect(0, 0, w, h)
      g.fillStyle = getComputedStyle(c).color
      const per = peaks.length / w
      for (let x = 0; x < w; x++) {
        let m = 0
        for (let i = Math.floor(x * per), e = Math.min(peaks.length, Math.floor((x + 1) * per) + 1); i < e; i++) m = Math.max(m, peaks[i] ?? 0)
        const bar = (m / 255) * h * 0.85
        g.fillRect(x, (h - bar) / 2, 1, Math.max(1, bar))
      }
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(c)
    return () => ro.disconnect()
  }, [peaks])
  if (missing) return <div className="thumb-placeholder missing">missing</div>
  if (peaks === null) {
    return (
      <div className="thumb-placeholder" title={isProtectedPath(file) ? 'Protected item (locked or no picture yet)' : undefined}>
        {isProtectedPath(file) ? '🔒' : ICONS.audio}
      </div>
    )
  }
  return (
    <div className="thumb-wave" title="Sound waveform">
      {peaks === undefined ? <div className="thumb-placeholder" /> : <canvas ref={canvas} aria-label="Sound waveform" />}
    </div>
  )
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
        () => fetchThumbnail(file),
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
function HoverPreview({ file, kind, hdr, duration, children }: { file: string; kind: MediaKind; hdr?: boolean; duration?: number; children: React.ReactNode }): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>('idle')
  // Hover-scrub: the pointer (or ←/→ on the focused ▶ button) picks a cached filmstrip frame; no decoding while it moves.
  const [frame, setFrame] = useState<number | null>(null)
  const [, bump] = useState(0)
  const scrubbable = canScrub(kind, duration, false)
  const stripUrl = scrubbable && frame !== null ? scrubStrip(file, duration!, () => bump((n) => n + 1)) : null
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
        const peek = kind === 'video' ? peekVideoProxy(file) : Promise.resolve(null)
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
      onPointerMove={(e) => {
        // Moving across a card scrubs it (unless it is already playing or hover previews are off); it replaces rest-to-play.
        if (!scrubbable || !c.autoplay || showing || full) return
        c.stop(target)
        const r = e.currentTarget.getBoundingClientRect()
        setFrame(scrubFrame(e.clientX, r.left, r.width))
      }}
      onPointerLeave={() => {
        c.stop(target)
        setFrame(null)
      }}>
      {children}
      {frame !== null && !showing && stripUrl && (
        <div
          className="hover-scrub"
          aria-hidden
          style={{ backgroundImage: `url("${stripUrl}")`, backgroundSize: `${STRIP_FRAMES * 100}% 100%`, backgroundPosition: `${scrubBackgroundX(frame)}% 0` }}
        />
      )}
      {frame !== null && !showing && (
        <div className="hover-scrub-bar" aria-hidden>
          <span style={{ width: `${((frame + 1) / STRIP_FRAMES) * 100}%` }} />
        </div>
      )}
      {showing &&
        (source.as === 'video' ? (
          <video ref={video} className="hover-media" src={source.url} muted loop autoPlay playsInline disablePictureInPicture onPlaying={() => setPhase('playing')} onError={failed} />
        ) : (
          <img className="hover-media" alt="" src={source.url} draggable={false} onLoad={() => setPhase('playing')} onError={failed} />
        ))}
      <div className="hover-controls" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <button
          className={`hover-play ${phase}`}
          onKeyDown={(e) => {
            if (!scrubbable || showing || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
            e.preventDefault()
            setFrame((f) => scrubStep(f ?? 0, e.key === 'ArrowLeft' ? -1 : 1))
          }}
          onBlur={() => setFrame(null)}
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
