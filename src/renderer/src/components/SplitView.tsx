import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Playhead, SegmentedControl } from '../ui'
import { AUDIO_CODECS, audioPresets, cleanAudio, presetOfAudio, type AudioContainer } from '../../../shared/audioQuality'
import { SPACE_LABELS } from '../../../shared/estimate'
import { offeredExportFormats } from '../../../shared/exportFormats'
import {
  AUDIO_OUTPUTS,
  baseName,
  defaultKeep,
  droppedStreams,
  effectiveMethod,
  extOf,
  formatBytes,
  gridRate,
  isTextSubtitle,
  mainVideo,
  methodNote,
  movedPieces,
  outputInfo,
  parseTime,
  SPLIT_SHORTCUTS,
  splitTime,
  streamLabel,
  streamProblem,
  type SplitMode,
  type SplitOutput,
  type SplitSettings
} from '../../../shared/split'
import { reportPlaying } from '../store/playback'
import { editSplit, getSplit, openSplitFile, patchSplit, useSplit } from '../store/split'
import { mediaUrl } from '../util'
import { timeRange } from './ExportEstimate'
import { PlainOutputNote } from './ProtectionDialogs'
import { NO_LIBRARY, OutputDestination, libraryChoice, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'

const DEBOUNCE_MS = 500
const MAX_ROWS = 500
const MODES: { id: SplitMode; label: string; title: string }[] = [
  { id: 'equal', label: 'Equal parts', title: 'Cut into a number of parts of the same length' },
  { id: 'every', label: 'Every…', title: 'Cut every so many minutes or seconds' },
  { id: 'markers', label: 'Markers', title: 'Cut where you place split markers' },
  { id: 'ranges', label: 'Extract From/To', title: 'Save one or more From/To ranges as separate files' }
]

/** A time field: shows h:mm:ss.fff and accepts "1:02:03.5", "2:03" or "75.25". */
function TimeInput({ value, onChange, label, max }: { value: number; onChange: (t: number) => void; label: string; max: number }): React.JSX.Element {
  const [text, setText] = useState(splitTime(value))
  const [bad, setBad] = useState(false)
  useEffect(() => {
    setText(splitTime(value))
    setBad(false)
  }, [value])
  const commit = (): void => {
    const t = parseTime(text)
    if (t === null || t > max + 0.0005) {
      setBad(true)
      return
    }
    setBad(false)
    onChange(t)
  }
  return (
    <input
      className={`time-input${bad ? ' invalid' : ''}`}
      aria-label={label}
      aria-invalid={bad}
      title={bad ? `Enter a time from 0 to ${splitTime(max)}, e.g. 1:02.5` : 'Hours:minutes:seconds.fraction, e.g. 1:02:03.5'}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
    />
  )
}

/** Loudness outline of the whole file, drawn to the strip's width. */
function Waveform({ file, duration }: { file: string; duration: number }): React.JSX.Element | null {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [peaks, setPeaks] = useState<Uint8Array | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    setPeaks(undefined)
    void window.api.preview.waveform(file).then((p) => live && setPeaks(p))
    return () => {
      live = false
    }
  }, [file])
  useLayoutEffect(() => {
    const c = canvas.current
    if (!c || !peaks) return
    const draw = (): void => {
      const w = c.clientWidth
      const h = c.clientHeight
      c.width = w * devicePixelRatio
      c.height = h * devicePixelRatio
      const g = c.getContext('2d')!
      g.scale(devicePixelRatio, devicePixelRatio)
      g.fillStyle = getComputedStyle(c).color
      const per = peaks.length / w
      for (let x = 0; x < w; x++) {
        let m = 0
        for (let i = Math.floor(x * per), e = Math.min(peaks.length, Math.floor((x + 1) * per) + 1); i < e; i++) m = Math.max(m, peaks[i])
        const bar = (m / 255) * h
        g.fillRect(x, (h - bar) / 2, 1, Math.max(1, bar))
      }
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(c)
    return () => ro.disconnect()
  }, [peaks, duration])
  if (peaks === null) return null
  return (
    <div className="split-wave">
      {peaks === undefined ? <span className="muted small">Reading the sound…</span> : <canvas ref={canvas} aria-label="Sound waveform" />}
    </div>
  )
}

type SplitState = ReturnType<typeof useSplit>

/** What shows before a file is open (or while none could be read). */
function SplitEmpty({ error, dragOver, dropProps, onOpen, onFromLibrary }: {
  error: string | null | undefined
  dragOver: boolean
  dropProps: React.HTMLAttributes<HTMLDivElement>
  onOpen: () => void
  onFromLibrary?: () => void
}): React.JSX.Element {
  return (
    <div className={`split-view split-empty${dragOver ? ' drag' : ''}`} {...dropProps}>
      <div className="empty">
        <h2>Split / Trim</h2>
        <p>Cut a video or sound file into parts, or save From/To extracts. The original file is never changed.</p>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button className="primary" title="Choose a video or sound file to cut. The file itself is only read, never changed." onClick={onOpen}>
            Open a file…
          </button>
          {onFromLibrary && (
            <button title="Pick a video or sound file kept in the Library (finished exports included)" onClick={onFromLibrary}>
              From Library…
            </button>
          )}
        </div>
        <p className="muted small">Or drop a file here. Finished exports can be opened from the export window too.</p>
      </div>
    </div>
  )
}

/** Settings of the "Equal parts" mode. */
function SplitEqualBody({ s, countText }: { s: SplitState['settings']; countText: string }): React.JSX.Element {
  return (
    <div className="split-mode-body">
      <label className="field">
        Number of parts
        <input
          inputMode="numeric"
          title={`Whole number from 1 to ${(2000).toLocaleString()}. The file (or the chosen part of it) is cut into this many pieces of equal length.`}
          value={countText}
          onChange={(e) => {
            patchSplit({ countText: e.target.value })
            editSplit({ count: e.target.value.trim() === '' ? NaN : Number(e.target.value) })
          }}
        />
      </label>
      <div className="row">
        {SPLIT_SHORTCUTS.map((c) => (
          <button
            key={c}
            className={s.count === c ? 'active' : ''}
            title={`Cut into ${c} equal parts`}
            onClick={() => {
              patchSplit({ countText: String(c) })
              editSplit({ count: c })
            }}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Settings of the "Every …" mode. */
function SplitEveryBody({ s, everyText }: { s: SplitState['settings']; everyText: string }): React.JSX.Element {
  return (
    <div className="split-mode-body">
      <label className="field">
        Every
        <input
          value={everyText}
          title="Length of each piece, as minutes:seconds or seconds, e.g. 5:00 or 90. Must be above zero."
          onChange={(e) => {
            patchSplit({ everyText: e.target.value })
            editSplit({ every: parseTime(e.target.value) ?? NaN })
          }}
        />
      </label>
      <label className="check small" title="Usually the length doesn't divide evenly, leaving a short remainder at the end. Choose whether it is a file of its own.">
        <input type="checkbox" checked={s.keepShortLast} onChange={(e) => editSplit({ keepShortLast: e.target.checked })} />
        Keep a shorter last part as its own file (otherwise it joins the part before)
      </label>
    </div>
  )
}

/** Play / step buttons, the clock, and the "add marker / extract / From / To at the playhead" buttons. */
function SplitTransport({ src, s, playing, time, here, g, frameStep, within, onTogglePlay, onSeek }: {
  src: NonNullable<SplitState['source']>
  s: SplitState['settings']
  playing: boolean
  time: number
  here: number
  g: number
  frameStep: number
  within: { start: number; end: number }
  onTogglePlay: () => void
  onSeek: (t: number) => void
}): React.JSX.Element {
  const frameLabel = src.fps && !src.vfr
  const hasMarkerHere = s.markers.some((m) => Math.abs(m - here) < 0.5 / g)
  const last = s.ranges[s.ranges.length - 1]
  return (
    <div className="split-transport row">
      <button onClick={onTogglePlay} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause the preview' : 'Play the preview from the playhead'}>
        {playing ? '⏸' : '▶'}
      </button>
      <button onClick={() => onSeek(time - frameStep)} title={frameLabel ? 'One frame back' : 'Back 40 ms'} aria-label={frameLabel ? 'One frame back' : 'Back 40 ms'}>
        ◀|
      </button>
      <button onClick={() => onSeek(time + frameStep)} title={frameLabel ? 'One frame forward' : 'Forward 40 ms'} aria-label={frameLabel ? 'One frame forward' : 'Forward 40 ms'}>
        |▶
      </button>
      <span className="split-clock" aria-live="off">
        {splitTime(here)} / {splitTime(src.duration)}
      </span>
      <span className="spacer" />
      {s.mode === 'markers' && (
        <button
          onClick={() => editSplit({ markers: [...s.markers, here] })}
          disabled={hasMarkerHere}
          title={hasMarkerHere ? 'There is already a marker at the playhead' : 'Adds a split marker at the playhead'}
        >
          Add marker here
        </button>
      )}
      {s.mode === 'ranges' ? (
        <>
          <button onClick={() => editSplit({ ranges: [...s.ranges, { start: here, end: Math.min(src.duration, here + 10) }] })} title="Adds an extract starting at the playhead (10 seconds; adjust its To)">
            Add extract here
          </button>
          <button
            onClick={() => editSplit({ ranges: s.ranges.map((r, i) => (i === s.ranges.length - 1 ? { ...r, end: here } : r)) })}
            disabled={!s.ranges.length || here <= last.start}
            title={!s.ranges.length ? 'Add an extract first' : here <= last.start ? 'Move the playhead after the start of the last extract' : 'Ends the last extract at the playhead'}
          >
            End extract here
          </button>
        </>
      ) : (
        <>
          <button onClick={() => editSplit({ within: { start: here, end: Math.max(here, within.end) } })} title="Start the part of the file to cut at the playhead (turns on “Only part of the file”)">
            Set From
          </button>
          <button onClick={() => editSplit({ within: { start: Math.min(here, within.start), end: here } })} title="End the part of the file to cut at the playhead (turns on “Only part of the file”)">
            Set To
          </button>
        </>
      )}
    </div>
  )
}

/** Side panel for "At markers": the sorted marker list and the add-at-playhead button. */
function SplitMarkersBody({ s, duration, here, onSeek }: { s: SplitState['settings']; duration: number; here: number; onSeek: (t: number) => void }): React.JSX.Element {
  return (
    <div className="split-mode-body">
      <p className="muted small">Place markers with “Add marker here” under the preview, or type a time.</p>
      <ul className="split-marker-list">
        {[...s.markers]
          .map((m, i) => ({ m, i }))
          .sort((a, b) => a.m - b.m)
          .map(({ m, i }) => (
            <li key={i} className="row">
              <TimeInput value={m} max={duration} label={`Marker ${i + 1}`} onChange={(t) => editSplit({ markers: s.markers.map((x, j) => (j === i ? t : x)) })} />
              <button className="link" title="Move the playhead to this marker" onClick={() => onSeek(m)}>
                Go to
              </button>
              <button className="icon" aria-label={`Remove marker at ${splitTime(m)}`} title="Remove this marker" onClick={() => editSplit({ markers: s.markers.filter((_, j) => j !== i) })}>
                ✕
              </button>
            </li>
          ))}
      </ul>
      <button title="Adds a split marker at the playhead's current position" onClick={() => editSplit({ markers: [...s.markers, here] })}>
        Add a marker at {splitTime(here)}
      </button>
    </div>
  )
}

/** Side panel for "Extract ranges": the From/To rows and the add-at-playhead button. */
function SplitRangesBody({ s, duration, here }: { s: SplitState['settings']; duration: number; here: number }): React.JSX.Element {
  return (
    <div className="split-mode-body">
      <ul className="split-range-list">
        {s.ranges.map((r, i) => (
          <li key={i} className="row">
            <span className="small">{i + 1}.</span>
            <TimeInput value={r.start} max={duration} label={`Extract ${i + 1} from`} onChange={(t) => editSplit({ ranges: s.ranges.map((x, j) => (j === i ? { ...x, start: t } : x)) })} />
            <span className="small">to</span>
            <TimeInput value={r.end} max={duration} label={`Extract ${i + 1} to`} onChange={(t) => editSplit({ ranges: s.ranges.map((x, j) => (j === i ? { ...x, end: t } : x)) })} />
            <button className="icon" aria-label={`Remove extract ${i + 1}`} title="Remove this extract" onClick={() => editSplit({ ranges: s.ranges.filter((_, j) => j !== i) })}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      <button
        title="Adds an extract starting at the playhead (10 seconds; adjust its To)"
        onClick={() => editSplit({ ranges: [...s.ranges, { start: here, end: Math.min(duration, here + 10) }] })}
      >
        Add an extract at {splitTime(here)}
      </button>
    </div>
  )
}

/** "Only part of the file" toggle with its From / To fields (every mode except ranges). */
function SplitWithinFields({ s, duration, within }: { s: SplitState['settings']; duration: number; within: { start: number; end: number } }): React.JSX.Element {
  return (
    <div className="split-within-fields">
      <label className="check small" title="Cut only between a From and To time; the rest of the file is left out of the pieces.">
        <input type="checkbox" checked={!!s.within} onChange={(e) => editSplit({ within: e.target.checked ? { start: 0, end: duration } : null })} />
        Only part of the file
      </label>
      {s.within && (
        <div className="row">
          <TimeInput value={s.within.start} max={duration} label="From" onChange={(t) => editSplit({ within: { ...within, start: t } })} />
          <span className="small">to</span>
          <TimeInput value={s.within.end} max={duration} label="To" onChange={(t) => editSplit({ within: { ...within, end: t } })} />
        </div>
      )}
    </div>
  )
}

/** The position strip: planned pieces, the "only part" shading, markers and the playhead; click to seek. */
function SplitStrip({ s, duration, time, planned, onSeek }: {
  s: SplitState['settings']
  duration: number
  time: number
  planned: readonly { at: number; to: number }[]
  onSeek: (t: number) => void
}): React.JSX.Element {
  const pct = (t: number): string => `${(t / duration) * 100}%`
  return (
    <div
      className="split-strip"
      role="slider"
      tabIndex={-1}
      aria-label="Position"
      title="Click to move the playhead. Shaded blocks are the planned pieces; hover one for its times."
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={time}
      aria-valuetext={splitTime(time)}
      onMouseDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        onSeek(((e.clientX - r.left) / r.width) * duration)
      }}
    >
      {s.mode !== 'ranges' && s.within && <div className="split-within" style={{ left: pct(s.within.start), width: pct(s.within.end - s.within.start) }} />}
      {planned.slice(0, 2000).map((p, i) => (
        <div key={i} className={`split-piece${i % 2 ? ' alt' : ''}`} style={{ left: pct(p.at), width: pct(Math.max(0, p.to - p.at)) }} title={`${i + 1}: ${splitTime(p.at)} – ${splitTime(p.to)}`} />
      ))}
      {s.mode === 'markers' && s.markers.map((m, i) => <div key={i} className="split-marker" style={{ left: pct(m) }} />)}
      <Playhead noHead left={pct(time)} />
    </div>
  )
}

export function SplitView({
  onQueued,
  onFromLibrary,
  defaultDir = null
}: {
  onQueued: (message: string) => void
  onFromLibrary?: () => void
  /** The Split / Trim folder chosen in setup (null: the output folder's "Split"). */
  defaultDir?: string | null
}): React.JSX.Element {
  const st = useSplit()
  const { file, source: src, settings: s, result } = st
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [proxy, setProxy] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [queueing, setQueueing] = useState(false)
  const [queueError, setQueueError] = useState<string | null>(null)
  const [target, setTarget] = useState<OutputTarget>(NO_LIBRARY)
  const lib = useLibrary()
  const token = useRef(0)
  const settingsKey = JSON.stringify(s)

  // Estimate (and planned cuts) whenever the file or the settings change, after a short pause.
  useEffect(() => {
    if (!file || !src) return
    const mine = ++token.current
    patchSplit({ busy: true })
    const t = window.setTimeout(() => {
      void window.api.split.estimate(file, getSplit().settings, mine).then((reply) => {
        if (mine !== token.current || 'stale' in reply) return
        if ('error' in reply) patchSplit({ busy: false, result: null, estimateError: reply.error })
        else patchSplit({ busy: false, result: reply, estimateError: null })
      })
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [file, src, settingsKey])

  useEffect(() => {
    setProxy(null)
    setPreviewError(null)
    setTime(0)
    setPlaying(false)
  }, [file])

  // An HDR picture is tone-mapped to SDR in the preview copy (the browser would show the original with different colours).
  const hdrSource = !!src?.hdr && src.path === file
  useEffect(() => {
    if (!file || !hdrSource) return
    let live = true
    const off = window.api.preview.onProxy((r) => {
      if (!live || r.path !== file) return
      if ('file' in r) setProxy(r.file)
    })
    void window.api.preview.proxies([{ path: file, kind: 'video' }], 'interactive').then((r) => {
      if (live && r[file]) setProxy(r[file])
    })
    return () => {
      live = false
      off()
    }
  }, [file, hdrSource])

  useEffect(() => {
    const me = {}
    reportPlaying(me, playing)
    return () => reportPlaying(me, false)
  }, [playing])

  // The playhead follows playback smoothly.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = (): void => {
      if (media.current) setTime(media.current.currentTime)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  const open = async (): Promise<void> => {
    const f = await window.api.split.pick()
    if (f) void openSplitFile(f)
  }

  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) void openSplitFile(window.api.pathForFile(f))
  }

  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(true)
    },
    onDragLeave: () => setDragOver(false),
    onDrop
  }

  if (!file || (!src && !st.loading)) {
    return <SplitEmpty error={st.error} dragOver={dragOver} dropProps={dropProps} onOpen={() => void open()} onFromLibrary={onFromLibrary} />
  }
  if (!src) {
    return (
      <div className="split-view split-empty">
        <p className="muted">Reading {baseName(file)}…</p>
      </div>
    )
  }

  const video = mainVideo(src)
  const info = outputInfo(src, s.output)
  const showsVideo = !!video && info?.kind !== 'audio'
  const hasAudio = src.streams.some((x) => x.type === 'audio')
  const g = gridRate(src, s)
  const frameStep = src.fps && !src.vfr ? 1 / src.fps : 0.04
  const method = effectiveMethod(src, s)
  const plan = result?.plan
  const planned = plan && !plan.problem ? plan.planned : []
  const moved = movedPieces(planned)
  const maxMove = moved.reduce((m, p) => Math.max(m, Math.abs(p.at - p.start), Math.abs(p.to - p.end)), 0)
  const problem = st.estimateError ?? plan?.problem ?? result?.targets.error ?? null
  const est = result?.estimate ?? null
  const files = result?.targets.files ?? []
  const dropped = droppedStreams(src, s).filter((d) => d.why !== 'left out')
  const n = planned.length

  const seek = (t: number): void => {
    const c = Math.max(0, Math.min(src.duration, t))
    if (media.current) media.current.currentTime = c
    setTime(c)
  }
  const snap = (t: number): number => Math.round(t * g) / g
  const here = snap(time)

  const togglePlay = (): void => {
    const m = media.current
    if (!m) return
    if (m.paused) void m.play().catch(() => setPreviewError('This file can’t be played here.'))
    else m.pause()
  }

  const onMediaError = (): void => {
    if (proxy || !showsVideo) {
      setPreviewError('This file can’t be previewed here. Cutting still works.')
      return
    }
    // Codecs the preview can't play (ProRes, some HEVC) are shown from a smaller proxy copy.
    setPreviewError('Making a preview copy…')
    void window.api.preview.proxies([{ path: file, kind: 'video' }], 'interactive').then((r) => {
      const ready = r[file]
      if (ready) {
        setProxy(ready)
        setPreviewError(null)
      }
    })
    const off = window.api.preview.onProxy((r) => {
      if (r.path !== file) return
      off()
      if ('file' in r) {
        setProxy(r.file)
        setPreviewError(null)
      } else setPreviewError('This file can’t be previewed here. Cutting still works.')
    })
  }

  const setOutput = (output: SplitOutput): void => {
    const next = outputInfo(src, output)
    const audio = next?.kind === 'audio' ? cleanAudio(next.container as AudioContainer, AUDIO_OUTPUTS.find((a) => a.id === output)!.codec === s.audio.codec ? s.audio : { codec: AUDIO_OUTPUTS.find((a) => a.id === output)!.codec }) : s.audio
    editSplit({ output, keep: defaultKeep(src, output), audio })
  }

  const queue = async (): Promise<void> => {
    setQueueing(true)
    setQueueError(null)
    const r = await window.api.split.add(file, s, libraryChoice(target))
    setQueueing(false)
    if (!r.ok) setQueueError(r.error ?? 'The job could not be queued.')
    else onQueued(`Split / Trim queued: ${n.toLocaleString()} file${n === 1 ? '' : 's'}. Follow it in Jobs.`)
  }

  const action = s.mode === 'ranges' ? `Extract ${n.toLocaleString()} file${n === 1 ? '' : 's'}` : n === 1 ? 'Save the trimmed file' : `Split into ${n.toLocaleString()} files`
  const within = s.within ?? { start: 0, end: src.duration }

  return (
    <div className={`split-view${dragOver ? ' drag' : ''}`} {...dropProps}>
      <section className="panel split-main">
        <div className="panel-header">
          <h2 title={file}>{baseName(file)}</h2>
          <div className="row">
            <button title="Choose a different file to cut. Markers, extracts, From/To and the name are cleared; other settings stay." onClick={() => void open()}>
              Open another…
            </button>
          </div>
        </div>
        <div
          className={`split-preview${showsVideo ? '' : ' audio-only'}`}
          tabIndex={0}
          aria-label="Preview. Space plays or pauses; left and right arrows step one frame."
          title="Preview only. Click here, then Space plays or pauses and the left/right arrows step one frame."
          onKeyDown={(e) => {
            if (e.key === ' ') {
              e.preventDefault()
              togglePlay()
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              seek(time + (e.key === 'ArrowLeft' ? -frameStep : frameStep))
            }
          }}
        >
          {showsVideo ? (
            <video
              ref={media}
              src={mediaUrl(proxy ?? file)}
              preload="auto"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onSeeked={() => media.current && setTime(media.current.currentTime)}
              onError={onMediaError}
            />
          ) : (
            <audio ref={media} src={mediaUrl(file)} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={onMediaError} />
          )}
          {!showsVideo && <div className="split-audio-icon" aria-hidden>♪</div>}
          {previewError && <p className="split-preview-note muted small">{previewError}</p>}
        </div>
        <SplitTransport
          src={src}
          s={s}
          playing={playing}
          time={time}
          here={here}
          g={g}
          frameStep={frameStep}
          within={within}
          onTogglePlay={togglePlay}
          onSeek={seek}
        />

        <SplitStrip s={s} duration={src.duration} time={time} planned={planned} onSeek={seek} />
        {hasAudio && <Waveform file={file} duration={src.duration} />}
        <div className="split-details small">
          <span>{splitTime(src.duration)}</span>
          <span>{formatBytes(src.size)}</span>
          <span>{extOf(src.path).slice(1).toUpperCase() || src.format.split(',')[0].toUpperCase()}</span>
          {video && <span>{video.width}×{video.height}</span>}
          {src.fps && <span>{src.vfr ? `variable frame rate (about ${src.fps.toFixed(2)} fps)` : `${Number(src.fps.toFixed(3))} fps`}</span>}
          {src.bitrate && <span>{Math.round(src.bitrate / 1000).toLocaleString()} kbps</span>}
        </div>
        <ul className="split-streams small">
          {src.streams.map((x) => (
            <li key={x.index}>{streamLabel(x, src)}</li>
          ))}
        </ul>
        {src.vfr && <p className="muted small">The frame rate varies, so cuts are placed by time (to the millisecond) rather than by frame number.</p>}
      </section>

      <aside className="panel split-side">
        <SegmentedControl className="split-modes" label="How to cut" items={MODES} value={s.mode} onChange={(id) => editSplit({ mode: id })} />

        {s.mode === 'equal' && <SplitEqualBody s={s} countText={st.countText} />}
        {s.mode === 'every' && <SplitEveryBody s={s} everyText={st.everyText} />}
        {s.mode === 'markers' && <SplitMarkersBody s={s} duration={src.duration} here={here} onSeek={seek} />}
        {s.mode === 'ranges' && <SplitRangesBody s={s} duration={src.duration} here={here} />}
        {s.mode !== 'ranges' && <SplitWithinFields s={s} duration={src.duration} within={within} />}

        <h3>Method</h3>
        <div className="segmented" role="radiogroup" aria-label="Method">
          {(['fast', 'precise'] as const).map((m) => (
            <button key={m} role="radio" aria-checked={s.method === m} className={s.method === m ? 'active' : ''}
              title={
                m === 'fast'
                  ? 'Copies the streams without re-encoding: quick and lossless, but cuts may move to the nearest keyframe'
                  : 'Re-encodes the pieces: cuts land exactly where asked, but it is slower and not a lossless copy'
              }
              onClick={() => editSplit({ method: m })}
            >
              {m === 'fast' ? 'Fast · original quality' : 'Precise · re-encode'}
            </button>
          ))}
        </div>
        {method.reason && <p className="warn-text small">{method.reason}</p>}
        <p className="muted small">{methodNote(src, s, method)}</p>
        {result?.encoder && !method.copy && <p className="muted small">Encoder: {result.encoder}</p>}

        <h3>Output</h3>
        <label className="field" title="File type of the pieces. “Same as the source” allows a fast lossless copy; other video formats re-encode every piece.">
          Format
          <select value={s.output} onChange={(e) => setOutput(e.target.value as SplitOutput)}>
            <option value="same" disabled={!outputInfo(src, 'same')}>
              {outputInfo(src, 'same')?.label ?? 'Same as the source (not writable)'}
            </option>
            {video && (
              <optgroup label="Video, re-encoded">
                {offeredExportFormats().map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
            )}
            {hasAudio && (
              <optgroup label="Sound only">
                {AUDIO_OUTPUTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        {info?.kind === 'audio' && (
          <label className="field" title="Encoding quality of the sound-only pieces. Higher settings can't add detail the source doesn't have.">
            Sound quality
            <select
              value={presetOfAudio(info.container as AudioContainer, s.audio, { keepSource: true }) ?? ''}
              onChange={(e) => {
                const p = audioPresets(info.container as AudioContainer, { keepSource: true }).find((x) => x.id === e.target.value)
                if (p) editSplit({ audio: p.q })
              }}
            >
              {audioPresets(info.container as AudioContainer, { keepSource: true }).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {info?.kind === 'audio' && AUDIO_CODECS[s.audio.codec].lossy && <p className="muted small">Levels are kept as they are; nothing is normalized or mixed.</p>}

        <h3>Streams kept</h3>
        <ul className="split-keep">
          {src.streams
            .filter((x) => info && !streamProblem(x, info.container) && (info.kind !== 'audio' || x.type === 'audio') && (x.type !== 'video' || x === video))
            .map((x) => (
              <li key={x.index}>
                <label className="check small" title={info?.kind === 'audio' ? 'Use this sound stream in the sound-only pieces' : 'Include this stream in every piece'}>
                  <input
                    type={info?.kind === 'audio' ? 'radio' : 'checkbox'}
                    name="split-keep"
                    checked={s.keep.includes(x.index)}
                    onChange={(e) =>
                      editSplit({ keep: info?.kind === 'audio' ? [x.index] : e.target.checked ? [...s.keep, x.index] : s.keep.filter((k) => k !== x.index) })
                    }
                  />
                  {streamLabel(x, src)}
                </label>
              </li>
            ))}
        </ul>
        {dropped.length > 0 && (
          <div className="warn-text small" role="note">
            Not kept in the pieces:
            <ul>
              {dropped.map((d) => (
                <li key={d.stream.index}>
                  {streamLabel(d.stream, src)} — {d.why}
                </li>
              ))}
            </ul>
          </div>
        )}
        {s.keep.some((k) => src.streams.find((x) => x.index === k)?.type === 'subtitle') && (
          <p className="muted small">
            Subtitle times are shifted to each piece; a line still showing at a cut appears, shortened, on both sides.
            {src.streams.some((x) => s.keep.includes(x.index) && x.type === 'subtitle' && !isTextSubtitle(x)) &&
              ' Picture subtitles (PGS, DVD) are copied as they are, so one that starts before a cut is left out of the piece after it.'}
          </p>
        )}

        <h3>Fades (optional)</h3>
        <div className="row">
          <label className="small" title="Seconds, 0–60. Fades the picture and sound in at the start of each piece. 0 means no fade; any fade needs Precise.">
            In{' '}
            <input type="number" min={0} max={60} step={0.1} className="narrow" value={s.fadeIn} onChange={(e) => editSplit({ fadeIn: Math.max(0, Number(e.target.value) || 0) })} /> s
          </label>
          <label className="small" title="Seconds, 0–60. Fades the picture and sound out at the end of each piece. 0 means no fade; any fade needs Precise.">
            Out{' '}
            <input type="number" min={0} max={60} step={0.1} className="narrow" value={s.fadeOut} onChange={(e) => editSplit({ fadeOut: Math.max(0, Number(e.target.value) || 0) })} /> s
          </label>
        </div>
        <p className="muted small">No fades are added unless set here. Fades need the picture and sound re-encoded (Precise), so they take longer and aren’t a lossless copy.</p>

        <h3>Save as</h3>
        <label className="field" title="Base name for the pieces; each gets a part or extract number added. Blank uses the source file's name.">
          Name
          <input value={s.name} placeholder={baseName(file)} onChange={(e) => editSplit({ name: e.target.value })} />
        </label>
        <p className="small path" title={files[0] ? files[0].replace(/[\\/][^\\/]+$/, '') : undefined}>
          {s.dir ?? defaultDir ?? 'Output folder › Split'}
        </p>
        <div className="row">
          <button
            title="Pick the folder the pieces are saved in"
            onClick={async () => {
              const d = await window.api.split.chooseDir()
              if (d) editSplit({ dir: d })
            }}
          >
            Choose folder…
          </button>
          {s.dir && (
            <button className="link" title="Go back to the default Split / Trim folder" onClick={() => editSplit({ dir: null })}>
              Use the output folder
            </button>
          )}
        </div>
        <label className="field" title="What happens when a piece's name is already taken in the folder. The source file is never replaced.">
          If a file exists
          <select value={s.collision} onChange={(e) => editSplit({ collision: e.target.value as SplitSettings['collision'] })}>
            <option value="number">Add a number</option>
            <option value="replace">Replace it</option>
          </select>
        </label>
        {result && result.targets.existing.length > 0 && (
          <p className="warn-text small">
            {result.targets.existing.length.toLocaleString()} existing file{result.targets.existing.length === 1 ? '' : 's'} will be replaced (never the source).
          </p>
        )}
        <OutputDestination value={target} onChange={setTarget} fileLabel="that folder" />
        {target.keepFile && <PlainOutputNote paths={[file]} />}

        <h3>Planned files</h3>
        {problem ? (
          <p className="warn-text">{problem}</p>
        ) : !plan ? (
          <p className="muted small">Working out the cuts…</p>
        ) : (
          <>
            {plan.joined > 0 && (
              <p className="warn-text small">
                {plan.joined} cut{plan.joined === 1 ? '' : 's'} landed on the same keyframe as another, so {plan.joined === 1 ? 'that piece was' : 'those pieces were'} joined: {n} files instead of {plan.pieces.length}.
              </p>
            )}
            {moved.length > 0 && (
              <p className="warn-text small">
                {moved.length} of {n} {n === 1 ? 'file has' : 'files have'} {method.copy && showsVideo ? 'cuts moved to a keyframe' : 'cuts moved to a sound packet edge'}, up to {maxMove < 1 ? `${Math.round(maxMove * 1000)} ms` : `${maxMove.toFixed(2)} s`} from what you asked. Use Precise for exact cuts.
              </p>
            )}
            <div className="split-plan" role="table" aria-label="Planned files">
              <div className="split-plan-row head" role="row">
                <span role="columnheader">#</span>
                <span role="columnheader">Asked for</span>
                <span role="columnheader">Planned</span>
                <span role="columnheader">Length</span>
              </div>
              {planned.slice(0, MAX_ROWS).map((p, i) => {
                const off = Math.abs(p.at - p.start) > 5e-4 || Math.abs(p.to - p.end) > 5e-4
                return (
                  <div key={i} className={`split-plan-row${off ? ' moved' : ''}`} role="row" title={files[i]}>
                    <span role="cell">{i + 1}</span>
                    <span role="cell">
                      {splitTime(p.start)} – {splitTime(p.end)}
                    </span>
                    <span role="cell">{off ? `${splitTime(p.at)} – ${splitTime(p.to)}` : 'same'}</span>
                    <span role="cell">{splitTime(p.to - p.at)}</span>
                  </div>
                )
              })}
              {n > MAX_ROWS && <p className="muted small">…and {(n - MAX_ROWS).toLocaleString()} more.</p>}
            </div>
            {files[0] && (
              <p className="muted small" title={files[0]}>
                First file: {files[0].split(/[\\/]/).pop()}
              </p>
            )}
          </>
        )}

        <section id="split-estimate" className="split-estimate" tabIndex={-1} aria-label="Estimate">
          <h3>Estimate</h3>
          {est ? (
            <>
              <p>
                <strong>{timeRange(est.time)}</strong> · about {formatBytes(est.size.mid)}
                {st.busy && <span className="muted small"> · updating…</span>}
              </p>
              {est.detail.map((d) => (
                <p key={d} className="muted small">
                  {d}
                </p>
              ))}
              <p className="muted small">{est.basis === 'measured' ? 'Speed measured on this computer by earlier splits.' : 'Rough figure until a split has run on this computer.'}</p>
              <p className={`small ${est.space === 'ready' ? 'muted' : 'warn-text'}`}>
                Disk space: {SPACE_LABELS[est.space]}
                {est.free !== null ? ` (${formatBytes(est.free)} free, about ${formatBytes(est.size.high)} needed at most)` : ''}
              </p>
            </>
          ) : (
            <p className="muted small">{st.busy ? 'Estimating…' : problem ? 'No estimate until the problem above is fixed.' : '—'}</p>
          )}
        </section>

        {queueError && <p className="error small">{queueError}</p>}
        <div className="modal-actions">
          <button
            className="primary"
            disabled={!!problem || !plan || !n || st.busy || queueing || est?.space === 'insufficient' || !!targetProblem(target, lib, false)}
            title={
              problem
                ? 'Unavailable until the problem under Planned files is fixed'
                : !plan || st.busy
                  ? 'Working out the cuts…'
                  : !n
                    ? 'Nothing to save: no pieces are planned'
                    : queueing
                      ? 'Adding the job…'
                      : est?.space === 'insufficient'
                        ? 'Unavailable: not enough free disk space in the destination'
                        : targetProblem(target, lib, false)
                          ? `Unavailable: ${targetProblem(target, lib, false)}`
                          : 'Adds the job to Jobs, where you can follow, pause or cancel it. The original file is not changed.'
            }
            onClick={() => void queue()}
          >
            {queueing ? 'Queueing…' : action}
          </button>
        </div>
        <p className="muted small">The original file is never changed. Pieces are checked before they get their names; unfinished ones are removed.</p>
      </aside>
    </div>
  )
}
