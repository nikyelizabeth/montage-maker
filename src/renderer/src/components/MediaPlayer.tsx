import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { matchesEvent, parseAccelerator, type Accelerator } from '../../../shared/accelerator'
import { COMMANDS } from '../../../shared/commands'
import { isProtectedPath } from '../../../shared/library'
import {
  PLAYER_COMMAND_IDS,
  SPEEDS,
  clamp,
  clampPan,
  describeMediaError,
  formatClock,
  neighbour,
  seekTarget,
  stepSpeed,
  stepZoom,
  type FitMode,
  type PlayerItem
} from '../../../shared/player'
import { registerCommands } from '../store/commands'
import { mediaUrl } from '../util'

interface Props {
  items: PlayerItem[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  /** Docked only: move into its own window. */
  onDetach?: () => void
  detached?: boolean
}

interface Info {
  width: number
  height: number
  duration: number | null
  videoCodec: string | null
  audioCodec: string | null
  fps: number | null
  alpha: boolean
}

const VOLUME_KEY = 'mm-player-volume'

function storedVolume(): { volume: number; muted: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(VOLUME_KEY) ?? '{}') as { volume?: number; muted?: boolean }
    return { volume: typeof v.volume === 'number' ? clamp(v.volume, 0, 1) : 1, muted: v.muted === true }
  } catch {
    return { volume: 1, muted: false }
  }
}

/** Key → command id for the player, built once from the registry (the one place keys are declared). */
const KEYS: { acc: Accelerator; id: string }[] = COMMANDS.filter((c) => c.id.startsWith('player.') && (c.shortcut || c.also)).flatMap((c) =>
  [c.shortcut, ...(c.also ?? [])].flatMap((t) => {
    const acc = t ? parseAccelerator(t) : null
    return acc ? [{ acc, id: c.id }] : []
  })
)

/** Empties a media element so its decoder and file handle are freed now, not at garbage collection. */
function release(el: HTMLMediaElement | HTMLImageElement | null): void {
  if (!el) return
  if (el instanceof HTMLMediaElement) el.pause()
  el.removeAttribute('src')
  if (el instanceof HTMLMediaElement) el.load()
}

/**
 * The source-media player (MP-1): video, audio, GIF, animated WebP and pictures, from any file the app can show. One
 * component serves the docked player and the detached window. It plays originals through the `media://` protocol (which
 * decrypts protected Library items only in an unlocked session) and never touches the montage Preview or project playhead.
 */
export function MediaPlayer({ items, index, onIndex, onClose, onDetach, detached }: Props): React.JSX.Element {
  const item = items[index]
  const stage = useRef<HTMLDivElement>(null)
  const media = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const img = useRef<HTMLImageElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState(false)
  const [{ volume, muted }, setVol] = useState(storedVolume)
  const [fit, setFit] = useState<FitMode>('fit')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [showInfo, setShowInfo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [alt, setAlt] = useState<string | null>(null) // an existing preview copy, used only if the original won't play
  const [info, setInfo] = useState<Info | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [full, setFull] = useState(false)
  const wantPlay = useRef(true)
  const triedAlt = useRef(false)

  const kind = item?.kind ?? 'image'
  const timed = kind === 'video' || kind === 'audio'
  const src = item ? (alt ?? mediaUrl(item.path)) : ''
  const fps = info?.fps ?? 30

  // The elements are keyed per item, so each is unmounted with its item; these stable ref callbacks free the decoder and file
  // handle then (React alone would keep them until garbage collection).
  const bindMedia = useCallback((e: HTMLVideoElement | HTMLAudioElement | null) => {
    if (e) media.current = e
    else {
      release(media.current)
      media.current = null
    }
  }, [])
  const bindImg = useCallback((e: HTMLImageElement | null) => {
    if (e) img.current = e
    else {
      release(img.current)
      img.current = null
    }
  }, [])

  // A new item: reset everything about the old one.
  useEffect(() => {
    wantPlay.current = true
    triedAlt.current = false
    setAlt(null)
    setError(null)
    setStopped(false)
    setPlaying(false)
    setTime(0)
    setDuration(0)
    setInfo(null)
    setSize(null)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    if (!item || isProtectedPath(item.path)) return
    let live = true
    void window.api.player
      .probe(item.path)
      .then((p) => live && setInfo(p))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [item?.path]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = media.current
    if (!el) return
    el.volume = volume
    el.muted = muted
    try {
      localStorage.setItem(VOLUME_KEY, JSON.stringify({ volume, muted }))
    } catch {
      /* a full or blocked store only means the volume is not remembered */
    }
  }, [volume, muted, src])

  useEffect(() => {
    if (media.current) media.current.playbackRate = rate
  }, [rate, src])

  useEffect(() => {
    const on = (): void => setFull(document.fullscreenElement === stage.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  const failed = useCallback(
    (e?: React.SyntheticEvent<HTMLMediaElement | HTMLImageElement>) => {
      const el = e?.currentTarget
      // The original won't play (an HDR or alpha video, say): try an existing preview copy once. None is made here.
      if (item?.kind === 'video' && !triedAlt.current && !isProtectedPath(item.path)) {
        triedAlt.current = true
        void window.api.preview
          .peekProxy({ path: item.path, kind: 'video' })
          .catch(() => null)
          .then((p) => (p ? setAlt(mediaUrl(p)) : setError(describeMediaError((el as HTMLMediaElement | undefined)?.error?.code, 'video', false))))
        return
      }
      setError(describeMediaError(el instanceof HTMLMediaElement ? el.error?.code : undefined, item?.kind ?? 'image', !!item && isProtectedPath(item.path)))
      setPlaying(false)
    },
    [item]
  )

  const play = useCallback(() => {
    const el = media.current
    if (!el) return
    wantPlay.current = true
    if (stopped) {
      setStopped(false) // the source is attached again by the render, then autoPlay starts it
      return
    }
    if (el.ended) el.currentTime = 0
    void el.play().catch(() => {})
  }, [stopped])

  const actions = useMemo(() => {
    const el = (): HTMLVideoElement | HTMLAudioElement | null => media.current
    const goto = (dir: -1 | 1): void => {
      const n = neighbour(index, items.length, dir)
      if (n !== null) onIndex(n)
    }
    const seekBy = (d: number): void => {
      const m = el()
      if (m) m.currentTime = seekTarget(m.currentTime + d, m.duration)
    }
    const vol = (d: number): void => setVol((v) => ({ volume: clamp(Math.round((v.volume + d) * 100) / 100, 0, 1), muted: false }))
    return {
      playPause: () => {
        const m = el()
        if (!m) return
        if (m.paused || stopped) play()
        else m.pause()
      },
      stop: () => {
        const m = el()
        if (!m) return
        wantPlay.current = false
        release(m) // stop frees the decoder; play attaches the source again
        setStopped(true)
        setPlaying(false)
        setTime(0)
      },
      next: () => goto(1),
      previous: () => goto(-1),
      seekBack: () => seekBy(-5),
      seekForward: () => seekBy(5),
      stepBack: () => {
        const m = el()
        if (m && kind === 'video') {
          m.pause()
          seekBy(-1 / fps)
        }
      },
      stepForward: () => {
        const m = el()
        if (m && kind === 'video') {
          m.pause()
          seekBy(1 / fps)
        }
      },
      slower: () => setRate((r) => stepSpeed(r, -1)),
      faster: () => setRate((r) => stepSpeed(r, 1)),
      mute: () => setVol((v) => ({ ...v, muted: !v.muted })),
      volumeUp: () => vol(0.1),
      volumeDown: () => vol(-0.1),
      loop: () => setLoop((l) => !l),
      fullscreen: () => {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void stage.current?.requestFullscreen().catch(() => {})
      },
      fit: () => {
        setZoom(1)
        setPan({ x: 0, y: 0 })
        setFit((f) => (f === 'fit' ? 'fill' : 'fit'))
      },
      zoomIn: () => {
        setFit('zoom')
        setZoom((z) => stepZoom(z, 1))
      },
      zoomOut: () => {
        setZoom((z) => {
          const n = stepZoom(z, -1)
          if (n === 1) {
            setFit('fit')
            setPan({ x: 0, y: 0 })
          }
          return n
        })
      },
      info: () => setShowInfo((s) => !s),
      detach: () => onDetach?.(),
      close: () => (document.fullscreenElement ? void document.exitFullscreen() : onClose())
    }
  }, [index, items.length, onIndex, onClose, onDetach, play, stopped, kind, fps])

  const live = useRef(actions)
  live.current = actions

  // The same actions answer to Command Search, and to the keys of the registry while the player is open.
  useEffect(() => {
    const run = (id: string) => (): void => (live.current as Record<string, () => void>)[id.slice('player.'.length)]?.()
    return registerCommands(Object.fromEntries(PLAYER_COMMAND_IDS.filter((id) => id !== 'player.detach' || !detached).map((id) => [id, { run: run(id) }])))
  }, [detached])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range'))
      if (typing) return
      const hit = KEYS.find((k) => matchesEvent(k.acc, e, 'win32'))
      if (!hit) return
      if (hit.id === 'player.detach' && detached) return
      // A key the player owns while it is open: the Preview and the timeline must not also react to it.
      e.preventDefault()
      e.stopPropagation()
      ;(live.current as Record<string, () => void>)[hit.id.slice('player.'.length)]?.()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [detached])

  // Pan by dragging when zoomed.
  const drag = useRef<{ x: number; y: number; pan: { x: number; y: number } } | null>(null)
  const box = (): { w: number; h: number } => {
    const r = stage.current?.getBoundingClientRect()
    return { w: r?.width ?? 0, h: r?.height ?? 0 }
  }

  if (!item) return <div className="player-empty">Nothing to play.</div>

  const title = item.title
  const dur = duration || info?.duration || 0
  const natural = size ?? (info && info.width ? { w: info.width, h: info.height } : null)
  const mediaStyle: React.CSSProperties = {
    objectFit: fit === 'fill' ? 'cover' : 'contain',
    transform: zoom > 1 ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` : undefined,
    cursor: zoom > 1 ? 'grab' : undefined
  }
  const common = {
    className: 'player-media',
    style: mediaStyle,
    draggable: false,
    onPointerDown: (e: React.PointerEvent) => {
      if (zoom <= 1) return
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      drag.current = { x: e.clientX, y: e.clientY, pan }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current
      if (d) setPan(clampPan({ x: d.pan.x + (e.clientX - d.x) / zoom, y: d.pan.y + (e.clientY - d.y) / zoom }, zoom, box()))
    },
    onPointerUp: () => (drag.current = null),
    onWheel: (e: React.WheelEvent) => {
      if (!e.ctrlKey && kind !== 'image' && kind !== 'gif') return
      actions[e.deltaY < 0 ? 'zoomIn' : 'zoomOut']()
    }
  }

  const sources = stopped ? undefined : src
  return (
    <div className={`player ${detached ? 'detached' : ''} ${full ? 'is-full' : ''}`} role="region" aria-label="Media player">
      <div className="player-head">
        <span className="player-title" title={title}>{title}</span>
        <span className="player-count muted">{items.length > 1 ? `${index + 1} / ${items.length}` : ''}</span>
        {!detached && onDetach && (
          <button className="link small" title="Open the player in its own window; it keeps playing while you work here (Command: Player: open in its own window)" onClick={onDetach}>
            ⧉ Detach
          </button>
        )}
        <button className="link small" title="Resolution, codec, frame rate and duration (I)" aria-pressed={showInfo} onClick={actions.info}>ⓘ Info</button>
        {!detached && <button className="link small" title="Close the player (Esc)" aria-label="Close player" onClick={onClose}>✕</button>}
      </div>
      <div ref={stage} className="player-stage" onDoubleClick={actions.fullscreen}>
        {error ? (
          <div className="player-error" role="alert">
            <strong>Can’t play this item</strong>
            <span>{error}</span>
            {items.length > 1 && <span className="muted">Use Next or Previous to continue.</span>}
          </div>
        ) : kind === 'video' ? (
          <video
            key={`${item.path}|${alt ?? ''}`}
            ref={bindMedia}
            {...common}
            src={sources}
            autoPlay={wantPlay.current}
            loop={loop}
            playsInline
            disablePictureInPicture
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              setPlaying(false)
              const n = neighbour(index, items.length, 1)
              if (n !== null) onIndex(n)
            }}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
            onLoadedMetadata={(e) => setSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
            onError={failed}
          />
        ) : kind === 'audio' ? (
          <div className="player-audio">
            <div className="player-art" aria-hidden>🎵</div>
            <audio
              key={item.path}
              ref={bindMedia}
              src={sources}
              autoPlay={wantPlay.current}
              loop={loop}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                setPlaying(false)
                const n = neighbour(index, items.length, 1)
                if (n !== null) onIndex(n)
              }}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
              onError={failed}
            />
          </div>
        ) : (
          <img
            key={item.path}
            ref={bindImg}
            {...common}
            src={src}
            alt=""
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={failed}
          />
        )}
        {stopped && !error && (
          <button className="player-resume" title="Play from the start" onClick={actions.playPause}>
            ▶ Stopped. Play
          </button>
        )}
        {showInfo && (
          <dl className="player-info" aria-label="Media information">
            <dt>Type</dt>
            <dd>{kind === 'image' ? 'Picture' : kind === 'gif' ? 'GIF' : kind === 'audio' ? 'Audio' : 'Video'}{isProtectedPath(item.path) ? ' · protected' : ''}</dd>
            {natural && natural.w > 0 && (<><dt>Resolution</dt><dd>{natural.w} × {natural.h}</dd></>)}
            {dur > 0 && (<><dt>Duration</dt><dd>{formatClock(dur)}</dd></>)}
            {info?.videoCodec && (<><dt>Video codec</dt><dd>{info.videoCodec}{info.alpha ? ' (with transparency)' : ''}</dd></>)}
            {info?.audioCodec && (<><dt>Audio codec</dt><dd>{info.audioCodec}</dd></>)}
            {info?.fps ? (<><dt>Frame rate</dt><dd>{info.fps} fps</dd></>) : null}
            {isProtectedPath(item.path) && timed && <><dt>Codec</dt><dd className="muted">Not read for protected items</dd></>}
          </dl>
        )}
      </div>
      <div className="player-bar">
        <div className="player-seek">
          {timed ? (
            <>
              <span className="player-time">{formatClock(time)}</span>
              <input
                type="range"
                aria-label="Seek"
                title="Drag to scrub; Left/Right jump 5 seconds, , and . step one frame"
                min={0}
                max={dur > 0 ? dur : 0}
                step={0.01}
                value={Math.min(time, dur || 0)}
                disabled={!dur}
                onChange={(e) => {
                  const m = media.current
                  if (m) m.currentTime = seekTarget(Number(e.target.value), m.duration)
                }}
              />
              <span className="player-time">{formatClock(dur)}</span>
            </>
          ) : (
            <span className="muted player-still-note">{kind === 'gif' ? 'GIF' : 'Picture'}{natural ? ` · ${natural.w} × ${natural.h}` : ''}</span>
          )}
        </div>
        <div className="player-controls">
          <button title="Previous item (Page Up or P)" aria-label="Previous item" disabled={index <= 0} onClick={actions.previous}>⏮</button>
          {timed && (
            <>
              <button className="primary" title="Play or pause (Space)" aria-label={playing ? 'Pause' : 'Play'} onClick={actions.playPause}>{playing ? '⏸' : '▶'}</button>
              <button title="Stop: back to the start and free the file (X)" aria-label="Stop" onClick={actions.stop}>⏹</button>
            </>
          )}
          <button title="Next item (Page Down or N)" aria-label="Next item" disabled={index >= items.length - 1} onClick={actions.next}>⏭</button>
          {timed && (
            <>
              <select title="Playback speed ([ slower, ] faster)" aria-label="Speed" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>{s}×</option>
                ))}
              </select>
              <button title="Mute (M)" aria-label="Mute" aria-pressed={muted} onClick={actions.mute}>{muted || volume === 0 ? '🔇' : '🔊'}</button>
              <input type="range" className="player-volume" aria-label="Volume" title="Volume (Up/Down)" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => setVol({ volume: Number(e.target.value), muted: false })} />
              <button title="Repeat this item (L)" aria-label="Loop" aria-pressed={loop} className={loop ? 'active' : ''} onClick={actions.loop}>🔁</button>
            </>
          )}
          {kind !== 'audio' && (
            <>
              <button title="Fit the whole picture, or fill the view (V)" aria-label="Fit or fill" aria-pressed={fit === 'fill'} onClick={actions.fit}>{fit === 'fill' ? 'Fill' : 'Fit'}</button>
              <button title="Zoom out (-)" aria-label="Zoom out" disabled={zoom <= 1} onClick={actions.zoomOut}>−</button>
              <span className="player-zoom muted">{Math.round(zoom * 100)}%</span>
              <button title="Zoom in (+). Drag the picture to pan." aria-label="Zoom in" disabled={zoom >= 8} onClick={actions.zoomIn}>+</button>
              <button title="Fullscreen (F or double-click the picture)" aria-label="Fullscreen" onClick={actions.fullscreen}>⛶</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
