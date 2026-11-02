import { useEffect, useRef, useState } from 'react'
import type { Project } from '../../../shared/types'
import { activePreview, setActivePreview } from '../preview/active'
import { PreviewEngine, type PreviewScale, type PreviewState } from '../preview/engine'
import { LayerHandles } from './LayerHandles'
import { usePreviewPanels, type PanelActions } from './PreviewPanels'

interface Props extends Omit<PanelActions, 'onLeaveFocus'> {
  project: Project
  focus: boolean
  onFocus: (on: boolean) => void
}

const SCALES: { value: PreviewScale; label: string }[] = [
  { value: 1, label: 'Full' },
  { value: 0.5, label: '1/2' },
  { value: 0.25, label: '1/4' }
]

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

const typing = (el: EventTarget | null): boolean => {
  const e = el as HTMLElement | null
  return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable)
}

/** Live preview with transport controls; Space plays/pauses, comma and full stop step one frame. */
export function PreviewPlayer({ project, focus, onFocus, onPanelSettings, onAddToPanel, mediaProblem }: Props): React.JSX.Element {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<PreviewEngine | null>(null)
  const [scale, setScale] = useState<PreviewScale>(0.5)
  const [st, setSt] = useState<PreviewState | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  // "Add text" mode: the next click or drag on the picture makes a text (spec §21).
  const [adding, setAdding] = useState(false)
  const [addScope, setAddScope] = useState<'panel' | 'frame'>('panel')

  useEffect(() => {
    const e = new PreviewEngine(canvas.current!, scale)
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

  useEffect(() => engine.current?.setProject(project), [project])
  useEffect(() => engine.current?.setScale(scale), [scale])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.defaultPrevented || ev.ctrlKey || ev.altKey || ev.metaKey || typing(ev.target)) return
      const e = engine.current
      if (!e) return
      const inPlayer = !!wrap.current?.contains(ev.target as Node)
      // A focused button elsewhere keeps Space for itself.
      if (ev.key === ' ' && ((ev.target as HTMLElement)?.tagName !== 'BUTTON' || inPlayer)) e.toggle()
      else if (ev.key === ',') e.step(-1)
      else if (ev.key === '.') e.step(1)
      else if (ev.key === 'Escape' && adding) setAdding(false)
      else if (ev.key === 'Escape' && focus && !document.fullscreenElement) onFocus(false)
      else return
      ev.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus, onFocus, adding])

  const s = st
  const fps = s?.fps ?? project.render.fps
  const time = scrub ?? s?.time ?? 0
  const duration = s?.duration ?? 0
  const prep = s?.preparing
  const preparing = prep && prep.ready + prep.failed < prep.total
  const panels = usePreviewPanels(project, time, {
    onPanelSettings,
    onAddToPanel,
    mediaProblem,
    onLeaveFocus: () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      if (focus) onFocus(false)
    }
  })

  return (
    <div className={`preview ${focus ? 'focus' : ''}`} ref={wrap}>
      <div className="preview-stage" style={{ aspectRatio: project.render.resolution.replace('x', ' / ') }} {...panels.dropHandlers}>
        <canvas ref={canvas} className="preview-canvas" aria-label="Montage preview" />
        <LayerHandles
          project={project}
          time={time}
          canvas={canvas}
          onPoint={panels.onPoint}
          onKey={panels.onKey}
          onDoublePoint={panels.onDoublePoint}
          adding={adding}
          onDraw={(a, b) => {
            setAdding(false)
            panels.addText(a.fx, a.fy, addScope, b ?? undefined)
          }}
          onAddingEnd={() => setAdding(false)}
        >
          {panels.outline}
        </LayerHandles>
        {s?.buffering && (
          <div className="preview-badge" role="status">
            Buffering…
          </div>
        )}
      </div>
      <div className="transport" role="group" aria-label="Playback">
        <button
          className="icon-btn"
          aria-label={s?.playing ? 'Pause' : 'Play'}
          title={!project.media.length ? 'Add media first' : s?.playing ? 'Pause (Space)' : 'Play the montage with its music (Space)'}
          disabled={!project.media.length}
          onClick={() => engine.current?.toggle()}
        >
          {s?.playing ? '❚❚' : '▶'}
        </button>
        <button className="icon-btn" aria-label="Previous frame" title="Step back one frame (,)" onClick={() => engine.current?.step(-1)}>
          ⏮
        </button>
        <button className="icon-btn" aria-label="Next frame" title="Step forward one frame (.)" onClick={() => engine.current?.step(1)}>
          ⏭
        </button>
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
        <span className="timecode" aria-live="off">
          {timecode(time, fps)} / {timecode(duration, fps)}
        </span>
        <select aria-label="Preview resolution" title="Resolution of the preview only; lower plays more smoothly on slow computers. The export is unaffected." value={scale} onChange={(e) => setScale(Number(e.target.value) as PreviewScale)}>
          {SCALES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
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
        <button className="icon-btn" aria-pressed={focus} aria-label="Focus preview" title={focus ? 'Leave focus (Esc)' : 'Enlarge the preview inside the window, hiding the other regions'} onClick={() => onFocus(!focus)}>
          ⤢
        </button>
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
      </div>
      {panels.card}
      {preparing && (
        <div className="preview-note muted small" role="status">
          Preparing previews ({prep!.ready.toLocaleString()} of {prep!.total.toLocaleString()}). Panels still waiting say so.
        </div>
      )}
      {!!prep?.failed && (
        <div className="preview-note small warn-text">
          {prep.failed.toLocaleString()} file{prep.failed === 1 ? '' : 's'} couldn't be prepared for the preview; those panels show a note instead.
        </div>
      )}
    </div>
  )
}
