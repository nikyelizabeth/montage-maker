import { useCallback, useEffect, useRef, useState } from 'react'
import { frameStep } from '../../../shared/player'
import { clearIn, clearMarks, clearOut, markedRange, readMarks, setIn, setOut, withMarks, type SourceMarks } from '../../../shared/montage/sourceMarks'
import type { MediaItem } from '../../../shared/types'
import { editMedia } from '../store/renderEdits'
import { closeSourceMonitor } from '../store/sourceMonitor'
import { mediaUrl } from '../util'
import { Button, Slider } from '../ui'
import './sourceMonitor.css'

const FALLBACK_FPS = 30
const RATES = [1, 2, 4, 8]

/** hh:mm:ss:ff of a source time (frame-accurate at `fps`). */
export function sourceTimecode(t: number, fps: number): string {
  const rate = Math.max(1, Math.round(fps))
  const frames = Math.floor(Math.max(0, t) * fps + 1e-6)
  const f = frames % rate
  const s = Math.floor(frames / rate)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}:${p(f)}`
}

interface Props {
  item: MediaItem
}

/**
 * The source monitor: plays one project media item on its own (never the program preview, never the project playhead)
 * with In/Out marks stored on the item. Keys work only while this panel has focus: Space/K play-pause, L faster forward,
 * J back, comma / full stop step one frame, I In, O Out, X clear both, Alt+I / Alt+O clear one.
 */
export function SourceMonitor({ item }: Props): React.JSX.Element {
  const video = useRef<HTMLVideoElement>(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState<number | null>(item.naturalDuration)
  const [playing, setPlaying] = useState(false)
  const [rateIx, setRateIx] = useState(0)
  const [note, setNote] = useState('')
  const [keysHere, setKeysHere] = useState(false)
  const fps = FALLBACK_FPS
  const timed = item.kind === 'video' || item.kind === 'gif'
  const marks = readMarks(item.marks, duration)
  const range = markedRange(marks, duration)

  useEffect(() => {
    setTime(0)
    setPlaying(false)
    setRateIx(0)
    setDuration(item.naturalDuration)
    setNote('')
  }, [item.id, item.naturalDuration])

  const store = useCallback(
    (next: SourceMarks | undefined, label: string, said: string) => {
      editMedia(label, (list) => list.map((m) => (m.id === item.id ? withMarks(m, next) : m)), { coalesce: `marks:${item.id}` })
      setNote(said)
    },
    [item.id]
  )

  const seek = (t: number): void => {
    const v = video.current
    if (!v) return
    const end = duration ?? Infinity
    v.currentTime = Math.min(Math.max(0, t), end)
    setTime(v.currentTime)
  }

  const pause = (): void => {
    video.current?.pause()
    setPlaying(false)
  }

  const play = (ix = rateIx): void => {
    const v = video.current
    if (!v) return
    // Playing from the end (or past the Out) restarts at the In.
    if (range && (v.currentTime >= range.end - 0.02 || v.currentTime < range.start)) v.currentTime = range.start
    v.playbackRate = RATES[ix]
    void v.play().then(() => setPlaying(true), () => setPlaying(false))
  }

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey) return
    const k = e.key.toLowerCase()
    let handled = true
    if (k === ' ' || k === 'k') (playing ? pause() : (setRateIx(0), play(0)))
    else if (k === 'l') {
      const ix = playing ? Math.min(rateIx + 1, RATES.length - 1) : 0
      setRateIx(ix)
      play(ix)
    } else if (k === 'j') {
      pause()
      seek(time - RATES[Math.min(rateIx + 1, RATES.length - 1)])
    } else if (k === ',' || k === '.') {
      pause()
      seek(frameStep(time, k === '.' ? 1 : -1, fps, duration ?? 0))
    } else if (k === 'i' && timed) {
      store(e.altKey ? clearIn(marks) : setIn(marks, time, fps, duration), e.altKey ? 'Clear source In' : 'Mark source In', e.altKey ? 'In cleared' : `In ${sourceTimecode(time, fps)}`)
    } else if (k === 'o' && timed) {
      store(e.altKey ? clearOut(marks) : setOut(marks, time, fps, duration), e.altKey ? 'Clear source Out' : 'Mark source Out', e.altKey ? 'Out cleared' : `Out ${sourceTimecode(time, fps)}`)
    } else if (k === 'x' && timed) store(clearMarks(), 'Clear source marks', 'In and Out cleared')
    else handled = false
    if (handled) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const onTime = (): void => {
    const v = video.current
    if (!v) return
    setTime(v.currentTime)
    if (range && playing && v.currentTime >= range.end) {
      v.pause()
      v.currentTime = range.end
      setTime(range.end)
      setPlaying(false)
    }
  }

  const where = timed
    ? `Source ${sourceTimecode(time, fps)} of ${duration ? sourceTimecode(duration, fps) : '–'}`
    : 'Source (picture)'
  const markText = `In ${marks?.in !== undefined ? sourceTimecode(marks.in, fps) : '–'} · Out ${marks?.out !== undefined ? sourceTimecode(marks.out, fps) : '–'}`
  const url = mediaUrl(item.path)

  return (
    <div
      className="source-monitor"
      data-testid="source-monitor"
      tabIndex={0}
      role="group"
      aria-label={`Source monitor: ${item.title ?? item.name}. Keys: Space or K play, L faster, J back, comma and full stop step a frame, I In, O Out, X clear marks.`}
      onKeyDown={onKey}
      onFocus={() => setKeysHere(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setKeysHere(false)
      }}
    >
      <div className="source-monitor-head">
        <span className="source-monitor-title" title={item.path}>
          Source · {item.title ?? item.name}
        </span>
        <span className="source-monitor-focus" data-testid="source-monitor-focus" role="status">
          {keysHere ? 'Keys control the source' : 'Click here for source keys'}
        </span>
        <Button kind="ghost" className="small" aria-label="Close source monitor" title="Close the source monitor (single-monitor layout)" onClick={closeSourceMonitor}>
          ✕
        </Button>
      </div>
      <div className="source-monitor-picture">
        {item.kind === 'image' ? (
          <img src={url} alt={item.title ?? item.name} />
        ) : (
          <video
            ref={video}
            src={url}
            muted={false}
            preload="metadata"
            onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : null)}
            onTimeUpdate={onTime}
            onSeeked={onTime}
            onEnded={() => setPlaying(false)}
          />
        )}
      </div>
      {timed && (
        <>
          <Slider
            className="source-monitor-scrub"
            label="Source position"
            min={0}
            max={duration ?? 0}
            step={1 / fps}
            value={Math.min(time, duration ?? 0)}
            format={(v) => sourceTimecode(v, fps)}
            onChange={seek}
          />
          <div className="source-monitor-bar">
            <span className="source-monitor-clock">{where}</span>
            <span className="source-monitor-marks" aria-live="polite">
              {markText}
            </span>
            <span className="source-monitor-rate">{playing ? `${RATES[rateIx]}×` : 'Paused'}</span>
          </div>
        </>
      )}
      <div className="source-monitor-note" role="status" aria-live="polite">
        {note}
      </div>
    </div>
  )
}
