import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FrameGate, INACTIVE_TEXT, monitorTime, parseMonitorId, resolveMonitor, type MonitorClock, type MonitorMedia } from '../../shared/monitors'
import type { Project } from '../../shared/types'
import { BRAND_NAME } from '../../shared/brand'
import { MonitorPainter, type MonitorQuality } from './preview/monitorPainter'
import { startViewMode, useShared } from './store/viewReplica'
import './styles.css'

/**
 * A panel monitor window (D3.5, spec §15). It follows the editor's project through the replica, the editor's playhead
 * through the clock messages and loads only the media urls the editor supplies. It has no audio and no controls that
 * edit anything; closing it never removes the panel. "Panel content" is the only picture mode built so far (see
 * HANDOFF: "Crop of final composition" needs the full composition draw).
 */
const QUALITY_KEY = 'mm-monitor-quality'
const QUALITIES: { value: MonitorQuality; label: string }[] = [
  { value: 1, label: 'Full quality' },
  { value: 0.5, label: 'Half quality' },
  { value: 0.25, label: 'Quarter quality' }
]

function storedQuality(): MonitorQuality {
  try {
    const v = Number(localStorage.getItem(QUALITY_KEY))
    return v === 0.5 || v === 0.25 ? v : 1
  } catch {
    return 1
  }
}

interface Live {
  clock: MonitorClock
  at: number
  media: Record<string, MonitorMedia>
  dirty: boolean
  project: Project | null
  quality: MonitorQuality
  label: string
}

function MonitorApp({ id }: { id: string }): React.JSX.Element {
  const shared = useShared()
  const ref = useMemo(() => parseMonitorId(id), [id])
  const canvas = useRef<HTMLCanvasElement>(null)
  const [quality, setQuality] = useState<MonitorQuality>(storedQuality)
  const [note, setNote] = useState<string | null>(null)
  const [label, setLabel] = useState('')
  const [active, setActive] = useState(true)
  // What the draw loop reads (kept out of React state: it changes many times a second).
  const live = useRef<Live>({ clock: { time: 0, playing: false, duration: 0 }, at: 0, media: {}, dirty: true, project: null, quality, label: '' })
  live.current.quality = quality
  live.current.project = shared?.project ?? null
  live.current.dirty = true

  useEffect(() => startViewMode(), [])
  useEffect(
    () =>
      window.api.monitor.onMessage((m) => {
        if (m.kind === 'clock') {
          live.current.clock = { time: m.time, playing: m.playing, duration: m.duration }
          live.current.at = performance.now()
        } else live.current.media = m.media
        live.current.dirty = true
      }),
    []
  )

  useEffect(() => {
    const el = canvas.current
    if (!el || !ref) return
    const gate = new FrameGate()
    const onVis = (): void => {
      gate.visible = !document.hidden
      live.current.dirty = true
    }
    document.addEventListener('visibilitychange', onVis)
    onVis()
    const painter = new MonitorPainter(el, () => (live.current.dirty = true))
    ;(window as unknown as { __mmMonitor?: unknown }).__mmMonitor = { live: live.current, stats: { paints: 0, last: null as unknown } }
    const dbg = (window as unknown as { __mmMonitor: { stats: { paints: number; last: unknown } } }).__mmMonitor.stats
    let raf = 0
    let lastT = -1
    let wasActive = true
    const loop = (now: number): void => {
      raf = requestAnimationFrame(loop)
      const s = live.current
      if (!s.project || !gate.allow(now)) return
      const target = resolveMonitor(s.project, ref, s.label)
      if (target.label !== s.label) {
        s.label = target.label
        setLabel(target.label)
        document.title = `${target.label} · Monitor · ${BRAND_NAME}`
      }
      if (target.active !== wasActive) {
        wasActive = target.active
        setActive(target.active)
        s.dirty = true
      }
      if (!target.active) return
      const t = monitorTime(s.clock, s.at, performance.now())
      if (!s.dirty && t === lastT) return
      lastT = t
      s.dirty = false
      const r = painter.paint(s.project, target, t, s.media, s.quality, s.clock.playing)
      dbg.paints++
      dbg.last = { t, ...r }
      if (!r.exact) s.dirty = true // keep asking until the seek lands
      setNote((n) => (n === r.note ? n : r.note))
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
      painter.destroy()
    }
  }, [ref])

  const choose = (q: MonitorQuality): void => {
    setQuality(q)
    live.current.dirty = true
    try {
      localStorage.setItem(QUALITY_KEY, String(q))
    } catch {
      /* a per-viewer convenience only */
    }
  }

  if (!ref)
    return (
      <div className="view-window">
        <p className="view-note">This monitor has no panel.</p>
      </div>
    )
  return (
    <div className="view-window monitor-window" data-monitor={id}>
      <header className="region-head view-head monitor-head">
        <h2>{label || 'Panel monitor'}</h2>
        <span className="view-project">Muted</span>
        <div role="group" aria-label="What the monitor shows">
          <button aria-pressed="true" title="This panel's own picture: framing, flip and the clip's looks. Transitions, texts, overlays and whole-picture looks are not drawn.">
            Panel content
          </button>
          <button disabled aria-pressed="false" title="Not available yet: it needs the full composition drawn here and clipped to the panel.">
            Crop of final composition
          </button>
        </div>
        <select aria-label="Monitor quality" value={quality} onChange={(e) => choose(Number(e.target.value) as MonitorQuality)} title="Lower quality uses less of the computer. Only monitors are affected, never the export.">
          {QUALITIES.map((q) => (
            <option key={q.value} value={q.value}>
              {q.label}
            </option>
          ))}
        </select>
        <button title="Close this monitor. The panel stays in the montage." onClick={() => window.close()}>
          Close
        </button>
      </header>
      <div className="view-body monitor-body">
        <canvas ref={canvas} className={shared && active ? '' : 'monitor-off'} aria-label={label || 'Panel monitor'} />
        {!shared && <p className="view-note">Waiting for the main window…</p>}
        {shared && !active && (
          <div className="monitor-inactive" role="status">
            <strong>{INACTIVE_TEXT}</strong>
            <span className="muted small">It comes back by itself if you undo the removal. Closing this window does not touch the montage.</span>
          </div>
        )}
      </div>
      <footer className="monitor-foot">
        <span className="monitor-note" title={note ?? ''}>
          {note ?? (shared ? 'Follows the main window’s playhead' : '')}
        </span>
      </footer>
    </div>
  )
}

export function mountMonitor(scene: string, panel: string): void {
  const id = `${encodeURIComponent(scene)}:${encodeURIComponent(panel)}`
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MonitorApp id={id} />
    </StrictMode>
  )
}
