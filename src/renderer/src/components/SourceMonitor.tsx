import { useCallback, useEffect, useRef, useState } from 'react'
import { frameStep } from '../../../shared/player'
import { clearIn, clearMarks, clearOut, markedRange, readMarks, setIn, setOut, withMarks, type SourceMarks } from '../../../shared/montage/sourceMarks'
import { commandById } from '../../../shared/commands'
import { displayTitle } from '../../../shared/titles'
import { createSubclip, withSubclips, type Subclip } from '../../../shared/montage/subclip'
import type { MediaItem } from '../../../shared/types'
import { editMedia } from '../store/renderEdits'
import {
  closeSourceMonitor,
  peekPendingSourceSeek,
  setSourceMonitorTime,
  subscribeSourceMonitor,
  takePendingSourceSeek
} from '../store/sourceMonitor'
import { registerCommands, runCommand } from '../store/commands'
import { effectiveCommands, localCommandForKey } from '../store/keymap'
import { platformOf } from '../store/menuItems'
import { mediaUrl } from '../util'
import { Button, Slider } from '../ui'
import {
  armPointEditMode,
  cancelPointEditPreview,
  commitPointEdit,
  endPointEditDrag,
  getProgramMarks,
  onPointEditUi,
  startPointEditDrag,
  type PointEditMode
} from './pointEditUi'
import './sourceMonitor.css'

const FALLBACK_FPS = 30
const RATES = [1, 2, 4, 8]

const POINT_CMDS = ['timeline.insert', 'timeline.overwrite', 'timeline.replace', 'timeline.fitToFill'] as const
const SOURCE_KEY_CMDS = [...POINT_CMDS, 'source.markIn', 'source.markOut', 'source.clearMarks', 'source.makeSubclip'] as const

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
 * J back, Left/Right step one frame, I In, O Out, X clear both, Alt+I / Alt+O clear one, and , . F11 Shift+F11 for
 * three/four-point edits onto the timeline (CE-3pt-ui).
 */
export function SourceMonitor({ item }: Props): React.JSX.Element {
  const video = useRef<HTMLVideoElement>(null)
  // Match-frame pending seek kept locally until the <video> can hold it (load can reset currentTime if we only seek once).
  const wantSeek = useRef<number | null>(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState<number | null>(item.naturalDuration)
  const [playing, setPlaying] = useState(false)
  const [rateIx, setRateIx] = useState(0)
  const [note, setNote] = useState('')
  const [keysHere, setKeysHere] = useState(false)
  // Re-render when program marks / ghost change so Fit to fill enablement stays honest.
  const [, setPeTick] = useState(0)
  const fps = FALLBACK_FPS
  const timed = item.kind === 'video' || item.kind === 'gif'
  const marks = readMarks(item.marks, duration)
  const range = markedRange(marks, duration)

  useEffect(() => onPointEditUi(() => setPeTick((n) => n + 1)), [])

  useEffect(() => {
    setTime(0)
    setPlaying(false)
    setRateIx(0)
    setDuration(item.naturalDuration)
    setNote('')
    wantSeek.current = null
  }, [item.id, item.naturalDuration])

  const storeMarks = useCallback(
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
    setSourceMonitorTime(v.currentTime)
  }

  // Match frame (CE-match-frame-seek): pull store pending into wantSeek; apply when the element can seek; publish live time for reverse match.
  const applyWantSeek = useCallback((): void => {
    const t = wantSeek.current
    if (t === null) return
    if (item.kind === 'image') {
      setTime(t)
      setSourceMonitorTime(t)
      wantSeek.current = null
      return
    }
    const v = video.current
    if (!v || v.readyState < 1) return
    const end = Number.isFinite(v.duration) ? v.duration : duration ?? Infinity
    const clamped = Math.min(Math.max(0, t), end)
    if (Math.abs(v.currentTime - clamped) > 1e-3) {
      v.currentTime = clamped
      return
    }
    wantSeek.current = null
    setTime(v.currentTime)
    setSourceMonitorTime(v.currentTime)
  }, [duration, item.kind])

  const consumePendingSeek = useCallback((): void => {
    const pending = peekPendingSourceSeek()
    if (pending !== null) wantSeek.current = takePendingSourceSeek()
    applyWantSeek()
  }, [applyWantSeek])

  useEffect(() => {
    consumePendingSeek()
    return subscribeSourceMonitor(consumePendingSeek)
  }, [consumePendingSeek, item.id])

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

  const runEdit = useCallback(
    (mode: PointEditMode): void => {
      const err = commitPointEdit(mode, item.id)
      setNote(err ?? `${mode === 'fitToFill' ? 'Fit to fill' : mode[0]!.toUpperCase() + mode.slice(1)} done (one undo step)`)
    },
    [item.id]
  )

  // CE-keyboard-first: marks and subclip as registry commands (the same code the keys and the buttons use).
  const markHere = useCallback(
    (which: 'in' | 'out'): void => {
      if (!timed) return
      if (which === 'in') storeMarks(setIn(marks, time, fps, duration), 'Mark source In', `In ${sourceTimecode(time, fps)}`)
      else storeMarks(setOut(marks, time, fps, duration), 'Mark source Out', `Out ${sourceTimecode(time, fps)}`)
    },
    [timed, marks, time, fps, duration, storeMarks]
  )
  const makeSubclipHere = useCallback((): void => {
    const r = markedRange(marks, duration)
    if (!r) {
      setNote('Set In and Out first (I / O)')
      return
    }
    const made = createSubclip(item.subclips as Subclip[] | undefined, { name: displayTitle(item), in: r.start, out: r.end }, duration)
    if (!made.ok) {
      setNote(made.error)
      return
    }
    editMedia('Create subclip', (list) => list.map((m) => (m.id === item.id ? withSubclips(m, made.list) : m)))
    setNote(`Subclip “${made.created.name}” created`)
  }, [marks, duration, item, setNote])

  useEffect(
    () =>
      registerCommands({
        'timeline.insert': { run: () => runEdit('insert') },
        'timeline.overwrite': { run: () => runEdit('overwrite') },
        'timeline.replace': { run: () => runEdit('replace') },
        'timeline.fitToFill': { run: () => runEdit('fitToFill') },
        'source.markIn': { run: () => markHere('in') },
        'source.markOut': { run: () => markHere('out') },
        'source.clearMarks': {
          run: () => {
            if (timed) storeMarks(clearMarks(), 'Clear source marks', 'In and Out cleared')
          }
        },
        'source.makeSubclip': { run: makeSubclipHere }
      }),
    [runEdit, markHere, makeSubclipHere, storeMarks, timed]
  )

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      cancelPointEditPreview()
      setNote('Edit preview cancelled')
      e.preventDefault()
      e.stopPropagation()
      return
    }
    const mapped = localCommandForKey(e.nativeEvent, platformOf(), { typing: false, unlocked: true, studio: 'video' }, [...SOURCE_KEY_CMDS], effectiveCommands())
    if (mapped) {
      e.preventDefault()
      e.stopPropagation()
      void runCommand(mapped)
      return
    }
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
    } else if (k === 'arrowleft' || k === 'arrowright') {
      // Codex decision: frame step moves to arrows so "," / "." can be insert / overwrite (CE-3pt-ui).
      pause()
      seek(frameStep(time, k === 'arrowright' ? 1 : -1, fps, duration ?? 0))
    } else if (k === 'i' && timed && e.altKey) storeMarks(clearIn(marks), 'Clear source In', 'In cleared')
    else if (k === 'o' && timed && e.altKey) storeMarks(clearOut(marks), 'Clear source Out', 'Out cleared')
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
    setSourceMonitorTime(v.currentTime)
    if (range && playing && v.currentTime >= range.end) {
      v.pause()
      v.currentTime = range.end
      setTime(range.end)
      setSourceMonitorTime(range.end)
      setPlaying(false)
    }
  }

  const dragMode = (mode: PointEditMode) => (e: React.DragEvent): void => {
    armPointEditMode(mode)
    startPointEditDrag(e.dataTransfer, item.id, mode)
    setNote(`Drag to the timeline to ${mode === 'fitToFill' ? 'fit to fill' : mode} (Esc cancels)`)
  }

  const where = timed
    ? `Source ${sourceTimecode(time, fps)} of ${duration ? sourceTimecode(duration, fps) : '–'}`
    : 'Source (picture)'
  const markText = `In ${marks?.in !== undefined ? sourceTimecode(marks.in, fps) : '–'} · Out ${marks?.out !== undefined ? sourceTimecode(marks.out, fps) : '–'}`
  const url = mediaUrl(item.path)
  const shortcutOf = (id: string): string | undefined => commandById(id)?.shortcut
  // Video/GIF need a marked In–Out; stills always have a usable range. Fit also needs a program Out.
  const hasSourceRange = !timed || !!range
  const hasProgramOut = getProgramMarks().out !== undefined
  const editButtons: {
    testId: string
    label: string
    mode: PointEditMode
    commandId: (typeof POINT_CMDS)[number]
    hint?: string
    disabled: boolean
  }[] = [
    {
      testId: 'source-insert',
      label: 'Insert',
      mode: 'insert',
      commandId: 'timeline.insert',
      hint: 'Or drag this button onto a timeline lane',
      disabled: !hasSourceRange
    },
    { testId: 'source-overwrite', label: 'Overwrite', mode: 'overwrite', commandId: 'timeline.overwrite', disabled: !hasSourceRange },
    { testId: 'source-replace', label: 'Replace', mode: 'replace', commandId: 'timeline.replace', disabled: !hasSourceRange },
    {
      testId: 'source-fit-to-fill',
      label: 'Fit to fill',
      mode: 'fitToFill',
      commandId: 'timeline.fitToFill',
      disabled: !hasSourceRange || !hasProgramOut
    }
  ]

  return (
    <div
      className="source-monitor"
      data-testid="source-monitor"
      tabIndex={0}
      role="group"
      aria-label={`Source monitor: ${item.title ?? item.name}. Keys: Space or K play, L faster, J back, Left and Right step a frame, I In, O Out, X clear marks, comma insert, full stop overwrite, F11 replace, Shift+F11 fit to fill.`}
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
      <div className="source-monitor-scroll">
        <div
          className="source-monitor-picture"
          draggable
          data-testid="source-monitor-drag"
          title="Drag onto a timeline lane for the armed edit (use the Insert / Overwrite buttons, or hold Shift while dragging for overwrite)"
          onDragStart={(e) => {
            const mode: PointEditMode = e.shiftKey ? 'overwrite' : 'insert'
            dragMode(mode)(e)
          }}
          onDragEnd={() => {
            endPointEditDrag()
          }}
        >
          {item.kind === 'image' ? (
            <img src={url} alt={item.title ?? item.name} draggable={false} />
          ) : (
            <video
              ref={video}
              src={url}
              muted={false}
              preload="metadata"
              draggable={false}
              onLoadedMetadata={(e) => {
                setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : null)
                applyWantSeek()
              }}
              onTimeUpdate={onTime}
              onSeeked={() => {
                applyWantSeek()
                onTime()
              }}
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
      </div>
      <div className="source-monitor-edits" data-testid="source-monitor-edits" role="toolbar" aria-label="Three and four point edits">
        {editButtons.map((b) => {
          const shortcut = shortcutOf(b.commandId)
          const tip = b.hint ? `${b.label}: ${b.hint}` : b.label
          return (
            <Button
              key={b.testId}
              data-testid={b.testId}
              kind="secondary"
              disabled={b.disabled}
              title={tip}
              shortcut={shortcut}
              draggable={!b.disabled}
              onDragStart={b.disabled ? undefined : dragMode(b.mode)}
              onDragEnd={() => {
                endPointEditDrag()
              }}
              onClick={() => runEdit(b.mode)}
            >
              {b.label}
            </Button>
          )
        })}
      </div>
      <div className="source-monitor-note" role="status" aria-live="polite">
        {note}
      </div>
    </div>
  )
}
