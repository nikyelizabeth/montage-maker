import { HdrSample } from './HdrSample'
import { TransportBar } from './TransportBar'
import { registerCommands } from '../store/commands'
import { previewProject } from '../store/variations'
import { nextShuttle, setShuttleKHeld, type ShuttleAction } from '../store/shuttle'
import { stepRate } from '../../../shared/transport'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PREVIEW_ASPECT_IDS, previewViewSize, projectForReframe, type PreviewAspectId } from '../../../shared/montage/aspectReframe'
import { readMusic } from '../../../shared/music/model'
import { TempoMap } from '../../../shared/music/timebase'
import { counterBars } from '../../../shared/music/arrangementView'
import type { Project } from '../../../shared/types'
import { activePreview, setActivePreview } from '../preview/active'
import { effectiveScale, fitScale, stageSize, stepZoomSnap, type Size } from '../preview/fit'
import { PreviewEngine, type PreviewState } from '../preview/engine'
import { choiceScale, loadChoice, QUALITY_CHOICES, saveChoice, type QualityChoice } from '../preview/quality'
import { captureCanvas } from '../preview/capture'
import { BgAreaHandles } from './BgAreaHandles'
import { LayerHandles } from './LayerHandles'
import { previewDrawRefusal } from '../../../shared/montage/sceneAddPanel'
import { AddPanelButton } from './AddPanelButton'
import { Icon } from './icons'
import { Button } from '../ui/Button'
import { usePreviewPanels, type PanelActions } from './PreviewPanels'
import { SourceMonitor } from './SourceMonitor'
import { TrimMonitor, useTrimModeKeys } from './TrimMode'
import { useTrimState } from '../store/trimMode'
import { useSourceMonitorId } from '../store/sourceMonitor'
import { setVideoScopesOpen, useVideoScopesOpen } from '../store/videoScopesPanel'

interface Props extends Omit<PanelActions, 'onLeaveFocus'> {
  project: Project
  /** Identifies the open project (its file); the zoom returns to Fit when it changes. */
  projectKey?: string | null
  focus: boolean
  onFocus: (on: boolean) => void
}

/** Remembered per window (this one is the main preview) and per profile (localStorage lives in the profile's data). */
const QUALITY_KEY = 'mm-preview-quality'

/** m:ss.ff (frames) for the transport, h:mm:ss.ff past an hour. */
function timecode(t: number, fps: number): string {
  const frames = Math.floor(t * fps + 1e-6)
  const f = frames % fps
  const s = Math.floor(frames / fps)
  const hh = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${hh ? `${hh}:${p(mm)}` : mm}:${p(ss)}.${p(f)}`
}

/** hh:mm:ss:ff for the Mirage counter (board: TIMECODE 01:02:58:07). */
export function counterTimecode(t: number, fps: number): string {
  const frames = Math.floor(Math.max(0, t) * fps + 1e-6)
  const rate = Math.max(1, Math.round(fps))
  const f = frames % rate
  const s = Math.floor(frames / rate)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}:${p(f)}`
}

/** The tools row sits above the picture in every mode (F17: never over the frame), so it always takes row height. */
const toolsInFlow = (_w: HTMLElement): boolean => true
const typing =(el: EventTarget | null): boolean => {
  const e = el as HTMLElement | null
  return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable)
}

/** Live preview with transport controls; Space plays/pauses, comma and full stop step one frame. */
export function PreviewPlayer(props: Props): React.JSX.Element {
  const sourceId = useSourceMonitorId()
  const source = sourceId ? props.project.media.find((m) => m.id === sourceId) : undefined
  useTrimModeKeys()
  const trimOn = useTrimState().on
  // Trim mode (CE-trim-ui) takes the source monitor's place: outgoing | incoming two-up beside the program monitor.
  if (trimOn)
    return (
      <div className="monitors" data-testid="monitors">
        <TrimMonitor project={props.project} />
        <ProgramMonitor {...props} />
      </div>
    )
  // Single-monitor layout is the default: the source monitor only appears when a media item was opened in it.
  if (!source) return <ProgramMonitor {...props} />
  return (
    <div className="monitors" data-testid="monitors">
      <SourceMonitor item={source} />
      <ProgramMonitor {...props} />
    </div>
  )
}

/** Why "Draw panel" mode must end (null: it can continue or is not active). */
function drawWhyFor(drawing: boolean, project: Project, sceneId: string | undefined): string | null {
  if (!drawing) return null
  return sceneId ? previewDrawRefusal(project, sceneId) : 'There is no scene at the playhead.'
}

function ProgramMonitor({ project, projectKey, focus, onFocus, onPanelSettings, onAddToPanel, mediaProblem }: Props): React.JSX.Element {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<PreviewEngine | null>(null)
  // Bar counter: the music section's tempo map, only when the project has music clips.
  const tempoMap = useMemo(() => {
    const r = readMusic(project.music)
    const s = r.status === 'ok' ? r.section : null
    if (!s || s.tracks.reduce((n, t) => n + (t.clips?.length ?? 0), 0) + (s.midi?.clips.length ?? 0) === 0) return null
    return new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  }, [project.music])
  const [choice, setChoice] = useState<QualityChoice>(() => loadChoice(QUALITY_KEY, 'half'))
  const [st, setSt] = useState<PreviewState | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  // "Add text" mode: the next click or drag on the picture makes a text (spec §21).
  const [adding, setAdding] = useState(false)
  const [addScope, setAddScope] = useState<'panel' | 'frame'>('panel')
  // "Draw panel" mode: the next drag on the picture makes a panel in the scene at the playhead.
  const [drawingPanel, setDrawingPanel] = useState(false)
  /** CM-6 view-only aspect chips — never writes project.render.resolution. */
  const [previewAspect, setPreviewAspect] = useState<PreviewAspectId>('16:9')

  useEffect(() => {
    const e = new PreviewEngine(canvas.current!, choiceScale(choice))
    e.setQuality(choice)
    engine.current = e
    setActivePreview(e)
    const off = e.subscribe(setSt)
    return () => {
      off()
      if (activePreview() === e) setActivePreview(null)
      e.destroy()
      engine.current = null
    }
    // The engine lives as long as the player; scale and project are pushed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // View-only zoom: null = fit the whole picture in the area; a number = scale vs. the output size.
  const view = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState<number | null>(null)
  const [avail, setAvail] = useState<Size | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [panning, setPanning] = useState(false)
  const pan = useRef<{ x: number; y: number; sl: number; st: number } | null>(null)
  const space = useRef(false)
  const zoomRef = useRef<{ zoom: number | null; stage: Size | null; out: [number, number]; fit: number }>({ zoom: null, stage: null, out: [1, 1], fit: 1 })

  useEffect(() => setZoom(null), [projectKey])
  useEffect(() => setPreviewAspect('16:9'), [projectKey])
  useEffect(() => {
    const on = (): void => setFullscreen(document.fullscreenElement === wrap.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // Measure the area the picture may use: the preview's width, and the height of the scrolling
  // region it sits in (less the controls row), or the view itself in focus and full screen.
  useEffect(() => {
    const w = wrap.current
    const v = view.current
    if (!w || !v) return
    let scroller: HTMLElement | null = w.parentElement
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    const measure = (): void => {
      const own = focus || document.fullscreenElement === w
      const barH = (bar.current?.offsetHeight ?? 32) + (focus || document.fullscreenElement === w ? 0 : toolsInFlow(w) ? (tools.current?.offsetHeight ?? 0) + 6 : 0) + 6
      const area = own
        ? { w: v.offsetWidth, h: v.offsetHeight }
        : { w: w.clientWidth, h: Math.max(80, (scroller ? scroller.clientHeight : window.innerHeight) - barH - (toolsInFlow(w) ? 40 : 14)) }
      setAvail((a) => (a && a.w === area.w && a.h === area.h ? a : area))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(w)
    ro.observe(v)
    if (bar.current) ro.observe(bar.current)
    if (tools.current) ro.observe(tools.current)
    if (scroller) ro.observe(scroller)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [focus, fullscreen])

  // Ctrl+wheel zooms about the pointer (a native listener, so it can cancel the page's own zoom).
  useEffect(() => {
    const v = view.current
    if (!v) return
    const onWheel = (ev: WheelEvent): void => {
      if (!ev.ctrlKey) return
      ev.preventDefault()
      const z = zoomRef.current
      if (!z.stage) return
      const cur = effectiveScale(z.stage, z.out[0])
      const snapped = stepZoomSnap(cur, ev.deltaY < 0 ? 1 : -1, z.fit)
      if (snapped == null) {
        setZoom(null)
        v.scrollTo(0, 0)
        return
      }
      const next = snapped
      if (next === cur) return
      const r = v.getBoundingClientRect()
      const px = ev.clientX - r.left
      const py = ev.clientY - r.top
      // The picture point under the pointer, as a fraction of the stage, stays under it.
      const oldW = z.stage.w
      const oldH = z.stage.h
      const offX = Math.max(0, (v.clientWidth - oldW) / 2)
      const offY = Math.max(0, (v.clientHeight - oldH) / 2)
      const fx = (v.scrollLeft + px - offX) / oldW
      const fy = (v.scrollTop + py - offY) / oldH
      const ns = stageSize({ w: 0, h: 0 }, z.out[0], z.out[1], next)
      setZoom(next)
      requestAnimationFrame(() => {
        const nx = Math.max(0, (v.clientWidth - ns.w) / 2)
        const ny = Math.max(0, (v.clientHeight - ns.h) / 2)
        v.scrollLeft = fx * ns.w + nx - px
        v.scrollTop = fy * ns.h + ny - py
      })
    }
    v.addEventListener('wheel', onWheel, { passive: false })
    return () => v.removeEventListener('wheel', onWheel)
  }, [])

  // Space+drag or the middle button pans a zoomed picture.
  useEffect(() => {
    const down = (ev: KeyboardEvent): void => {
      if (ev.key === ' ' && !typing(ev.target)) space.current = true
    }
    const up = (ev: KeyboardEvent): void => {
      if (ev.key === ' ') space.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
  const onPanStart = (ev: React.PointerEvent<HTMLDivElement>): void => {
    const v = view.current
    if (!v || !(ev.button === 1 || (ev.button === 0 && space.current)) || (v.scrollWidth <= v.clientWidth && v.scrollHeight <= v.clientHeight)) return
    ev.preventDefault()
    ev.stopPropagation()
    v.setPointerCapture(ev.pointerId)
    pan.current = { x: ev.clientX, y: ev.clientY, sl: v.scrollLeft, st: v.scrollTop }
    setPanning(true)
  }
  const onPanMove = (ev: React.PointerEvent<HTMLDivElement>): void => {
    const p = pan.current
    const v = view.current
    if (!p || !v) return
    v.scrollLeft = p.sl - (ev.clientX - p.x)
    v.scrollTop = p.st - (ev.clientY - p.y)
  }
  const onPanEnd = (): void => {
    pan.current = null
    setPanning(false)
  }

  const viewProject = useMemo((): Project => {
    // Linked variations: the SAME resolver as export; the master itself when none is active.
    const shown = previewProject(project)
    if (previewAspect === '16:9') return shown
    return projectForReframe(shown, previewAspect)
  }, [project, previewAspect])
  useEffect(() => engine.current?.setProject(viewProject), [viewProject])
  useEffect(() => engine.current?.setQuality(choice), [choice])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.defaultPrevented || ev.ctrlKey || ev.altKey || ev.metaKey || typing(ev.target)) return
      const e = engine.current
      if (!e) return
      const inPlayer = !!wrap.current?.contains(ev.target as Node)
      // A focused button elsewhere keeps Space for itself.
      const z = zoomRef.current
      // Space over a zoomed, scrollable picture is the pan modifier, not play/pause.
      const v = view.current
      const canPan = !!v && v.matches(':hover') && (v.scrollWidth > v.clientWidth || v.scrollHeight > v.clientHeight)
      if (ev.key === ' ' && canPan) {
        /* pan modifier only */
      } else if (inPlayer && (ev.key === '+' || ev.key === '=')) setZoom(stepZoomSnap(z.stage ? effectiveScale(z.stage, z.out[0]) : 1, 1, z.fit))
      else if (inPlayer && (ev.key === '-' || ev.key === '_')) setZoom(stepZoomSnap(z.stage ? effectiveScale(z.stage, z.out[0]) : 1, -1, z.fit))
      else if (inPlayer && ev.key === '0') setZoom(null)
      else if (ev.key === ' ' && ((ev.target as HTMLElement)?.tagName !== 'BUTTON' || inPlayer)) e.toggle()
      else if (ev.key === ',') e.step(-1)
      else if (ev.key === '.') e.step(1)
      else if (ev.key === 'Escape' && adding) setAdding(false)
      else if (ev.key === 'Escape' && drawingPanel) setDrawingPanel(false)
      else if (ev.key === 'Escape' && focus && !document.fullscreenElement) onFocus(false)
      else return
      ev.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus, onFocus, adding, drawingPanel])

  // Playback menu (H6): the same engine calls as the TransportBar, registered while the preview is on screen.
  useEffect(() => {
    const applyShuttle = (action: ShuttleAction): void => {
      const e = engine.current
      if (!e) return
      if (action.type === 'pause') {
        e.pause()
        return
      }
      if (action.type === 'step') {
        e.pause()
        e.step(action.frames)
        return
      }
      e.setRate(action.rate)
      const playing = e.getState().playing
      if (playing) {
        e.setDir(action.dir)
        return
      }
      if (action.dir < 0) void e.playReverse()
      else void e.play()
    }
    const snap = () => {
      const s = engine.current?.getState()
      return {
        playing: !!s?.playing,
        dir: (s?.dir ?? 1) < 0 ? (-1 as const) : (1 as const),
        rate: s?.rate ?? 1
      }
    }
    const offCmds = registerCommands({
      'preview.playPause': { run: () => engine.current?.toggle() },
      'playback.stop': { run: () => engine.current?.stop() },
      'playback.reverse': { run: () => void engine.current?.playReverse() },
      'preview.stepBack': { run: () => engine.current?.step(-1) },
      'preview.stepForward': { run: () => engine.current?.step(1) },
      'playback.slower': { run: () => void engine.current?.setRate(stepRate(engine.current.rate, -1)) },
      'playback.faster': { run: () => void engine.current?.setRate(stepRate(engine.current.rate, 1)) },
      'playback.normal': { run: () => engine.current?.setRate(1) },
      'playback.shuttleBack': { run: () => applyShuttle(nextShuttle('j', snap())) },
      // K-held is set only from the physical keydown below — not here — so Ctrl K / menu / automation
      // pause without leaving J/L stuck in frame-step mode (REVIEW-1.6.13 L1).
      'playback.shuttleStop': { run: () => applyShuttle(nextShuttle('k', snap())) },
      'playback.shuttleForward': { run: () => applyShuttle(nextShuttle('l', snap())) }
    })
    const onKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'k' || ev.key === 'K') setShuttleKHeld(true)
    }
    const onKeyUp = (ev: KeyboardEvent): void => {
      if (ev.key === 'k' || ev.key === 'K') setShuttleKHeld(false)
    }
    const clearHeld = (): void => setShuttleKHeld(false)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearHeld)
    document.addEventListener('visibilitychange', clearHeld)
    return () => {
      offCmds()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearHeld)
      document.removeEventListener('visibilitychange', clearHeld)
      setShuttleKHeld(false)
    }
  }, [])

  const s = st
  const fps = s?.fps ?? project.render.fps
  const time = scrub ?? s?.time ?? 0
  const duration = s?.duration ?? 0
  // Combined Studio: the studio bar offers a slot (Header) that takes the transport buttons and counters; elsewhere they stay in this row.
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-testid="studio-transport-slot"]')
    if (el !== slot) setSlot(el)
  })
  const transportButtons = <TransportBar engine={engine.current} playing={!!s?.playing} rate={s?.rate ?? 1} dir={s?.dir} skipped={s?.skipped} disabled={!project.media.length} />
  const counters = (
    <>
      <span className="timecode" aria-live="off" aria-label={`Timecode ${timecode(time, fps)} of ${timecode(duration, fps)}`}>
        <span className="counter-label" aria-hidden="true">TIMECODE</span>
        <span className="counter-value" aria-hidden="true">{counterTimecode(time, fps)}</span>
        <span className="counter-total" aria-hidden="true">/ {timecode(duration, fps)}</span>
      </span>
      {/* BAR | BEAT | TICK from the project's tempo map, only when the project has music (never invented). */}
      {tempoMap &&
        (() => {
          const b = counterBars(time * tempoMap.sr, tempoMap)
          return (
            <span className="timecode bar-counter" data-testid="bar-counter" aria-label={`Bar ${b.bar}, beat ${b.beat}, tick ${b.tick}`}>
              <span className="counter-label" aria-hidden="true">BAR | BEAT | TICK</span>
              <span className="counter-value" aria-hidden="true">{b.bar} | {b.beat} | {b.tick}</span>
            </span>
          )
        })()}
    </>
  )
  const [note, setNote] = useState('')
  /** Capture the composition at the playhead; saving writes a PNG, otherwise it is held for use as a thumbnail. */
  const capture = async (save: boolean): Promise<void> => {
    const c = canvas.current
    if (!c) return
    // At the project's output size, also while playing or at a lower preview resolution; the preview is restored afterwards.
    const e = engine.current
    const full = e ? await e.withFullFrame((cv) => captureCanvas(cv, project)) : null
    const got = full ? await full : await captureCanvas(c, project)
    if (!got) return setNote('Nothing to capture.')
    if (save) {
      const p = await window.api.saveCapture(got.png).catch(() => null)
      setNote(p ? 'Saved.' : '')
    } else setNote('Frame captured' + (got.sourceProtected ? ' (protected media: protected items only)' : '') + '.')
    window.setTimeout(() => setNote(''), 4000)
  }
  const prep = s?.preparing
  const preparing = prep && prep.ready + prep.failed < prep.total
  // At least one clip of the montage is playing from its proxy copy.
  const proxied = !!prep && prep.ready > 0
  const panels = usePreviewPanels(project, time, {
    onPanelSettings,
    onAddToPanel,
    mediaProblem,
    onDrawPanel: () => startDrawing(),
    playing: !!s?.playing,
    drawing: drawingPanel,
    onLeaveFocus: () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      if (focus) onFocus(false)
    }
  })

  /** Turns on "Draw panel" for the scene at the playhead (playback pauses), or says why it can't. */
  function startDrawing(): void {
    const sc = panels.sceneNow()
    const why = sc ? previewDrawRefusal(project, sc.id) : 'There is no scene at the playhead.'
    if (why) return panels.setDrawNote(why)
    if (engine.current?.getState().playing) engine.current.pause()
    setAdding(false)
    panels.setDrawNote(null)
    setDrawingPanel(true)
  }
  // The mode ends when the scene it was started for can no longer take a panel (project changed, playhead moved off).
  const drawScene = drawingPanel ? panels.sceneNow() : undefined
  const drawWhy = drawWhyFor(drawingPanel, project, drawScene?.id)
  useEffect(() => {
    if (drawingPanel && drawWhy) setDrawingPanel(false)
  }, [drawingPanel, drawWhy])

  const viewSize = previewViewSize(project, previewAspect)
  const outW = viewSize.width
  const outH = viewSize.height
  const stage = avail ? stageSize(avail, outW, outH, zoom) : null
  const shown = stage ? effectiveScale(stage, outW) : 1
  const fit = avail ? fitScale(avail, outW, outH) : 1
  zoomRef.current = { zoom, stage, out: [outW, outH], fit }
  const scopesOpen = useVideoScopesOpen()
  const zoomTo = (z: number | null): void => {
    setZoom(z)
    if (z == null && view.current) view.current.scrollTo(0, 0)
  }

  return (
    <div className={`preview ${focus ? 'focus' : ''}`} ref={wrap}>
      <div className="transport preview-tools" role="group" aria-label="Add to the picture" ref={tools}>
        <button
          className="icon-btn"
          aria-pressed={adding}
          aria-label="Add text"
          title={adding ? 'Leave Add text (Esc)' : 'Add text: then click the picture for a text box there, or drag to draw its box. It starts at the playhead; type its words straight away.'}
          onClick={() => setAdding(!adding)}
        >
          T+
        </button>
        {adding && (
          <select
            aria-label="Add text in"
            title="Where the new text goes: inside the panel you click (cut off at its edges, this scene only), or over the whole picture"
            value={addScope}
            onChange={(e) => setAddScope(e.target.value as 'panel' | 'frame')}
          >
            <option value="panel">In the panel clicked</option>
            <option value="frame">Over the whole picture</option>
          </select>
        )}
        <AddPanelButton className="icon-btn" scene={panels.sceneNow()?.id ?? null} compact onAdded={panels.openNew} />
        <button
          className="preview-tool-draw"
          aria-pressed={drawingPanel}
          aria-label="Draw panel"
          title={drawingPanel ? 'Leave Draw panel (Esc)' : 'Draw panel: drag a rectangle on the picture to make a new panel exactly there, in the scene at the playhead only. It snaps to edges and the grid (Alt: no snapping).'}
          onClick={() => (drawingPanel ? setDrawingPanel(false) : startDrawing())}
        >
          <Icon name="panelDraw" />
          <span className="preview-tool-label">Draw panel</span>
        </button>
        <span className="preview-corner" role="group" aria-label="Zoom, capture and view">
        <span className="zoom-ctl" role="group" aria-label="Preview aspect" data-testid="preview-aspect-chips">
          {PREVIEW_ASPECT_IDS.map((id) => (
            <Button
              key={id}
              kind="ghost"
              className="icon-btn"
              selected={previewAspect === id}
              aria-label={`Preview ${id}`}
              data-testid={`preview-aspect-${id.replace(':', '-')}`}
              title={
                id === '16:9'
                  ? 'Show the project frame (16:9). View only; does not change export resolution.'
                  : `Preview ${id === '9:16' ? 'Vertical 9:16' : 'Square 1:1'} reframe. View only; does not change export resolution.`
              }
              onClick={() => {
                setPreviewAspect(id)
                setZoom(null)
              }}
            >
              {id}
            </Button>
          ))}
        </span>
        <span className="zoom-ctl" role="group" aria-label="Zoom">
          <button className="icon-btn" aria-label="Zoom out" title="Zoom the preview out (-). View only; the export is unaffected." onClick={() => zoomTo(stepZoomSnap(shown, -1, fit))}>
            −
          </button>
          <button
            className="zoom-readout"
            aria-label={zoom == null ? `Zoom: fit, ${Math.round(shown * 100)}%` : `Zoom ${Math.round(shown * 100)}%, click for Fit`}
            title="Fit shows the whole picture. Click to fit (0). Ctrl+mouse wheel zooms at the pointer; when zoomed, scroll or hold Space (or the middle button) and drag to move around. View only; the export is unaffected."
            onClick={() => zoomTo(null)}
          >
            {zoom == null ? `Fit ${Math.round(shown * 100)}%` : `${Math.round(shown * 100)}%`}
          </button>
          <button className="icon-btn" aria-label="Zoom in" title="Zoom the preview in (+). View only; the export is unaffected." onClick={() => zoomTo(stepZoomSnap(shown, 1, fit))}>
            +
          </button>
          <button className="icon-btn" aria-label="Zoom 100%" title="Show the picture at its natural output size (100%)" onClick={() => zoomTo(1)}>
            100%
          </button>
        </span>
        <button
          className="icon-btn"
          aria-label="Capture frame for a thumbnail"
          title="Capture the whole picture at the playhead (titles and overlays included, no handles) and keep it: then choose Use captured preview frame as thumbnail on a Library item. Doesn't change the timeline."
          disabled={!project.media.length}
          onClick={() => void capture(false)}>
          📷
        </button>
        <button
          className="icon-btn"
          aria-label="Save frame as picture"
          title="Save the whole picture at the playhead as a PNG file (at the preview resolution chosen here)"
          disabled={!project.media.length}
          onClick={() => void capture(true)}>
          💾
        </button>
        {note && (
          <span className="muted small" role="status">
            {note}
          </span>
        )}
        <button className="icon-btn" aria-pressed={focus} aria-label="Focus preview" title={focus ? 'Leave focus (Esc)' : 'Enlarge the preview inside the window, hiding the other regions'} onClick={() => onFocus(!focus)}>
          ⤢
        </button>
        <Button
          kind="ghost"
          className="icon-btn"
          selected={scopesOpen}
          aria-label="Video scopes"
          data-testid="preview-scopes-toggle"
          title={scopesOpen ? 'Hide Waveform Monitor, Vectorscope and Histogram' : 'Show Waveform Monitor, Vectorscope and Histogram (post-colour preview; display only)'}
          onClick={() => setVideoScopesOpen(!scopesOpen)}
        >
          ◫
        </Button>
        <button
          className="icon-btn"
          aria-label="Full screen"
          title="Show the preview on the whole screen (Esc to leave)"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen()
            else void wrap.current?.requestFullscreen()
          }}
        >
          ⛶
        </button>
        </span>
      </div>
      <div
        className={`preview-view ${panning ? 'panning' : ''}`}
        ref={view}
        tabIndex={-1}
        style={!focus && !fullscreen && avail ? { height: avail.h } : undefined}
        onPointerDownCapture={onPanStart}
        onPointerMove={onPanMove}
        onPointerUp={onPanEnd}
        onPointerCancel={onPanEnd}
      >
      <div
        className="preview-stage"
        style={stage ? { width: stage.w, height: stage.h } : { aspectRatio: `${outW} / ${outH}`, width: '100%' }}
        {...panels.dropHandlers}
      >
        <canvas ref={canvas} className="preview-canvas" aria-label="Montage preview" />
        <LayerHandles
          project={viewProject}
          time={time}
          canvas={canvas}
          onPoint={panels.onPoint}
          onKey={panels.onKey}
          onDoublePoint={panels.onDoublePoint}
          onContext={panels.onContext}
          direct={panels.direct}
          adding={adding}
          onDraw={(a, b) => {
            setAdding(false)
            panels.addText(a.fx, a.fy, addScope, b ?? undefined)
          }}
          onAddingEnd={() => setAdding(false)}
          panelDraw={
            drawingPanel
              ? {
                  rects: panels.drawRects(),
                  onDraw: (r) => {
                    const msg = panels.drawDone(r)
                    setDrawingPanel(false)
                    panels.setDrawNote(msg)
                  },
                  onEnd: () => setDrawingPanel(false)
                }
              : undefined
          }
        >
          {panels.outline}
          <BgAreaHandles project={project} time={time} />
        </LayerHandles>
        {s?.buffering && (
          <div className="preview-badge" role="status">
            Buffering…
          </div>
        )}
      </div>
      </div>
      <div className={'transport' + (slot ? ' transport-docked' : '')} role="group" aria-label="Playback" ref={bar}>
        {!slot && transportButtons}
        {slot && createPortal(<>{transportButtons}{counters}</>, slot)}
        <input
          className="scrubber"
          type="range"
          min={0}
          max={Math.max(duration, 1 / fps)}
          step={1 / fps}
          value={Math.min(time, duration)}
          aria-label="Playhead"
          title="Drag to move through the preview; arrow keys step frame by frame"
          aria-valuetext={`${timecode(time, fps)} of ${timecode(duration, fps)}`}
          onChange={(e) => {
            const t = Number(e.target.value)
            setScrub(t)
            engine.current?.seek(t)
          }}
          onPointerUp={() => setScrub(null)}
          onKeyUp={() => setScrub(null)}
          onBlur={() => setScrub(null)}
        />
        {!slot && counters}
        <select
          aria-label="Preview quality"
          title="Quality of the preview only. Auto lowers it while playback drops frames. The export always uses the original files at full quality."
          value={choice}
          onChange={(e) => {
            const c = e.target.value as QualityChoice
            setChoice(c)
            saveChoice(QUALITY_KEY, c)
          }}
        >
          {QUALITY_CHOICES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.value === 'auto' && choice === 'auto' && s?.scale && s.scale !== 1 ? `Auto (${s.scale === 0.5 ? 'Half' : 'Quarter'})` : o.label}
            </option>
          ))}
        </select>
        {proxied && (
          <span className="proxy-badge" role="status" title="Videos in the preview play from small 540p proxy copies. The export always reads the original files.">
            Proxy
          </span>
        )}
      </div>
      {panels.card}
      {preparing && (
        <div className="preview-note muted small" role="status">
          Preparing previews ({prep!.ready.toLocaleString()} of {prep!.total.toLocaleString()}). Panels still waiting say so.
        </div>
      )}
      <HdrSample project={project} time={time} />
      {!!prep?.failed && (
        <div className="preview-note small warn-text">
          {prep.failed.toLocaleString()} file{prep.failed === 1 ? '' : 's'} couldn't be prepared for the preview; those panels show a note instead.
        </div>
      )}
    </div>
  )
}
