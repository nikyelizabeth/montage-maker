import { useCallback, useEffect, useRef, useState } from 'react'
import { isProtectedPath } from '../../../shared/library'
import { describeMediaError, type PlayerItem } from '../../../shared/player'
import { holdTime, syncDrift } from '../../../shared/playerCompare'
import { mediaUrl } from '../util'

interface Props {
  item: PlayerItem
  /** A's playing element (the one transport); null while A is a picture. */
  getA: () => HTMLVideoElement | HTMLAudioElement | null
  fps: number
  volume: number
  /** B is silent unless the sound is switched to it. */
  silent: boolean
  /** An export is running: a video uses its existing preview copy when there is one, to keep the load low. */
  lowLoad: boolean
  /** The shared fit / zoom / pan / pointer handlers of A's picture, so both sides show the same region. */
  mediaProps: React.HTMLAttributes<HTMLElement> & { style: React.CSSProperties }
  onSize: (s: { w: number; h: number } | null) => void
}

/** Empties a media element so its decoder and file handle are freed now, not at garbage collection. */
function free(el: HTMLMediaElement | HTMLImageElement | null): void {
  if (!el) return
  if (el instanceof HTMLMediaElement) el.pause()
  el.removeAttribute('src')
  if (el instanceof HTMLMediaElement) el.load()
}

/**
 * The second picture of a comparison (MP-3). It follows A's transport: it plays, pauses, seeks and changes speed with A, and
 * is moved back whenever it drifts by more than a frame. It never has controls of its own and is released when the compare
 * ends (the element unmounts) or the player closes.
 */
export function PlayerCompareSide({ item, getA, fps, volume, silent, lowLoad, mediaProps, onSize }: Props): React.JSX.Element {
  const el = useRef<HTMLVideoElement | null>(null)
  const img = useRef<HTMLImageElement | null>(null)
  const [alt, setAlt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(item.kind !== 'video' || !lowLoad || isProtectedPath(item.path))
  const tried = useRef(false)
  const video = item.kind === 'video'

  // While an export runs, a video starts from its existing preview copy (none is made here); otherwise the original.
  useEffect(() => {
    tried.current = false
    setAlt(null)
    setError(null)
    if (!video || !lowLoad || isProtectedPath(item.path)) return setReady(true)
    let live = true
    setReady(false)
    void window.api.preview
      .peekProxy({ path: item.path, kind: 'video' })
      .catch(() => null)
      .then((p) => {
        if (!live) return
        if (p) setAlt(mediaUrl(p))
        setReady(true)
      })
    return () => {
      live = false
    }
  }, [item.path, video, lowLoad])

  const bind = useCallback((e: HTMLVideoElement | null) => {
    if (e) el.current = e
    else {
      free(el.current)
      el.current = null
    }
  }, [])
  const bindImg = useCallback((e: HTMLImageElement | null) => {
    if (e) img.current = e
    else {
      free(img.current)
      img.current = null
    }
  }, [])

  const failed = (e: React.SyntheticEvent<HTMLMediaElement | HTMLImageElement>): void => {
    const t = e.currentTarget
    if (video && !tried.current && !alt && !isProtectedPath(item.path)) {
      tried.current = true
      void window.api.preview
        .peekProxy({ path: item.path, kind: 'video' })
        .catch(() => null)
        .then((p) => (p ? setAlt(mediaUrl(p)) : setError(describeMediaError((t as HTMLMediaElement).error?.code, 'video', false))))
      return
    }
    setError(describeMediaError(t instanceof HTMLMediaElement ? t.error?.code : undefined, item.kind, isProtectedPath(item.path)))
  }

  useEffect(() => {
    if (el.current) {
      el.current.volume = volume
      el.current.muted = silent
    }
  }, [volume, silent, ready, alt])

  // Follow A. One frame loop while the compare is open: B plays when A plays, holds its last frame when it is the shorter
  // side, and is moved to A's position when it is more than a frame away.
  useEffect(() => {
    if (!video || !ready) return
    let id = 0
    const tick = (): void => {
      const b = el.current
      const a = getA()
      if (b && a && b.readyState >= 1) {
        const want = holdTime(a.currentTime, b.duration)
        const playing = !a.paused && !a.ended && !a.seeking
        if (b.playbackRate !== a.playbackRate) b.playbackRate = a.playbackRate
        const past = Number.isFinite(b.duration) && a.currentTime >= b.duration
        if (syncDrift(want, b.currentTime, fps).correct && !b.seeking) b.currentTime = want
        if (playing && !past) {
          if (b.paused) void b.play().catch(() => {})
        } else if (!b.paused) b.pause()
      } else if (b && !a && !b.paused) b.pause() // A is a picture: B keeps its first frame
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [video, ready, getA, fps, alt])

  if (error) {
    return (
      <div className="player-error" role="alert">
        <strong>Can’t show B</strong>
        <span>{error}</span>
      </div>
    )
  }
  if (!ready) return <div className="muted player-busy" role="status">Opening B…</div>
  const src = alt ?? mediaUrl(item.path)
  return video ? (
    <video
      key={`${item.path}|${alt ?? ''}`}
      ref={bind}
      {...mediaProps}
      src={src}
      crossOrigin="anonymous"
      preload="auto"
      playsInline
      disablePictureInPicture
      data-testid="compare-b"
      onLoadedMetadata={(e) => onSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
      onError={failed}
    />
  ) : (
    <img
      key={item.path}
      ref={bindImg}
      {...(mediaProps as React.ImgHTMLAttributes<HTMLImageElement>)}
      src={src}
      crossOrigin="anonymous"
      alt=""
      data-testid="compare-b"
      onLoad={(e) => onSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
      onError={failed}
    />
  )
}
