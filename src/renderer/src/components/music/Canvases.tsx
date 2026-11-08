import { useEffect, useRef } from 'react'
import { noteRects, rulerMarks, visibleSpan, waveformColumns, type Meter, type MidiNote } from '../../../../shared/musicUi'

/** Theme colour from the CSS tokens at draw time (so Light/Dark/System and accents all apply). */
function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Redraws `draw` at the element's CSS size x devicePixelRatio, and again when it resizes, the DPR changes or the theme/accent changes. */
function useCanvas(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[]): React.RefObject<HTMLCanvasElement | null> {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const drawRef = useRef(draw)
  drawRef.current = draw
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const paint = (): void => {
      const dpr = window.devicePixelRatio || 1
      const w = c.clientWidth, h = c.clientHeight
      if (!w || !h) return
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr)
      if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph }
      const g = c.getContext('2d')
      if (!g) return
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      drawRef.current(g, w, h)
    }
    paint()
    const ro = new ResizeObserver(paint)
    ro.observe(c)
    const mo = new MutationObserver(paint)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'style'] })
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    mq.addEventListener('change', paint)
    return () => { ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', paint) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}

/** Waveform of a clip. Only the part inside [viewStart, viewEnd] is drawn, one column per CSS pixel. */
export function WaveformClip(p: { samples: ArrayLike<number>; sampleRate: number; start: number; length: number; viewStart: number; viewEnd: number; label: string }): React.JSX.Element {
  const ref = useCanvas(
    (g, w, h) => {
      const span = visibleSpan(p.start, p.length, p.viewStart, p.viewEnd)
      if (!span) return
      const x0 = ((p.start + span.from - p.viewStart) / (p.viewEnd - p.viewStart)) * w
      const x1 = ((p.start + span.to - p.viewStart) / (p.viewEnd - p.viewStart)) * w
      const cols = Math.max(1, Math.floor(x1 - x0))
      const { min, max } = waveformColumns(p.samples, p.sampleRate, span.from, span.to, cols)
      // Lighter tint of the clip's own track colour (--clip-tint set on the clip element), else the audio token.
      const tint = ref.current ? getComputedStyle(ref.current).getPropertyValue('--clip-tint').trim() : ''
      g.fillStyle = tint ? `color-mix(in srgb, ${tint} 45%, white)` : token('--audio', '#e056fd') // design-check-allow: theme variable fallback
      const mid = h / 2
      for (let i = 0; i < cols; i++) {
        const top = mid - max[i]! * mid, bot = mid - min[i]! * mid
        g.fillRect(x0 + i, top, 1, Math.max(1, bot - top))
      }
    },
    [p.samples, p.sampleRate, p.start, p.length, p.viewStart, p.viewEnd]
  )
  return <canvas ref={ref} className="mu-canvas" role="img" aria-label={p.label} />
}

/** MIDI clip thumbnail: notes as rects, velocity as opacity. */
export function MidiClip(p: { notes: readonly MidiNote[]; start: number; length: number; viewStart: number; viewEnd: number; label: string }): React.JSX.Element {
  const ref = useCanvas(
    (g, w, h) => {
      const span = visibleSpan(p.start, p.length, p.viewStart, p.viewEnd)
      if (!span) return
      const x0 = ((p.start + span.from - p.viewStart) / (p.viewEnd - p.viewStart)) * w
      const x1 = ((p.start + span.to - p.viewStart) / (p.viewEnd - p.viewStart)) * w
      g.fillStyle = token('--accent', '#7c5cff') // design-check-allow: theme variable fallback
      for (const r of noteRects(p.notes, span, x1 - x0, h)) {
        g.globalAlpha = 0.35 + 0.65 * r.velocity
        g.fillRect(x0 + r.x, r.y, r.w, r.h)
      }
      g.globalAlpha = 1
    },
    [p.notes, p.start, p.length, p.viewStart, p.viewEnd]
  )
  return <canvas ref={ref} className="mu-canvas" role="img" aria-label={p.label} />
}

/** Musical ruler (bars/beats/ticks) with the time scale. Labels are drawn on the canvas; `aria-label` carries the span. */
export function MusicalRuler(p: { viewStart: number; viewEnd: number; meter: Meter; playhead?: number }): React.JSX.Element {
  const ref = useCanvas(
    (g, w, h) => {
      const pxPerSec = w / (p.viewEnd - p.viewStart)
      const border = token('--border', '#2a2f3a'), muted = token('--muted', '#8a91a3'), text = token('--text', '#e6e8ee') // design-check-allow: theme variable fallback
      g.font = '10px system-ui, sans-serif'
      g.textBaseline = 'top'
      for (const m of rulerMarks(p.viewStart, p.viewEnd, pxPerSec, p.meter)) {
        const x = Math.round(m.x) + 0.5
        g.strokeStyle = m.level === 'bar' ? muted : border
        g.beginPath()
        g.moveTo(x, m.level === 'bar' ? 0 : m.level === 'beat' ? h * 0.55 : h * 0.75)
        g.lineTo(x, h)
        g.stroke()
        if (m.label) { g.fillStyle = text; g.fillText(m.label, x + 3, 1) }
      }
      if (p.playhead !== undefined && p.playhead >= p.viewStart && p.playhead <= p.viewEnd) {
        g.strokeStyle = token('--accent', '#7c5cff') // design-check-allow: theme variable fallback
        const x = Math.round((p.playhead - p.viewStart) * pxPerSec) + 0.5
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke()
      }
    },
    [p.viewStart, p.viewEnd, p.meter.bpm, p.meter.num, p.meter.den, p.playhead]
  )
  return <canvas ref={ref} className="mu-canvas mu-ruler" role="img" aria-label={`Musical ruler, ${p.meter.bpm} bpm, ${p.meter.num}/${p.meter.den}`} />
}
